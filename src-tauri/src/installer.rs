use std::collections::HashMap;
use std::fs::{self, File};
use std::io;
use std::path::{Component, Path, PathBuf};
use std::process::Command;

use tempfile::tempdir;
use walkdir::WalkDir;
use zip::ZipArchive;

use crate::manifest::{parse_manifest_file, ParsedManifest};
use crate::models::{InstallSummary, InstalledModEntry};
use crate::mods::scan_mods;

struct DiscoveredMod {
    dir: PathBuf,
    manifest: ParsedManifest,
}

/// Installs one or more archives (`.zip`, `.7z`, `.rar`) or raw folders into `mods_root`.
/// Features:
/// - Automatically unwraps nested wrapper folders to find `manifest.json`
/// - Preserves multi-mod bundles cleanly under one pack folder
/// - Automatically preserves existing `config.json` when updating an already-installed `UniqueID`
pub fn install_from_paths(paths: &[String], mods_root: &Path) -> InstallSummary {
    let mut summary = InstallSummary {
        installed: Vec::new(),
        warnings: Vec::new(),
        errors: Vec::new(),
    };

    if let Err(e) = fs::create_dir_all(mods_root) {
        summary
            .errors
            .push(format!("无法创建 Mods 目录 {}: {}", mods_root.display(), e));
        return summary;
    }

    // Index currently installed mods by lowercase UniqueID -> folder path
    let mut existing_by_id: HashMap<String, PathBuf> = scan_mods(mods_root, None)
        .mods
        .into_iter()
        .map(|m| (m.unique_id.to_ascii_lowercase(), PathBuf::from(m.folder_path)))
        .collect();

    for raw_path in paths {
        let src_path = PathBuf::from(raw_path);
        if !src_path.exists() {
            summary
                .errors
                .push(format!("找不到文件或文件夹: {}", raw_path));
            continue;
        }

        if src_path.is_dir() {
            let label = src_path
                .file_name()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_else(|| "ModPack".to_string());
            install_extracted_root(
                &src_path,
                &label,
                mods_root,
                &mut existing_by_id,
                &mut summary,
            );
            continue;
        }

        let ext = src_path
            .extension()
            .map(|e| e.to_string_lossy().to_ascii_lowercase())
            .unwrap_or_default();

        let tmp = match tempdir() {
            Ok(t) => t,
            Err(e) => {
                summary.errors.push(format!("无法创建临时解压目录: {}", e));
                continue;
            }
        };

        let extract_result = match ext.as_str() {
            "zip" => extract_zip(&src_path, tmp.path()),
            "7z" => extract_7z(&src_path, tmp.path()),
            "rar" => extract_rar_fallback(&src_path, tmp.path()),
            _ => Err(format!(
                "暂不支持 .{} 格式，请拖入 .zip / .7z 压缩包或解压后的文件夹",
                ext
            )),
        };

        if let Err(err) = extract_result {
            summary
                .errors
                .push(format!("{}: {}", display_filename(&src_path), err));
            continue;
        }

        let archive_stem = src_path
            .file_stem()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_else(|| "ModPack".to_string());

        install_extracted_root(
            tmp.path(),
            &archive_stem,
            mods_root,
            &mut existing_by_id,
            &mut summary,
        );
    }

    summary
}

fn install_extracted_root(
    extract_root: &Path,
    pack_fallback_name: &str,
    mods_root: &Path,
    existing_by_id: &mut HashMap<String, PathBuf>,
    summary: &mut InstallSummary,
) {
    let discovered = find_mod_folders(extract_root);
    if discovered.is_empty() {
        summary.errors.push(format!(
            "在「{}」中未找到任何有效的 manifest.json，可能不是标准的 SMAPI Mod",
            pack_fallback_name
        ));
        return;
    }

    if discovered.len() == 1 {
        let item = &discovered[0];
        let folder_name = item
            .dir
            .file_name()
            .map(|s| sanitize_folder_name(&s.to_string_lossy()))
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| sanitize_folder_name(&item.manifest.name));

        let default_dest = mods_root.join(folder_name);
        install_single_mod(item, &default_dest, existing_by_id, summary);
    } else {
        // Multi-mod bundle (e.g., Stardew Valley Expanded): keep clean grouping under pack folder
        let lca = find_lowest_common_ancestor(&discovered);
        let group_name = lca
            .as_ref()
            .filter(|p| p.as_path() != extract_root)
            .and_then(|p| p.file_name())
            .map(|s| sanitize_folder_name(&s.to_string_lossy()))
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| sanitize_folder_name(pack_fallback_name));

        let group_dest = mods_root.join(&group_name);
        for item in &discovered {
            let sub_name = item
                .dir
                .file_name()
                .map(|s| sanitize_folder_name(&s.to_string_lossy()))
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| sanitize_folder_name(&item.manifest.name));
            let default_dest = group_dest.join(sub_name);
            install_single_mod(item, &default_dest, existing_by_id, summary);
        }
    }
}

fn install_single_mod(
    item: &DiscoveredMod,
    default_dest: &Path,
    existing_by_id: &mut HashMap<String, PathBuf>,
    summary: &mut InstallSummary,
) {
    let uid_key = item.manifest.unique_id.to_ascii_lowercase();
    let mut updated_existing = false;
    let mut preserved_config_bytes: Option<(String, Vec<u8>)> = None;

    // If an existing mod with the same UniqueID exists, update in-place and preserve its config.json!
    let target_dest = if let Some(old_dir) = existing_by_id.get(&uid_key).cloned() {
        updated_existing = true;
        if let Some((cfg_name, bytes)) = read_existing_config(&old_dir) {
            preserved_config_bytes = Some((cfg_name, bytes));
        }
        if old_dir.exists() {
            if let Err(e) = fs::remove_dir_all(&old_dir) {
                summary.errors.push(format!(
                    "更新「{}」时无法清理旧目录: {}",
                    item.manifest.name, e
                ));
                return;
            }
        }
        old_dir
    } else if default_dest.exists() {
        // Folder name collision with a different mod: suffix uniquely
        unique_non_colliding_path(default_dest)
    } else {
        default_dest.to_path_buf()
    };

    if let Err(e) = copy_dir_recursive(&item.dir, &target_dest) {
        summary.errors.push(format!(
            "复制「{}」到 Mods 目录失败: {}",
            item.manifest.name, e
        ));
        return;
    }

    let mut preserved_config = false;
    if let Some((cfg_name, bytes)) = preserved_config_bytes {
        if fs::write(target_dest.join(cfg_name), bytes).is_ok() {
            preserved_config = true;
        } else {
            summary.warnings.push(format!(
                "「{}」已更新，但恢复旧 config.json 时写入失败",
                item.manifest.name
            ));
        }
    }

    existing_by_id.insert(uid_key, target_dest.clone());

    summary.installed.push(InstalledModEntry {
        name: item.manifest.name.clone(),
        unique_id: item.manifest.unique_id.clone(),
        version: item.manifest.version.clone(),
        target_path: target_dest.to_string_lossy().to_string(),
        updated_existing,
        preserved_config,
    });
}

fn read_existing_config(mod_dir: &Path) -> Option<(String, Vec<u8>)> {
    let entries = fs::read_dir(mod_dir).ok()?;
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if name.eq_ignore_ascii_case("config.json") && entry.path().is_file() {
            let bytes = fs::read(entry.path()).ok()?;
            return Some((name, bytes));
        }
    }
    None
}

fn find_mod_folders(root: &Path) -> Vec<DiscoveredMod> {
    let mut results = Vec::new();
    for entry in WalkDir::new(root)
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
        if !entry
            .file_name()
            .to_string_lossy()
            .eq_ignore_ascii_case("manifest.json")
        {
            continue;
        }
        let mod_dir = match entry.path().parent() {
            Some(p) => p.to_path_buf(),
            None => continue,
        };
        if let Ok(manifest) = parse_manifest_file(entry.path()) {
            results.push(DiscoveredMod {
                dir: mod_dir,
                manifest,
            });
        }
    }
    results
}

fn find_lowest_common_ancestor(items: &[DiscoveredMod]) -> Option<PathBuf> {
    let first = items.first()?.dir.parent()?;
    let mut ancestor = first.to_path_buf();
    for item in items.iter().skip(1) {
        while !item.dir.starts_with(&ancestor) {
            ancestor = ancestor.parent()?.to_path_buf();
        }
    }
    Some(ancestor)
}

fn extract_zip(archive_path: &Path, dest: &Path) -> Result<(), String> {
    let file = File::open(archive_path).map_err(|e| format!("无法打开压缩包: {}", e))?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("无效的 ZIP 压缩包: {}", e))?;

    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| format!("读取 ZIP 条目失败: {}", e))?;
        let Some(rel_path) = entry.enclosed_name().map(|p| p.to_path_buf()) else {
            // Skip unsafe zip-slip entries
            continue;
        };
        let out_path = dest.join(rel_path);

        if entry.is_dir() {
            fs::create_dir_all(&out_path).map_err(|e| format!("创建目录失败: {}", e))?;
        } else {
            if let Some(parent) = out_path.parent() {
                fs::create_dir_all(parent).map_err(|e| format!("创建父目录失败: {}", e))?;
            }
            let mut outfile =
                File::create(&out_path).map_err(|e| format!("创建解压文件失败: {}", e))?;
            io::copy(&mut entry, &mut outfile).map_err(|e| format!("写入解压文件失败: {}", e))?;
        }
    }
    Ok(())
}

fn extract_7z(archive_path: &Path, dest: &Path) -> Result<(), String> {
    sevenz_rust::decompress_file(archive_path, dest)
        .map_err(|e| format!("解压 .7z 压缩包失败: {}", e))
}

fn extract_rar_fallback(archive_path: &Path, dest: &Path) -> Result<(), String> {
    // Try system tools: bsdtar (Windows 11 / macOS / Linux), 7z, unrar
    let candidates: Vec<(&str, Vec<String>)> = vec![
        (
            "tar",
            vec![
                "-xf".into(),
                archive_path.to_string_lossy().into(),
                "-C".into(),
                dest.to_string_lossy().into(),
            ],
        ),
        (
            "7z",
            vec![
                "x".into(),
                "-y".into(),
                format!("-o{}", dest.to_string_lossy()),
                archive_path.to_string_lossy().into(),
            ],
        ),
        (
            "unrar",
            vec![
                "x".into(),
                "-y".into(),
                archive_path.to_string_lossy().into(),
                dest.to_string_lossy().into(),
            ],
        ),
    ];

    for (bin, args) in candidates {
        if let Ok(status) = Command::new(bin).args(&args).status() {
            if status.success() {
                return Ok(());
            }
        }
    }

    Err(
        "当前系统未找到 RAR 解压命令行工具，请先手动解压 .rar 后直接拖入文件夹，或使用 .zip/.7z 格式"
            .to_string(),
    )
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> io::Result<()> {
    fs::create_dir_all(dst)?;
    for entry in WalkDir::new(src).follow_links(false) {
        let entry = entry?;
        let rel = entry
            .path()
            .strip_prefix(src)
            .map_err(|e| io::Error::new(io::ErrorKind::Other, e))?;
        if rel.as_os_str().is_empty() {
            continue;
        }
        // Guard against any non-normal path component
        if rel
            .components()
            .any(|c| matches!(c, Component::ParentDir | Component::RootDir | Component::Prefix(_)))
        {
            continue;
        }
        let target = dst.join(rel);
        if entry.file_type().is_dir() {
            fs::create_dir_all(&target)?;
        } else if entry.file_type().is_file() {
            if let Some(p) = target.parent() {
                fs::create_dir_all(p)?;
            }
            fs::copy(entry.path(), &target)?;
        }
    }
    Ok(())
}

fn sanitize_folder_name(raw: &str) -> String {
    let cleaned: String = raw
        .trim()
        .trim_start_matches('.')
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            _ => c,
        })
        .collect();
    cleaned.trim().to_string()
}

fn unique_non_colliding_path(base: &Path) -> PathBuf {
    let parent = base.parent().unwrap_or_else(|| Path::new("."));
    let stem = base
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "Mod".to_string());
    for i in 2..1000 {
        let cand = parent.join(format!("{}_{}", stem, i));
        if !cand.exists() {
            return cand;
        }
    }
    base.to_path_buf()
}

fn display_filename(path: &Path) -> String {
    path.file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| path.to_string_lossy().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use zip::write::SimpleFileOptions;
    use zip::ZipWriter;

    fn make_zip(path: &Path, files: &[(&str, &str)]) {
        let f = File::create(path).unwrap();
        let mut zw = ZipWriter::new(f);
        let opts = SimpleFileOptions::default();
        for (name, content) in files {
            zw.start_file(*name, opts).unwrap();
            zw.write_all(content.as_bytes()).unwrap();
        }
        zw.finish().unwrap();
    }

    #[test]
    fn installs_nested_zip_and_preserves_config_on_update() {
        let work = tempdir().unwrap();
        let mods_root = work.path().join("Mods");

        // v1 archive with extra wrapper directory
        let zip_v1 = work.path().join("TractorMod-v1.zip");
        make_zip(
            &zip_v1,
            &[(
                "WrapperFolder/TractorMod/manifest.json",
                r#"{
                    "Name": "Tractor Mod",
                    "Author": "Pathoschild",
                    "Version": "1.0.0",
                    "UniqueID": "Pathoschild.TractorMod",
                    "EntryDll": "TractorMod.dll"
                }"#,
            )],
        );

        let res1 = install_from_paths(&[zip_v1.to_string_lossy().to_string()], &mods_root);
        assert!(res1.errors.is_empty());
        assert_eq!(res1.installed.len(), 1);
        assert!(!res1.installed[0].updated_existing);

        let installed_dir = PathBuf::from(&res1.installed[0].target_path);
        assert!(installed_dir.ends_with("TractorMod"));

        // User customizes config.json
        let user_cfg = r#"{"TractorSpeed": 99}"#;
        fs::write(installed_dir.join("config.json"), user_cfg).unwrap();

        // v2 update archive
        let zip_v2 = work.path().join("TractorMod-v2.zip");
        make_zip(
            &zip_v2,
            &[(
                "TractorMod/manifest.json",
                r#"{
                    "Name": "Tractor Mod",
                    "Author": "Pathoschild",
                    "Version": "2.0.0",
                    "UniqueID": "Pathoschild.TractorMod",
                    "EntryDll": "TractorMod.dll"
                }"#,
            )],
        );

        let res2 = install_from_paths(&[zip_v2.to_string_lossy().to_string()], &mods_root);
        assert!(res2.errors.is_empty());
        assert_eq!(res2.installed.len(), 1);
        assert!(res2.installed[0].updated_existing);
        assert!(res2.installed[0].preserved_config);
        assert_eq!(res2.installed[0].version, "2.0.0");

        let preserved = fs::read_to_string(installed_dir.join("config.json")).unwrap();
        assert_eq!(preserved, user_cfg);
    }
}
