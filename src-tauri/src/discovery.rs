use std::fs;
use std::path::{Path, PathBuf};

use serde_json::Value;

use crate::models::GameEnvironment;

pub fn current_platform() -> &'static str {
    if cfg!(target_os = "windows") {
        "windows"
    } else if cfg!(target_os = "macos") {
        "macos"
    } else {
        "linux"
    }
}

/// Returns the cross-platform Stardew Valley user data directory (`StardewValley` folder
/// containing `Saves/` and `ErrorLogs/`).
pub fn stardew_appdata_dir() -> Option<PathBuf> {
    if cfg!(target_os = "windows") {
        dirs::config_dir().map(|d| d.join("StardewValley"))
    } else {
        // Both macOS and Linux store Saves and ErrorLogs under `~/.config/StardewValley`
        dirs::home_dir().map(|h| h.join(".config").join("StardewValley"))
    }
}

pub fn default_saves_dir() -> Option<PathBuf> {
    stardew_appdata_dir().map(|d| d.join("Saves"))
}

pub fn default_smapi_log_path() -> Option<PathBuf> {
    stardew_appdata_dir().map(|d| d.join("ErrorLogs").join("SMAPI-latest.txt"))
}

/// Checks if a directory looks like a valid Stardew Valley installation directory.
pub fn is_valid_game_dir(dir: &Path) -> bool {
    if !dir.is_dir() {
        return false;
    }
    let markers = [
        "Stardew Valley.dll",
        "Stardew Valley.exe",
        "StardewValley",
        "StardewValley.exe",
        "StardewModdingAPI.exe",
        "StardewModdingAPI",
    ];
    markers.iter().any(|m| dir.join(m).exists())
}

/// Normalizes paths cleanly for display, storage, and native OS file managers:
/// - Resolves canonical OS path when existing
/// - On Windows: strips `\\?\` / `\\?\UNC\` verbatim prefixes, converts `/` to `\`,
///   and trims trailing backslashes (except drive roots like `C:\`).
pub fn normalize_display_path(path: &Path) -> PathBuf {
    let resolved = if path.exists() {
        fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf())
    } else {
        path.to_path_buf()
    };

    #[cfg(target_os = "windows")]
    {
        PathBuf::from(normalize_windows_path_str(&resolved.to_string_lossy()))
    }

    #[cfg(not(target_os = "windows"))]
    {
        resolved
    }
}

pub fn normalize_windows_path_str(raw: &str) -> String {
    let mut s = raw.trim().replace('/', "\\");
    if let Some(rest) = s.strip_prefix(r"\\?\UNC\") {
        s = format!(r"\\{}", rest);
    } else if let Some(rest) = s.strip_prefix(r"\\?\") {
        s = rest.to_string();
    }

    // Collapse duplicate backslashes while preserving leading UNC `\\`
    let is_unc = s.starts_with(r"\\");
    let body = if is_unc { &s[2..] } else { s.as_str() };
    let mut collapsed = String::with_capacity(s.len());
    if is_unc {
        collapsed.push_str(r"\\");
    }
    let mut prev_slash = false;
    for ch in body.chars() {
        if ch == '\\' {
            if !prev_slash {
                collapsed.push(ch);
            }
            prev_slash = true;
        } else {
            collapsed.push(ch);
            prev_slash = false;
        }
    }

    // Strip trailing `\` unless it's a drive root like `C:\`
    while collapsed.ends_with('\\') && collapsed.len() > 3 {
        collapsed.pop();
    }
    collapsed
}

/// Normalizes a user-chosen path (e.g., on macOS, if the user picked `Stardew Valley.app`,
/// step inside `Contents/MacOS`).
pub fn normalize_game_dir(path: &Path) -> PathBuf {
    let base = normalize_display_path(path);
    if cfg!(target_os = "macos") {
        let macos_inner = base.join("Contents").join("MacOS");
        if is_valid_game_dir(&macos_inner) {
            return normalize_display_path(&macos_inner);
        }
        let app_inner = base
            .join("Stardew Valley.app")
            .join("Contents")
            .join("MacOS");
        if is_valid_game_dir(&app_inner) {
            return normalize_display_path(&app_inner);
        }
    }
    base
}

/// Finds the SMAPI executable inside a Stardew Valley installation directory.
pub fn find_smapi_executable(game_dir: &Path) -> Option<PathBuf> {
    let candidates: &[&str] = if cfg!(target_os = "windows") {
        &["StardewModdingAPI.exe"]
    } else if cfg!(target_os = "macos") {
        &["StardewModdingAPI", "StardewModdingAPI.bin.osx"]
    } else {
        &["StardewModdingAPI", "StardewModdingAPI.bin.x86_64"]
    };

    for name in candidates {
        let p = game_dir.join(name);
        if p.is_file() {
            return Some(p);
        }
    }
    None
}

/// Extracts installed SMAPI version cross-platform from `StardewModdingAPI.deps.json`.
pub fn detect_smapi_version(game_dir: &Path) -> Option<String> {
    let deps_path = game_dir.join("StardewModdingAPI.deps.json");
    let raw = fs::read_to_string(deps_path).ok()?;
    extract_smapi_version_from_deps_json(&raw)
}

pub fn extract_smapi_version_from_deps_json(raw: &str) -> Option<String> {
    let value: Value = serde_json::from_str(raw).ok()?;
    let libraries = value.get("libraries")?.as_object()?;
    for key in libraries.keys() {
        if let Some(ver) = key.strip_prefix("StardewModdingAPI/") {
            if !ver.trim().is_empty() {
                return Some(ver.trim().to_string());
            }
        }
    }
    // Fallback: inspect targets
    if let Some(targets) = value.get("targets").and_then(|t| t.as_object()) {
        for target_val in targets.values() {
            if let Some(pkgs) = target_val.as_object() {
                for key in pkgs.keys() {
                    if let Some(ver) = key.strip_prefix("StardewModdingAPI/") {
                        if !ver.trim().is_empty() {
                            return Some(ver.trim().to_string());
                        }
                    }
                }
            }
        }
    }
    None
}

/// Parses Steam's `libraryfolders.vdf` to extract all configured Steam library root folders.
pub fn parse_steam_library_folders(vdf_content: &str) -> Vec<PathBuf> {
    let mut libs = Vec::new();
    for line in vdf_content.lines() {
        let trimmed = line.trim();
        let tokens = extract_quoted_tokens(trimmed);
        if tokens.len() >= 2 && tokens[0].eq_ignore_ascii_case("path") {
            let unescaped = tokens[1].replace("\\\\", "\\");
            if !unescaped.is_empty() {
                libs.push(PathBuf::from(unescaped));
            }
        }
    }
    libs
}

fn extract_quoted_tokens(line: &str) -> Vec<String> {
    let mut tokens = Vec::new();
    let mut chars = line.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '"' {
            let mut buf = String::new();
            while let Some(nc) = chars.next() {
                if nc == '\\' {
                    if let Some(escaped) = chars.next() {
                        buf.push('\\');
                        buf.push(escaped);
                    }
                } else if nc == '"' {
                    break;
                } else {
                    buf.push(nc);
                }
            }
            tokens.push(buf);
        }
    }
    tokens
}

/// Scans common Steam, GOG, and Xbox locations across Windows, macOS, and Linux.
pub fn discover_game_candidates() -> Vec<String> {
    let mut raw_candidates: Vec<PathBuf> = Vec::new();

    // 1. Discover Steam root directories
    let mut steam_roots: Vec<PathBuf> = Vec::new();

    #[cfg(target_os = "windows")]
    {
        use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};
        use winreg::RegKey;

        if let Ok(hkcu) = RegKey::predef(HKEY_CURRENT_USER).open_subkey("Software\\Valve\\Steam") {
            if let Ok(path) = hkcu.get_value::<String, _>("SteamPath") {
                steam_roots.push(PathBuf::from(path));
            }
        }
        if let Ok(hklm) = RegKey::predef(HKEY_LOCAL_MACHINE)
            .open_subkey("SOFTWARE\\WOW6432Node\\Valve\\Steam")
        {
            if let Ok(path) = hklm.get_value::<String, _>("InstallPath") {
                steam_roots.push(PathBuf::from(path));
            }
        }
        steam_roots.push(PathBuf::from(r"C:\Program Files (x86)\Steam"));
        steam_roots.push(PathBuf::from(r"C:\Program Files\Steam"));

        // Non-Steam Windows installs
        raw_candidates.push(PathBuf::from(
            r"C:\Program Files (x86)\GOG Galaxy\Games\Stardew Valley",
        ));
        raw_candidates.push(PathBuf::from(r"C:\GOG Games\Stardew Valley"));
        raw_candidates.push(PathBuf::from(r"C:\XboxGames\Stardew Valley\Content"));
    }

    #[cfg(target_os = "macos")]
    {
        if let Some(home) = dirs::home_dir() {
            steam_roots.push(
                home.join("Library")
                    .join("Application Support")
                    .join("Steam"),
            );
            raw_candidates.push(
                home.join("Applications")
                    .join("Stardew Valley.app")
                    .join("Contents")
                    .join("MacOS"),
            );
        }
        raw_candidates.push(PathBuf::from(
            "/Applications/Stardew Valley.app/Contents/MacOS",
        ));
    }

    #[cfg(target_os = "linux")]
    {
        if let Some(home) = dirs::home_dir() {
            steam_roots.push(home.join(".local").join("share").join("Steam"));
            steam_roots.push(home.join(".steam").join("steam"));
            steam_roots.push(
                home.join(".var")
                    .join("app")
                    .join("com.valvesoftware.Steam")
                    .join(".local")
                    .join("share")
                    .join("Steam"),
            );
            raw_candidates.push(home.join("GOG Games").join("Stardew Valley").join("game"));
        }
    }

    // 2. Parse libraryfolders.vdf for each Steam root
    for steam_root in &steam_roots {
        let mut libraries = vec![steam_root.clone()];
        let vdf_path = steam_root.join("steamapps").join("libraryfolders.vdf");
        if let Ok(content) = fs::read_to_string(&vdf_path) {
            libraries.extend(parse_steam_library_folders(&content));
        }

        for lib in libraries {
            let base = lib.join("steamapps").join("common").join("Stardew Valley");
            raw_candidates.push(normalize_game_dir(&base));
        }
    }

    // 3. Deduplicate and retain valid game installations
    let mut found: Vec<String> = Vec::new();
    for path in raw_candidates {
        let normalized = normalize_game_dir(&path);
        if is_valid_game_dir(&normalized) {
            let s = normalized.to_string_lossy().to_string();
            if !found.iter().any(|existing| existing.eq_ignore_ascii_case(&s)) {
                found.push(s);
            }
        }
    }
    found
}

pub fn inspect_environment(
    configured_game_path: Option<&str>,
    active_mods_folder_name: &str,
) -> GameEnvironment {
    let candidates = discover_game_candidates();

    let resolved_game_path: Option<PathBuf> = configured_game_path
        .map(PathBuf::from)
        .map(|p| normalize_game_dir(&p))
        .filter(|p| p.is_dir())
        .or_else(|| candidates.first().map(PathBuf::from));

    let (smapi_exe, smapi_version, mods_path) = match &resolved_game_path {
        Some(game_dir) => {
            let exe = find_smapi_executable(game_dir).map(|p| normalize_display_path(&p));
            let ver = if exe.is_some() {
                detect_smapi_version(game_dir)
            } else {
                None
            };
            let mods = normalize_display_path(&game_dir.join(active_mods_folder_name));
            (
                exe.map(|p| p.to_string_lossy().to_string()),
                ver,
                Some(mods.to_string_lossy().to_string()),
            )
        }
        None => (None, None, None),
    };

    GameEnvironment {
        game_path: resolved_game_path.map(|p| p.to_string_lossy().to_string()),
        platform: current_platform().to_string(),
        smapi_installed: smapi_exe.is_some(),
        smapi_version,
        smapi_executable: smapi_exe,
        mods_path,
        saves_path: default_saves_dir().map(|p| normalize_display_path(&p).to_string_lossy().to_string()),
        log_path: default_smapi_log_path().map(|p| normalize_display_path(&p).to_string_lossy().to_string()),
        detected_candidates: candidates,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_steam_libraryfolders_vdf() {
        let vdf = r#"
        "libraryfolders"
        {
            "0"
            {
                "path"      "C:\\Program Files (x86)\\Steam"
            }
            "1"
            {
                "path"      "D:\\SteamLibrary"
            }
        }
        "#;
        let libs = parse_steam_library_folders(vdf);
        assert_eq!(libs.len(), 2);
        assert_eq!(libs[0], PathBuf::from(r"C:\Program Files (x86)\Steam"));
        assert_eq!(libs[1], PathBuf::from(r"D:\SteamLibrary"));
    }

    #[test]
    fn extracts_smapi_version_from_deps_json() {
        let sample = r#"{
            "libraries": {
                "StardewModdingAPI/4.1.10": { "type": "project" },
                "Newtonsoft.Json/13.0.3": { "type": "package" }
            }
        }"#;
        assert_eq!(
            extract_smapi_version_from_deps_json(sample).as_deref(),
            Some("4.1.10")
        );
    }

    #[test]
    fn normalizes_windows_mixed_slashes_and_verbatim_prefixes() {
        assert_eq!(
            normalize_windows_path_str(r"c:/program files (x86)/steam\steamapps\common\Stardew Valley\"),
            r"c:\program files (x86)\steam\steamapps\common\Stardew Valley"
        );
        assert_eq!(
            normalize_windows_path_str(r"\\?\D:\SteamLibrary\\steamapps\common\Stardew Valley\"),
            r"D:\SteamLibrary\steamapps\common\Stardew Valley"
        );
        assert_eq!(
            normalize_windows_path_str(r"\\?\UNC\nas\games\Stardew Valley"),
            r"\\nas\games\Stardew Valley"
        );
    }
}
