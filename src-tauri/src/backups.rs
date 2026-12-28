use std::collections::HashSet;
use std::fs::{self, File};
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};

use chrono::{DateTime, Local};
use std::time::UNIX_EPOCH;
use walkdir::WalkDir;
use zip::write::SimpleFileOptions;
use zip::{ZipArchive, ZipWriter};

use crate::discovery::default_saves_dir;
use crate::models::{BackupFileInfo, FarmerAvatar, ModInfo, SaveFolderInfo, SaveModDependency};
use crate::xnb::FarmerSpriteAssets;

pub fn default_backup_dir() -> PathBuf {
    dirs::data_local_dir()
        .or_else(dirs::config_dir)
        .unwrap_or_else(|| PathBuf::from("."))
        .join("DewShed")
        .join("SaveBackups")
}

pub fn list_saves(active_mods: &[ModInfo], game_dir: Option<&Path>) -> Vec<SaveFolderInfo> {
    let Some(saves_root) = default_saves_dir() else {
        return Vec::new();
    };
    list_saves_in_dir(&saves_root, active_mods, game_dir)
}

pub fn list_saves_in_dir(
    saves_root: &Path,
    active_mods: &[ModInfo],
    game_dir: Option<&Path>,
) -> Vec<SaveFolderInfo> {
    if !saves_root.is_dir() {
        return Vec::new();
    }

    // Load Stardew Valley's native Farmer XNB sprites once for all saves in this scan
    let sprite_assets = game_dir.and_then(FarmerSpriteAssets::load_from_game_dir);

    let enabled_ids: HashSet<String> = active_mods
        .iter()
        .filter(|m| m.enabled)
        .map(|m| m.unique_id.to_ascii_lowercase())
        .collect();

    let enabled_names: Vec<String> = active_mods
        .iter()
        .filter(|m| m.enabled)
        .map(|m| m.name.to_ascii_lowercase())
        .collect();

    let mut result = Vec::new();
    if let Ok(entries) = fs::read_dir(saves_root) {
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_dir() {
                continue;
            }
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with('.') {
                continue;
            }

            let (modified_at, modified_timestamp) = latest_save_modified_time(&path, &name);

            let size_bytes = dir_size(&path);
            let info = inspect_save_folder(
                &path,
                &name,
                modified_at,
                modified_timestamp,
                size_bytes,
                &enabled_ids,
                &enabled_names,
                sprite_assets.as_ref(),
            );
            result.push(info);
        }
    }

    // Strictly newest-played save first (descending by latest save file timestamp)
    result.sort_by(|a, b| {
        b.modified_timestamp
            .cmp(&a.modified_timestamp)
            .then_with(|| a.name.cmp(&b.name))
    });
    result
}

/// Computes the newest modification time across the main save file, `SaveGameInfo`,
/// and the save directory itself so sorting always reflects the most recently played save
/// (Windows NTFS often does not update folder mtime when overwriting existing files).
fn latest_save_modified_time(save_dir: &Path, folder_name: &str) -> (String, i64) {
    let candidates = [
        save_dir.join(folder_name),
        save_dir.join("SaveGameInfo"),
        save_dir.to_path_buf(),
    ];

    let newest = candidates
        .iter()
        .filter_map(|p| fs::metadata(p).ok())
        .filter_map(|m| m.modified().ok())
        .max();

    match newest {
        Some(sys_time) => {
            let ts = sys_time
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_secs() as i64)
                .unwrap_or(0);
            let dt: DateTime<Local> = sys_time.into();
            (dt.format("%Y-%m-%d %H:%M").to_string(), ts)
        }
        None => ("未知时间".to_string(), 0),
    }
}

/// Deeply inspects a Stardew Valley save folder:
/// - verifies file integrity (main save, `SaveGameInfo`, `_old` backup, XML closing tags)
/// - extracts farmer name, farm name, farm type, farmer avatar appearance, date, money, playtime, game version
/// - detects hard/medium Mod dependencies (custom locations, custom farm types, SMAPI `modData`, SpaceCore)
///   and cross-checks them against currently enabled mods in the active profile!
pub fn inspect_save_folder(
    save_dir: &Path,
    folder_name: &str,
    modified_at: String,
    modified_timestamp: i64,
    size_bytes: u64,
    enabled_ids: &HashSet<String>,
    enabled_names: &[String],
    sprite_assets: Option<&FarmerSpriteAssets>,
) -> SaveFolderInfo {
    let main_path = save_dir.join(folder_name);
    let info_path = save_dir.join("SaveGameInfo");
    let old_path = save_dir.join(format!("{}_old", folder_name));

    let has_main_file = main_path.is_file();
    let has_save_game_info = info_path.is_file();
    let has_old_backup = old_path.is_file();

    let mut integrity_issues = Vec::new();
    if !has_main_file {
        integrity_issues.push(format!("缺少主存档文件「{}」", folder_name));
    }
    if !has_save_game_info {
        integrity_issues.push("缺少 SaveGameInfo（游戏读取菜单可能无法显示此存档）".to_string());
    }

    let info_xml = fs::read_to_string(&info_path).ok();
    let main_xml = fs::read_to_string(&main_path).ok();

    let mut xml_valid = true;
    if let Some(ref raw) = info_xml {
        if !raw.trim_end().ends_with("</Farmer>") {
            xml_valid = false;
            integrity_issues.push("SaveGameInfo XML 结构不完整，可能写入中断".to_string());
        }
    } else if has_save_game_info {
        xml_valid = false;
        integrity_issues.push("无法读取 SaveGameInfo（可能文件损坏）".to_string());
    }

    if let Some(ref raw) = main_xml {
        if !raw.trim_end().ends_with("</SaveGame>") {
            xml_valid = false;
            integrity_issues.push("主存档 XML 未正常闭合，存在坏档风险！建议尝试从 _old 或备份恢复".to_string());
        }
    } else if has_main_file {
        xml_valid = false;
        integrity_issues.push("无法读取主存档文件".to_string());
    }

    // Parse farmer metadata & avatar from SaveGameInfo first (small & exact), fallback to main XML
    let meta_src = info_xml.as_deref().or(main_xml.as_deref()).unwrap_or("");
    let farmer_name = extract_tag_text(meta_src, "name");
    let farm_name = extract_tag_text(meta_src, "farmName");
    let mut farmer_avatar = parse_farmer_avatar(meta_src);
    if let (Some(ref mut av), Some(assets)) = (&mut farmer_avatar, sprite_assets) {
        av.portrait_data_url = assets.render_portrait_data_url(av);
    }
    let money = extract_tag_text(meta_src, "money").and_then(|s| s.parse::<u64>().ok());
    let play_time_minutes = extract_tag_text(meta_src, "millisecondsPlayed")
        .and_then(|s| s.parse::<u64>().ok())
        .map(|ms| ms / 60_000);
    let game_version = extract_tag_text(meta_src, "gameVersion")
        .or_else(|| main_xml.as_deref().and_then(|m| extract_tag_text(m, "gameVersion")));

    // Date & farm type fields live in main XML (or sometimes SaveGameInfo)
    let date_src = main_xml.as_deref().unwrap_or(meta_src);
    let season = extract_tag_text(date_src, "currentSeason").map(|s| translate_season(&s));
    let day = extract_tag_text(date_src, "dayOfMonth").and_then(|s| s.parse::<u32>().ok());
    let year = extract_tag_text(date_src, "year").and_then(|s| s.parse::<u32>().ok());
    let farm_type_id = main_xml
        .as_deref()
        .and_then(|m| extract_tag_text(m, "whichFarm"))
        .or_else(|| extract_tag_text(meta_src, "whichFarm"));
    let farm_type_label = farm_type_id.as_deref().map(translate_farm_type);

    // Analyze Mod dependencies inside main save XML
    let mut custom_locations: Vec<String> = Vec::new();
    let mut mod_data_prefixes: Vec<String> = Vec::new();
    let mut detected_mods: Vec<SaveModDependency> = Vec::new();
    let mut seen_mod_keys: HashSet<String> = HashSet::new();

    if let Some(ref xml) = main_xml {
        custom_locations = extract_custom_locations(xml);
        mod_data_prefixes = extract_mod_data_prefixes(xml);

        // 1. Check custom farm type (`<whichFarm>`)
        if let Some(which_farm) = extract_tag_text(xml, "whichFarm") {
            let wf = which_farm.trim();
            let is_vanilla_farm = matches!(
                wf,
                "0" | "1" | "2" | "3" | "4" | "5" | "6" | "MeadowlandsFarm"
            );
            if !wf.is_empty() && !is_vanilla_farm {
                let is_active = is_mod_hint_enabled(wf, enabled_ids, enabled_names);
                push_unique_dep(
                    &mut detected_mods,
                    &mut seen_mod_keys,
                    SaveModDependency {
                        name: format!("自定义农场地图 ({})", wf),
                        unique_id_hint: wf.to_string(),
                        risk_level: "high".to_string(),
                        reason: "此存档使用了自定义农场地形，缺失对应地图 Mod 启动大概率直接闪退或地图错乱！".to_string(),
                        active_in_current_profile: is_active,
                    },
                );
            }
        }

        // 2. Match well-known major map/expansion mods via Custom_* locations & modData
        let has_sve = custom_locations.iter().any(|l| {
            let low = l.to_ascii_lowercase();
            low.contains("bluemoonvineyard")
                || low.contains("grandpasshed")
                || low.contains("castlevillage")
                || low.contains("auroravineyard")
                || low.contains("crimsonbadlands")
                || low.contains("highlands")
        }) || mod_data_prefixes
            .iter()
            .any(|p| p.to_ascii_lowercase().contains("stardewvalleyexpanded") || p.to_ascii_lowercase().starts_with("flashshifter."));

        if has_sve {
            let active = is_mod_hint_enabled("FlashShifter.StardewValleyExpandedCP", enabled_ids, enabled_names)
                || is_mod_hint_enabled("stardew valley expanded", enabled_ids, enabled_names);
            push_unique_dep(
                &mut detected_mods,
                &mut seen_mod_keys,
                SaveModDependency {
                    name: "Stardew Valley Expanded (SVE 扩展)".to_string(),
                    unique_id_hint: "FlashShifter.StardewValleyExpandedCP".to_string(),
                    risk_level: "high".to_string(),
                    reason: "存档中包含 SVE 专属地图和剧情数据，用无 Mod 或不含 SVE 的方案打开极易闪退或损坏存档！".to_string(),
                    active_in_current_profile: active,
                },
            );
        }

        let has_rsv = custom_locations
            .iter()
            .any(|l| l.to_ascii_lowercase().contains("ridgeside"))
            || mod_data_prefixes
                .iter()
                .any(|p| p.to_ascii_lowercase().contains("rsv") || p.to_ascii_lowercase().contains("ridgeside"));

        if has_rsv {
            let active = is_mod_hint_enabled("Rafseazz.RSVCP", enabled_ids, enabled_names)
                || is_mod_hint_enabled("ridgeside", enabled_ids, enabled_names);
            push_unique_dep(
                &mut detected_mods,
                &mut seen_mod_keys,
                SaveModDependency {
                    name: "Ridgeside Village (里奇赛德村)".to_string(),
                    unique_id_hint: "Rafseazz.RSVCP".to_string(),
                    risk_level: "high".to_string(),
                    reason: "存档中包含里奇赛德村地图与 NPC 数据，请务必在启用 RSV 的方案下打开。".to_string(),
                    active_in_current_profile: active,
                },
            );
        }

        let has_es = custom_locations
            .iter()
            .any(|l| l.to_ascii_lowercase().contains("eastscarp"))
            || mod_data_prefixes
                .iter()
                .any(|p| p.to_ascii_lowercase().contains("eastscarp"));

        if has_es {
            let active = is_mod_hint_enabled("LemurKat.EastScarpe.SMAPI", enabled_ids, enabled_names)
                || is_mod_hint_enabled("east scarp", enabled_ids, enabled_names);
            push_unique_dep(
                &mut detected_mods,
                &mut seen_mod_keys,
                SaveModDependency {
                    name: "East Scarp (东斯卡普)".to_string(),
                    unique_id_hint: "LemurKat.EastScarpe.SMAPI".to_string(),
                    risk_level: "high".to_string(),
                    reason: "存档中包含东斯卡普扩展地图与 NPC，建议保持该 Mod 启用状态。".to_string(),
                    active_in_current_profile: active,
                },
            );
        }

        // 3. Any other unknown Custom_* locations
        let unknown_customs: Vec<String> = custom_locations
            .iter()
            .filter(|l| {
                let low = l.to_ascii_lowercase();
                !(low.contains("bluemoonvineyard")
                    || low.contains("grandpasshed")
                    || low.contains("castlevillage")
                    || low.contains("auroravineyard")
                    || low.contains("crimsonbadlands")
                    || low.contains("highlands")
                    || low.contains("ridgeside")
                    || low.contains("eastscarp"))
            })
            .cloned()
            .collect();

        if !unknown_customs.is_empty() {
            let sample = unknown_customs.iter().take(3).cloned().collect::<Vec<_>>().join("、");
            // If user has any content patcher or framework enabled, warn carefully
            let has_cp = is_mod_hint_enabled("Pathoschild.ContentPatcher", enabled_ids, enabled_names);
            push_unique_dep(
                &mut detected_mods,
                &mut seen_mod_keys,
                SaveModDependency {
                    name: format!("自定义扩展地点 ({} 处)", unknown_customs.len()),
                    unique_id_hint: sample.clone(),
                    risk_level: "high".to_string(),
                    reason: format!(
                        "存档写入了非原版地图（如 {}），用纯原版启动可能导致报错或建筑丢失。",
                        sample
                    ),
                    active_in_current_profile: has_cp,
                },
            );
        }

        // 4. SpaceCore / custom serialization check
        if xml.contains("SpaceCore")
            || mod_data_prefixes
                .iter()
                .any(|p| p.eq_ignore_ascii_case("spacechase0.SpaceCore"))
        {
            let active = is_mod_hint_enabled("spacechase0.SpaceCore", enabled_ids, enabled_names);
            push_unique_dep(
                &mut detected_mods,
                &mut seen_mod_keys,
                SaveModDependency {
                    name: "SpaceCore (核心扩展框架)".to_string(),
                    unique_id_hint: "spacechase0.SpaceCore".to_string(),
                    risk_level: "medium".to_string(),
                    reason: "存档包含 SpaceCore 自定义技能/数据，缺少时请勿睡觉保存，以免丢失进度。".to_string(),
                    active_in_current_profile: active,
                },
            );
        }

        // 5. Other modData UniqueID prefixes (medium risk — custom items / machines / data)
        for prefix in &mod_data_prefixes {
            let low = prefix.to_ascii_lowercase();
            if low.contains("stardewvalleyexpanded")
                || low.starts_with("flashshifter.")
                || low.contains("rsv")
                || low.contains("ridgeside")
                || low.contains("eastscarp")
                || low == "spacechase0.spacecore"
            {
                continue;
            }
            let active = is_mod_hint_enabled(prefix, enabled_ids, enabled_names);
            push_unique_dep(
                &mut detected_mods,
                &mut seen_mod_keys,
                SaveModDependency {
                    name: prefix.clone(),
                    unique_id_hint: prefix.clone(),
                    risk_level: "medium".to_string(),
                    reason: "此 Mod 在存档中写入了持久化数据（modData），缺失时可能丢失对应 Mod 的道具或设置。".to_string(),
                    active_in_current_profile: active,
                },
            );
        }
    }

    // Compute overall compatibility risk against currently enabled mods
    let missing_high = detected_mods
        .iter()
        .any(|d| d.risk_level == "high" && !d.active_in_current_profile);
    let missing_medium = detected_mods
        .iter()
        .any(|d| d.risk_level == "medium" && !d.active_in_current_profile);

    let mod_risk_level = if missing_high || !xml_valid || !has_main_file {
        "danger".to_string()
    } else if missing_medium || !integrity_issues.is_empty() {
        "caution".to_string()
    } else {
        "safe".to_string()
    };

    SaveFolderInfo {
        name: folder_name.to_string(),
        path: save_dir.to_string_lossy().to_string(),
        modified_at,
        modified_timestamp,
        size_bytes,
        farmer_name,
        farm_name,
        farm_type_id,
        farm_type_label,
        farmer_avatar,
        season,
        day,
        year,
        money,
        play_time_minutes,
        game_version,
        has_main_file,
        has_save_game_info,
        has_old_backup,
        xml_valid,
        integrity_issues,
        mod_risk_level,
        detected_mods,
        custom_locations,
        mod_data_prefixes,
    }
}

fn push_unique_dep(
    list: &mut Vec<SaveModDependency>,
    seen: &mut HashSet<String>,
    item: SaveModDependency,
) {
    let key = item.unique_id_hint.to_ascii_lowercase();
    if seen.insert(key) {
        list.push(item);
    }
}

fn is_mod_hint_enabled(
    hint: &str,
    enabled_ids: &HashSet<String>,
    enabled_names: &[String],
) -> bool {
    let low = hint.to_ascii_lowercase();
    if enabled_ids.contains(&low) {
        return true;
    }
    if enabled_ids
        .iter()
        .any(|id| id.contains(&low) || low.contains(id.as_str()))
    {
        return true;
    }
    enabled_names.iter().any(|n| n.contains(&low))
}

/// Extracts the first simple `<tag>value</tag>` occurrence from XML without full DOM allocation.
fn extract_tag_text(xml: &str, tag: &str) -> Option<String> {
    let open = format!("<{}>", tag);
    let close = format!("</{}>", tag);
    let start = xml.find(&open)? + open.len();
    let rest = &xml[start..];
    let end = rest.find(&close)?;
    let val = rest[..end].trim();
    if val.is_empty() || val.contains('<') {
        None
    } else {
        Some(val.to_string())
    }
}

/// Extracts unique `<name>Custom_...</name>` location identifiers from save XML.
fn extract_custom_locations(xml: &str) -> Vec<String> {
    let mut found = HashSet::new();
    let needle = "<name>Custom_";
    let mut cursor = xml;
    while let Some(pos) = cursor.find(needle) {
        let after = &cursor[pos + "<name>".len()..];
        if let Some(end) = after.find("</name>") {
            let loc = after[..end].trim();
            if !loc.is_empty() && loc.len() < 120 && !loc.contains('<') {
                found.insert(loc.to_string());
            }
            cursor = &after[end..];
        } else {
            break;
        }
    }
    let mut list: Vec<String> = found.into_iter().collect();
    list.sort();
    list
}

/// Extracts unique SMAPI `modData` mod prefixes (keys of the form `Author.ModName/SomeKey`).
fn extract_mod_data_prefixes(xml: &str) -> Vec<String> {
    let mut prefixes = HashSet::new();
    let mut cursor = xml;
    while let Some(start) = cursor.find("<modData>") {
        let rest = &cursor[start + "<modData>".len()..];
        let Some(end) = rest.find("</modData>") else {
            break;
        };
        let block = &rest[..end];
        let mut inner = block;
        while let Some(kpos) = inner.find("<key><string>") {
            let kafter = &inner[kpos + "<key><string>".len()..];
            if let Some(kend) = kafter.find("</string></key>") {
                let raw_key = kafter[..kend].trim();
                // Standard SMAPI modData keys look like `Author.ModUniqueId/KeyName`
                if let Some((prefix, _)) = raw_key.split_once('/') {
                    if prefix.contains('.')
                        && !prefix.starts_with("StardewValley.")
                        && prefix.len() <= 80
                    {
                        prefixes.insert(prefix.to_string());
                    }
                }
                inner = &kafter[kend..];
            } else {
                break;
            }
        }
        cursor = &rest[end + "</modData>".len()..];
    }
    let mut list: Vec<String> = prefixes.into_iter().collect();
    list.sort();
    list
}

fn translate_season(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "spring" => "春季".to_string(),
        "summer" => "夏季".to_string(),
        "fall" | "autumn" => "秋季".to_string(),
        "winter" => "冬季".to_string(),
        other => other.to_string(),
    }
}

fn translate_farm_type(raw: &str) -> String {
    match raw.trim() {
        "0" => "标准农场".to_string(),
        "1" => "河边农场".to_string(),
        "2" => "森林农场".to_string(),
        "3" => "山顶农场".to_string(),
        "4" => "荒野农场".to_string(),
        "5" => "四角农场".to_string(),
        "6" => "海滩农场".to_string(),
        "MeadowlandsFarm" => "草原农场".to_string(),
        custom => {
            let short = custom
                .rsplit(['.', '_', '/'])
                .next()
                .filter(|s| !s.is_empty())
                .unwrap_or(custom);
            format!("自定义农场 ({})", short)
        }
    }
}

fn parse_farmer_avatar(xml: &str) -> Option<FarmerAvatar> {
    if xml.trim().is_empty() {
        return None;
    }
    // Check if there is at least some farmer appearance or name tag present
    let has_any = xml.contains("<hair>")
        || xml.contains("<skin>")
        || xml.contains("<hairstyleColor>")
        || xml.contains("<name>");
    if !has_any {
        return None;
    }

    let is_male = match extract_tag_text(xml, "Gender").or_else(|| extract_tag_text(xml, "gender")) {
        Some(g) => !g.eq_ignore_ascii_case("female"),
        None => extract_tag_text(xml, "isMale")
            .map(|v| !v.eq_ignore_ascii_case("false"))
            .unwrap_or(true),
    };

    let skin = extract_tag_text(xml, "skin")
        .and_then(|s| s.parse::<u32>().ok())
        .unwrap_or(0);
    let hair = extract_tag_text(xml, "hair")
        .and_then(|s| s.parse::<u32>().ok())
        .unwrap_or(0);
    let accessory = extract_tag_text(xml, "accessory")
        .and_then(|s| s.parse::<i32>().ok())
        .unwrap_or(-1);

    let hair_color =
        extract_rgb_hex(xml, "hairstyleColor").unwrap_or_else(|| "#C15A32".to_string());
    let eye_color =
        extract_rgb_hex(xml, "newEyeColor").unwrap_or_else(|| "#7A4434".to_string());

    let (shirt_index, shirt_dyeable, shirt_color) = extract_shirt_info(xml);
    let (has_hat, hat_index, hat_hides_hair, hat_name) = extract_hat_info(xml);

    Some(FarmerAvatar {
        is_male,
        skin,
        hair,
        accessory,
        hair_color,
        eye_color,
        shirt_color,
        shirt_index,
        shirt_dyeable,
        has_hat,
        hat_index,
        hat_hides_hair,
        hat_name,
        portrait_data_url: None,
    })
}

fn extract_shirt_info(xml: &str) -> (Option<i32>, bool, String) {
    let fallback_color = extract_rgb_hex(xml, "pantsColor").unwrap_or_else(|| "#4B78B8".to_string());
    if let Some(block) = extract_xml_block(xml, "shirtItem") {
        let idx = extract_tag_text(block, "indexInTileSheet")
            .and_then(|s| s.parse::<i32>().ok())
            .or_else(|| {
                extract_tag_text(block, "itemId")
                    .or_else(|| extract_tag_text(block, "parentSheetIndex"))
                    .and_then(|s| s.parse::<i32>().ok())
                    .map(|id| if id >= 1000 { id - 1000 } else { id })
            });
        let dyeable = extract_tag_text(block, "dyeable")
            .map(|v| v.eq_ignore_ascii_case("true"))
            .unwrap_or(false);
        let color = extract_rgb_hex(block, "clothesColor").unwrap_or(fallback_color);
        return (idx, dyeable, color);
    }

    let legacy_idx = extract_tag_text(xml, "shirt")
        .and_then(|s| s.parse::<i32>().ok())
        .filter(|&v| v >= 0);
    (legacy_idx, false, fallback_color)
}

fn extract_xml_block<'a>(xml: &'a str, tag: &str) -> Option<&'a str> {
    let open = format!("<{}>", tag);
    let close = format!("</{}>", tag);
    let start = xml.find(&open)? + open.len();
    let rest = &xml[start..];
    let end = rest.find(&close)?;
    Some(&rest[..end])
}

fn extract_rgb_hex(xml: &str, block_tag: &str) -> Option<String> {
    let block = extract_xml_block(xml, block_tag)?;
    let r = extract_tag_text(block, "R")?.parse::<u8>().ok()?;
    let g = extract_tag_text(block, "G")?.parse::<u8>().ok()?;
    let b = extract_tag_text(block, "B")?.parse::<u8>().ok()?;
    Some(format!("#{:02X}{:02X}{:02X}", r, g, b))
}

fn extract_hat_info(xml: &str) -> (bool, Option<i32>, bool, Option<String>) {
    let Some(block) = extract_xml_block(xml, "hat") else {
        return (false, None, false, None);
    };
    if block.trim().is_empty() {
        return (false, None, false, None);
    }
    let idx = extract_tag_text(block, "itemId")
        .or_else(|| extract_tag_text(block, "which"))
        .and_then(|s| s.parse::<i32>().ok());
    let hides_hair = extract_tag_text(block, "skipHairDraw")
        .map(|v| v.eq_ignore_ascii_case("true"))
        .unwrap_or(false)
        || extract_tag_text(block, "hairDrawType")
            .map(|v| v.trim() == "2")
            .unwrap_or(false);
    let name = extract_tag_text(block, "name")
        .or_else(|| extract_tag_text(block, "Name"))
        .or_else(|| extract_tag_text(block, "displayName"));
    (true, idx, hides_hair, name)
}

pub fn list_backups(backup_dir: &Path) -> Vec<BackupFileInfo> {
    if !backup_dir.is_dir() {
        return Vec::new();
    }
    let mut items = Vec::new();
    if let Ok(entries) = fs::read_dir(backup_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_file() {
                continue;
            }
            if path
                .extension()
                .map(|e| !e.eq_ignore_ascii_case("zip"))
                .unwrap_or(true)
            {
                continue;
            }
            let file_name = entry.file_name().to_string_lossy().to_string();
            let stem = path
                .file_stem()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_default();
            let save_name = extract_save_name_from_backup_stem(&stem);

            let meta = entry.metadata().ok();
            let size_bytes = meta.as_ref().map(|m| m.len()).unwrap_or(0);
            let created_at = meta
                .and_then(|m| m.modified().ok())
                .map(|t| {
                    let dt: DateTime<Local> = t.into();
                    dt.format("%Y-%m-%d %H:%M:%S").to_string()
                })
                .unwrap_or_else(|| "未知时间".to_string());

            items.push(BackupFileInfo {
                file_name,
                path: path.to_string_lossy().to_string(),
                save_name,
                created_at,
                size_bytes,
            });
        }
    }

    items.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    items
}

pub fn create_save_backup(save_dir: &Path, backup_dir: &Path) -> Result<BackupFileInfo, String> {
    if !save_dir.is_dir() {
        return Err(format!("找不到存档目录: {}", save_dir.display()));
    }
    fs::create_dir_all(backup_dir).map_err(|e| format!("无法创建备份目录: {}", e))?;

    let save_name = save_dir
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .ok_or_else(|| "无效的存档文件夹名称".to_string())?;

    let now = Local::now();
    let stamp = now.format("%Y%m%d_%H%M%S").to_string();
    let file_name = format!("{}_{}.zip", save_name, stamp);
    let zip_path = backup_dir.join(&file_name);

    let file = File::create(&zip_path).map_err(|e| format!("无法创建备份文件: {}", e))?;
    let mut zw = ZipWriter::new(file);
    let options = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

    for entry in WalkDir::new(save_dir)
        .follow_links(false)
        .into_iter()
        .flatten()
    {
        let p = entry.path();
        if !p.is_file() {
            continue;
        }
        let rel = p
            .strip_prefix(save_dir)
            .map_err(|e| format!("计算路径失败: {}", e))?;
        let zip_entry_name = format!("{}/{}", save_name, rel.to_string_lossy().replace('\\', "/"));

        zw.start_file(zip_entry_name, options)
            .map_err(|e| format!("写入备份条目失败: {}", e))?;
        let mut f = File::open(p).map_err(|e| format!("读取存档文件失败: {}", e))?;
        let mut buf = Vec::new();
        f.read_to_end(&mut buf)
            .map_err(|e| format!("读取存档字节失败: {}", e))?;
        zw.write_all(&buf)
            .map_err(|e| format!("压缩写入失败: {}", e))?;
    }

    zw.finish().map_err(|e| format!("完成备份压缩失败: {}", e))?;

    let size_bytes = fs::metadata(&zip_path).map(|m| m.len()).unwrap_or(0);

    Ok(BackupFileInfo {
        file_name,
        path: zip_path.to_string_lossy().to_string(),
        save_name,
        created_at: now.format("%Y-%m-%d %H:%M:%S").to_string(),
        size_bytes,
    })
}

pub fn restore_save_backup(backup_zip: &Path, saves_root: &Path) -> Result<String, String> {
    if !backup_zip.is_file() {
        return Err(format!("找不到备份文件: {}", backup_zip.display()));
    }
    fs::create_dir_all(saves_root).map_err(|e| format!("无法准备存档目录: {}", e))?;

    let file = File::open(backup_zip).map_err(|e| format!("无法打开备份压缩包: {}", e))?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("备份包损坏: {}", e))?;

    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| format!("读取备份条目失败: {}", e))?;
        let Some(rel) = entry.enclosed_name().map(|p| p.to_path_buf()) else {
            continue;
        };
        let out_path = saves_root.join(rel);
        if entry.is_dir() {
            fs::create_dir_all(&out_path).map_err(|e| format!("创建目录失败: {}", e))?;
        } else {
            if let Some(parent) = out_path.parent() {
                fs::create_dir_all(parent).map_err(|e| format!("创建父目录失败: {}", e))?;
            }
            let mut out = File::create(&out_path).map_err(|e| format!("恢复文件失败: {}", e))?;
            io::copy(&mut entry, &mut out).map_err(|e| format!("写入恢复文件失败: {}", e))?;
        }
    }

    Ok("存档已成功恢复！".to_string())
}

fn dir_size(dir: &Path) -> u64 {
    WalkDir::new(dir)
        .follow_links(false)
        .into_iter()
        .flatten()
        .filter(|e| e.file_type().is_file())
        .filter_map(|e| e.metadata().ok())
        .map(|m| m.len())
        .sum()
}

fn extract_save_name_from_backup_stem(stem: &str) -> String {
    if stem.len() > 16 {
        let candidate = &stem[stem.len() - 16..];
        let bytes = candidate.as_bytes();
        if bytes[0] == b'_' && bytes[9] == b'_' {
            return stem[..stem.len() - 16].to_string();
        }
    }
    stem.to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn creates_and_restores_save_backup() {
        let work = tempdir().unwrap();
        let saves_dir = work.path().join("Saves");
        let farm_dir = saves_dir.join("DewFarm_123456");
        fs::create_dir_all(&farm_dir).unwrap();
        fs::write(farm_dir.join("SaveGameInfo"), "<Farmer><name>Alex</name></Farmer>").unwrap();

        let backup_dir = work.path().join("Backups");
        let info = create_save_backup(&farm_dir, &backup_dir).unwrap();
        assert_eq!(info.save_name, "DewFarm_123456");
        assert!(Path::new(&info.path).is_file());

        fs::remove_dir_all(&farm_dir).unwrap();
        assert!(!farm_dir.exists());

        restore_save_backup(Path::new(&info.path), &saves_dir).unwrap();
        assert_eq!(
            fs::read_to_string(farm_dir.join("SaveGameInfo")).unwrap(),
            "<Farmer><name>Alex</name></Farmer>"
        );
    }

    #[test]
    fn inspects_save_metadata_and_detects_sve_dependency_risk() {
        let work = tempdir().unwrap();
        let saves_dir = work.path().join("Saves");
        let farm_dir = saves_dir.join("Starlight_987654");
        fs::create_dir_all(&farm_dir).unwrap();

        fs::write(
            farm_dir.join("SaveGameInfo"),
            "<Farmer><name>小明</name><farmName>星露</farmName><gender>Female</gender><skin>1</skin><hair>18</hair><hairstyleColor><R>220</R><G>110</G><B>130</B><A>255</A></hairstyleColor><newEyeColor><R>70</R><G>140</G><B>200</B><A>255</A></newEyeColor><hat><name>Straw Hat</name></hat><money>125000</money><millisecondsPlayed>7200000</millisecondsPlayed><gameVersion>1.6.15</gameVersion></Farmer>",
        )
        .unwrap();

        fs::write(
            farm_dir.join("Starlight_987654"),
            "<SaveGame><currentSeason>fall</currentSeason><dayOfMonth>14</dayOfMonth><year>3</year><whichFarm>MeadowlandsFarm</whichFarm><locations><GameLocation><name>Custom_BlueMoonVineyard</name></GameLocation></locations><modData><item><key><string>FlashShifter.StardewValleyExpandedCP/MetSophia</string></key><value><string>true</string></value></item></modData></SaveGame>",
        )
        .unwrap();

        // 1. Without SVE enabled -> danger!
        let saves_no_mods = list_saves_in_dir(&saves_dir, &[], None);
        assert_eq!(saves_no_mods.len(), 1);
        let s = &saves_no_mods[0];
        assert_eq!(s.farmer_name.as_deref(), Some("小明"));
        assert_eq!(s.farm_name.as_deref(), Some("星露"));
        assert_eq!(s.farm_type_label.as_deref(), Some("草原农场"));
        let avatar = s.farmer_avatar.as_ref().expect("should parse farmer avatar");
        assert!(!avatar.is_male);
        assert_eq!(avatar.hair_color, "#DC6E82");
        assert_eq!(avatar.eye_color, "#468CC8");
        assert!(avatar.has_hat);
        assert_eq!(avatar.hat_name.as_deref(), Some("Straw Hat"));
        assert_eq!(s.season.as_deref(), Some("秋季"));
        assert_eq!(s.year, Some(3));
        assert_eq!(s.day, Some(14));
        assert_eq!(s.play_time_minutes, Some(120));
        assert!(s.xml_valid);
        assert!(s.modified_timestamp > 0);
        assert_eq!(s.mod_risk_level, "danger");
        assert!(s.detected_mods.iter().any(|d| d.unique_id_hint == "FlashShifter.StardewValleyExpandedCP" && !d.active_in_current_profile));

        // 2. With SVE enabled -> safe!
        let sve_mod = ModInfo {
            unique_id: "FlashShifter.StardewValleyExpandedCP".to_string(),
            name: "Stardew Valley Expanded".to_string(),
            author: "FlashShifter".to_string(),
            version: "1.15.0".to_string(),
            description: String::new(),
            minimum_api_version: None,
            entry_dll: None,
            content_pack_for: None,
            dependencies: vec![],
            update_keys: vec![],
            folder_path: String::new(),
            relative_path: String::new(),
            group_name: None,
            enabled: true,
            has_config: false,
            config_path: None,
            mod_type: "content_pack".to_string(),
            issues: vec![],
        };
        let saves_with_sve = list_saves_in_dir(&saves_dir, &[sve_mod], None);
        assert_eq!(saves_with_sve[0].mod_risk_level, "safe");
        assert!(saves_with_sve[0].detected_mods[0].active_in_current_profile);
    }
}
