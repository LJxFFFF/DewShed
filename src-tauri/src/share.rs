use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};

use chrono::Local;

use crate::discovery::normalize_display_path;
use crate::models::{
    AppSettings, ModInfo, ModProfile, ModUserMeta, ProfileShareList, ShareImportItemAnalysis,
    ShareListApplyResult, ShareListImportPreview, ShareModEntry,
};
use crate::mods::{batch_toggle_mods, scan_mods};
use crate::profiles::copy_dir_recursive;

pub const SHARE_LIST_FORMAT: &str = "dewshed-modlist";
pub const SHARE_LIST_SCHEMA_VERSION: u32 = 1;

/// Synthesizes a direct official download URL from SMAPI `UpdateKeys` (Nexus / GitHub / ModDrop /
/// CurseForge / Chucklefish), falling back to the official SMAPI Mod Compatibility lookup.
pub fn derive_download_url(unique_id: &str, update_keys: &[String]) -> String {
    for raw_key in update_keys {
        let trimmed = raw_key.trim();
        let Some((site_raw, rest_raw)) = trimmed.split_once(':') else {
            continue;
        };
        let site = site_raw.trim().to_ascii_lowercase();
        let id_part = rest_raw
            .split('@')
            .next()
            .unwrap_or("")
            .split('?')
            .next()
            .unwrap_or("")
            .trim();

        if id_part.is_empty() {
            continue;
        }

        match site.as_str() {
            "nexus" if id_part.chars().all(|c| c.is_ascii_digit()) => {
                return format!("https://www.nexusmods.com/stardewvalley/mods/{}", id_part);
            }
            "github" if id_part.contains('/') && !id_part.contains(' ') => {
                return format!("https://github.com/{}/releases", id_part.trim_matches('/'));
            }
            "moddrop" if id_part.chars().all(|c| c.is_ascii_digit()) => {
                return format!("https://www.moddrop.com/stardew-valley/mods/{}", id_part);
            }
            "curseforge" if id_part.chars().all(|c| c.is_ascii_digit()) => {
                return format!(
                    "https://www.curseforge.com/stardewvalley/mods/{}",
                    id_part
                );
            }
            "chucklefish" if id_part.chars().all(|c| c.is_ascii_digit()) => {
                return format!("https://community.playstarbound.com/resources/{}/", id_part);
            }
            _ => {}
        }
    }

    format!("https://smapi.io/mods#{}", unique_id.trim())
}

/// Builds a strictly privacy-safe shareable Mod list (zero local file paths or usernames).
pub fn build_share_list(
    profile: &ModProfile,
    mods: &[ModInfo],
    mod_meta: &HashMap<String, ModUserMeta>,
    include_disabled: bool,
    app_version: &str,
) -> ProfileShareList {
    // Deduplicate by lowercase unique_id (prefer enabled entry when duplicates exist)
    let mut by_uid: HashMap<String, &ModInfo> = HashMap::new();
    for m in mods {
        if !include_disabled && !m.enabled {
            continue;
        }
        let key = m.unique_id.to_ascii_lowercase();
        match by_uid.get(&key) {
            Some(existing) if existing.enabled && !m.enabled => {}
            _ => {
                by_uid.insert(key, m);
            }
        }
    }

    let mut entries: Vec<ShareModEntry> = by_uid
        .into_values()
        .map(|m| {
            let key = m.unique_id.to_ascii_lowercase();
            let meta = mod_meta.get(&key);
            ShareModEntry {
                unique_id: m.unique_id.clone(),
                name: m.name.clone(),
                author: m.author.clone(),
                version: m.version.clone(),
                enabled: m.enabled,
                mod_type: m.mod_type.clone(),
                update_keys: m.update_keys.clone(),
                download_url: derive_download_url(&m.unique_id, &m.update_keys),
                alias_zh: meta.map(|x| x.alias_zh.trim().to_string()).unwrap_or_default(),
                tags: meta.map(|x| x.tags.clone()).unwrap_or_default(),
            }
        })
        .collect();

    entries.sort_by(|a, b| {
        b.enabled
            .cmp(&a.enabled)
            .then_with(|| a.name.to_ascii_lowercase().cmp(&b.name.to_ascii_lowercase()))
    });

    ProfileShareList {
        format: SHARE_LIST_FORMAT.to_string(),
        schema_version: SHARE_LIST_SCHEMA_VERSION,
        exported_at: Local::now().format("%Y-%m-%d %H:%M").to_string(),
        app_version: app_version.to_string(),
        profile_name: profile.name.clone(),
        profile_description: profile.description.clone(),
        profile_icon: profile.icon.clone(),
        mods: entries,
    }
}

pub fn export_share_list_to_file(list: &ProfileShareList, dest_path: &Path) -> Result<(), String> {
    if let Some(parent) = dest_path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent).map_err(|e| format!("无法创建导出目录: {}", e))?;
        }
    }
    let json = serde_json::to_string_pretty(list)
        .map_err(|e| format!("序列化分享清单失败: {}", e))?;
    fs::write(dest_path, json).map_err(|e| format!("写入分享清单文件失败: {}", e))
}

pub fn parse_share_list_json(raw: &str) -> Result<ProfileShareList, String> {
    let cleaned = raw.trim_start_matches('\u{feff}').trim();
    if cleaned.is_empty() {
        return Err("分享清单内容为空".to_string());
    }

    let mut list: ProfileShareList = serde_json::from_str(cleaned)
        .map_err(|e| format!("分享清单 JSON 格式无效: {}", e))?;

    if !list.format.eq_ignore_ascii_case(SHARE_LIST_FORMAT) {
        return Err(format!(
            "这不是有效的 DewShed 分享清单（缺少 format = \"{}\"）",
            SHARE_LIST_FORMAT
        ));
    }

    if list.mods.is_empty() {
        return Err("该分享清单中不包含任何 Mod 条目".to_string());
    }

    for item in &mut list.mods {
        if item.download_url.trim().is_empty() {
            item.download_url = derive_download_url(&item.unique_id, &item.update_keys);
        }
    }

    Ok(list)
}

pub fn analyze_share_list_import(
    list: ProfileShareList,
    target_profile: &ModProfile,
    target_mods: &[ModInfo],
    other_profile_mods: &[(String, Vec<ModInfo>)],
) -> ShareListImportPreview {
    let mut target_index: HashMap<String, &ModInfo> = HashMap::new();
    for m in target_mods {
        let key = m.unique_id.to_ascii_lowercase();
        match target_index.get(&key) {
            Some(ex) if ex.enabled && !m.enabled => {}
            _ => {
                target_index.insert(key, m);
            }
        }
    }

    // Build index of mods available in other local profiles (preferring enabled ones)
    let mut other_index: HashMap<String, (String, &ModInfo)> = HashMap::new();
    for (prof_name, mods) in other_profile_mods {
        for m in mods {
            let key = m.unique_id.to_ascii_lowercase();
            match other_index.get(&key) {
                Some((_, ex)) if ex.enabled && !m.enabled => {}
                _ => {
                    other_index.insert(key, (prof_name.clone(), m));
                }
            }
        }
    }

    let mut list_uids: HashSet<String> = HashSet::new();
    let mut matched_count = 0usize;
    let mut mismatch_count = 0usize;
    let mut copyable_count = 0usize;
    let mut missing_count = 0usize;
    let mut items = Vec::with_capacity(list.mods.len());

    for entry in &list.mods {
        let key = entry.unique_id.to_ascii_lowercase();
        list_uids.insert(key.clone());

        if let Some(installed) = target_index.get(&key) {
            let is_match = installed.enabled == entry.enabled;
            if is_match {
                matched_count += 1;
            } else {
                mismatch_count += 1;
            }
            items.push(ShareImportItemAnalysis {
                entry: entry.clone(),
                status: if is_match {
                    "matched".to_string()
                } else {
                    "state_mismatch".to_string()
                },
                installed_version: Some(installed.version.clone()),
                installed_enabled: Some(installed.enabled),
                copy_source_profile_name: None,
            });
        } else if let Some((source_profile_name, other_mod)) = other_index.get(&key) {
            copyable_count += 1;
            items.push(ShareImportItemAnalysis {
                entry: entry.clone(),
                status: "copyable".to_string(),
                installed_version: Some(other_mod.version.clone()),
                installed_enabled: None,
                copy_source_profile_name: Some(source_profile_name.clone()),
            });
        } else {
            missing_count += 1;
            items.push(ShareImportItemAnalysis {
                entry: entry.clone(),
                status: "missing".to_string(),
                installed_version: None,
                installed_enabled: None,
                copy_source_profile_name: None,
            });
        }
    }

    let extra_enabled_names: Vec<String> = target_mods
        .iter()
        .filter(|m| m.enabled && !list_uids.contains(&m.unique_id.to_ascii_lowercase()))
        .map(|m| m.name.clone())
        .collect();

    ShareListImportPreview {
        list,
        target_profile_id: target_profile.id.clone(),
        target_profile_name: target_profile.name.clone(),
        matched_count,
        mismatch_count,
        copyable_count,
        missing_count,
        extra_enabled_count: extra_enabled_names.len(),
        extra_enabled_names,
        items,
    }
}

#[allow(clippy::too_many_arguments)]
pub fn apply_share_list_import(
    list: &ProfileShareList,
    target_mods_root: &Path,
    other_profile_roots: &[(String, PathBuf)],
    copy_from_other_profiles: bool,
    sync_states: bool,
    disable_extras: bool,
    import_meta: bool,
    settings: &mut AppSettings,
) -> Result<ShareListApplyResult, String> {
    fs::create_dir_all(target_mods_root)
        .map_err(|e| format!("无法准备目标方案 Mods 目录: {}", e))?;

    let mut copied_count = 0usize;
    let mut enabled_count = 0usize;
    let mut disabled_count = 0usize;
    let mut meta_updated_count = 0usize;
    let mut warnings = Vec::new();

    // Step 1: Copy missing mods that already exist in other local profiles
    if copy_from_other_profiles {
        let existing_target = scan_mods(target_mods_root, None);
        let mut present_uids: HashSet<String> = existing_target
            .mods
            .iter()
            .map(|m| m.unique_id.to_ascii_lowercase())
            .collect();

        // Build lookup from other profiles
        let target_canon = normalize_display_path(target_mods_root);
        let mut other_sources: HashMap<String, ModInfo> = HashMap::new();
        for (_prof_name, root) in other_profile_roots {
            if !root.exists() || normalize_display_path(root) == target_canon {
                continue;
            }
            let scanned = scan_mods(root, None);
            for m in scanned.mods {
                let key = m.unique_id.to_ascii_lowercase();
                match other_sources.get(&key) {
                    Some(ex) if ex.enabled && !m.enabled => {}
                    _ => {
                        other_sources.insert(key, m);
                    }
                }
            }
        }

        for entry in &list.mods {
            let key = entry.unique_id.to_ascii_lowercase();
            if present_uids.contains(&key) {
                continue;
            }
            let Some(src_mod) = other_sources.get(&key) else {
                continue;
            };
            let src_path = PathBuf::from(&src_mod.folder_path);
            if !src_path.exists() {
                continue;
            }

            let raw_folder_name = src_path
                .file_name()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_else(|| entry.unique_id.replace('.', "_"));
            let clean_name = raw_folder_name.trim_start_matches('.');
            let base_name = if clean_name.is_empty() {
                entry.unique_id.replace('.', "_")
            } else {
                clean_name.to_string()
            };

            let desired_name = if entry.enabled {
                base_name.clone()
            } else {
                format!(".{}", base_name)
            };

            let mut dst_path = target_mods_root.join(&desired_name);
            let mut idx = 2;
            while dst_path.exists() {
                let candidate = if entry.enabled {
                    format!("{}-{}", base_name, idx)
                } else {
                    format!(".{}-{}", base_name, idx)
                };
                dst_path = target_mods_root.join(candidate);
                idx += 1;
            }

            match copy_dir_recursive(&src_path, &dst_path) {
                Ok(_) => {
                    copied_count += 1;
                    present_uids.insert(key);
                }
                Err(e) => warnings.push(format!("复制 {} 失败: {}", entry.name, e)),
            }
        }
    }

    // Step 2: Synchronize enable/disable states in target profile
    let after_copy = scan_mods(target_mods_root, None);
    let list_map: HashMap<String, bool> = list
        .mods
        .iter()
        .map(|e| (e.unique_id.to_ascii_lowercase(), e.enabled))
        .collect();

    if sync_states {
        let mut to_enable = Vec::new();
        let mut to_disable = Vec::new();

        for m in &after_copy.mods {
            let key = m.unique_id.to_ascii_lowercase();
            if let Some(&want_enabled) = list_map.get(&key) {
                if want_enabled && !m.enabled {
                    to_enable.push(m.relative_path.clone());
                } else if !want_enabled && m.enabled {
                    to_disable.push(m.relative_path.clone());
                }
            } else if disable_extras && m.enabled {
                to_disable.push(m.relative_path.clone());
            }
        }

        if !to_enable.is_empty() {
            let res = batch_toggle_mods(target_mods_root, &to_enable, true);
            enabled_count += res.changed_count;
            warnings.extend(res.errors);
        }
        if !to_disable.is_empty() {
            let res = batch_toggle_mods(target_mods_root, &to_disable, false);
            disabled_count += res.changed_count;
            warnings.extend(res.errors);
        }
    }

    // Step 3: Merge Chinese notes & custom tags from share list into settings.mod_meta
    if import_meta {
        for entry in &list.mods {
            let alias = entry.alias_zh.trim();
            let incoming_tags: Vec<String> = entry
                .tags
                .iter()
                .map(|t| t.trim().to_string())
                .filter(|t| !t.is_empty())
                .collect();

            if alias.is_empty() && incoming_tags.is_empty() {
                continue;
            }

            let key = entry.unique_id.to_ascii_lowercase();
            let slot = settings.mod_meta.entry(key).or_default();
            let mut changed = false;

            if slot.alias_zh.trim().is_empty() && !alias.is_empty() {
                slot.alias_zh = alias.to_string();
                changed = true;
            }

            for tag in incoming_tags {
                if !slot.tags.iter().any(|existing| existing == &tag) {
                    slot.tags.push(tag);
                    changed = true;
                }
            }

            if changed {
                meta_updated_count += 1;
            }
        }
    }

    let final_scan = scan_mods(target_mods_root, None);
    let final_uids: HashSet<String> = final_scan
        .mods
        .iter()
        .map(|m| m.unique_id.to_ascii_lowercase())
        .collect();
    let missing_count = list
        .mods
        .iter()
        .filter(|e| !final_uids.contains(&e.unique_id.to_ascii_lowercase()))
        .count();

    Ok(ShareListApplyResult {
        copied_count,
        enabled_count,
        disabled_count,
        meta_updated_count,
        missing_count,
        warnings,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn derives_official_download_urls_from_update_keys() {
        assert_eq!(
            derive_download_url("Pathoschild.ContentPatcher", &["Nexus:1915".to_string()]),
            "https://www.nexusmods.com/stardewvalley/mods/1915"
        );
        assert_eq!(
            derive_download_url(
                "Annosz.UiInfoSuite2",
                &["GitHub:Annosz/UIInfoSuite2".to_string()]
            ),
            "https://github.com/Annosz/UIInfoSuite2/releases"
        );
        assert_eq!(
            derive_download_url("Example.Custom", &["Nexus:???".to_string()]),
            "https://smapi.io/mods#Example.Custom"
        );
    }

    #[test]
    fn exports_analyzes_and_applies_share_list_across_profiles() {
        let dir = tempdir().unwrap();
        let default_root = dir.path().join("Mods");
        let coop_root = dir.path().join("Mods-coop");
        fs::create_dir_all(&default_root).unwrap();
        fs::create_dir_all(&coop_root).unwrap();

        // Default profile has ContentPatcher (enabled) and NPCMap (enabled)
        let cp_dir = default_root.join("ContentPatcher");
        let npc_dir = default_root.join("NPCMap");
        fs::create_dir_all(&cp_dir).unwrap();
        fs::create_dir_all(&npc_dir).unwrap();
        fs::write(
            cp_dir.join("manifest.json"),
            r#"{"Name":"Content Patcher","Author":"Pathoschild","Version":"2.4.0","UniqueID":"Pathoschild.ContentPatcher","EntryDll":"CP.dll","UpdateKeys":["Nexus:1915"]}"#,
        )
        .unwrap();
        fs::write(
            npc_dir.join("manifest.json"),
            r#"{"Name":"NPC Map Locations","Author":"Bouhm","Version":"3.2.0","UniqueID":"Bouhm.NPCMapLocations","EntryDll":"NPC.dll","UpdateKeys":["Nexus:239"]}"#,
        )
        .unwrap();

        // Coop profile has ContentPatcher disabled, plus an extra mod not in share list
        let coop_cp = coop_root.join(".ContentPatcher");
        let coop_extra = coop_root.join("ExtraSoloMod");
        fs::create_dir_all(&coop_cp).unwrap();
        fs::create_dir_all(&coop_extra).unwrap();
        fs::write(
            coop_cp.join("manifest.json"),
            r#"{"Name":"Content Patcher","Author":"Pathoschild","Version":"2.4.0","UniqueID":"Pathoschild.ContentPatcher","EntryDll":"CP.dll"}"#,
        )
        .unwrap();
        fs::write(
            coop_extra.join("manifest.json"),
            r#"{"Name":"Extra Solo Mod","Author":"Solo","Version":"1.0.0","UniqueID":"Solo.Extra","EntryDll":"Extra.dll"}"#,
        )
        .unwrap();

        // Export from Default profile with Chinese alias & custom tags
        let mut meta = HashMap::new();
        meta.insert(
            "bouhm.npcmaplocations".to_string(),
            ModUserMeta {
                alias_zh: "村民大地图".to_string(),
                tags: vec!["联机可用".to_string(), "体验优化".to_string()],
            },
        );
        let default_profile = ModProfile {
            id: "default".to_string(),
            name: "默认农场".to_string(),
            folder_name: "Mods".to_string(),
            icon: "shed".to_string(),
            description: "测试分享".to_string(),
            is_default: true,
        };
        let coop_profile = ModProfile {
            id: "coop".to_string(),
            name: "好友联机".to_string(),
            folder_name: "Mods-coop".to_string(),
            icon: "chicken".to_string(),
            description: String::new(),
            is_default: false,
        };

        let scanned_default = scan_mods(&default_root, None);
        let share_list = build_share_list(&default_profile, &scanned_default.mods, &meta, true, "0.1.1");
        let raw_json = serde_json::to_string_pretty(&share_list).unwrap();
        assert!(!raw_json.contains(&default_root.to_string_lossy().to_string()));

        let parsed = parse_share_list_json(&raw_json).unwrap();
        assert_eq!(parsed.mods.len(), 2);

        // Analyze against coop profile
        let scanned_coop = scan_mods(&coop_root, None);
        let preview = analyze_share_list_import(
            parsed.clone(),
            &coop_profile,
            &scanned_coop.mods,
            &[("默认农场".to_string(), scanned_default.mods)],
        );
        assert_eq!(preview.mismatch_count, 1); // ContentPatcher disabled -> should be enabled
        assert_eq!(preview.copyable_count, 1); // NPCMap available in 默认农场
        assert_eq!(preview.missing_count, 0);
        assert_eq!(preview.extra_enabled_count, 1); // ExtraSoloMod

        // Apply with copy + sync + disable_extras + import_meta
        let mut target_settings = AppSettings::default();
        let applied = apply_share_list_import(
            &parsed,
            &coop_root,
            &[("默认农场".to_string(), default_root.clone())],
            true,
            true,
            true,
            true,
            &mut target_settings,
        )
        .unwrap();

        assert_eq!(applied.copied_count, 1);
        assert_eq!(applied.enabled_count, 1);
        assert_eq!(applied.disabled_count, 1);
        assert_eq!(applied.meta_updated_count, 1);
        assert_eq!(applied.missing_count, 0);

        let final_coop = scan_mods(&coop_root, None);
        assert_eq!(final_coop.total_count, 3);
        assert_eq!(final_coop.enabled_count, 2);
        let imported_meta = target_settings
            .mod_meta
            .get("bouhm.npcmaplocations")
            .unwrap();
        assert_eq!(imported_meta.alias_zh, "村民大地图");
        assert_eq!(imported_meta.tags.len(), 2);
    }
}
