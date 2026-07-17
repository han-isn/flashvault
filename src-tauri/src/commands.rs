use std::collections::HashMap;
use std::fs;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use chrono::Utc;
use futures_util::StreamExt;
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::fs::OpenOptions;
use tokio::io::AsyncWriteExt;
use uuid::Uuid;

use crate::db::Database;
use crate::game_saves::{self, GameSaveSnapshot, GameSaveSlotInfo};
use crate::models::{AuthState, Download, DownloadProgressEvent, Game, ResolvedCatalogSwf, VaultInfo};
use crate::storage::{
    dir_size, download_swf_to_path_with_fallbacks, looks_like_swf, path_to_string,
    validate_download_url,
};
use crate::swf_cover;

pub struct DownloadControl {
    pub cancel: AtomicBool,
    pub pause: AtomicBool,
}

impl DownloadControl {
    pub fn new() -> Self {
        Self {
            cancel: AtomicBool::new(false),
            pause: AtomicBool::new(false),
        }
    }
}

pub struct AppState {
    pub db: Arc<Database>,
    pub download_controls: Mutex<HashMap<String, Arc<DownloadControl>>>,
}

#[tauri::command]
pub fn get_vault_info(state: State<AppState>) -> Result<VaultInfo, String> {
    let games = state.db.list_games()?;
    let storage_bytes = dir_size(&state.db.paths().games_dir).unwrap_or(0);
    Ok(VaultInfo {
        path: state.db.vault_path(),
        game_count: games.len() as i64,
        storage_bytes: storage_bytes as i64,
    })
}

#[tauri::command]
pub fn list_vault_games(state: State<AppState>) -> Result<Vec<Game>, String> {
    state.db.list_games()
}

#[tauri::command]
pub fn get_vault_game(state: State<AppState>, game_id: String) -> Result<Option<Game>, String> {
    state.db.get_game(&game_id)
}

#[tauri::command]
pub fn save_vault_game(state: State<AppState>, game: Game) -> Result<Game, String> {
    state.db.upsert_game(&game)?;
    Ok(game)
}

#[tauri::command]
pub fn toggle_favorite(state: State<AppState>, game_id: String) -> Result<bool, String> {
    state.db.toggle_favorite(&game_id)
}

#[tauri::command]
pub fn record_play(state: State<AppState>, game_id: String) -> Result<Game, String> {
    state.db.record_play(&game_id)
}

#[tauri::command]
pub fn list_collections(state: State<AppState>) -> Result<Vec<crate::models::Collection>, String> {
    state.db.list_collections()
}

#[tauri::command]
pub fn create_collection(
    state: State<AppState>,
    name: String,
    description: Option<String>,
) -> Result<crate::models::Collection, String> {
    state.db.create_collection(name, description)
}

#[tauri::command]
pub fn add_game_to_collection(
    state: State<AppState>,
    collection_id: String,
    game_id: String,
) -> Result<(), String> {
    state.db.add_game_to_collection(&collection_id, &game_id)
}

#[tauri::command]
pub fn remove_game_from_collection(
    state: State<AppState>,
    collection_id: String,
    game_id: String,
) -> Result<(), String> {
    state.db.remove_game_from_collection(&collection_id, &game_id)
}

#[tauri::command]
pub fn update_collection(
    state: State<AppState>,
    collection_id: String,
    name: String,
    description: Option<String>,
) -> Result<crate::models::Collection, String> {
    state.db.update_collection(&collection_id, &name, description.as_deref())
}

#[tauri::command]
pub fn delete_collection(state: State<AppState>, collection_id: String) -> Result<(), String> {
    state.db.delete_collection(&collection_id)
}

#[tauri::command]
pub fn list_downloads(state: State<AppState>) -> Result<Vec<Download>, String> {
    state.db.list_downloads()
}

#[tauri::command]
pub fn import_swf(
    state: State<AppState>,
    source_path: String,
    title: Option<String>,
) -> Result<Game, String> {
    let source = Path::new(&source_path);
    if !source.exists() {
        return Err("Source file does not exist".into());
    }

    let canonical = source
        .canonicalize()
        .map_err(|e| e.to_string())?
        .to_string_lossy()
        .into_owned();

    if let Some(existing) = find_imported_game(&state, &canonical)? {
        return Err(format!(
            "Duplicate import: \"{}\" is already in your vault",
            existing.title
        ));
    }

    let file_name = source
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("imported.swf");

    let game_title = title
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| file_name.trim_end_matches(".swf").to_string());

    let id = format!("game-{}", Uuid::new_v4());
    let now = Utc::now().to_rfc3339();
    let dest = state.db.paths().copy_swf(&id, source)?;
    let local_path = path_to_string(&dest);
    let local_cover_path =
        swf_cover::extract_cover_from_swf(&dest, &id, state.db.paths());

    let metadata = serde_json::json!({
        "title": game_title,
        "importedFrom": canonical,
        "importedAt": now,
    });
    state
        .db
        .paths()
        .write_metadata(&id, &metadata.to_string())?;

    let game = Game {
        id,
        title: game_title,
        description: Some("Imported from your local library.".into()),
        provider_id: Some("user-import".into()),
        provider_game_id: None,
        source_type: "imported".into(),
        source_url: None,
        playable_url: None,
        download_url: None,
        local_file_path: Some(local_path),
        cover_url: None,
        local_cover_path,
        tags: vec!["imported".into()],
        categories: vec!["Arcade".into()],
        status: "imported".into(),
        is_favorite: false,
        is_downloaded: true,
        is_imported: true,
        last_played_at: None,
        play_count: 0,
        created_at: now.clone(),
        updated_at: now,
    };

    state.db.upsert_game(&game)?;
    Ok(game)
}

#[tauri::command]
pub async fn queue_download(
    app: AppHandle,
    state: State<'_, AppState>,
    game_id: String,
    title: String,
    url: String,
) -> Result<Download, String> {
    let url = validate_download_url(&url)?;

    let existing = state
        .db
        .list_downloads()?
        .into_iter()
        .find(|item| {
            item.game_id == game_id
                && (item.status == "queued"
                    || item.status == "downloading"
                    || item.status == "paused")
        });

    if let Some(download) = existing {
        return Ok(download);
    }

    let now = Utc::now().to_rfc3339();
    let download = Download {
        id: format!("dl-{}", Uuid::new_v4()),
        game_id: game_id.clone(),
        title: title.clone(),
        url: url.clone(),
        status: "queued".into(),
        progress: 0,
        total_bytes: None,
        downloaded_bytes: Some(0),
        error: None,
        created_at: now.clone(),
        updated_at: now,
    };

    state.db.upsert_download(&download)?;

    let db_clone = state.db.clone();
    let download_id_spawn = download.id.clone();
    let control = register_download_control(&state, &download.id)?;
    let app_handle = app.clone();

    tauri::async_runtime::spawn(async move {
        let result = run_download(
            app_handle.clone(),
            db_clone.clone(),
            download_id_spawn.clone(),
            game_id,
            title,
            url,
            control,
        )
        .await;
        if let Err(error) = &result {
            eprintln!("download failed: {error}");
            if let Ok(Some(mut row)) = db_clone.get_download(&download_id_spawn) {
                if row.status == "queued" || row.status == "downloading" {
                    let _ = fail_download(
                        &app_handle,
                        &db_clone,
                        &mut row,
                        error.clone(),
                    )
                    .await;
                }
            }
        }
        let managed = app_handle.state::<AppState>();
        clear_download_control(&managed, &download_id_spawn);
    });

    Ok(download)
}

#[tauri::command]
pub async fn retry_download(
    app: AppHandle,
    state: State<'_, AppState>,
    download_id: String,
) -> Result<Download, String> {
    let mut download = state
        .db
        .get_download(&download_id)?
        .ok_or_else(|| "Download not found".to_string())?;

    let now = Utc::now().to_rfc3339();
    let was_paused = download.status == "paused";
    download.status = "queued".into();
    if !was_paused {
        download.progress = 0;
        download.downloaded_bytes = Some(0);
    }
    download.error = None;
    download.updated_at = now;
    state.db.upsert_download(&download)?;

    let db_clone = state.db.clone();
    let id_spawn = download.id.clone();
    let game_id = download.game_id.clone();
    let title = download.title.clone();
    let url = download.url.clone();
    let control = register_download_control(&state, &download.id)?;
    let app_handle = app.clone();

    tauri::async_runtime::spawn(async move {
        let result = run_download(
            app_handle.clone(),
            db_clone.clone(),
            id_spawn.clone(),
            game_id,
            title,
            url,
            control,
        )
        .await;
        if let Err(error) = &result {
            eprintln!("download retry failed: {error}");
            if let Ok(Some(mut row)) = db_clone.get_download(&id_spawn) {
                if row.status == "queued" || row.status == "downloading" {
                    let _ = fail_download(&app_handle, &db_clone, &mut row, error.clone()).await;
                }
            }
        }
        let managed = app_handle.state::<AppState>();
        clear_download_control(&managed, &id_spawn);
    });

    Ok(download)
}

#[tauri::command]
pub fn delete_download(state: State<AppState>, download_id: String) -> Result<(), String> {
    if let Some(control) = state
        .download_controls
        .lock()
        .map_err(|e| e.to_string())?
        .get(&download_id)
    {
        control.cancel.store(true, Ordering::Relaxed);
    }
    clear_download_control(&state, &download_id);
    state.db.delete_download(&download_id)
}

#[tauri::command]
pub fn delete_vault_game(state: State<AppState>, game_id: String) -> Result<(), String> {
    game_saves::clear_all_save_slots(state.db.paths(), &game_id)?;
    state.db.delete_game(&game_id)?;
    state.db.paths().delete_game_files(&game_id)?;
    Ok(())
}

#[tauri::command]
pub fn export_vault(state: State<AppState>) -> Result<String, String> {
    let games = state.db.list_games()?;
    let collections = state.db.list_collections()?;
    let downloads = state.db.list_downloads()?;
    let payload = serde_json::json!({
        "exportedAt": Utc::now().to_rfc3339(),
        "vaultPath": state.db.vault_path(),
        "games": games,
        "collections": collections,
        "downloads": downloads,
    });
    serde_json::to_string_pretty(&payload).map_err(|e| e.to_string())
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct VaultImportPayload {
    games: Vec<Game>,
    collections: Vec<crate::models::Collection>,
}

#[tauri::command]
pub fn import_vault(state: State<AppState>, json: String) -> Result<serde_json::Value, String> {
    import_vault_payload(&state, &json)
}

#[tauri::command]
pub fn import_vault_file(state: State<AppState>, path: String) -> Result<serde_json::Value, String> {
    let json = std::fs::read_to_string(&path).map_err(|e| format!("Could not read file: {e}"))?;
    import_vault_payload(&state, &json)
}

fn import_vault_payload(state: &AppState, json: &str) -> Result<serde_json::Value, String> {
    let payload: VaultImportPayload =
        serde_json::from_str(&json).map_err(|e| format!("Invalid vault JSON: {e}"))?;

    let mut imported_games = 0;
    for game in &payload.games {
        state.db.upsert_game(game)?;
        imported_games += 1;
    }

    let mut imported_collections = 0;
    for collection in &payload.collections {
        state.db.import_collection(collection)?;
        imported_collections += 1;
    }

    Ok(serde_json::json!({
        "importedGames": imported_games,
        "importedCollections": imported_collections,
    }))
}

#[tauri::command]
pub async fn fetch_all_provider_catalog(
    state: State<'_, AppState>,
    query: Option<String>,
    limit: Option<usize>,
    offset: Option<usize>,
) -> Result<Vec<Game>, String> {
    let db = state.db.clone();
    let query = query.unwrap_or_default();
    let limit = limit.unwrap_or(48);
    let offset = offset.unwrap_or(0);

    tokio::task::spawn_blocking(move || {
        crate::providers::fetch_all_catalog_cached(&db, &query, limit, offset)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn fetch_provider_catalog(
    state: State<'_, AppState>,
    provider_id: String,
    query: Option<String>,
    limit: Option<usize>,
    offset: Option<usize>,
) -> Result<Vec<Game>, String> {
    let db = state.db.clone();
    let query = query.unwrap_or_default();
    let limit = limit.unwrap_or(40);
    let offset = offset.unwrap_or(0);

    tokio::task::spawn_blocking(move || {
        crate::providers::fetch_catalog_cached(&db, &provider_id, &query, limit, offset)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn resolve_catalog_swf(
    state: State<'_, AppState>,
    game_id: String,
    provider_id: String,
    provider_game_id: String,
) -> Result<Option<ResolvedCatalogSwf>, String> {
    let paths = state.db.paths().clone();
    tokio::task::spawn_blocking(move || {
        let remote_url = match crate::providers::resolve_swf_url(&provider_id, &provider_game_id)? {
            Some(url) => url,
            None => return Ok(None),
        };

        let cache_path = paths.catalog_cache_swf_path(&game_id)?;
        // Flashpoint launch hosts are often dead — try Wayback when the
        // publisher URL returns HTML/404. Prefer serving from local cache.
        let (working_url, local_file_path) =
            match download_swf_to_path_with_fallbacks(&remote_url, &cache_path) {
                Ok(url) => (url, Some(path_to_string(&cache_path))),
                Err(_error) => (remote_url, None),
            };

        Ok(Some(ResolvedCatalogSwf {
            remote_url: working_url,
            local_file_path,
        }))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn cancel_download(state: State<AppState>, download_id: String) -> Result<(), String> {
    if let Some(control) = state
        .download_controls
        .lock()
        .map_err(|e| e.to_string())?
        .get(&download_id)
    {
        control.cancel.store(true, Ordering::Relaxed);
    }
    Ok(())
}

#[tauri::command]
pub fn pause_download(state: State<AppState>, download_id: String) -> Result<(), String> {
    if let Some(control) = state
        .download_controls
        .lock()
        .map_err(|e| e.to_string())?
        .get(&download_id)
    {
        control.pause.store(true, Ordering::Relaxed);
    }
    Ok(())
}

fn register_download_control(
    state: &AppState,
    download_id: &str,
) -> Result<Arc<DownloadControl>, String> {
    let control = Arc::new(DownloadControl::new());
    state
        .download_controls
        .lock()
        .map_err(|e| e.to_string())?
        .insert(download_id.to_string(), control.clone());
    Ok(control)
}

fn clear_download_control(state: &AppState, download_id: &str) {
    if let Ok(mut controls) = state.download_controls.lock() {
        controls.remove(download_id);
    }
}

async fn run_download(
    app: AppHandle,
    db: Arc<Database>,
    download_id: String,
    game_id: String,
    title: String,
    url: String,
    control: Arc<DownloadControl>,
) -> Result<(), String> {
    let mut download = db
        .get_download(&download_id)?
        .ok_or_else(|| "Download not found".to_string())?;

    let now = Utc::now().to_rfc3339();
    download.status = "downloading".into();
    download.updated_at = now;
    db.upsert_download(&download)?;

    emit_progress(&app, &download)?;

    let url = validate_download_url(&url)?;
    let dest = db.paths().ensure_game_dir(&game_id)?;
    let file_path = dest.join("game.swf");

    let mut downloaded = download.downloaded_bytes.unwrap_or(0);
    if file_path.exists() {
        if let Ok(meta) = tokio::fs::metadata(&file_path).await {
            downloaded = meta.len() as i64;
            download.downloaded_bytes = Some(downloaded);
        }
    }
    let resume = downloaded > 0;

    let client = reqwest::Client::new();
    let mut request = client.get(&url);
    if resume {
        request = request.header(reqwest::header::RANGE, format!("bytes={downloaded}-"));
    }

    let response = request.send().await.map_err(|e| e.to_string())?;
    let status = response.status();
    if !status.is_success() && status.as_u16() != 206 {
        return fail_download(&app, &db, &mut download, "Download request failed".into()).await;
    }

    let total = if resume {
        download.total_bytes.or_else(|| {
            response
                .content_length()
                .map(|value| value as i64 + downloaded)
        })
    } else {
        response.content_length().map(|value| value as i64)
    };
    download.total_bytes = total;
    db.upsert_download(&download)?;

    let mut file = if resume {
        OpenOptions::new()
            .append(true)
            .open(&file_path)
            .await
            .map_err(|e| e.to_string())?
    } else {
        tokio::fs::File::create(&file_path)
            .await
            .map_err(|e| e.to_string())?
    };

    let mut stream = response.bytes_stream();
    let mut last_emitted_progress = download.progress as i32;

    while let Some(chunk) = stream.next().await {
        if control.cancel.load(Ordering::Relaxed) {
            let _ = tokio::fs::remove_file(&file_path).await;
            download.status = "failed".into();
            download.error = Some("Cancelled by user".into());
            download.downloaded_bytes = Some(0);
            download.progress = 0;
            download.updated_at = Utc::now().to_rfc3339();
            db.upsert_download(&download)?;
            emit_progress(&app, &download)?;
            return Ok(());
        }

        if control.pause.load(Ordering::Relaxed) {
            download.status = "paused".into();
            download.downloaded_bytes = Some(downloaded);
            if let Some(total_bytes) = total {
                if total_bytes > 0 {
                    download.progress =
                        ((downloaded as f64 / total_bytes as f64) * 100.0).min(100.0) as i64;
                }
            }
            download.updated_at = Utc::now().to_rfc3339();
            db.upsert_download(&download)?;
            emit_progress(&app, &download)?;
            return Ok(());
        }

        let chunk = chunk.map_err(|e| e.to_string())?;
        file.write_all(&chunk).await.map_err(|e| e.to_string())?;
        downloaded += chunk.len() as i64;

        let progress = if let Some(total_bytes) = total {
            if total_bytes > 0 {
                ((downloaded as f64 / total_bytes as f64) * 100.0).min(100.0) as i32
            } else {
                0
            }
        } else {
            0
        };

        download.downloaded_bytes = Some(downloaded);
        download.progress = progress as i64;
        download.updated_at = Utc::now().to_rfc3339();
        db.upsert_download(&download)?;

        if progress - last_emitted_progress >= 5 || progress >= 100 {
            emit_progress(&app, &download)?;
            last_emitted_progress = progress;
        }
    }

    file.flush().await.map_err(|e| e.to_string())?;

    let header = tokio::fs::read(&file_path)
        .await
        .map_err(|e| e.to_string())?;
    if !looks_like_swf(&header) {
        let _ = tokio::fs::remove_file(&file_path).await;
        return fail_download(
            &app,
            &db,
            &mut download,
            "Downloaded file is not a valid SWF".into(),
        )
        .await;
    }

    let now = Utc::now().to_rfc3339();
    download.status = "completed".into();
    download.progress = 100;
    download.downloaded_bytes = Some(downloaded);
    if download.total_bytes.is_none() {
        download.total_bytes = Some(downloaded);
    }
    download.updated_at = now;
    db.upsert_download(&download)?;
    emit_progress(&app, &download)?;

    let paths = db.paths().clone();
    let swf_path = file_path.clone();
    let gid = game_id.clone();
    let local_cover_path = tokio::task::spawn_blocking(move || {
        crate::swf_cover::extract_cover_from_swf(&swf_path, &gid, &paths)
    })
    .await
    .ok()
    .flatten();

    if let Some(mut game) = db.get_game(&game_id)? {
        game.is_downloaded = true;
        game.status = "downloaded".into();
        game.local_file_path = Some(path_to_string(&file_path));
        if local_cover_path.is_some() {
            game.local_cover_path = local_cover_path;
        }
        game.updated_at = Utc::now().to_rfc3339();
        db.upsert_game(&game)?;
    } else {
        let now = Utc::now().to_rfc3339();
        let game = Game {
            id: game_id,
            title,
            description: Some("Downloaded into your offline vault.".into()),
            provider_id: None,
            provider_game_id: None,
            source_type: "downloaded".into(),
            source_url: Some(url),
            playable_url: None,
            download_url: None,
            local_file_path: Some(path_to_string(&file_path)),
            cover_url: None,
            local_cover_path,
            tags: vec!["downloaded".into()],
            categories: vec!["Arcade".into()],
            status: "downloaded".into(),
            is_favorite: false,
            is_downloaded: true,
            is_imported: false,
            last_played_at: None,
            play_count: 0,
            created_at: now.clone(),
            updated_at: now,
        };
        db.upsert_game(&game)?;
    }

    Ok(())
}

async fn fail_download(
    app: &AppHandle,
    db: &Arc<Database>,
    download: &mut Download,
    error: String,
) -> Result<(), String> {
    download.status = "failed".into();
    download.error = Some(error);
    download.updated_at = Utc::now().to_rfc3339();
    db.upsert_download(download)?;
    emit_progress(app, download)?;
    Ok(())
}

fn emit_progress(app: &AppHandle, download: &Download) -> Result<(), String> {
    app.emit(
        "download-progress",
        DownloadProgressEvent {
            download_id: download.id.clone(),
            game_id: download.game_id.clone(),
            progress: download.progress,
            downloaded_bytes: download.downloaded_bytes.unwrap_or(0),
            total_bytes: download.total_bytes,
            status: download.status.clone(),
            error: download.error.clone(),
        },
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_auth_state(state: State<AppState>) -> Result<AuthState, String> {
    crate::auth::get_auth_state(&state.db)
}

#[tauri::command]
pub fn complete_onboarding(state: State<AppState>) -> Result<AuthState, String> {
    crate::auth::complete_onboarding(&state.db)
}

#[tauri::command]
pub fn list_game_save_slots(
    state: State<AppState>,
    game_id: String,
) -> Result<Vec<GameSaveSlotInfo>, String> {
    game_saves::list_save_slots(state.db.paths(), &game_id)
}

#[tauri::command]
pub fn read_game_save_slot(
    state: State<AppState>,
    game_id: String,
    slot: i32,
) -> Result<Option<GameSaveSnapshot>, String> {
    game_saves::read_save_slot(state.db.paths(), &game_id, slot)
}

#[tauri::command]
pub fn write_game_save_slot(
    state: State<AppState>,
    game_id: String,
    snapshot: GameSaveSnapshot,
) -> Result<(), String> {
    game_saves::write_save_slot(state.db.paths(), &game_id, snapshot)
}

#[tauri::command]
pub fn delete_game_save_slot(
    state: State<AppState>,
    game_id: String,
    slot: i32,
) -> Result<(), String> {
    game_saves::delete_save_slot(state.db.paths(), &game_id, slot)
}

#[tauri::command]
pub fn clear_game_save_progress(state: State<AppState>, game_id: String) -> Result<(), String> {
    game_saves::clear_all_save_slots(state.db.paths(), &game_id)
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateGameMetadataInput {
    pub game_id: String,
    pub title: Option<String>,
    pub description: Option<String>,
    pub tags: Option<Vec<String>>,
}

#[tauri::command]
pub fn update_game_metadata(
    state: State<AppState>,
    input: UpdateGameMetadataInput,
) -> Result<Game, String> {
    state.db.update_game_metadata(
        &input.game_id,
        input.title.as_deref(),
        input.description.as_deref(),
        input.tags.as_deref(),
    )
}

#[tauri::command]
pub fn update_game_cover(
    state: State<AppState>,
    game_id: String,
    source_path: String,
) -> Result<Game, String> {
    let source = Path::new(&source_path);
    if !source.exists() {
        return Err("Cover image file does not exist".into());
    }
    let dest = state.db.paths().copy_cover_image(&game_id, source)?;
    state
        .db
        .update_game_cover_path(&game_id, Some(path_to_string(&dest)))
}

#[tauri::command]
pub fn set_game_status(
    state: State<AppState>,
    game_id: String,
    status: String,
) -> Result<Game, String> {
    state.db.update_game_status(&game_id, &status)
}

#[tauri::command]
pub fn delete_local_copy(state: State<AppState>, game_id: String) -> Result<Game, String> {
    state.db.delete_local_copy(&game_id)
}

#[tauri::command]
pub fn clear_catalog_cache(state: State<AppState>) -> Result<usize, String> {
    state.db.clear_catalog_cache()
}

#[tauri::command]
pub fn list_app_preferences(
    state: State<AppState>,
) -> Result<std::collections::HashMap<String, String>, String> {
    state.db.list_preferences()
}

#[tauri::command]
pub fn set_app_preference(
    state: State<AppState>,
    key: String,
    value: String,
) -> Result<(), String> {
    state.db.set_preference(&key, &value)
}

#[tauri::command]
pub fn list_swf_in_folder(folder_path: String) -> Result<Vec<String>, String> {
    crate::storage::list_swf_files_recursive(Path::new(&folder_path))
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageBreakdown {
    pub games_bytes: i64,
    pub game_count: i64,
    pub catalog_cache_entries: i64,
}

#[tauri::command]
pub fn get_storage_breakdown(state: State<AppState>) -> Result<StorageBreakdown, String> {
    let games_bytes = dir_size(&state.db.paths().games_dir).unwrap_or(0) as i64;
    let game_count = state.db.list_games()?.len() as i64;
    let catalog_cache_entries = state.db.catalog_cache_count()?;
    Ok(StorageBreakdown {
        games_bytes,
        game_count,
        catalog_cache_entries,
    })
}

fn find_imported_game(state: &State<AppState>, canonical: &str) -> Result<Option<Game>, String> {
    for game in state.db.list_games()? {
        let meta_path = state.db.paths().game_dir(&game.id)?.join("metadata.json");
        if !meta_path.exists() {
            continue;
        }
        let text = fs::read_to_string(&meta_path).map_err(|e| e.to_string())?;
        let json: serde_json::Value = serde_json::from_str(&text).map_err(|e| e.to_string())?;
        if json.get("importedFrom").and_then(|value| value.as_str()) == Some(canonical) {
            return Ok(Some(game));
        }
    }
    Ok(None)
}
