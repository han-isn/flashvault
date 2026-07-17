mod flashpoint_archive;

use chrono::{DateTime, Utc};
use std::collections::HashSet;

use crate::models::Game;

const DEFAULT_CACHE_TTL_SECS: i64 = 3600;
const SEARCH_CACHE_TTL_SECS: i64 = 300;

pub(crate) const BROWSER_USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

/// Sole live catalog provider.
pub const ALL_PROVIDERS: [&str; 1] = ["flashpoint-archive"];

const DEFAULT_DISABLED_PROVIDERS: [&str; 0] = [];

pub fn fetch_catalog(
    provider_id: &str,
    query: &str,
    limit: usize,
    offset: usize,
) -> Result<Vec<Game>, String> {
    match provider_id {
        "flashpoint-archive" => flashpoint_archive::fetch_games(query, limit, offset),
        other => Err(format!("Unsupported provider: {other}")),
    }
}

pub fn fetch_all_catalog_cached(
    db: &crate::db::Database,
    query: &str,
    limit: usize,
    offset: usize,
) -> Result<Vec<Game>, String> {
    fetch_catalog_cached(db, "flashpoint-archive", query, limit, offset)
}

pub fn fetch_catalog_cached(
    db: &crate::db::Database,
    provider_id: &str,
    query: &str,
    limit: usize,
    offset: usize,
) -> Result<Vec<Game>, String> {
    if !is_provider_enabled(db, provider_id) {
        return Ok(Vec::new());
    }

    let mode = cache_mode_prefix(query);
    let cache_key = format!(
        "{mode}:{provider_id}:{}:{limit}:{offset}",
        query.trim().to_lowercase()
    );

    if let Some((payload, fetched_at)) = db.get_catalog_cache(&cache_key)? {
        if cache_is_fresh_for_query(db, &fetched_at, query) {
            if let Ok(games) = serde_json::from_str::<Vec<Game>>(&payload) {
                return Ok(games);
            }
        }
    }

    let mut games = fetch_catalog_with_health(db, provider_id, query, limit, offset)?;
    if !query.trim().is_empty() {
        games = rank_search_results(games, query);
    }
    if let Ok(payload) = serde_json::to_string(&games) {
        let _ = db.set_catalog_cache(&cache_key, provider_id, &payload);
    }
    Ok(games)
}

fn fetch_catalog_with_health(
    db: &crate::db::Database,
    provider_id: &str,
    query: &str,
    limit: usize,
    offset: usize,
) -> Result<Vec<Game>, String> {
    match fetch_catalog(provider_id, query, limit, offset) {
        Ok(games) => {
            let _ = db.record_provider_health(provider_id, true, None);
            let _ = db.set_preference(
                &format!("provider_last_count_{provider_id}"),
                &games.len().to_string(),
            );
            Ok(games)
        }
        Err(error) => {
            let _ = db.record_provider_health(provider_id, false, Some(&error));
            Err(error)
        }
    }
}

pub fn rank_search_results(mut games: Vec<Game>, query: &str) -> Vec<Game> {
    let normalized = query.trim().to_lowercase();
    if normalized.is_empty() {
        return games;
    }

    games.sort_by(|left, right| {
        search_rank(left, &normalized)
            .cmp(&search_rank(right, &normalized))
            .then_with(|| left.title.to_lowercase().cmp(&right.title.to_lowercase()))
    });
    games
}

pub(crate) fn search_rank(game: &Game, query: &str) -> u8 {
    let title = game.title.to_lowercase();
    let description = game.description.as_deref().unwrap_or("").to_lowercase();
    let mut rank: u8 = if title == query {
        0
    } else if title.starts_with(query) {
        1
    } else if title.split_whitespace().any(|word| word.starts_with(query)) {
        2
    } else if title.contains(query) {
        3
    } else if description.contains(query) {
        4
    } else {
        5
    };

    if game.playable_url.is_none() && game.download_url.is_none() {
        rank = rank.saturating_add(10);
    }

    rank
}

fn cache_mode_prefix(query: &str) -> &'static str {
    if query.trim().is_empty() {
        "browse"
    } else {
        "search"
    }
}

fn is_provider_enabled(db: &crate::db::Database, provider_id: &str) -> bool {
    if !ALL_PROVIDERS.contains(&provider_id) {
        return true;
    }
    !disabled_provider_set(db).contains(provider_id)
}

fn disabled_provider_set(db: &crate::db::Database) -> HashSet<String> {
    db.get_preference("disabled_providers")
        .ok()
        .flatten()
        .and_then(|value| serde_json::from_str::<Vec<String>>(&value).ok())
        .map(|items| items.into_iter().collect())
        .unwrap_or_else(|| {
            DEFAULT_DISABLED_PROVIDERS
                .iter()
                .map(|id| (*id).to_string())
                .collect()
        })
}

fn cache_ttl_secs(db: &crate::db::Database) -> i64 {
    db.get_preference("catalog_cache_ttl_secs")
        .ok()
        .flatten()
        .and_then(|value| value.parse().ok())
        .unwrap_or(DEFAULT_CACHE_TTL_SECS)
}

fn cache_is_fresh_for_query(db: &crate::db::Database, fetched_at: &str, query: &str) -> bool {
    let ttl = if query.trim().is_empty() {
        cache_ttl_secs(db)
    } else {
        SEARCH_CACHE_TTL_SECS
    };
    DateTime::parse_from_rfc3339(fetched_at)
        .map(|value| (Utc::now() - value.with_timezone(&Utc)).num_seconds() < ttl)
        .unwrap_or(false)
}

pub fn resolve_swf_url(provider_id: &str, provider_game_id: &str) -> Result<Option<String>, String> {
    match provider_id {
        "flashpoint-archive" => flashpoint_archive::resolve_swf(provider_game_id),
        _ => Ok(None),
    }
}

pub(crate) fn base_game(
    id: &str,
    title: String,
    description: Option<String>,
    provider_id: &str,
    provider_game_id: &str,
    source_url: String,
    playable_url: Option<String>,
    download_url: Option<String>,
    cover_url: Option<String>,
    categories: Vec<String>,
    tags: Vec<String>,
) -> Game {
    let now = Utc::now().to_rfc3339();
    let status = if playable_url.is_some() || download_url.is_some() {
        if download_url.is_some() {
            "downloadable".to_string()
        } else {
            "playable-online".to_string()
        }
    } else {
        "unavailable".to_string()
    };

    Game {
        id: id.to_string(),
        title,
        description,
        provider_id: Some(provider_id.to_string()),
        provider_game_id: Some(provider_game_id.to_string()),
        source_type: "provider".to_string(),
        source_url: Some(source_url),
        playable_url,
        download_url,
        local_file_path: None,
        cover_url,
        local_cover_path: None,
        tags,
        categories,
        status,
        is_favorite: false,
        is_downloaded: false,
        is_imported: false,
        last_played_at: None,
        play_count: 0,
        created_at: now.clone(),
        updated_at: now,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unavailable_when_no_swf_urls() {
        let game = base_game(
            "x",
            "No SWF".to_string(),
            None,
            "test",
            "1",
            String::new(),
            None,
            None,
            None,
            vec![],
            vec![],
        );
        assert_eq!(game.status, "unavailable");
    }

    #[test]
    fn ranks_title_prefix_before_contains() {
        let games = vec![
            base_game(
                "a",
                "Zombie Shooter".to_string(),
                None,
                "test",
                "1",
                String::new(),
                None,
                None,
                None,
                vec![],
                vec![],
            ),
            base_game(
                "b",
                "Alien Hominid".to_string(),
                None,
                "test",
                "2",
                String::new(),
                None,
                None,
                None,
                vec![],
                vec![],
            ),
        ];
        let ranked = rank_search_results(games, "ali");
        assert_eq!(ranked[0].title, "Alien Hominid");
    }
}
