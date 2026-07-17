use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::storage::VaultPaths;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GameSaveSnapshot {
    pub slot: i32,
    pub label: Option<String>,
    pub saved_at: String,
    pub entries: HashMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GameSaveSlotInfo {
    pub slot: i32,
    pub label: String,
    pub saved_at: String,
    pub entry_count: i32,
}

fn saves_dir(paths: &VaultPaths, game_id: &str) -> Result<PathBuf, String> {
    Ok(paths.safe_game_dir(game_id)?.join("saves"))
}

fn slot_path(paths: &VaultPaths, game_id: &str, slot: i32) -> Result<PathBuf, String> {
    let name = if slot == 0 {
        "autosave.json".to_string()
    } else {
        format!("slot-{slot}.json")
    };
    Ok(saves_dir(paths, game_id)?.join(name))
}

fn slot_label(slot: i32) -> String {
    if slot == 0 {
        "Autosave".to_string()
    } else {
        format!("Slot {slot}")
    }
}

pub fn list_save_slots(paths: &VaultPaths, game_id: &str) -> Result<Vec<GameSaveSlotInfo>, String> {
    let dir = saves_dir(paths, game_id)?;
    if !dir.exists() {
        return Ok(Vec::new());
    }

    let mut slots = Vec::new();
    for entry in fs::read_dir(&dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        if path.extension().and_then(|value| value.to_str()) != Some("json") {
            continue;
        }

        let text = fs::read_to_string(&path).map_err(|e| e.to_string())?;
        let snapshot: GameSaveSnapshot =
            serde_json::from_str(&text).map_err(|e| e.to_string())?;
        slots.push(GameSaveSlotInfo {
            slot: snapshot.slot,
            label: snapshot.label.unwrap_or_else(|| slot_label(snapshot.slot)),
            saved_at: snapshot.saved_at,
            entry_count: snapshot.entries.len() as i32,
        });
    }

    slots.sort_by_key(|item| item.slot);
    Ok(slots)
}

pub fn read_save_slot(
    paths: &VaultPaths,
    game_id: &str,
    slot: i32,
) -> Result<Option<GameSaveSnapshot>, String> {
    let path = slot_path(paths, game_id, slot)?;
    if !path.exists() {
        return Ok(None);
    }

    let text = fs::read_to_string(path).map_err(|e| e.to_string())?;
    let snapshot: GameSaveSnapshot =
        serde_json::from_str(&text).map_err(|e| e.to_string())?;
    Ok(Some(snapshot))
}

pub fn write_save_slot(
    paths: &VaultPaths,
    game_id: &str,
    snapshot: GameSaveSnapshot,
) -> Result<(), String> {
    paths.ensure_game_dir(game_id)?;
    let dir = saves_dir(paths, game_id)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

    let path = slot_path(paths, game_id, snapshot.slot)?;
    let payload = serde_json::to_string_pretty(&snapshot).map_err(|e| e.to_string())?;
    fs::write(path, payload).map_err(|e| e.to_string())
}

pub fn delete_save_slot(paths: &VaultPaths, game_id: &str, slot: i32) -> Result<(), String> {
    let path = slot_path(paths, game_id, slot)?;
    if path.exists() {
        fs::remove_file(path).map_err(|e| e.to_string())?;
    }

    cleanup_empty_dir(&saves_dir(paths, game_id)?);
    Ok(())
}

pub fn clear_all_save_slots(paths: &VaultPaths, game_id: &str) -> Result<(), String> {
    let dir = saves_dir(paths, game_id)?;
    if dir.exists() {
        fs::remove_dir_all(dir).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn cleanup_empty_dir(path: &Path) {
    if !path.exists() {
        return;
    }

    if let Ok(mut entries) = fs::read_dir(path) {
        if entries.next().is_none() {
            let _ = fs::remove_dir(path);
        }
    }
}
