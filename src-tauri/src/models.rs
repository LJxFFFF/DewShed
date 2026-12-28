use std::collections::HashMap;
use serde::{Deserialize, Serialize};

fn default_max_log_size_mb() -> u32 {
    5
}

fn default_log_rotation_mode() -> String {
    "rotate".to_string()
}

fn default_max_rotated_logs() -> u32 {
    3
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModProfile {
    pub id: String,
    pub name: String,
    pub folder_name: String,
    pub icon: String,
    pub description: String,
    pub is_default: bool,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ModUserMeta {
    #[serde(default)]
    pub alias_zh: String,
    #[serde(default)]
    pub tags: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub game_path: Option<String>,
    pub active_profile_id: String,
    pub profiles: Vec<ModProfile>,
    pub theme: String,
    pub backup_dir: Option<String>,
    #[serde(default = "default_max_log_size_mb")]
    pub max_log_size_mb: u32,
    #[serde(default = "default_log_rotation_mode")]
    pub log_rotation_mode: String, // "rotate" | "truncate"
    #[serde(default = "default_max_rotated_logs")]
    pub max_rotated_logs: u32,
    #[serde(default = "default_true")]
    pub auto_manage_logs: bool,
    #[serde(default = "default_true")]
    pub show_beginner_guide: bool,
    #[serde(default)]
    pub hidden_saves: Vec<String>,
    #[serde(default)]
    pub mod_meta: HashMap<String, ModUserMeta>,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            game_path: None,
            active_profile_id: "default".to_string(),
            profiles: vec![ModProfile {
                id: "default".to_string(),
                name: "默认农场 (Mods)".to_string(),
                folder_name: "Mods".to_string(),
                icon: "shed".to_string(),
                description: "星露谷游戏默认的 Mods 目录，开箱即用".to_string(),
                is_default: true,
            }],
            theme: "day".to_string(),
            backup_dir: None,
            max_log_size_mb: default_max_log_size_mb(),
            log_rotation_mode: default_log_rotation_mode(),
            max_rotated_logs: default_max_rotated_logs(),
            auto_manage_logs: true,
            show_beginner_guide: true,
            hidden_saves: Vec::new(),
            mod_meta: HashMap::new(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deserializes_legacy_settings_without_hidden_saves() {
        let legacy = r#"{
            "gamePath": "C:\\Games\\Stardew Valley",
            "activeProfileId": "default",
            "profiles": [],
            "theme": "night",
            "backupDir": null
        }"#;
        let parsed: AppSettings = serde_json::from_str(legacy).unwrap();
        assert!(parsed.hidden_saves.is_empty());
        assert!(parsed.mod_meta.is_empty());
        assert_eq!(parsed.max_log_size_mb, 5);
        assert!(parsed.auto_manage_logs);
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GameEnvironment {
    pub game_path: Option<String>,
    pub platform: String,
    pub smapi_installed: bool,
    pub smapi_version: Option<String>,
    pub smapi_executable: Option<String>,
    pub mods_path: Option<String>,
    pub saves_path: Option<String>,
    pub log_path: Option<String>,
    pub detected_candidates: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModDependency {
    pub unique_id: String,
    pub minimum_version: Option<String>,
    pub is_required: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContentPackTarget {
    pub unique_id: String,
    pub minimum_version: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModIssue {
    pub severity: String, // "error" | "warning"
    pub code: String,
    pub message: String,
    pub related_unique_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModInfo {
    pub unique_id: String,
    pub name: String,
    pub author: String,
    pub version: String,
    pub description: String,
    pub minimum_api_version: Option<String>,
    pub entry_dll: Option<String>,
    pub content_pack_for: Option<ContentPackTarget>,
    pub dependencies: Vec<ModDependency>,
    pub update_keys: Vec<String>,
    pub folder_path: String,
    pub relative_path: String,
    pub group_name: Option<String>,
    pub enabled: bool,
    pub has_config: bool,
    pub config_path: Option<String>,
    pub mod_type: String, // "csharp" | "content_pack" | "framework" | "unknown"
    pub issues: Vec<ModIssue>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModScanResult {
    pub mods: Vec<ModInfo>,
    pub total_count: usize,
    pub enabled_count: usize,
    pub issue_count: usize,
    pub parse_errors: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledModEntry {
    pub name: String,
    pub unique_id: String,
    pub version: String,
    pub target_path: String,
    pub updated_existing: bool,
    pub preserved_config: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallSummary {
    pub installed: Vec<InstalledModEntry>,
    pub warnings: Vec<String>,
    pub errors: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModUpdateInfo {
    pub unique_id: String,
    pub installed_version: String,
    pub latest_version: Option<String>,
    pub has_update: bool,
    pub update_url: Option<String>,
    pub status: String, // "ok" | "update_available" | "unknown" | "error"
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LogEntry {
    pub line_number: usize,
    pub timestamp: String,
    pub level: String, // "ERROR" | "WARN" | "INFO" | "ALERT" | "TRACE" | "DEBUG"
    pub source: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LogReport {
    pub log_path: Option<String>,
    pub exists: bool,
    pub file_size_bytes: u64,
    pub max_size_bytes: u64,
    pub rotated_count: usize,
    pub rotated_total_bytes: u64,
    pub auto_action_note: Option<String>,
    pub error_count: usize,
    pub warn_count: usize,
    pub total_lines: usize,
    pub entries: Vec<LogEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LogMaintenanceResult {
    pub action_taken: String, // "none" | "rotated" | "truncated" | "cleared" | "cleaned_archives"
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveModDependency {
    pub name: String,
    pub unique_id_hint: String,
    pub risk_level: String, // "high" | "medium" | "low"
    pub reason: String,
    pub active_in_current_profile: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FarmerAvatar {
    pub is_male: bool,
    pub skin: u32,
    pub hair: u32,
    pub accessory: i32,
    pub hair_color: String,
    pub eye_color: String,
    pub shirt_color: String,
    pub shirt_index: Option<i32>,
    pub shirt_dyeable: bool,
    pub has_hat: bool,
    pub hat_index: Option<i32>,
    pub hat_hides_hair: bool,
    pub hat_name: Option<String>,
    pub portrait_data_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveFolderInfo {
    pub name: String,
    pub path: String,
    pub modified_at: String,
    pub modified_timestamp: i64,
    pub size_bytes: u64,
    // Parsed Stardew save metadata
    pub farmer_name: Option<String>,
    pub farm_name: Option<String>,
    pub farm_type_id: Option<String>,
    pub farm_type_label: Option<String>,
    pub farmer_avatar: Option<FarmerAvatar>,
    pub season: Option<String>,
    pub day: Option<u32>,
    pub year: Option<u32>,
    pub money: Option<u64>,
    pub play_time_minutes: Option<u64>,
    pub game_version: Option<String>,
    // File & XML integrity check
    pub has_main_file: bool,
    pub has_save_game_info: bool,
    pub has_old_backup: bool,
    pub xml_valid: bool,
    pub integrity_issues: Vec<String>,
    // Mod dependency & compatibility check against currently enabled mods
    pub mod_risk_level: String, // "safe" | "caution" | "danger"
    pub detected_mods: Vec<SaveModDependency>,
    pub custom_locations: Vec<String>,
    pub mod_data_prefixes: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupFileInfo {
    pub file_name: String,
    pub path: String,
    pub save_name: String,
    pub created_at: String,
    pub size_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PerfectionCategory {
    pub id: String,
    pub title: String,
    pub weight_percent: f64,
    pub earned_percent: f64,
    pub current: u32,
    pub target: u32,
    pub completed: bool,
    pub detail_text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NamedCheckItem {
    pub id: String,
    pub label: String,
    pub hint: String,
    pub completed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MonsterSlayerProgress {
    pub id: String,
    pub label: String,
    pub killed: u32,
    pub target: u32,
    pub completed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VillagerFriendStatus {
    pub id: String,
    pub name_zh: String,
    pub hearts: u32,
    pub target_hearts: u32,
    pub points: u32,
    pub maxed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SkillLevelInfo {
    pub id: String,
    pub label: String,
    pub level: u32,
    pub mastered: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavePerfectionReport {
    pub total_percent: f64,
    pub raw_percent: f64,
    pub farm_perfect: bool,
    pub perfection_waivers: u32,
    pub total_money_earned: u64,
    pub days_played: u32,
    pub categories: Vec<PerfectionCategory>,
    pub obelisks: Vec<NamedCheckItem>,
    pub stardrops: Vec<NamedCheckItem>,
    pub monster_goals: Vec<MonsterSlayerProgress>,
    pub skills: Vec<SkillLevelInfo>,
    pub mastery_count: u32,
    pub unmaxed_friends: Vec<VillagerFriendStatus>,
    pub maxed_friends_count: u32,
    pub total_friends_count: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchToggleResult {
    pub changed_count: usize,
    pub skipped_count: usize,
    pub errors: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileCloneResult {
    pub profile: ModProfile,
    pub copied_files: usize,
    pub copied_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShareModEntry {
    pub unique_id: String,
    pub name: String,
    pub author: String,
    pub version: String,
    pub enabled: bool,
    pub mod_type: String,
    #[serde(default)]
    pub update_keys: Vec<String>,
    #[serde(default)]
    pub download_url: String,
    #[serde(default)]
    pub alias_zh: String,
    #[serde(default)]
    pub tags: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileShareList {
    pub format: String,
    pub schema_version: u32,
    pub exported_at: String,
    pub app_version: String,
    pub profile_name: String,
    pub profile_description: String,
    pub profile_icon: String,
    pub mods: Vec<ShareModEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShareImportItemAnalysis {
    pub entry: ShareModEntry,
    /// "matched" | "state_mismatch" | "copyable" | "missing"
    pub status: String,
    pub installed_version: Option<String>,
    pub installed_enabled: Option<bool>,
    pub copy_source_profile_name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShareListImportPreview {
    pub list: ProfileShareList,
    pub target_profile_id: String,
    pub target_profile_name: String,
    pub matched_count: usize,
    pub mismatch_count: usize,
    pub copyable_count: usize,
    pub missing_count: usize,
    pub extra_enabled_count: usize,
    pub extra_enabled_names: Vec<String>,
    pub items: Vec<ShareImportItemAnalysis>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShareListApplyResult {
    pub copied_count: usize,
    pub enabled_count: usize,
    pub disabled_count: usize,
    pub meta_updated_count: usize,
    pub missing_count: usize,
    pub warnings: Vec<String>,
}
