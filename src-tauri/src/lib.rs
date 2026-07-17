mod auth;
mod commands;
mod db;
mod game_saves;
mod models;
mod providers;
mod storage;
mod swf_cover;

use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use commands::AppState;
use db::Database;
use storage::VaultPaths;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let paths = VaultPaths::new().expect("failed to initialize vault paths");
    let database = Arc::new(Database::new(paths).expect("failed to initialize database"));

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(AppState {
            db: database,
            download_controls: Mutex::new(HashMap::new()),
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_vault_info,
            commands::list_vault_games,
            commands::get_vault_game,
            commands::save_vault_game,
            commands::toggle_favorite,
            commands::record_play,
            commands::list_collections,
            commands::create_collection,
            commands::add_game_to_collection,
            commands::remove_game_from_collection,
            commands::update_collection,
            commands::delete_collection,
            commands::list_downloads,
            commands::import_swf,
            commands::queue_download,
            commands::retry_download,
            commands::delete_download,
            commands::delete_vault_game,
            commands::export_vault,
            commands::import_vault,
            commands::import_vault_file,
            commands::fetch_provider_catalog,
            commands::fetch_all_provider_catalog,
            commands::resolve_catalog_swf,
            commands::cancel_download,
            commands::pause_download,
            commands::get_auth_state,
            commands::complete_onboarding,
            commands::list_game_save_slots,
            commands::read_game_save_slot,
            commands::write_game_save_slot,
            commands::delete_game_save_slot,
            commands::clear_game_save_progress,
            commands::update_game_metadata,
            commands::update_game_cover,
            commands::set_game_status,
            commands::delete_local_copy,
            commands::clear_catalog_cache,
            commands::list_app_preferences,
            commands::set_app_preference,
            commands::list_swf_in_folder,
            commands::get_storage_breakdown,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
