use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Component, Path, PathBuf};

use serde_json::Value;
use walkdir::WalkDir;

use crate::discovery::normalize_display_path;
use crate::manifest::parse_manifest_file;
use crate::models::{BatchToggleResult, ModInfo, ModIssue, ModScanResult};
use crate::semver::SmapiVersion;

const KNOWN_FRAMEWORKS: &[&str] = &[
    "pathoschild.contentpatcher",
    "spacechase0.spacecore",
    "spacechase0.genericmodconfigmenu",
    "spacechase0.jsonassets",
    "esca.farmtypemanager",
    "peacefulend.alternativeTextures",
    "peacefulend.customcompanions",
    "peacefulend.fashionSense",
    "platonymous.tmxloader",
    "cherry.shopTileFramework",
    "mushymato.machinecontrolpanel",
    "selph.extraMachineConfig",
];

pub fn scan_mods(mods_root: &Path, smapi_version: Option<&str>) -> ModScanResult {
    if !mods_root.exists() {
        return ModScanResult {
            mods: Vec::new(),
            total_count: 0,
            enabled_count: 0,
            issue_count: 0,
            parse_errors: Vec::new(),
        };
    }

    let mut mods: Vec<ModInfo> = Vec::new();
    let mut parse_errors: Vec<String> = Vec::new();

    for entry in WalkDir::new(mods_root)
        .follow_links(false)
        .into_iter()
        .filter_entry(|e| {
            let name = e.file_name().to_string_lossy();
            !name.eq_ignore_ascii_case("__MACOSX") && !name.eq_ignore_ascii_case(".git")
        })
        .flatten()
    {
        if !entry.file_type().is_file() {
            continue;
        }
        let fname = entry.file_name().to_string_lossy();
        if !fname.eq_ignore_ascii_case("manifest.json") {
            continue;
        }

        let manifest_path = entry.path();
        let mod_dir = match manifest_path.parent() {
            Some(p) => p,
            None => continue,
        };

        // Ignore a manifest placed directly in Mods root (invalid structure)
        if mod_dir == mods_root {
            continue;
        }

        let rel = match mod_dir.strip_prefix(mods_root) {
            Ok(r) => r,
            Err(_) => continue,
        };

        let rel_components: Vec<String> = rel
            .components()
            .filter_map(|c| match c {
                Component::Normal(os) => Some(os.to_string_lossy().to_string()),
                _ => None,
            })
            .collect();

        if rel_components.is_empty() {
            continue;
        }

        // SMAPI ignores any folder starting with '.'
        let enabled = !rel_components.iter().any(|part| part.starts_with('.'));
        let group_name = if rel_components.len() >= 2 {
            Some(rel_components[0].trim_start_matches('.').to_string())
        } else {
            None
        };

        match parse_manifest_file(manifest_path) {
            Ok(parsed) => {
                let config_path = find_config_file(mod_dir);
                let has_config = config_path.is_some();

                let mod_type = if parsed.content_pack_for.is_some() {
                    "content_pack".to_string()
                } else if parsed.entry_dll.is_some() {
                    let uid_lower = parsed.unique_id.to_ascii_lowercase();
                    if KNOWN_FRAMEWORKS
                        .iter()
                        .any(|fw| fw.eq_ignore_ascii_case(&uid_lower))
                    {
                        "framework".to_string()
                    } else {
                        "csharp".to_string()
                    }
                } else {
                    "unknown".to_string()
                };

                mods.push(ModInfo {
                    unique_id: parsed.unique_id,
                    name: parsed.name,
                    author: parsed.author,
                    version: parsed.version,
                    description: parsed.description,
                    minimum_api_version: parsed.minimum_api_version,
                    entry_dll: parsed.entry_dll,
                    content_pack_for: parsed.content_pack_for,
                    dependencies: parsed.dependencies,
                    update_keys: parsed.update_keys,
                    folder_path: normalize_display_path(mod_dir).to_string_lossy().to_string(),
                    relative_path: rel.to_string_lossy().replace('\\', "/"),
                    group_name,
                    enabled,
                    has_config,
                    config_path: config_path.map(|p| normalize_display_path(&p).to_string_lossy().to_string()),
                    mod_type,
                    issues: Vec::new(),
                });
            }
            Err(err) => {
                parse_errors.push(format!("{}: {}", rel.display(), err));
            }
        }
    }

    // Upgrade C# mods that other mods depend on into "framework"
    let mut depended_ids: HashSet<String> = HashSet::new();
    for m in &mods {
        if let Some(cp) = &m.content_pack_for {
            depended_ids.insert(cp.unique_id.to_ascii_lowercase());
        }
        for dep in &m.dependencies {
            depended_ids.insert(dep.unique_id.to_ascii_lowercase());
        }
    }
    for m in &mut mods {
        if m.mod_type == "csharp" && depended_ids.contains(&m.unique_id.to_ascii_lowercase()) {
            m.mod_type = "framework".to_string();
        }
    }

    analyze_health(&mut mods, smapi_version);

    mods.sort_by(|a, b| {
        a.name
            .to_ascii_lowercase()
            .cmp(&b.name.to_ascii_lowercase())
    });

    let total_count = mods.len();
    let enabled_count = mods.iter().filter(|m| m.enabled).count();
    let issue_count = mods.iter().filter(|m| !m.issues.is_empty()).count();

    ModScanResult {
        mods,
        total_count,
        enabled_count,
        issue_count,
        parse_errors,
    }
}

fn find_config_file(mod_dir: &Path) -> Option<PathBuf> {
    let entries = fs::read_dir(mod_dir).ok()?;
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if name.eq_ignore_ascii_case("config.json") && entry.path().is_file() {
            return Some(entry.path());
        }
    }
    None
}

fn analyze_health(mods: &mut [ModInfo], smapi_version: Option<&str>) {
    // Build index: lowercase unique_id -> list of (enabled, version, display_name)
    let mut index: HashMap<String, Vec<(bool, String, String)>> = HashMap::new();
    for m in mods.iter() {
        index
            .entry(m.unique_id.to_ascii_lowercase())
            .or_default()
            .push((m.enabled, m.version.clone(), m.name.clone()));
    }

    let parsed_smapi = smapi_version.and_then(SmapiVersion::parse);

    for m in mods.iter_mut() {
        if !m.enabled {
            continue;
        }

        let uid_lower = m.unique_id.to_ascii_lowercase();

        // 1. Duplicate UniqueID among enabled mods
        if let Some(entries) = index.get(&uid_lower) {
            let enabled_matches = entries.iter().filter(|(en, _, _)| *en).count();
            if enabled_matches > 1 {
                m.issues.push(ModIssue {
                    severity: "error".to_string(),
                    code: "duplicate_id".to_string(),
                    message: format!(
                        "检测到 {} 个重复启用的 UniqueID ({})，SMAPI 会跳过加载",
                        enabled_matches, m.unique_id
                    ),
                    related_unique_id: Some(m.unique_id.clone()),
                });
            }
        }

        // 2. Minimum SMAPI version check
        if let (Some(min_api), Some(cur_smapi)) = (&m.minimum_api_version, &parsed_smapi) {
            if let Some(req_ver) = SmapiVersion::parse(min_api) {
                if cur_smapi.is_older_than(&req_ver) {
                    m.issues.push(ModIssue {
                        severity: "error".to_string(),
                        code: "smapi_outdated".to_string(),
                        message: format!(
                            "需要 SMAPI {} 或更高版本（当前为 {}）",
                            min_api,
                            smapi_version.unwrap_or("未知")
                        ),
                        related_unique_id: None,
                    });
                }
            }
        }

        // 3. ContentPackFor framework check
        if let Some(cp) = m.content_pack_for.clone() {
            check_dependency_entry(
                &mut m.issues,
                &index,
                &cp.unique_id,
                cp.minimum_version.as_deref(),
                true,
                true,
            );
        }

        // 4. Dependencies check
        let deps = m.dependencies.clone();
        for dep in deps {
            check_dependency_entry(
                &mut m.issues,
                &index,
                &dep.unique_id,
                dep.minimum_version.as_deref(),
                dep.is_required,
                false,
            );
        }
    }
}

fn check_dependency_entry(
    issues: &mut Vec<ModIssue>,
    index: &HashMap<String, Vec<(bool, String, String)>>,
    dep_id: &str,
    min_ver: Option<&str>,
    is_required: bool,
    is_content_pack_target: bool,
) {
    let key = dep_id.to_ascii_lowercase();
    let label = if is_content_pack_target {
        "内容包框架"
    } else {
        "前置 Mod"
    };

    match index.get(&key) {
        None => {
            if is_required {
                issues.push(ModIssue {
                    severity: "error".to_string(),
                    code: if is_content_pack_target {
                        "missing_framework".to_string()
                    } else {
                        "missing_dependency".to_string()
                    },
                    message: format!("缺少必需{}: {}", label, dep_id),
                    related_unique_id: Some(dep_id.to_string()),
                });
            }
        }
        Some(matches) => {
            let enabled_matches: Vec<&(bool, String, String)> =
                matches.iter().filter(|(en, _, _)| *en).collect();

            if enabled_matches.is_empty() {
                if is_required {
                    let display_name = matches
                        .first()
                        .map(|(_, _, n)| n.as_str())
                        .unwrap_or(dep_id);
                    issues.push(ModIssue {
                        severity: "error".to_string(),
                        code: "disabled_dependency".to_string(),
                        message: format!("所需{}「{}」已安装但未启用", label, display_name),
                        related_unique_id: Some(dep_id.to_string()),
                    });
                }
            } else if let Some(min_v_str) = min_ver {
                if let Some(min_v) = SmapiVersion::parse(min_v_str) {
                    let satisfied = enabled_matches.iter().any(|(_, ver, _)| {
                        SmapiVersion::parse(ver)
                            .map(|v| !v.is_older_than(&min_v))
                            .unwrap_or(true)
                    });
                    if !satisfied {
                        let current = &enabled_matches[0].1;
                        let display_name = &enabled_matches[0].2;
                        issues.push(ModIssue {
                            severity: if is_required {
                                "error".to_string()
                            } else {
                                "warning".to_string()
                            },
                            code: "outdated_dependency".to_string(),
                            message: format!(
                                "{}「{}」版本过低：需要 {}，当前 {}",
                                label, display_name, min_v_str, current
                            ),
                            related_unique_id: Some(dep_id.to_string()),
                        });
                    }
                }
            }
        }
    }
}

/// Toggles a mod folder on or off by removing or adding SMAPI's leading `.` prefix.
/// If enabling a mod inside a disabled parent pack folder, also un-dots the parent folder
/// while keeping sibling mods in their original state.
pub fn toggle_mod(folder_path: &Path, mods_root: &Path, enable: bool) -> Result<String, String> {
    if !folder_path.exists() {
        return Err(format!("找不到 Mod 目录: {}", folder_path.display()));
    }

    let (canon_target, canon_root) = ensure_inside_root(folder_path, mods_root)?;

    if enable {
        // Walk from canon_root down to canon_target; strip leading '.' from any dotted segment along the path
        let rel = canon_target
            .strip_prefix(&canon_root)
            .map_err(|_| "无法解析相对路径".to_string())?;
        let mut current = canon_root;
        for comp in rel.components() {
            if let Component::Normal(os) = comp {
                let seg = os.to_string_lossy().to_string();
                let cur_step = current.join(&seg);
                if seg.starts_with('.') {
                    let clean_seg = seg.trim_start_matches('.').to_string();
                    if clean_seg.is_empty() {
                        return Err("无效的目录名称".to_string());
                    }
                    let target = current.join(&clean_seg);
                    if target.exists() {
                        return Err(format!(
                            "目标目录已存在同名文件夹: {}",
                            target.display()
                        ));
                    }
                    fs::rename(&cur_step, &target)
                        .map_err(|e| format!("启用 Mod 失败: {}", e))?;
                    current = target;
                } else {
                    current = cur_step;
                }
            }
        }
        Ok(normalize_display_path(&current).to_string_lossy().to_string())
    } else {
        let parent = canon_target
            .parent()
            .ok_or_else(|| "无法获取上级目录".to_string())?;
        let name = canon_target
            .file_name()
            .ok_or_else(|| "无法获取目录名".to_string())?
            .to_string_lossy()
            .to_string();
        if name.starts_with('.') {
            return Ok(normalize_display_path(&canon_target).to_string_lossy().to_string());
        }
        let target = parent.join(format!(".{}", name));
        if target.exists() {
            return Err(format!("禁用失败，目录已存在: {}", target.display()));
        }
        fs::rename(&canon_target, &target).map_err(|e| format!("禁用 Mod 失败: {}", e))?;
        Ok(normalize_display_path(&target).to_string_lossy().to_string())
    }
}

/// Normalizes a mod's relative path by stripping leading `.` from every path segment
/// so we can reliably locate a mod even if an earlier toggle un-dotted a shared parent group folder.
pub fn canonical_mod_rel_key(relative_path: &str) -> String {
    relative_path
        .replace('\\', "/")
        .split('/')
        .filter(|s| !s.is_empty())
        .map(|s| s.trim_start_matches('.').to_ascii_lowercase())
        .collect::<Vec<_>>()
        .join("/")
}

/// Batch toggles multiple mods safely (identified by their relative paths at call time).
/// Re-resolves each mod's current path on disk after each rename so nested group folders
/// (e.g. `.SVE/SubModA`, `.SVE/SubModB`) never suffer stale-path errors.
pub fn batch_toggle_mods(
    mods_root: &Path,
    relative_paths: &[String],
    enable: bool,
) -> BatchToggleResult {
    let target_keys: HashSet<String> = relative_paths
        .iter()
        .map(|p| canonical_mod_rel_key(p))
        .filter(|k| !k.is_empty())
        .collect();

    if target_keys.is_empty() {
        return BatchToggleResult {
            changed_count: 0,
            skipped_count: 0,
            errors: Vec::new(),
        };
    }

    let mut ordered_keys: Vec<String> = target_keys.into_iter().collect();
    // Enable shallowest first; disable deepest first for clean parent/child ordering
    ordered_keys.sort_by(|a, b| {
        let da = a.matches('/').count();
        let db = b.matches('/').count();
        if enable {
            da.cmp(&db).then_with(|| a.cmp(b))
        } else {
            db.cmp(&da).then_with(|| a.cmp(b))
        }
    });

    let mut changed_count = 0usize;
    let mut skipped_count = 0usize;
    let mut errors = Vec::new();

    for key in ordered_keys {
        let scanned = scan_mods(mods_root, None);
        let found = scanned
            .mods
            .into_iter()
            .find(|m| canonical_mod_rel_key(&m.relative_path) == key);

        let Some(mod_info) = found else {
            errors.push(format!("未找到目标 Mod 目录: {}", key));
            continue;
        };

        if mod_info.enabled == enable {
            skipped_count += 1;
            continue;
        }

        match toggle_mod(&PathBuf::from(&mod_info.folder_path), mods_root, enable) {
            Ok(_) => changed_count += 1,
            Err(e) => errors.push(format!("{}: {}", mod_info.name, e)),
        }
    }

    BatchToggleResult {
        changed_count,
        skipped_count,
        errors,
    }
}

pub fn delete_mod(folder_path: &Path, mods_root: &Path) -> Result<(), String> {
    if !folder_path.exists() {
        return Err(format!("找不到 Mod 目录: {}", folder_path.display()));
    }
    let (canon_target, canon_root) = ensure_inside_root(folder_path, mods_root)?;

    let parent = canon_target.parent().map(|p| p.to_path_buf());
    fs::remove_dir_all(&canon_target).map_err(|e| format!("删除 Mod 失败: {}", e))?;

    // Clean up now-empty group container folder if strictly inside mods_root
    if let Some(p) = parent {
        if p != canon_root && p.starts_with(&canon_root) {
            if let Ok(mut rd) = fs::read_dir(&p) {
                if rd.next().is_none() {
                    let _ = fs::remove_dir(&p);
                }
            }
        }
    }
    Ok(())
}

pub fn read_mod_config(config_path: &Path) -> Result<Value, String> {
    let raw = fs::read_to_string(config_path)
        .map_err(|e| format!("无法读取配置文件: {}", e))?;
    let cleaned = raw.trim_start_matches('\u{feff}').trim();
    json5::from_str::<Value>(cleaned)
        .or_else(|_| serde_json::from_str::<Value>(cleaned))
        .map_err(|e| format!("解析 config.json 失败: {}", e))
}

pub fn write_mod_config(config_path: &Path, value: Value) -> Result<(), String> {
    let pretty = serde_json::to_string_pretty(&value)
        .map_err(|e| format!("序列化 config.json 失败: {}", e))?;
    fs::write(config_path, pretty).map_err(|e| format!("保存 config.json 失败: {}", e))
}

fn ensure_inside_root(target: &Path, root: &Path) -> Result<(PathBuf, PathBuf), String> {
    let canon_root = root
        .canonicalize()
        .map_err(|e| format!("无法定位 Mods 根目录: {}", e))?;
    let canon_target = target
        .canonicalize()
        .map_err(|e| format!("无法定位目标目录: {}", e))?;
    if canon_target == canon_root || !canon_target.starts_with(&canon_root) {
        return Err("安全拦截：目标路径不在当前 Mods 目录内".to_string());
    }
    Ok((canon_target, canon_root))
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn scans_mods_and_detects_missing_and_disabled_deps() {
        let dir = tempdir().unwrap();
        let mods_root = dir.path();

        // Disabled framework: ContentPatcher
        let cp_dir = mods_root.join(".ContentPatcher");
        fs::create_dir_all(&cp_dir).unwrap();
        fs::write(
            cp_dir.join("manifest.json"),
            r#"{
                "Name": "Content Patcher",
                "Author": "Pathoschild",
                "Version": "2.4.0",
                "UniqueID": "Pathoschild.ContentPatcher",
                "EntryDll": "ContentPatcher.dll"
            }"#,
        )
        .unwrap();

        // Enabled content pack depending on disabled ContentPatcher and missing SpaceCore
        let pack_dir = mods_root.join("CuteBarn");
        fs::create_dir_all(&pack_dir).unwrap();
        fs::write(
            pack_dir.join("manifest.json"),
            r#"{
                "Name": "Cute Barn",
                "Author": "Farmer",
                "Version": "1.0.0",
                "UniqueID": "Farmer.CuteBarn",
                "ContentPackFor": { "UniqueID": "Pathoschild.ContentPatcher" },
                "Dependencies": [
                    { "UniqueID": "spacechase0.SpaceCore", "IsRequired": true }
                ]
            }"#,
        )
        .unwrap();

        let res = scan_mods(mods_root, Some("4.1.10"));
        assert_eq!(res.total_count, 2);
        assert_eq!(res.enabled_count, 1);
        assert_eq!(res.issue_count, 1);

        let barn = res.mods.iter().find(|m| m.unique_id == "Farmer.CuteBarn").unwrap();
        assert_eq!(barn.issues.len(), 2);
        assert!(barn.issues.iter().any(|i| i.code == "disabled_dependency"));
        assert!(barn.issues.iter().any(|i| i.code == "missing_dependency"));

        // Enable ContentPatcher and verify disabled_dependency disappears
        let new_cp = toggle_mod(&cp_dir, mods_root, true).unwrap();
        assert!(Path::new(&new_cp).ends_with("ContentPatcher"));

        let res2 = scan_mods(mods_root, Some("4.1.10"));
        assert_eq!(res2.enabled_count, 2);
        let barn2 = res2.mods.iter().find(|m| m.unique_id == "Farmer.CuteBarn").unwrap();
        assert_eq!(barn2.issues.len(), 1);
        assert_eq!(barn2.issues[0].code, "missing_dependency");
    }

    #[test]
    fn batch_toggles_nested_pack_mods_without_stale_paths() {
        let dir = tempdir().unwrap();
        let mods_root = dir.path();

        // Nested disabled pack with two sub-mods
        let sub_a = mods_root.join(".BigPack").join("SubA");
        let sub_b = mods_root.join(".BigPack").join("SubB");
        fs::create_dir_all(&sub_a).unwrap();
        fs::create_dir_all(&sub_b).unwrap();
        fs::write(
            sub_a.join("manifest.json"),
            r#"{"Name":"Sub A","Author":"Dev","Version":"1.0.0","UniqueID":"Dev.SubA","EntryDll":"A.dll"}"#,
        )
        .unwrap();
        fs::write(
            sub_b.join("manifest.json"),
            r#"{"Name":"Sub B","Author":"Dev","Version":"1.0.0","UniqueID":"Dev.SubB","EntryDll":"B.dll"}"#,
        )
        .unwrap();

        let initial = scan_mods(mods_root, None);
        assert_eq!(initial.total_count, 2);
        assert_eq!(initial.enabled_count, 0);

        let rels: Vec<String> = initial.mods.iter().map(|m| m.relative_path.clone()).collect();
        let enable_res = batch_toggle_mods(mods_root, &rels, true);
        assert!(enable_res.errors.is_empty());
        assert_eq!(enable_res.changed_count + enable_res.skipped_count, 2);

        let after_enable = scan_mods(mods_root, None);
        assert_eq!(after_enable.enabled_count, 2);

        let rels2: Vec<String> = after_enable
            .mods
            .iter()
            .map(|m| m.relative_path.clone())
            .collect();
        let disable_res = batch_toggle_mods(mods_root, &rels2, false);
        assert!(disable_res.errors.is_empty());
        assert_eq!(disable_res.changed_count, 2);

        let after_disable = scan_mods(mods_root, None);
        assert_eq!(after_disable.enabled_count, 0);
    }
}
