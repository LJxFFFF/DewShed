use std::collections::HashMap;
use std::time::Duration;

use serde::{Deserialize, Serialize};

use crate::models::{ModInfo, ModUpdateInfo};
use crate::semver::SmapiVersion;

const SMAPI_UPDATE_API: &str = "https://smapi.io/api/v3.0/mods";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SmapiCheckRequest {
    mods: Vec<SmapiModQuery>,
    #[serde(skip_serializing_if = "Option::is_none")]
    api_version: Option<String>,
    include_extended_metadata: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SmapiModQuery {
    id: String,
    installed_version: String,
    update_keys: Vec<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SmapiModResponse {
    id: String,
    suggested_update: Option<SmapiUpdateTarget>,
    #[serde(default)]
    errors: Vec<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SmapiUpdateTarget {
    version: String,
    url: String,
}

/// Checks mod updates via SMAPI's official public v3.0 mod update check API.
pub async fn check_mod_updates(
    mods: Vec<ModInfo>,
    smapi_version: Option<String>,
) -> Result<Vec<ModUpdateInfo>, String> {
    if mods.is_empty() {
        return Ok(Vec::new());
    }

    let mut installed_map: HashMap<String, String> = HashMap::new();
    let mut queries = Vec::new();
    for m in &mods {
        let key = m.unique_id.to_ascii_lowercase();
        if installed_map.contains_key(&key) {
            continue;
        }
        installed_map.insert(key, m.version.clone());
        queries.push(SmapiModQuery {
            id: m.unique_id.clone(),
            installed_version: m.version.clone(),
            update_keys: m.update_keys.clone(),
        });
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .user_agent(concat!("DewShed/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|e| format!("初始化网络客户端失败: {}", e))?;

    let payload = SmapiCheckRequest {
        mods: queries,
        api_version: smapi_version,
        include_extended_metadata: false,
    };

    let resp = client
        .post(SMAPI_UPDATE_API)
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("连接 SMAPI 更新服务器失败: {}", e))?;

    if !resp.status().is_success() {
        return Err(format!("SMAPI 服务器返回异常状态码: {}", resp.status()));
    }

    let items: Vec<SmapiModResponse> = resp
        .json()
        .await
        .map_err(|e| format!("解析 SMAPI 更新响应失败: {}", e))?;

    let mut results = Vec::with_capacity(items.len());
    for item in items {
        let installed_version = installed_map
            .get(&item.id.to_ascii_lowercase())
            .cloned()
            .unwrap_or_default();

        if let Some(suggested) = item.suggested_update {
            let is_newer = match (
                SmapiVersion::parse(&installed_version),
                SmapiVersion::parse(&suggested.version),
            ) {
                (Some(cur), Some(lat)) => cur.is_older_than(&lat),
                _ => suggested.version != installed_version,
            };

            results.push(ModUpdateInfo {
                unique_id: item.id,
                installed_version,
                latest_version: Some(suggested.version),
                has_update: is_newer,
                update_url: Some(suggested.url),
                status: if is_newer {
                    "update_available".to_string()
                } else {
                    "ok".to_string()
                },
                message: None,
            });
        } else if !item.errors.is_empty() {
            results.push(ModUpdateInfo {
                unique_id: item.id,
                installed_version,
                latest_version: None,
                has_update: false,
                update_url: None,
                status: "unknown".to_string(),
                message: Some(item.errors.join("; ")),
            });
        } else {
            results.push(ModUpdateInfo {
                unique_id: item.id,
                installed_version: installed_version.clone(),
                latest_version: Some(installed_version),
                has_update: false,
                update_url: None,
                status: "ok".to_string(),
                message: None,
            });
        }
    }

    Ok(results)
}
