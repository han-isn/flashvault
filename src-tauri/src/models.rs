use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Game {
    pub id: String,
    pub title: String,
    pub description: Option<String>,
    pub provider_id: Option<String>,
    pub provider_game_id: Option<String>,
    pub source_type: String,
    pub source_url: Option<String>,
    pub playable_url: Option<String>,
    pub download_url: Option<String>,
    pub local_file_path: Option<String>,
    pub cover_url: Option<String>,
    pub local_cover_path: Option<String>,
    pub tags: Vec<String>,
    pub categories: Vec<String>,
    pub status: String,
    pub is_favorite: bool,
    pub is_downloaded: bool,
    pub is_imported: bool,
    pub last_played_at: Option<String>,
    pub play_count: i64,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolvedCatalogSwf {
    pub remote_url: String,
    /// Present when the SWF was cached locally. Play can still use `remote_url`.
    pub local_file_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Collection {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub cover_path: Option<String>,
    pub game_ids: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Download {
    pub id: String,
    pub game_id: String,
    pub title: String,
    pub url: String,
    pub status: String,
    pub progress: i64,
    pub total_bytes: Option<i64>,
    pub downloaded_bytes: Option<i64>,
    pub error: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultInfo {
    pub path: String,
    pub game_count: i64,
    pub storage_bytes: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgressEvent {
    pub download_id: String,
    pub game_id: String,
    pub progress: i64,
    pub downloaded_bytes: i64,
    pub total_bytes: Option<i64>,
    pub status: String,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthUser {
    pub id: String,
    pub display_name: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthState {
    pub onboarding_complete: bool,
    pub mode: String,
    pub user: Option<AuthUser>,
}
