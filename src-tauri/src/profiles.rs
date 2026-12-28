use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use crate::discovery::{find_smapi_executable, normalize_display_path};
use crate::models::{AppSettings, ModProfile};

pub fn settings_file_path() -> PathBuf {
    dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("DewShed")
        .join("settings.json")
}

pub fn load_settings() -> AppSettings {
    let path = settings_file_path();
    let mut settings = fs::read_to_string(&path)
        .ok()
        .and_then(|raw| serde_json::from_str::<AppSettings>(&raw).ok())
        .unwrap_or_default();

    // Ensure default profile always exists
    if !settings.profiles.iter().any(|p| p.id == "default") {
        settings.profiles.insert(
            0,
            ModProfile {
                id: "default".to_string(),
                name: "默认农场 (Mods)".to_string(),
                folder_name: "Mods".to_string(),
                icon: "shed".to_string(),
                description: "星露谷游戏默认的 Mods 目录，开箱即用".to_string(),
                is_default: true,
            },
        );
    }

    if !settings
        .profiles
        .iter()
        .any(|p| p.id == settings.active_profile_id)
    {
        settings.active_profile_id = "default".to_string();
    }

    settings
}

pub fn save_settings(settings: &AppSettings) -> Result<(), String> {
    let path = settings_file_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("无法创建配置目录: {}", e))?;
    }
    let json = serde_json::to_string_pretty(settings)
        .map_err(|e| format!("序列化设置失败: {}", e))?;
    fs::write(&path, json).map_err(|e| format!("保存设置失败: {}", e))
}

pub fn active_profile(settings: &AppSettings) -> ModProfile {
    settings
        .profiles
        .iter()
        .find(|p| p.id == settings.active_profile_id)
        .cloned()
        .unwrap_or_else(|| settings.profiles[0].clone())
}

pub fn create_profile(
    settings: &mut AppSettings,
    name: String,
    description: String,
    icon: String,
    game_path: Option<&Path>,
) -> Result<ModProfile, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err("方案名称不能为空".to_string());
    }

    let slug = slugify_profile_name(trimmed);
    let mut id = slug.clone();
    let mut folder_name = format!("Mods-{}", slug);
    let mut suffix = 2;
    while settings
        .profiles
        .iter()
        .any(|p| p.id == id || p.folder_name.eq_ignore_ascii_case(&folder_name))
    {
        id = format!("{}-{}", slug, suffix);
        folder_name = format!("Mods-{}-{}", slug, suffix);
        suffix += 1;
    }

    if let Some(gp) = game_path {
        let dir = gp.join(&folder_name);
        fs::create_dir_all(&dir).map_err(|e| format!("无法创建方案目录: {}", e))?;
    }

    let profile = ModProfile {
        id,
        name: trimmed.to_string(),
        folder_name,
        icon: if icon.trim().is_empty() {
            "parsnip".to_string()
        } else {
            icon
        },
        description: description.trim().to_string(),
        is_default: false,
    };

    settings.profiles.push(profile.clone());
    save_settings(settings)?;
    Ok(profile)
}

pub fn delete_profile(
    settings: &mut AppSettings,
    profile_id: &str,
    delete_files: bool,
    game_path: Option<&Path>,
) -> Result<(), String> {
    if profile_id == "default" {
        return Err("默认 Mods 方案不可删除".to_string());
    }

    let idx = settings
        .profiles
        .iter()
        .position(|p| p.id == profile_id)
        .ok_or_else(|| "找不到指定的方案".to_string())?;

    let removed = settings.profiles.remove(idx);
    if settings.active_profile_id == profile_id {
        settings.active_profile_id = "default".to_string();
    }

    if delete_files {
        if let Some(gp) = game_path {
            let folder = gp.join(&removed.folder_name);
            if folder.exists() && removed.folder_name != "Mods" {
                let _ = fs::remove_dir_all(&folder);
            }
        }
    }

    save_settings(settings)
}

/// Launches Stardew Valley via SMAPI across Windows, macOS, and Linux,
/// passing `--mods-path` when using a custom profile.
pub fn launch_smapi(game_dir: &Path, profile_folder_name: &str) -> Result<String, String> {
    let smapi_exe = find_smapi_executable(game_dir)
        .ok_or_else(|| "未检测到 SMAPI，请先安装 SMAPI 再启动游戏".to_string())?;

    let mods_dir = game_dir.join(profile_folder_name);
    fs::create_dir_all(&mods_dir).map_err(|e| format!("无法准备 Mod 目录: {}", e))?;

    let use_custom_path = !profile_folder_name.eq_ignore_ascii_case("Mods");

    let mut cmd = Command::new(&smapi_exe);
    cmd.current_dir(game_dir);
    if use_custom_path {
        cmd.arg("--mods-path").arg(&mods_dir);
    }

    cmd.spawn()
        .map_err(|e| format!("启动 SMAPI 失败: {}", e))?;

    Ok(format!(
        "已通过 SMAPI 启动星露谷（方案目录: {}）",
        profile_folder_name
    ))
}

/// Opens a folder or file in the native OS file manager:
/// - Windows: native Win32 ShellExecuteW via `open` crate (never breaks on `/`, spaces, or `,`)
/// - macOS: `open`
/// - Linux: `xdg-open`
pub fn open_in_file_manager(path: &Path) -> Result<(), String> {
    let clean = normalize_display_path(path);
    if !clean.exists() {
        return Err(format!("路径不存在: {}", clean.display()));
    }

    open::that_detached(&clean).map_err(|e| format!("无法打开文件夹 ({}): {}", clean.display(), e))?;
    Ok(())
}

fn slugify_profile_name(name: &str) -> String {
    let ascii: String = name
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() {
                c.to_ascii_lowercase()
            } else if c == ' ' || c == '-' || c == '_' {
                '-'
            } else {
                // Keep simple safe hash fallback for CJK-only names
                '\0'
            }
        })
        .filter(|&c| c != '\0')
        .collect();

    let collapsed = ascii
        .split('-')
        .filter(|s| !s.is_empty())
        .collect::<Vec<_>>()
        .join("-");

    if collapsed.is_empty() {
        // Deterministic short hex suffix for non-ASCII names (e.g., "原版美化档")
        let mut hash: u32 = 2166136261;
        for b in name.as_bytes() {
            hash ^= *b as u32;
            hash = hash.wrapping_mul(16777619);
        }
        format!("profile-{:06x}", hash & 0x00ff_ffff)
    } else {
        collapsed
    }
}
