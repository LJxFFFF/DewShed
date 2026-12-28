use std::fs;
use std::path::{Path, PathBuf};

use chrono::Local;

use crate::discovery::default_smapi_log_path;
use crate::models::{AppSettings, LogEntry, LogMaintenanceResult, LogReport};

const ROTATED_PREFIX: &str = "SMAPI-archive-";
const TAIL_LINES_TO_KEEP: usize = 200;

pub fn read_smapi_log(settings: &AppSettings) -> LogReport {
    let max_size_bytes = (settings.max_log_size_mb.max(1) as u64) * 1024 * 1024;
    let Some(path) = default_smapi_log_path() else {
        return empty_report(None, max_size_bytes, 0, 0, None);
    };

    let auto_action_note = if settings.auto_manage_logs && path.is_file() {
        maintain_log_file_if_needed(
            &path,
            max_size_bytes,
            &settings.log_rotation_mode,
            settings.max_rotated_logs.max(1) as usize,
        )
        .ok()
        .flatten()
    } else {
        None
    };

    let (rotated_count, rotated_total_bytes) = scan_rotated_archives(&path);

    if !path.is_file() {
        return empty_report(
            Some(path.to_string_lossy().to_string()),
            max_size_bytes,
            rotated_count,
            rotated_total_bytes,
            auto_action_note,
        );
    }

    let file_size_bytes = fs::metadata(&path).map(|m| m.len()).unwrap_or(0);

    match fs::read_to_string(&path) {
        Ok(content) => {
            let mut report = parse_smapi_log(&content, Some(&path));
            report.file_size_bytes = file_size_bytes;
            report.max_size_bytes = max_size_bytes;
            report.rotated_count = rotated_count;
            report.rotated_total_bytes = rotated_total_bytes;
            report.auto_action_note = auto_action_note;
            report
        }
        Err(_) => empty_report(
            Some(path.to_string_lossy().to_string()),
            max_size_bytes,
            rotated_count,
            rotated_total_bytes,
            auto_action_note,
        ),
    }
}

pub fn clear_smapi_log() -> Result<LogMaintenanceResult, String> {
    let path = default_smapi_log_path()
        .ok_or_else(|| "无法定位 SMAPI 日志目录".to_string())?;
    clear_log_file_at(&path)
}

pub fn clear_log_file_at(path: &Path) -> Result<LogMaintenanceResult, String> {
    if !path.exists() {
        return Ok(LogMaintenanceResult {
            action_taken: "none".to_string(),
            message: "当前没有可清空的日志文件".to_string(),
        });
    }
    fs::write(path, "").map_err(|e| format!("清空日志失败: {}", e))?;
    Ok(LogMaintenanceResult {
        action_taken: "cleared".to_string(),
        message: "已清空 SMAPI-latest.txt 日志内容".to_string(),
    })
}

pub fn cleanup_rotated_logs() -> Result<LogMaintenanceResult, String> {
    let path = default_smapi_log_path()
        .ok_or_else(|| "无法定位 SMAPI 日志目录".to_string())?;
    cleanup_rotated_archives_at(&path)
}

pub fn cleanup_rotated_archives_at(log_path: &Path) -> Result<LogMaintenanceResult, String> {
    let archives = list_rotated_archives(log_path);
    if archives.is_empty() {
        return Ok(LogMaintenanceResult {
            action_taken: "none".to_string(),
            message: "没有需要清理的历史轮转日志".to_string(),
        });
    }
    let mut removed = 0usize;
    let mut freed = 0u64;
    for p in archives {
        if let Ok(meta) = fs::metadata(&p) {
            freed += meta.len();
        }
        if fs::remove_file(&p).is_ok() {
            removed += 1;
        }
    }
    let freed_mb = (freed as f64) / (1024.0 * 1024.0);
    Ok(LogMaintenanceResult {
        action_taken: "cleaned_archives".to_string(),
        message: format!(
            "已清理 {} 份历史轮转日志，释放 {:.2} MB 空间",
            removed, freed_mb
        ),
    })
}

/// Checks whether `log_path` exceeds `max_bytes`. If so, rotates (archiving + pruning)
/// or truncates it to keep only recent tail lines.
pub fn maintain_log_file_if_needed(
    log_path: &Path,
    max_bytes: u64,
    mode: &str,
    max_rotated: usize,
) -> Result<Option<String>, String> {
    if !log_path.is_file() {
        return Ok(None);
    }
    let size = fs::metadata(log_path).map(|m| m.len()).unwrap_or(0);
    if size <= max_bytes {
        return Ok(None);
    }

    let content = fs::read_to_string(log_path)
        .map_err(|e| format!("读取过大日志文件失败: {}", e))?;
    let lines: Vec<&str> = content.lines().collect();
    let keep_from = lines.len().saturating_sub(TAIL_LINES_TO_KEEP);
    let tail = lines[keep_from..].join("\n");
    let now_time = Local::now().format("%H:%M:%S").to_string();

    if mode.eq_ignore_ascii_case("truncate") {
        let header = format!(
            "[{} INFO  DewShed] 原日志已超过设定的大小上限（{:.2} MB），已自动精简并保留最近 {} 行。\n",
            now_time,
            (size as f64) / (1024.0 * 1024.0),
            lines.len() - keep_from
        );
        fs::write(log_path, format!("{}{}", header, tail))
            .map_err(|e| format!("自动精简日志失败: {}", e))?;
        return Ok(Some(format!(
            "日志超过上限（原 {:.2} MB），已自动精简并保留最新 {} 行",
            (size as f64) / (1024.0 * 1024.0),
            lines.len() - keep_from
        )));
    }

    // Default: "rotate" mode — archive full log then prune old archives
    let parent = log_path
        .parent()
        .ok_or_else(|| "无法定位日志上级目录".to_string())?;
    let stamp = Local::now().format("%Y%m%d_%H%M%S").to_string();
    let archive_name = format!("{}{}.log", ROTATED_PREFIX, stamp);
    let archive_path = parent.join(&archive_name);

    fs::copy(log_path, &archive_path).map_err(|e| format!("轮转归档日志失败: {}", e))?;

    let header = format!(
        "[{} INFO  DewShed] 原日志超过上限（{:.2} MB），已自动轮转归档为 {}，并保留最近 {} 行。\n",
        now_time,
        (size as f64) / (1024.0 * 1024.0),
        archive_name,
        lines.len() - keep_from
    );
    fs::write(log_path, format!("{}{}", header, tail))
        .map_err(|e| format!("重置当前日志失败: {}", e))?;

    // Prune older rotated archives exceeding max_rotated
    let mut archives = list_rotated_archives(log_path);
    archives.sort(); // chronological by YYYYMMDD_HHMMSS
    while archives.len() > max_rotated {
        if let Some(oldest) = archives.first().cloned() {
            let _ = fs::remove_file(&oldest);
            archives.remove(0);
        } else {
            break;
        }
    }

    Ok(Some(format!(
        "原日志超过上限（{:.2} MB），已自动轮转归档为 {}（最多保留 {} 份）",
        (size as f64) / (1024.0 * 1024.0),
        archive_name,
        max_rotated
    )))
}

fn list_rotated_archives(log_path: &Path) -> Vec<PathBuf> {
    let Some(parent) = log_path.parent() else {
        return Vec::new();
    };
    let Ok(rd) = fs::read_dir(parent) else {
        return Vec::new();
    };
    let mut out = Vec::new();
    for entry in rd.flatten() {
        let p = entry.path();
        if !p.is_file() {
            continue;
        }
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with(ROTATED_PREFIX) && name.ends_with(".log") {
            out.push(p);
        }
    }
    out
}

fn scan_rotated_archives(log_path: &Path) -> (usize, u64) {
    let archives = list_rotated_archives(log_path);
    let total_bytes: u64 = archives
        .iter()
        .filter_map(|p| fs::metadata(p).ok())
        .map(|m| m.len())
        .sum();
    (archives.len(), total_bytes)
}

fn empty_report(
    log_path: Option<String>,
    max_size_bytes: u64,
    rotated_count: usize,
    rotated_total_bytes: u64,
    auto_action_note: Option<String>,
) -> LogReport {
    LogReport {
        log_path,
        exists: false,
        file_size_bytes: 0,
        max_size_bytes,
        rotated_count,
        rotated_total_bytes,
        auto_action_note,
        error_count: 0,
        warn_count: 0,
        total_lines: 0,
        entries: Vec::new(),
    }
}

pub fn parse_smapi_log(content: &str, path: Option<&Path>) -> LogReport {
    let mut entries: Vec<LogEntry> = Vec::new();
    let lines: Vec<&str> = content.lines().collect();

    for (idx, raw_line) in lines.iter().enumerate() {
        if let Some(parsed) = parse_log_header_line(raw_line, idx + 1) {
            entries.push(parsed);
        } else if let Some(last) = entries.last_mut() {
            if !raw_line.trim().is_empty() {
                last.message.push('\n');
                last.message.push_str(raw_line);
            }
        }
    }

    let error_count = entries
        .iter()
        .filter(|e| e.level == "ERROR" || e.level == "ALERT")
        .count();
    let warn_count = entries.iter().filter(|e| e.level == "WARN").count();

    LogReport {
        log_path: path.map(|p| p.to_string_lossy().to_string()),
        exists: true,
        file_size_bytes: content.len() as u64,
        max_size_bytes: 5 * 1024 * 1024,
        rotated_count: 0,
        rotated_total_bytes: 0,
        auto_action_note: None,
        error_count,
        warn_count,
        total_lines: lines.len(),
        entries,
    }
}

/// Parses standard SMAPI log line: `[19:45:12 ERROR SMAPI] Some message`
fn parse_log_header_line(line: &str, line_number: usize) -> Option<LogEntry> {
    let trimmed = line.trim_start_matches('\u{feff}');
    if !trimmed.starts_with('[') {
        return None;
    }
    let close_bracket = trimmed.find(']')?;
    let header = &trimmed[1..close_bracket];
    let message = trimmed[close_bracket + 1..].trim_start().to_string();

    let mut parts = header.split_whitespace();
    let timestamp = parts.next()?.to_string();
    if timestamp.len() < 7 || !timestamp.contains(':') {
        return None;
    }
    let level_raw = parts.next()?.to_ascii_uppercase();
    let level = match level_raw.as_str() {
        "ERROR" | "WARN" | "INFO" | "ALERT" | "TRACE" | "DEBUG" => level_raw,
        _ => return None,
    };
    let source = parts.collect::<Vec<_>>().join(" ");

    Some(LogEntry {
        line_number,
        timestamp,
        level,
        source: if source.is_empty() {
            "SMAPI".to_string()
        } else {
            source
        },
        message,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn parses_smapi_log_with_multiline_error() {
        let sample = "\
[19:45:01 INFO  SMAPI] SMAPI 4.1.10 with Stardew Valley 1.6.15
[19:45:02 WARN  Content Patcher] Some deprecated token used
[19:45:03 ERROR SMAPI] Failed loading mod 'BrokenMod':
   System.Exception: Missing dependency
   at StardewModdingAPI.Framework.ModLoading
";
        let report = parse_smapi_log(sample, None);
        assert_eq!(report.entries.len(), 3);
        assert_eq!(report.error_count, 1);
        assert_eq!(report.warn_count, 1);
        assert!(report.entries[2].message.contains("Missing dependency"));
    }

    #[test]
    fn rotates_and_clears_oversized_log() {
        let dir = tempdir().unwrap();
        let log_file = dir.path().join("SMAPI-latest.txt");

        // Pre-seed two old archives so pruning (max_rotated = 2) is also verified
        fs::write(dir.path().join("SMAPI-archive-20250101_000001.log"), "old1").unwrap();
        fs::write(dir.path().join("SMAPI-archive-20250101_000002.log"), "old2").unwrap();

        let mut big = String::new();
        for i in 0..400 {
            big.push_str(&format!("[12:00:00 INFO  SMAPI] Log line number {}\n", i));
        }
        fs::write(&log_file, &big).unwrap();

        let note = maintain_log_file_if_needed(&log_file, 1024, "rotate", 2)
            .unwrap()
            .expect("should rotate oversized log");
        assert!(note.contains("自动轮转归档"));

        let (count, _) = scan_rotated_archives(&log_file);
        assert_eq!(count, 2);

        let after = fs::read_to_string(&log_file).unwrap();
        assert!(after.contains("DewShed"));
        assert!(after.len() < big.len());

        // Clear log & cleanup archives
        let cleared = clear_log_file_at(&log_file).unwrap();
        assert_eq!(cleared.action_taken, "cleared");
        assert_eq!(fs::read_to_string(&log_file).unwrap(), "");

        let cleaned = cleanup_rotated_archives_at(&log_file).unwrap();
        assert_eq!(cleaned.action_taken, "cleaned_archives");
        assert_eq!(scan_rotated_archives(&log_file).0, 0);
    }
}
