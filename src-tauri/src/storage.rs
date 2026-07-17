use std::fs;
use std::path::{Path, PathBuf};

pub fn validate_game_id(game_id: &str) -> Result<(), String> {
    if game_id.is_empty() {
        return Err("Invalid game ID: empty".into());
    }
    if game_id.contains("..") || game_id.contains('/') || game_id.contains('\\') {
        return Err("Invalid game ID: path traversal characters".into());
    }
    Ok(())
}

#[derive(Clone)]
pub struct VaultPaths {
    pub root: PathBuf,
    pub db_path: PathBuf,
    pub games_dir: PathBuf,
}

impl VaultPaths {
    pub fn new() -> Result<Self, String> {
        let base = dirs::data_dir().ok_or("Could not resolve app data directory")?;
        let canonical = base.join("FlashVault");
        let legacy_swiff = base.join("Swiff");
        migrate_legacy_vault(&legacy_swiff, &canonical)?;
        fs::create_dir_all(&canonical).map_err(|e| e.to_string())?;
        let db_path = canonical.join("vault.db");
        let games_dir = canonical.join("games");
        fs::create_dir_all(&games_dir).map_err(|e| e.to_string())?;
        Ok(Self {
            root: canonical,
            db_path,
            games_dir,
        })
    }

    pub fn safe_game_dir(&self, game_id: &str) -> Result<PathBuf, String> {
        validate_game_id(game_id)?;
        let dir = self.games_dir.join(game_id);
        let canonical_games = self
            .games_dir
            .canonicalize()
            .map_err(|e| e.to_string())?;
        if dir.exists() {
            let canonical = dir.canonicalize().map_err(|e| e.to_string())?;
            if !canonical.starts_with(&canonical_games) {
                return Err("Invalid game ID: outside games directory".into());
            }
            return Ok(canonical);
        }
        Ok(canonical_games.join(game_id))
    }

    pub fn game_dir(&self, game_id: &str) -> Result<PathBuf, String> {
        self.safe_game_dir(game_id)
    }

    pub fn game_swf_path(&self, game_id: &str) -> Result<PathBuf, String> {
        Ok(self.safe_game_dir(game_id)?.join("game.swf"))
    }

    pub fn catalog_cache_swf_path(&self, catalog_game_id: &str) -> Result<PathBuf, String> {
        validate_game_id(catalog_game_id)?;
        Ok(self
            .games_dir
            .join("_catalog_cache")
            .join(catalog_game_id)
            .join("game.swf"))
    }

    pub fn ensure_catalog_cache_dir(&self, catalog_game_id: &str) -> Result<PathBuf, String> {
        validate_game_id(catalog_game_id)?;
        let dir = self
            .games_dir
            .join("_catalog_cache")
            .join(catalog_game_id);
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        Ok(dir)
    }

    pub fn ensure_game_dir(&self, game_id: &str) -> Result<PathBuf, String> {
        let dir = self.safe_game_dir(game_id)?;
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let canonical_games = self
            .games_dir
            .canonicalize()
            .map_err(|e| e.to_string())?;
        let canonical = dir.canonicalize().map_err(|e| e.to_string())?;
        if !canonical.starts_with(&canonical_games) {
            return Err("Invalid game ID: outside games directory".into());
        }
        Ok(canonical)
    }

    pub fn copy_swf(&self, game_id: &str, source: &Path) -> Result<PathBuf, String> {
        self.ensure_game_dir(game_id)?;
        let dest = self.game_swf_path(game_id)?;
        fs::copy(source, &dest).map_err(|e| e.to_string())?;
        Ok(dest)
    }

    pub fn write_metadata(&self, game_id: &str, metadata: &str) -> Result<(), String> {
        let path = self.safe_game_dir(game_id)?.join("metadata.json");
        fs::write(path, metadata).map_err(|e| e.to_string())
    }

    pub fn delete_game_files(&self, game_id: &str) -> Result<(), String> {
        let dir = self.safe_game_dir(game_id)?;
        if dir.exists() {
            fs::remove_dir_all(dir).map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub fn copy_cover_image(&self, game_id: &str, source: &Path) -> Result<PathBuf, String> {
        self.ensure_game_dir(game_id)?;
        let dest = self.safe_game_dir(game_id)?.join("cover.png");
        fs::copy(source, &dest).map_err(|e| e.to_string())?;
        Ok(dest)
    }
}

pub fn dir_size(path: &Path) -> Result<u64, String> {
    if !path.exists() {
        return Ok(0);
    }

    let mut total = 0u64;
    if path.is_file() {
        return fs::metadata(path)
            .map(|meta| meta.len())
            .map_err(|e| e.to_string());
    }

    for entry in fs::read_dir(path).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let entry_path = entry.path();
        if entry_path.is_dir() {
            total += dir_size(&entry_path)?;
        } else if let Ok(meta) = entry.metadata() {
            total += meta.len();
        }
    }

    Ok(total)
}

fn migrate_legacy_vault(legacy: &Path, canonical: &Path) -> Result<(), String> {
    if !legacy.exists() {
        return Ok(());
    }

    if canonical.exists()
        && (canonical.join("vault.db").exists() || directory_not_empty(canonical)?)
    {
        return Ok(());
    }

    if !canonical.exists() {
        fs::rename(legacy, canonical).map_err(|e| e.to_string())?;
        return Ok(());
    }

    copy_dir_all(legacy, canonical)?;
    Ok(())
}

fn directory_not_empty(path: &Path) -> Result<bool, String> {
    Ok(fs::read_dir(path)
        .map_err(|e| e.to_string())?
        .next()
        .is_some())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recognizes_swf_signatures() {
        assert!(looks_like_swf(b"FWS\x08"));
        assert!(looks_like_swf(b"CWS\x08"));
        assert!(looks_like_swf(b"ZWS\x08"));
        assert!(!looks_like_swf(b"HTML"));
    }

    #[test]
    fn rejects_invalid_game_ids() {
        assert!(validate_game_id("").is_err());
        assert!(validate_game_id("../escape").is_err());
        assert!(validate_game_id("foo/bar").is_err());
        assert!(validate_game_id(r"foo\bar").is_err());
        assert!(validate_game_id("game-123").is_ok());
    }

    #[test]
    fn validates_download_urls() {
        assert!(validate_download_url("https://archive.org/download/foo/bar.swf").is_ok());
        assert!(validate_download_url("http://cache.armorgames.com/files/games/foo.swf").is_ok());
        assert!(validate_download_url("http://localhost/foo.swf").is_err());
        assert!(validate_download_url("http://evil.local/foo.swf").is_err());
        assert!(validate_download_url("ftp://archive.org/foo.swf").is_err());
    }

    #[test]
    fn includes_wayback_fallback_for_dead_hosts() {
        let candidates = swf_download_candidates(
            "https://www.wildstyledesign.com/dots/dots.swf",
        );
        assert!(candidates.iter().any(|url| url.contains("web.archive.org/web/0id_/")));
        assert!(candidates.iter().any(|url| url.contains("http://www.wildstyledesign.com")));
    }
}

fn copy_dir_all(from: &Path, to: &Path) -> Result<(), String> {
    fs::create_dir_all(to).map_err(|e| e.to_string())?;
    for entry in fs::read_dir(from).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let target = to.join(entry.file_name());
        if entry.path().is_dir() {
            copy_dir_all(&entry.path(), &target)?;
        } else {
            fs::copy(entry.path(), target).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

pub fn path_to_string(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

const SWF_USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const KNOWN_CDN_HOSTS: &[&str] = &[
    "archive.org",
    "web.archive.org",
    "infinity.unstable.life",
    "flashpointarchive.org",
    "ruffle.rs",
];

fn is_known_cdn_host(host: &str) -> bool {
    KNOWN_CDN_HOSTS
        .iter()
        .any(|known| host == *known || host.ends_with(&format!(".{known}")))
}

fn is_local_host(host: &str) -> bool {
    let host = host.to_ascii_lowercase();
    host == "localhost"
        || host.ends_with(".local")
        || host == "127.0.0.1"
        || host.starts_with("127.")
        || host == "::1"
        || host == "[::1]"
}

pub fn validate_download_url(url: &str) -> Result<String, String> {
    // Flashpoint launch commands often include spaces in filenames.
    let cleaned = url.trim().trim_matches('"').replace(' ', "%20");
    let mut parsed =
        reqwest::Url::parse(&cleaned).map_err(|_| "Invalid download URL".to_string())?;
    let host = parsed
        .host_str()
        .ok_or_else(|| "Invalid download URL: missing host".to_string())?
        .to_ascii_lowercase();

    if is_local_host(&host) {
        return Err("Download URL must not target localhost".into());
    }

    // Flashpoint points at thousands of legacy CDNs. Upgrade any public HTTP
    // SWF URL to HTTPS so downloads stay on the secure transport policy.
    if parsed.scheme() == "http" {
        let path = parsed.path().to_ascii_lowercase();
        let looks_like_swf = path.contains(".swf") || is_known_cdn_host(&host);
        if looks_like_swf {
            parsed
                .set_scheme("https")
                .map_err(|_| "Invalid download URL scheme".to_string())?;
        }
    }

    if parsed.scheme() != "https" {
        return Err("Download URL must use HTTPS".into());
    }

    Ok(parsed.to_string())
}

pub fn looks_like_swf(bytes: &[u8]) -> bool {
    bytes.len() >= 3
        && matches!(&bytes[0..3], b"FWS" | b"CWS" | b"ZWS")
}

/// Build download candidates for a Flash-era SWF URL.
/// Dead publisher hosts often still exist on the Wayback Machine.
pub(crate) fn swf_download_candidates(url: &str) -> Vec<String> {
    let cleaned = url.trim().trim_matches('"').replace(' ', "%20");
    let mut out = Vec::new();

    if let Ok(validated) = validate_download_url(&cleaned) {
        out.push(validated);
    }

    // Wayback captures are almost always under the original http:// URL.
    let http_form = if cleaned.starts_with("https://") {
        cleaned.replacen("https://", "http://", 1)
    } else {
        cleaned.clone()
    };
    let https_form = if cleaned.starts_with("http://") {
        cleaned.replacen("http://", "https://", 1)
    } else {
        cleaned.clone()
    };

    for original in [http_form.as_str(), https_form.as_str(), cleaned.as_str()] {
        let wayback = format!("https://web.archive.org/web/0id_/{original}");
        if !out.contains(&wayback) {
            out.push(wayback);
        }
    }

    out
}

pub fn download_swf_to_path(url: &str, dest: &Path) -> Result<(), String> {
    let url = validate_download_url(url)?;

    if dest.exists() {
        if let Ok(meta) = fs::metadata(dest) {
            if meta.len() > 0 {
                if let Ok(bytes) = fs::read(dest) {
                    if looks_like_swf(&bytes) {
                        return Ok(());
                    }
                }
            }
        }
    }

    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }

    let client = reqwest::blocking::Client::builder()
        .user_agent(SWF_USER_AGENT)
        .timeout(std::time::Duration::from_secs(120))
        .redirect(reqwest::redirect::Policy::limited(10))
        .build()
        .map_err(|e| e.to_string())?;

    let response = client
        .get(&url)
        .header("Accept", "*/*")
        .send()
        .map_err(|e| format!("SWF download failed: {e}"))?
        .error_for_status()
        .map_err(|e| format!("SWF download failed: {e}"))?;

    let bytes = response
        .bytes()
        .map_err(|e| format!("SWF download failed: {e}"))?;

    if !looks_like_swf(&bytes) {
        let _ = fs::remove_file(dest);
        return Err(format!(
            "Downloaded file is not a valid SWF ({} bytes)",
            bytes.len()
        ));
    }

    fs::write(dest, &bytes).map_err(|e| e.to_string())
}

/// Try the publisher URL, then Wayback Machine mirrors. Returns the URL that worked.
pub fn download_swf_to_path_with_fallbacks(url: &str, dest: &Path) -> Result<String, String> {
    let candidates = swf_download_candidates(url);
    if candidates.is_empty() {
        return Err("Invalid download URL".into());
    }

    let mut last_error = String::from("SWF download failed");
    for candidate in candidates {
        match download_swf_to_path(&candidate, dest) {
            Ok(()) => return Ok(candidate),
            Err(error) => last_error = error,
        }
    }
    Err(last_error)
}

pub fn list_swf_files_recursive(root: &Path) -> Result<Vec<String>, String> {
    if !root.exists() {
        return Err("Folder does not exist".into());
    }
    if !root.is_dir() {
        return Err("Path is not a folder".into());
    }

    let mut files = Vec::new();
    collect_swf_files(root, &mut files)?;
    files.sort();
    Ok(files)
}

fn collect_swf_files(dir: &Path, out: &mut Vec<String>) -> Result<(), String> {
    for entry in fs::read_dir(dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        if path.is_dir() {
            collect_swf_files(&path, out)?;
        } else if path
            .extension()
            .and_then(|ext| ext.to_str())
            .map(|ext| ext.eq_ignore_ascii_case("swf"))
            .unwrap_or(false)
        {
            out.push(path_to_string(&path));
        }
    }
    Ok(())
}
