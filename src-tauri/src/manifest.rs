use std::fs;
use std::path::Path;

use serde_json::{Map, Value};

use crate::models::{ContentPackTarget, ModDependency};

#[derive(Debug, Clone)]
pub struct ParsedManifest {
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
}

/// Parses a Stardew Valley `manifest.json` file with SMAPI-level leniency:
/// - strips UTF-8 BOM
/// - supports `//` and `/* */` comments and trailing commas (JSON5/JSONC)
/// - supports case-insensitive keys
/// - supports both string versions (`"1.2.3"`) and legacy object versions (`{"MajorVersion": 1, ...}`)
pub fn parse_manifest_file(path: &Path) -> Result<ParsedManifest, String> {
    let raw = fs::read_to_string(path)
        .map_err(|e| format!("无法读取 {}: {}", path.display(), e))?;
    parse_manifest_str(&raw)
}

pub fn parse_manifest_str(raw: &str) -> Result<ParsedManifest, String> {
    let cleaned = raw.trim_start_matches('\u{feff}').trim();
    if cleaned.is_empty() {
        return Err("manifest.json 内容为空".to_string());
    }

    let value: Value = json5::from_str(cleaned)
        .or_else(|_| {
            // Secondary fallback: strip comments & trailing commas manually and parse with serde_json
            let stripped = strip_jsonc(cleaned);
            serde_json::from_str(&stripped)
        })
        .map_err(|e| format!("JSON 解析失败: {}", e))?;

    let obj = value
        .as_object()
        .ok_or_else(|| "manifest.json 根节点不是 JSON 对象".to_string())?;

    let unique_id = get_ci_string(obj, "UniqueID")
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "缺少必需字段 UniqueID".to_string())?;

    let name = get_ci_string(obj, "Name")
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| unique_id.clone());

    let author = get_ci_string(obj, "Author").unwrap_or_else(|| "未知作者".to_string());
    let version = get_ci_version(obj, "Version").unwrap_or_else(|| "0.0.0".to_string());
    let description = get_ci_string(obj, "Description").unwrap_or_default();
    let minimum_api_version = get_ci_version(obj, "MinimumApiVersion");
    let entry_dll = get_ci_string(obj, "EntryDll").filter(|s| !s.is_empty());

    let content_pack_for = get_ci_value(obj, "ContentPackFor")
        .and_then(|v| v.as_object())
        .and_then(|cp| {
            let uid = get_ci_string(cp, "UniqueID")?;
            if uid.is_empty() {
                return None;
            }
            Some(ContentPackTarget {
                unique_id: uid,
                minimum_version: get_ci_version(cp, "MinimumVersion"),
            })
        });

    let dependencies = get_ci_value(obj, "Dependencies")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|item| {
                    let dep = item.as_object()?;
                    let uid = get_ci_string(dep, "UniqueID")?;
                    if uid.is_empty() {
                        return None;
                    }
                    let is_required = get_ci_value(dep, "IsRequired")
                        .and_then(|v| v.as_bool())
                        .unwrap_or(true);
                    Some(ModDependency {
                        unique_id: uid,
                        minimum_version: get_ci_version(dep, "MinimumVersion"),
                        is_required,
                    })
                })
                .collect()
        })
        .unwrap_or_default();

    let update_keys = get_ci_value(obj, "UpdateKeys")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|v| v.as_str().map(|s| s.trim().to_string()))
                .filter(|s| !s.is_empty())
                .collect()
        })
        .unwrap_or_default();

    Ok(ParsedManifest {
        unique_id,
        name,
        author,
        version,
        description,
        minimum_api_version,
        entry_dll,
        content_pack_for,
        dependencies,
        update_keys,
    })
}

fn get_ci_value<'a>(obj: &'a Map<String, Value>, key: &str) -> Option<&'a Value> {
    if let Some(v) = obj.get(key) {
        return Some(v);
    }
    obj.iter()
        .find(|(k, _)| k.eq_ignore_ascii_case(key))
        .map(|(_, v)| v)
}

fn get_ci_string(obj: &Map<String, Value>, key: &str) -> Option<String> {
    get_ci_value(obj, key).and_then(|v| match v {
        Value::String(s) => Some(s.trim().to_string()),
        Value::Number(n) => Some(n.to_string()),
        _ => None,
    })
}

fn get_ci_version(obj: &Map<String, Value>, key: &str) -> Option<String> {
    let val = get_ci_value(obj, key)?;
    match val {
        Value::String(s) => {
            let trimmed = s.trim();
            if trimmed.is_empty() {
                None
            } else {
                Some(trimmed.to_string())
            }
        }
        Value::Number(n) => Some(n.to_string()),
        Value::Object(ver_obj) => {
            let major = get_ci_value(ver_obj, "MajorVersion")
                .and_then(|v| v.as_u64())
                .unwrap_or(0);
            let minor = get_ci_value(ver_obj, "MinorVersion")
                .and_then(|v| v.as_u64())
                .unwrap_or(0);
            let patch = get_ci_value(ver_obj, "PatchVersion")
                .and_then(|v| v.as_u64())
                .unwrap_or(0);
            let build = get_ci_string(ver_obj, "Build").filter(|s| !s.is_empty());
            match build {
                Some(b) => Some(format!("{}.{}.{}-{}", major, minor, patch, b)),
                None => Some(format!("{}.{}.{}", major, minor, patch)),
            }
        }
        _ => None,
    }
}

/// Strips `//` and `/* */` comments and trailing commas outside string literals.
fn strip_jsonc(input: &str) -> String {
    let chars: Vec<char> = input.chars().collect();
    let len = chars.len();
    let mut no_comments = String::with_capacity(input.len());
    let mut i = 0;
    let mut in_string = false;
    let mut escaped = false;

    while i < len {
        let c = chars[i];
        if in_string {
            no_comments.push(c);
            if escaped {
                escaped = false;
            } else if c == '\\' {
                escaped = true;
            } else if c == '"' {
                in_string = false;
            }
            i += 1;
            continue;
        }

        if c == '"' {
            in_string = true;
            no_comments.push(c);
            i += 1;
        } else if c == '/' && i + 1 < len && chars[i + 1] == '/' {
            i += 2;
            while i < len && chars[i] != '\n' {
                i += 1;
            }
        } else if c == '/' && i + 1 < len && chars[i + 1] == '*' {
            i += 2;
            while i + 1 < len && !(chars[i] == '*' && chars[i + 1] == '/') {
                i += 1;
            }
            i = (i + 2).min(len);
        } else {
            no_comments.push(c);
            i += 1;
        }
    }

    // Remove trailing commas before `}` or `]`
    let nc: Vec<char> = no_comments.chars().collect();
    let nlen = nc.len();
    let mut out = String::with_capacity(no_comments.len());
    let mut j = 0;
    in_string = false;
    escaped = false;

    while j < nlen {
        let c = nc[j];
        if in_string {
            out.push(c);
            if escaped {
                escaped = false;
            } else if c == '\\' {
                escaped = true;
            } else if c == '"' {
                in_string = false;
            }
            j += 1;
            continue;
        }
        if c == '"' {
            in_string = true;
            out.push(c);
            j += 1;
        } else if c == ',' {
            let mut k = j + 1;
            while k < nlen && nc[k].is_whitespace() {
                k += 1;
            }
            if k < nlen && (nc[k] == '}' || nc[k] == ']') {
                j += 1;
                continue;
            }
            out.push(c);
            j += 1;
        } else {
            out.push(c);
            j += 1;
        }
    }

    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_bom_comments_trailing_commas() {
        let raw = "\u{feff}{
            // Tractor mod comment
            \"Name\": \"Tractor Mod\",
            \"Author\": \"Pathoschild\",
            \"Version\": \"4.19.0\",
            \"Description\": \"Lets you buy a tractor\",
            \"UniqueID\": \"Pathoschild.TractorMod\",
            \"EntryDll\": \"TractorMod.dll\",
            \"MinimumApiVersion\": \"4.0.0\",
            \"UpdateKeys\": [ \"Nexus:1401\", ],
            /* block comment */
            \"Dependencies\": [
                { \"UniqueID\": \"spacechase0.GenericModConfigMenu\", \"IsRequired\": false, },
            ],
        }";
        let parsed = parse_manifest_str(raw).unwrap();
        assert_eq!(parsed.unique_id, "Pathoschild.TractorMod");
        assert_eq!(parsed.name, "Tractor Mod");
        assert_eq!(parsed.version, "4.19.0");
        assert_eq!(parsed.update_keys, vec!["Nexus:1401"]);
        assert_eq!(parsed.dependencies.len(), 1);
        assert!(!parsed.dependencies[0].is_required);
    }

    #[test]
    fn parses_legacy_version_object_and_case_insensitive_keys() {
        let raw = r#"{
            "name": "Cute Chickens",
            "uniqueId": "user.CuteChickens",
            "version": { "MajorVersion": 2, "MinorVersion": 1, "PatchVersion": 3 },
            "contentPackFor": { "uniqueID": "Pathoschild.ContentPatcher", "minimumVersion": "2.0.0" }
        }"#;
        let parsed = parse_manifest_str(raw).unwrap();
        assert_eq!(parsed.version, "2.1.3");
        let cp = parsed.content_pack_for.unwrap();
        assert_eq!(cp.unique_id, "Pathoschild.ContentPatcher");
        assert_eq!(cp.minimum_version.as_deref(), Some("2.0.0"));
    }
}
