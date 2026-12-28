mod backups;
mod discovery;
mod installer;
mod logs;
mod manifest;
mod models;
mod mods;
mod perfection;
mod profiles;
mod semver;
mod share;
mod updates;
mod xnb;

use std::path::PathBuf;

use serde_json::Value;

use crate::models::{
    AppSettings, BackupFileInfo, BatchToggleResult, GameEnvironment, InstallSummary,
    LogMaintenanceResult, LogReport, ModProfile, ModScanResult, ModUpdateInfo, ProfileCloneResult,
    ProfileShareList, SaveFolderInfo, SavePerfectionReport, ShareListApplyResult,
    ShareListImportPreview,
};

#[tauri::command]
fn get_settings() -> AppSettings {
    profiles::load_settings()
}

#[tauri::command]
fn save_app_settings(settings: AppSettings) -> Result<AppSettings, String> {
    profiles::save_settings(&settings)?;
    Ok(settings)
}

#[tauri::command]
fn get_environment() -> GameEnvironment {
    let mut settings = profiles::load_settings();
    let profile = profiles::active_profile(&settings);
    let env = discovery::inspect_environment(settings.game_path.as_deref(), &profile.folder_name);

    // Persist auto-discovered or normalized game path (auto-heals old mixed-slash paths)
    if let Some(found) = &env.game_path {
        if settings.game_path.as_deref() != Some(found.as_str()) {
            settings.game_path = Some(found.clone());
            let _ = profiles::save_settings(&settings);
        }
    }
    env
}

#[tauri::command]
fn set_game_path(path: String) -> Result<GameEnvironment, String> {
    let normalized = discovery::normalize_game_dir(&PathBuf::from(&path));
    if !normalized.is_dir() {
        return Err("所选路径不是有效的文件夹".to_string());
    }
    let mut settings = profiles::load_settings();
    settings.game_path = Some(normalized.to_string_lossy().to_string());
    profiles::save_settings(&settings)?;

    let profile = profiles::active_profile(&settings);
    Ok(discovery::inspect_environment(
        settings.game_path.as_deref(),
        &profile.folder_name,
    ))
}

#[tauri::command]
fn scan_active_mods() -> Result<ModScanResult, String> {
    let settings = profiles::load_settings();
    let profile = profiles::active_profile(&settings);
    let env = discovery::inspect_environment(settings.game_path.as_deref(), &profile.folder_name);

    let Some(mods_path) = env.mods_path else {
        return Ok(ModScanResult {
            mods: Vec::new(),
            total_count: 0,
            enabled_count: 0,
            issue_count: 0,
            parse_errors: Vec::new(),
        });
    };

    Ok(mods::scan_mods(
        &PathBuf::from(mods_path),
        env.smapi_version.as_deref(),
    ))
}

#[tauri::command]
fn toggle_mod_enabled(folder_path: String, enable: bool) -> Result<String, String> {
    let settings = profiles::load_settings();
    let profile = profiles::active_profile(&settings);
    let env = discovery::inspect_environment(settings.game_path.as_deref(), &profile.folder_name);
    let mods_root = env
        .mods_path
        .ok_or_else(|| "尚未配置星露谷游戏目录".to_string())?;
    mods::toggle_mod(&PathBuf::from(folder_path), &PathBuf::from(mods_root), enable)
}

#[tauri::command]
fn batch_toggle_mods_enabled(
    relative_paths: Vec<String>,
    enable: bool,
) -> Result<BatchToggleResult, String> {
    let settings = profiles::load_settings();
    let profile = profiles::active_profile(&settings);
    let env = discovery::inspect_environment(settings.game_path.as_deref(), &profile.folder_name);
    let mods_root = env
        .mods_path
        .ok_or_else(|| "尚未配置星露谷游戏目录".to_string())?;
    Ok(mods::batch_toggle_mods(
        &PathBuf::from(mods_root),
        &relative_paths,
        enable,
    ))
}

#[tauri::command]
fn delete_mod_folder(folder_path: String) -> Result<(), String> {
    let settings = profiles::load_settings();
    let profile = profiles::active_profile(&settings);
    let env = discovery::inspect_environment(settings.game_path.as_deref(), &profile.folder_name);
    let mods_root = env
        .mods_path
        .ok_or_else(|| "尚未配置星露谷游戏目录".to_string())?;
    mods::delete_mod(&PathBuf::from(folder_path), &PathBuf::from(mods_root))
}

#[tauri::command]
fn install_mods(paths: Vec<String>) -> Result<InstallSummary, String> {
    let settings = profiles::load_settings();
    let profile = profiles::active_profile(&settings);
    let env = discovery::inspect_environment(settings.game_path.as_deref(), &profile.folder_name);
    let mods_root = env
        .mods_path
        .ok_or_else(|| "请先在「环境与设置」中指定星露谷游戏目录".to_string())?;
    Ok(installer::install_from_paths(
        &paths,
        &PathBuf::from(mods_root),
    ))
}

#[tauri::command]
fn read_mod_config(config_path: String) -> Result<Value, String> {
    mods::read_mod_config(&PathBuf::from(config_path))
}

#[tauri::command]
fn write_mod_config(config_path: String, config: Value) -> Result<(), String> {
    mods::write_mod_config(&PathBuf::from(config_path), config)
}

#[tauri::command]
async fn check_updates() -> Result<Vec<ModUpdateInfo>, String> {
    let settings = profiles::load_settings();
    let profile = profiles::active_profile(&settings);
    let env = discovery::inspect_environment(settings.game_path.as_deref(), &profile.folder_name);
    let mods_root = env
        .mods_path
        .ok_or_else(|| "尚未配置星露谷游戏目录".to_string())?;
    let scanned = mods::scan_mods(&PathBuf::from(mods_root), env.smapi_version.as_deref());
    updates::check_mod_updates(scanned.mods, env.smapi_version).await
}

#[tauri::command]
fn switch_profile(profile_id: String) -> Result<AppSettings, String> {
    let mut settings = profiles::load_settings();
    if !settings.profiles.iter().any(|p| p.id == profile_id) {
        return Err("找不到该预设方案".to_string());
    }
    settings.active_profile_id = profile_id;
    profiles::save_settings(&settings)?;
    Ok(settings)
}

#[tauri::command]
fn create_new_profile(
    name: String,
    description: String,
    icon: String,
) -> Result<ModProfile, String> {
    let mut settings = profiles::load_settings();
    let game_path = settings.game_path.as_deref().map(PathBuf::from);
    profiles::create_profile(&mut settings, name, description, icon, game_path.as_deref())
}

#[tauri::command]
fn clone_existing_profile(
    source_profile_id: String,
    name: String,
    description: String,
    icon: String,
) -> Result<ProfileCloneResult, String> {
    let mut settings = profiles::load_settings();
    let game_path = settings.game_path.as_deref().map(PathBuf::from);
    profiles::clone_profile(
        &mut settings,
        &source_profile_id,
        name,
        description,
        icon,
        game_path.as_deref(),
    )
}

#[tauri::command]
fn build_profile_share_list(
    profile_id: String,
    include_disabled: bool,
) -> Result<ProfileShareList, String> {
    let settings = profiles::load_settings();
    let profile = settings
        .profiles
        .iter()
        .find(|p| p.id == profile_id)
        .cloned()
        .ok_or_else(|| "找不到指定的玩法方案".to_string())?;
    let env = discovery::inspect_environment(settings.game_path.as_deref(), &profile.folder_name);
    let mods_list = env
        .mods_path
        .map(|p| mods::scan_mods(&PathBuf::from(p), env.smapi_version.as_deref()).mods)
        .unwrap_or_default();
    Ok(share::build_share_list(
        &profile,
        &mods_list,
        &settings.mod_meta,
        include_disabled,
        env!("CARGO_PKG_VERSION"),
    ))
}

#[tauri::command]
fn export_profile_share_list_file(
    profile_id: String,
    include_disabled: bool,
    dest_path: String,
) -> Result<ProfileShareList, String> {
    let list = build_profile_share_list(profile_id, include_disabled)?;
    share::export_share_list_to_file(&list, &PathBuf::from(dest_path))?;
    Ok(list)
}

#[tauri::command]
fn preview_share_list_import(
    target_profile_id: String,
    file_path: Option<String>,
    raw_json: Option<String>,
) -> Result<ShareListImportPreview, String> {
    let content = if let Some(fp) = file_path {
        std::fs::read_to_string(&fp).map_err(|e| format!("无法读取分享清单文件: {}", e))?
    } else if let Some(raw) = raw_json {
        raw
    } else {
        return Err("请提供分享清单文件或 JSON 内容".to_string());
    };

    let list = share::parse_share_list_json(&content)?;
    let settings = profiles::load_settings();
    let target_profile = settings
        .profiles
        .iter()
        .find(|p| p.id == target_profile_id)
        .cloned()
        .ok_or_else(|| "找不到目标玩法方案".to_string())?;

    let target_env =
        discovery::inspect_environment(settings.game_path.as_deref(), &target_profile.folder_name);
    let target_mods = target_env
        .mods_path
        .as_deref()
        .map(|p| mods::scan_mods(&PathBuf::from(p), target_env.smapi_version.as_deref()).mods)
        .unwrap_or_default();

    let mut other_profile_mods = Vec::new();
    if let Some(gp) = target_env.game_path.as_deref() {
        let gp_buf = PathBuf::from(gp);
        for p in &settings.profiles {
            if p.id == target_profile.id {
                continue;
            }
            let root = gp_buf.join(&p.folder_name);
            if root.exists() {
                let scanned = mods::scan_mods(&root, None);
                other_profile_mods.push((p.name.clone(), scanned.mods));
            }
        }
    }

    Ok(share::analyze_share_list_import(
        list,
        &target_profile,
        &target_mods,
        &other_profile_mods,
    ))
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
fn apply_share_list_import_to_profile(
    target_profile_id: String,
    list: ProfileShareList,
    copy_from_other_profiles: bool,
    sync_states: bool,
    disable_extras: bool,
    import_meta: bool,
) -> Result<ShareListApplyResult, String> {
    let mut settings = profiles::load_settings();
    let target_profile = settings
        .profiles
        .iter()
        .find(|p| p.id == target_profile_id)
        .cloned()
        .ok_or_else(|| "找不到目标玩法方案".to_string())?;

    let target_env =
        discovery::inspect_environment(settings.game_path.as_deref(), &target_profile.folder_name);
    let target_mods_root = target_env
        .mods_path
        .ok_or_else(|| "请先在「环境与设置」中指定星露谷游戏目录".to_string())?;

    let mut other_roots = Vec::new();
    if let Some(gp) = target_env.game_path.as_deref() {
        let gp_buf = PathBuf::from(gp);
        for p in &settings.profiles {
            if p.id == target_profile.id {
                continue;
            }
            other_roots.push((p.name.clone(), gp_buf.join(&p.folder_name)));
        }
    }

    let result = share::apply_share_list_import(
        &list,
        &PathBuf::from(target_mods_root),
        &other_roots,
        copy_from_other_profiles,
        sync_states,
        disable_extras,
        import_meta,
        &mut settings,
    )?;

    if import_meta {
        profiles::save_settings(&settings)?;
    }

    Ok(result)
}

#[tauri::command]
fn remove_profile(profile_id: String, delete_files: bool) -> Result<AppSettings, String> {
    let mut settings = profiles::load_settings();
    let game_path = settings.game_path.as_deref().map(PathBuf::from);
    profiles::delete_profile(&mut settings, &profile_id, delete_files, game_path.as_deref())?;
    Ok(settings)
}

#[tauri::command]
fn launch_game() -> Result<String, String> {
    let settings = profiles::load_settings();
    let profile = profiles::active_profile(&settings);
    let env = discovery::inspect_environment(settings.game_path.as_deref(), &profile.folder_name);
    let game_path = env
        .game_path
        .ok_or_else(|| "请先设置星露谷游戏安装目录".to_string())?;
    profiles::launch_smapi(&PathBuf::from(game_path), &profile.folder_name)
}

#[tauri::command]
fn open_folder(path: String) -> Result<(), String> {
    let p = discovery::normalize_display_path(&PathBuf::from(&path));
    if !p.exists() {
        std::fs::create_dir_all(&p)
            .map_err(|e| format!("无法创建并打开目录 ({}): {}", p.display(), e))?;
    }
    profiles::open_in_file_manager(&p)
}

#[tauri::command]
fn get_smapi_log() -> LogReport {
    let settings = profiles::load_settings();
    logs::read_smapi_log(&settings)
}

#[tauri::command]
fn clear_smapi_log() -> Result<LogMaintenanceResult, String> {
    logs::clear_smapi_log()
}

#[tauri::command]
fn cleanup_rotated_logs() -> Result<LogMaintenanceResult, String> {
    logs::cleanup_rotated_logs()
}

#[tauri::command]
fn list_save_folders() -> Vec<SaveFolderInfo> {
    let settings = profiles::load_settings();
    let profile = profiles::active_profile(&settings);
    let env = discovery::inspect_environment(settings.game_path.as_deref(), &profile.folder_name);
    let active_mods = env
        .mods_path
        .map(|p| mods::scan_mods(&PathBuf::from(p), env.smapi_version.as_deref()).mods)
        .unwrap_or_default();
    let game_dir = env.game_path.as_deref().map(PathBuf::from);
    backups::list_saves(&active_mods, game_dir.as_deref())
}

#[tauri::command]
fn get_save_perfection(save_path: String) -> Result<SavePerfectionReport, String> {
    perfection::inspect_save_perfection(&PathBuf::from(save_path))
}

#[tauri::command]
fn list_save_backups() -> Vec<BackupFileInfo> {
    let settings = profiles::load_settings();
    let dir = settings
        .backup_dir
        .map(PathBuf::from)
        .unwrap_or_else(backups::default_backup_dir);
    backups::list_backups(&dir)
}

#[tauri::command]
fn create_save_backup(save_path: String) -> Result<BackupFileInfo, String> {
    let settings = profiles::load_settings();
    let dir = settings
        .backup_dir
        .map(PathBuf::from)
        .unwrap_or_else(backups::default_backup_dir);
    backups::create_save_backup(&PathBuf::from(save_path), &dir)
}

#[tauri::command]
fn restore_save_backup(backup_path: String) -> Result<String, String> {
    let saves_root = discovery::default_saves_dir()
        .ok_or_else(|| "无法定位星露谷默认存档目录".to_string())?;
    backups::restore_save_backup(&PathBuf::from(backup_path), &saves_root)
}

#[tauri::command]
fn get_backup_dir() -> String {
    let settings = profiles::load_settings();
    settings
        .backup_dir
        .unwrap_or_else(|| backups::default_backup_dir().to_string_lossy().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_app_settings,
            get_environment,
            set_game_path,
            scan_active_mods,
            toggle_mod_enabled,
            batch_toggle_mods_enabled,
            delete_mod_folder,
            install_mods,
            read_mod_config,
            write_mod_config,
            check_updates,
            switch_profile,
            create_new_profile,
            clone_existing_profile,
            build_profile_share_list,
            export_profile_share_list_file,
            preview_share_list_import,
            apply_share_list_import_to_profile,
            remove_profile,
            launch_game,
            open_folder,
            get_smapi_log,
            clear_smapi_log,
            cleanup_rotated_logs,
            list_save_folders,
            get_save_perfection,
            list_save_backups,
            create_save_backup,
            restore_save_backup,
            get_backup_dir,
        ])
        .run(tauri::generate_context!())
        .expect("error while running DewShed");
}
