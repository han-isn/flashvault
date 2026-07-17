use std::sync::Mutex;

use chrono::Utc;
use rusqlite::{params, Connection};
use uuid::Uuid;

use crate::models::{Collection, Download, Game};
use crate::storage::{path_to_string, VaultPaths};

pub struct Database {
    conn: Mutex<Connection>,
    paths: VaultPaths,
}

impl Database {
    pub fn new(paths: VaultPaths) -> Result<Self, String> {
        let conn = Connection::open(&paths.db_path).map_err(|e| e.to_string())?;
        let db = Self {
            conn: Mutex::new(conn),
            paths,
        };
        db.migrate()?;
        db.seed_defaults()?;
        db.reconcile_interrupted_downloads()?;
        db.migrate_catalog_quality_defaults()?;
        Ok(db)
    }

    pub fn vault_path(&self) -> String {
        path_to_string(&self.paths.root)
    }

    fn migrate(&self) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS games (
              id TEXT PRIMARY KEY,
              title TEXT NOT NULL,
              description TEXT,
              provider_id TEXT,
              provider_game_id TEXT,
              source_type TEXT NOT NULL,
              source_url TEXT,
              playable_url TEXT,
              download_url TEXT,
              local_file_path TEXT,
              cover_url TEXT,
              local_cover_path TEXT,
              tags TEXT NOT NULL DEFAULT '[]',
              categories TEXT NOT NULL DEFAULT '[]',
              status TEXT NOT NULL,
              is_favorite INTEGER NOT NULL DEFAULT 0,
              is_downloaded INTEGER NOT NULL DEFAULT 0,
              is_imported INTEGER NOT NULL DEFAULT 0,
              last_played_at TEXT,
              play_count INTEGER NOT NULL DEFAULT 0,
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS collections (
              id TEXT PRIMARY KEY,
              name TEXT NOT NULL,
              description TEXT,
              cover_path TEXT,
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS collection_games (
              collection_id TEXT NOT NULL,
              game_id TEXT NOT NULL,
              added_at TEXT NOT NULL,
              PRIMARY KEY (collection_id, game_id)
            );

            CREATE TABLE IF NOT EXISTS downloads (
              id TEXT PRIMARY KEY,
              game_id TEXT NOT NULL,
              title TEXT NOT NULL,
              url TEXT NOT NULL,
              status TEXT NOT NULL,
              progress INTEGER NOT NULL DEFAULT 0,
              total_bytes INTEGER,
              downloaded_bytes INTEGER,
              error TEXT,
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS catalog_cache (
              cache_key TEXT PRIMARY KEY,
              provider_id TEXT NOT NULL,
              payload TEXT NOT NULL,
              fetched_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS app_preferences (
              key TEXT PRIMARY KEY,
              value TEXT NOT NULL
            );
            ",
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    fn seed_defaults(&self) -> Result<(), String> {
        let count: i64 = self
            .conn
            .lock()
            .map_err(|e| e.to_string())?
            .query_row("SELECT COUNT(*) FROM collections", [], |row| row.get(0))
            .map_err(|e| e.to_string())?;

        if count > 0 {
            return Ok(());
        }

        let now = Utc::now().to_rfc3339();
        let collections = [
            (
                "col-1",
                "Childhood Classics",
                "The games that defined after-school browser sessions.",
            ),
            ("col-2", "Tower Defense", "Mazes, upgrades, and one more round."),
            (
                "col-3",
                "Weird & Wonderful",
                "Strange ideas that aged better than they had any right to.",
            ),
        ];

        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        for (id, name, description) in collections {
            conn.execute(
                "INSERT INTO collections (id, name, description, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)",
                params![id, name, description, now, now],
            )
            .map_err(|e| e.to_string())?;
        }

        Ok(())
    }

    /// One-time: switch Discover to Flashpoint Archive as the sole catalog.
    /// Clears stale multi-provider cache entries from earlier builds.
    fn migrate_catalog_quality_defaults(&self) -> Result<(), String> {
        const FLAG: &str = "catalog_flashpoint_v1";
        if self.get_preference(FLAG)?.as_deref() == Some("1") {
            return Ok(());
        }

        self.set_preference("disabled_providers", "[]")?;
        let _ = self.clear_catalog_cache();
        self.set_preference(FLAG, "1")?;
        Ok(())
    }

    pub fn reconcile_interrupted_downloads(&self) -> Result<(), String> {
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE downloads
             SET status = 'failed',
                 error = 'Interrupted by app restart',
                 updated_at = ?1
             WHERE status IN ('queued', 'downloading')",
            params![now],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn list_games(&self) -> Result<Vec<Game>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare("SELECT * FROM games ORDER BY updated_at DESC")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], row_to_game)
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
    }

    pub fn get_game(&self, id: &str) -> Result<Option<Game>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare("SELECT * FROM games WHERE id = ?1")
            .map_err(|e| e.to_string())?;
        let mut rows = stmt
            .query_map(params![id], row_to_game)
            .map_err(|e| e.to_string())?;
        Ok(rows.next().transpose().map_err(|e| e.to_string())?)
    }

    pub fn upsert_game(&self, game: &Game) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO games (
              id, title, description, provider_id, provider_game_id, source_type,
              source_url, playable_url, download_url, local_file_path, cover_url,
              local_cover_path, tags, categories, status, is_favorite, is_downloaded,
              is_imported, last_played_at, play_count, created_at, updated_at
            ) VALUES (
              ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15,
              ?16, ?17, ?18, ?19, ?20, ?21, ?22
            )
            ON CONFLICT(id) DO UPDATE SET
              title=excluded.title,
              description=excluded.description,
              provider_id=excluded.provider_id,
              provider_game_id=excluded.provider_game_id,
              source_type=excluded.source_type,
              source_url=excluded.source_url,
              playable_url=excluded.playable_url,
              download_url=excluded.download_url,
              local_file_path=excluded.local_file_path,
              cover_url=excluded.cover_url,
              local_cover_path=excluded.local_cover_path,
              tags=excluded.tags,
              categories=excluded.categories,
              status=excluded.status,
              is_favorite=excluded.is_favorite,
              is_downloaded=excluded.is_downloaded,
              is_imported=excluded.is_imported,
              last_played_at=excluded.last_played_at,
              play_count=excluded.play_count,
              updated_at=excluded.updated_at",
            params![
                game.id,
                game.title,
                game.description,
                game.provider_id,
                game.provider_game_id,
                game.source_type,
                game.source_url,
                game.playable_url,
                game.download_url,
                game.local_file_path,
                game.cover_url,
                game.local_cover_path,
                serde_json::to_string(&game.tags).map_err(|e| e.to_string())?,
                serde_json::to_string(&game.categories).map_err(|e| e.to_string())?,
                game.status,
                game.is_favorite as i64,
                game.is_downloaded as i64,
                game.is_imported as i64,
                game.last_played_at,
                game.play_count,
                game.created_at,
                game.updated_at,
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn toggle_favorite(&self, id: &str) -> Result<bool, String> {
        let game = self
            .get_game(id)?
            .ok_or_else(|| "Game not found".to_string())?;
        let next = !game.is_favorite;
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE games SET is_favorite = ?1, updated_at = ?2 WHERE id = ?3",
            params![next as i64, now, id],
        )
        .map_err(|e| e.to_string())?;
        Ok(next)
    }

    pub fn record_play(&self, id: &str) -> Result<Game, String> {
        let mut game = self
            .get_game(id)?
            .ok_or_else(|| "Game not found".to_string())?;
        let now = Utc::now().to_rfc3339();
        game.play_count += 1;
        game.last_played_at = Some(now.clone());
        game.updated_at = now;
        self.upsert_game(&game)?;
        Ok(game)
    }

    pub fn list_collections(&self) -> Result<Vec<Collection>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare("SELECT id, name, description, cover_path, created_at, updated_at FROM collections ORDER BY updated_at DESC")
            .map_err(|e| e.to_string())?;
        let collections = stmt
            .query_map([], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, Option<String>>(2)?,
                    row.get::<_, Option<String>>(3)?,
                    row.get::<_, String>(4)?,
                    row.get::<_, String>(5)?,
                ))
            })
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        let mut result = Vec::new();
        for (id, name, description, cover_path, created_at, updated_at) in collections {
            let game_ids = Self::collection_game_ids_conn(&conn, &id)?;
            result.push(Collection {
                id,
                name,
                description,
                cover_path,
                game_ids,
                created_at,
                updated_at,
            });
        }
        Ok(result)
    }

    fn collection_game_ids_conn(
        conn: &Connection,
        collection_id: &str,
    ) -> Result<Vec<String>, String> {
        let mut stmt = conn
            .prepare(
                "SELECT game_id FROM collection_games WHERE collection_id = ?1 ORDER BY added_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![collection_id], |row| row.get(0))
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<String>, _>>()
            .map_err(|e| e.to_string())
    }

    pub fn create_collection(&self, name: String, description: Option<String>) -> Result<Collection, String> {
        let now = Utc::now().to_rfc3339();
        let id = format!("col-{}", Uuid::new_v4());
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO collections (id, name, description, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![id, name, description, now, now],
        )
        .map_err(|e| e.to_string())?;
        Ok(Collection {
            id,
            name,
            description,
            cover_path: None,
            game_ids: vec![],
            created_at: now.clone(),
            updated_at: now,
        })
    }

    pub fn add_game_to_collection(&self, collection_id: &str, game_id: &str) -> Result<(), String> {
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT OR IGNORE INTO collection_games (collection_id, game_id, added_at) VALUES (?1, ?2, ?3)",
            params![collection_id, game_id, now],
        )
        .map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE collections SET updated_at = ?1 WHERE id = ?2",
            params![now, collection_id],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn remove_game_from_collection(
        &self,
        collection_id: &str,
        game_id: &str,
    ) -> Result<(), String> {
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "DELETE FROM collection_games WHERE collection_id = ?1 AND game_id = ?2",
            params![collection_id, game_id],
        )
        .map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE collections SET updated_at = ?1 WHERE id = ?2",
            params![now, collection_id],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn update_collection(
        &self,
        collection_id: &str,
        name: &str,
        description: Option<&str>,
    ) -> Result<Collection, String> {
        let now = Utc::now().to_rfc3339();
        {
            let conn = self.conn.lock().map_err(|e| e.to_string())?;
            conn.execute(
                "UPDATE collections SET name = ?1, description = ?2, updated_at = ?3 WHERE id = ?4",
                params![name, description, now, collection_id],
            )
            .map_err(|e| e.to_string())?;
        }

        self.list_collections()?
            .into_iter()
            .find(|item| item.id == collection_id)
            .ok_or_else(|| "Collection not found".to_string())
    }

    pub fn delete_collection(&self, collection_id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "DELETE FROM collection_games WHERE collection_id = ?1",
            params![collection_id],
        )
        .map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM collections WHERE id = ?1", params![collection_id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn get_catalog_cache(&self, cache_key: &str) -> Result<Option<(String, String)>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare("SELECT payload, fetched_at FROM catalog_cache WHERE cache_key = ?1")
            .map_err(|e| e.to_string())?;
        let mut rows = stmt
            .query_map(params![cache_key], |row| {
                Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
            })
            .map_err(|e| e.to_string())?;
        Ok(rows.next().transpose().map_err(|e| e.to_string())?)
    }

    pub fn set_catalog_cache(
        &self,
        cache_key: &str,
        provider_id: &str,
        payload: &str,
    ) -> Result<(), String> {
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO catalog_cache (cache_key, provider_id, payload, fetched_at)
             VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(cache_key) DO UPDATE SET
               payload=excluded.payload,
               fetched_at=excluded.fetched_at",
            params![cache_key, provider_id, payload, now],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn clear_catalog_cache(&self) -> Result<usize, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let deleted = conn
            .execute("DELETE FROM catalog_cache", [])
            .map_err(|e| e.to_string())?;
        Ok(deleted)
    }

    pub fn catalog_cache_count(&self) -> Result<i64, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.query_row("SELECT COUNT(*) FROM catalog_cache", [], |row| row.get(0))
            .map_err(|e| e.to_string())
    }

    pub fn list_preferences(&self) -> Result<std::collections::HashMap<String, String>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare("SELECT key, value FROM app_preferences")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?)))
            .map_err(|e| e.to_string())?;
        let mut map = std::collections::HashMap::new();
        for row in rows {
            let (key, value) = row.map_err(|e| e.to_string())?;
            map.insert(key, value);
        }
        Ok(map)
    }

    pub fn update_game_metadata(
        &self,
        game_id: &str,
        title: Option<&str>,
        description: Option<&str>,
        tags: Option<&[String]>,
    ) -> Result<Game, String> {
        let mut game = self
            .get_game(game_id)?
            .ok_or_else(|| "Game not found".to_string())?;

        if let Some(value) = title {
            let trimmed = value.trim();
            if !trimmed.is_empty() {
                game.title = trimmed.to_string();
            }
        }
        if let Some(value) = description {
            game.description = if value.trim().is_empty() {
                None
            } else {
                Some(value.to_string())
            };
        }
        if let Some(value) = tags {
            game.tags = value.to_vec();
        }
        game.updated_at = Utc::now().to_rfc3339();
        self.upsert_game(&game)?;
        Ok(game)
    }

    pub fn update_game_status(&self, game_id: &str, status: &str) -> Result<Game, String> {
        let mut game = self
            .get_game(game_id)?
            .ok_or_else(|| "Game not found".to_string())?;
        game.status = status.to_string();
        game.updated_at = Utc::now().to_rfc3339();
        self.upsert_game(&game)?;
        Ok(game)
    }

    pub fn update_game_cover_path(
        &self,
        game_id: &str,
        local_cover_path: Option<String>,
    ) -> Result<Game, String> {
        let mut game = self
            .get_game(game_id)?
            .ok_or_else(|| "Game not found".to_string())?;
        game.local_cover_path = local_cover_path;
        game.updated_at = Utc::now().to_rfc3339();
        self.upsert_game(&game)?;
        Ok(game)
    }

    pub fn delete_local_copy(&self, game_id: &str) -> Result<Game, String> {
        let mut game = self
            .get_game(game_id)?
            .ok_or_else(|| "Game not found".to_string())?;

        let swf_path = self.paths.game_swf_path(game_id)?;
        if swf_path.exists() {
            std::fs::remove_file(&swf_path).map_err(|e| e.to_string())?;
        }

        game.local_file_path = None;
        game.is_downloaded = false;
        if game.is_imported {
            game.status = "unavailable".into();
        } else if game.playable_url.is_some() || game.download_url.is_some() {
            game.status = if game.download_url.is_some() {
                "downloadable".into()
            } else {
                "playable-online".into()
            };
        } else {
            game.status = "unavailable".into();
        }
        game.updated_at = Utc::now().to_rfc3339();
        self.upsert_game(&game)?;
        Ok(game)
    }

    pub fn record_provider_health(
        &self,
        provider_id: &str,
        ok: bool,
        message: Option<&str>,
    ) -> Result<(), String> {
        let payload = serde_json::json!({
            "providerId": provider_id,
            "ok": ok,
            "message": message,
            "checkedAt": Utc::now().to_rfc3339(),
        });
        self.set_preference(
            &format!("provider_health_{provider_id}"),
            &payload.to_string(),
        )
    }

    pub fn list_downloads(&self) -> Result<Vec<Download>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare("SELECT * FROM downloads ORDER BY updated_at DESC")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], row_to_download)
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
    }

    pub fn upsert_download(&self, download: &Download) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO downloads (
              id, game_id, title, url, status, progress, total_bytes, downloaded_bytes,
              error, created_at, updated_at
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
            ON CONFLICT(id) DO UPDATE SET
              status=excluded.status,
              progress=excluded.progress,
              total_bytes=excluded.total_bytes,
              downloaded_bytes=excluded.downloaded_bytes,
              error=excluded.error,
              updated_at=excluded.updated_at",
            params![
                download.id,
                download.game_id,
                download.title,
                download.url,
                download.status,
                download.progress,
                download.total_bytes,
                download.downloaded_bytes,
                download.error,
                download.created_at,
                download.updated_at,
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn get_download(&self, id: &str) -> Result<Option<Download>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare("SELECT * FROM downloads WHERE id = ?1")
            .map_err(|e| e.to_string())?;
        let mut rows = stmt
            .query_map(params![id], row_to_download)
            .map_err(|e| e.to_string())?;
        Ok(rows.next().transpose().map_err(|e| e.to_string())?)
    }

    pub fn delete_download(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM downloads WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn delete_game(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "DELETE FROM collection_games WHERE game_id = ?1",
            params![id],
        )
        .map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM games WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn import_collection(&self, collection: &Collection) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO collections (id, name, description, cover_path, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(id) DO UPDATE SET
               name=excluded.name,
               description=excluded.description,
               cover_path=excluded.cover_path,
               updated_at=excluded.updated_at",
            params![
                collection.id,
                collection.name,
                collection.description,
                collection.cover_path,
                collection.created_at,
                collection.updated_at,
            ],
        )
        .map_err(|e| e.to_string())?;

        conn.execute(
            "DELETE FROM collection_games WHERE collection_id = ?1",
            params![collection.id],
        )
        .map_err(|e| e.to_string())?;

        for game_id in &collection.game_ids {
            conn.execute(
                "INSERT OR IGNORE INTO collection_games (collection_id, game_id, added_at) VALUES (?1, ?2, ?3)",
                params![collection.id, game_id, collection.updated_at],
            )
            .map_err(|e| e.to_string())?;
        }

        Ok(())
    }

    pub fn set_preference(&self, key: &str, value: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO app_preferences (key, value) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![key, value],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn get_preference(&self, key: &str) -> Result<Option<String>, String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        let result = conn.query_row(
            "SELECT value FROM app_preferences WHERE key = ?1",
            params![key],
            |row| row.get(0),
        );
        match result {
            Ok(value) => Ok(Some(value)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(error) => Err(error.to_string()),
        }
    }

    pub fn delete_preference(&self, key: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|e| e.to_string())?;
        conn.execute("DELETE FROM app_preferences WHERE key = ?1", params![key])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn paths(&self) -> &VaultPaths {
        &self.paths
    }
}

fn row_to_game(row: &rusqlite::Row) -> rusqlite::Result<Game> {
    let tags: String = row.get("tags")?;
    let categories: String = row.get("categories")?;
    Ok(Game {
        id: row.get("id")?,
        title: row.get("title")?,
        description: row.get("description")?,
        provider_id: row.get("provider_id")?,
        provider_game_id: row.get("provider_game_id")?,
        source_type: row.get("source_type")?,
        source_url: row.get("source_url")?,
        playable_url: row.get("playable_url")?,
        download_url: row.get("download_url")?,
        local_file_path: row.get("local_file_path")?,
        cover_url: row.get("cover_url")?,
        local_cover_path: row.get("local_cover_path")?,
        tags: serde_json::from_str(&tags).unwrap_or_default(),
        categories: serde_json::from_str(&categories).unwrap_or_default(),
        status: row.get("status")?,
        is_favorite: row.get::<_, i64>("is_favorite")? != 0,
        is_downloaded: row.get::<_, i64>("is_downloaded")? != 0,
        is_imported: row.get::<_, i64>("is_imported")? != 0,
        last_played_at: row.get("last_played_at")?,
        play_count: row.get("play_count")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
    })
}

fn row_to_download(row: &rusqlite::Row) -> rusqlite::Result<Download> {
    Ok(Download {
        id: row.get("id")?,
        game_id: row.get("game_id")?,
        title: row.get("title")?,
        url: row.get("url")?,
        status: row.get("status")?,
        progress: row.get("progress")?,
        total_bytes: row.get("total_bytes")?,
        downloaded_bytes: row.get("downloaded_bytes")?,
        error: row.get("error")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::VaultPaths;

    fn test_db() -> Database {
        let dir = std::env::temp_dir().join(format!("flashvault-test-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let paths = VaultPaths {
            root: dir.clone(),
            db_path: dir.join("vault.db"),
            games_dir: dir.join("games"),
        };
        std::fs::create_dir_all(&paths.games_dir).unwrap();
        Database::new(paths).expect("test db")
    }

    #[test]
    fn preferences_round_trip() {
        let db = test_db();
        db.set_preference("theme", "dark").unwrap();
        assert_eq!(
            db.get_preference("theme").unwrap().as_deref(),
            Some("dark")
        );
    }

    #[test]
    fn clear_catalog_cache_removes_rows() {
        let db = test_db();
        db.set_catalog_cache("test:key", "flashpoint-archive", "[]").unwrap();
        assert_eq!(db.catalog_cache_count().unwrap(), 1);
        db.clear_catalog_cache().unwrap();
        assert_eq!(db.catalog_cache_count().unwrap(), 0);
    }

    #[test]
    fn update_game_metadata_changes_title() {
        let db = test_db();
        let now = chrono::Utc::now().to_rfc3339();
        let game = Game {
            id: "game-test".into(),
            title: "Before".into(),
            description: None,
            provider_id: None,
            provider_game_id: None,
            source_type: "imported".into(),
            source_url: None,
            playable_url: None,
            download_url: None,
            local_file_path: None,
            cover_url: None,
            local_cover_path: None,
            tags: vec![],
            categories: vec![],
            status: "imported".into(),
            is_favorite: false,
            is_downloaded: false,
            is_imported: true,
            last_played_at: None,
            play_count: 0,
            created_at: now.clone(),
            updated_at: now,
        };
        db.upsert_game(&game).unwrap();
        let updated = db
            .update_game_metadata("game-test", Some("After"), None, None)
            .unwrap();
        assert_eq!(updated.title, "After");
    }
}
