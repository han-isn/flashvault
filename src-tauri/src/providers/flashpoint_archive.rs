use super::base_game;
use crate::models::Game;

const PROVIDER_ID: &str = "flashpoint-archive";
const SEARCH_PAGE_SIZE: usize = 100;
const BASE_SEARCH: &str = "https://flashpointarchive.org/search?advanced=true\
&field=library&filter=whitelist&value=arcade\
&field=platforms&filter=whitelist&value=Flash\
&sort=title&dir=asc";

fn client() -> reqwest::blocking::Client {
    reqwest::blocking::Client::builder()
        .user_agent(super::BROWSER_USER_AGENT)
        .timeout(std::time::Duration::from_secs(25))
        .redirect(reqwest::redirect::Policy::limited(8))
        .build()
        .expect("http client")
}

fn percent_encode_component(value: &str) -> String {
    let mut out = String::with_capacity(value.len() * 3);
    for byte in value.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(byte as char)
            }
            b' ' => out.push('+'),
            _ => out.push_str(&format!("%{byte:02X}")),
        }
    }
    out
}

fn build_search_url(query: &str, page: usize) -> String {
    let mut url = format!("{BASE_SEARCH}&page={page}");
    let trimmed = query.trim();
    if !trimmed.is_empty() {
        url.push_str(&format!(
            "&field=generic&filter=whitelist&value={}",
            percent_encode_component(trimmed)
        ));
    }
    url
}

pub(crate) fn logo_url(id: &str) -> Option<String> {
    media_url("Logos", id)
}

pub(crate) fn screenshot_url(id: &str) -> Option<String> {
    media_url("Screenshots", id)
}

fn media_url(kind: &str, id: &str) -> Option<String> {
    let id = id.trim();
    if id.len() < 4 {
        return None;
    }
    let a = &id[0..2];
    let b = &id[2..4];
    Some(format!(
        "https://infinity.unstable.life/images/{kind}/{a}/{b}/{id}.png?type=jpg"
    ))
}

#[derive(Debug, Clone)]
struct SearchHit {
    id: String,
    title: String,
    creator: Option<String>,
    tags: Vec<String>,
    logo: Option<String>,
}

fn decode_html_entities(value: &str) -> String {
    value
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&apos;", "'")
}

fn strip_tags(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    let mut in_tag = false;
    for ch in value.chars() {
        match ch {
            '<' => in_tag = true,
            '>' => in_tag = false,
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    decode_html_entities(out.trim())
}

fn extract_between<'a>(haystack: &'a str, start_marker: &str, end_marker: &str) -> Option<&'a str> {
    let start = haystack.find(start_marker)? + start_marker.len();
    let rest = &haystack[start..];
    let end = rest.find(end_marker)?;
    Some(&rest[..end])
}

fn extract_attr<'a>(haystack: &'a str, attr: &str) -> Option<&'a str> {
    let marker = format!("{attr}=\"");
    extract_between(haystack, &marker, "\"")
}

fn looks_like_uuid(value: &str) -> bool {
    value.len() == 36
        && value.as_bytes().iter().enumerate().all(|(i, b)| match i {
            8 | 13 | 18 | 23 => *b == b'-',
            _ => b.is_ascii_hexdigit(),
        })
}

fn parse_search_hits(html: &str) -> Vec<SearchHit> {
    let mut hits = Vec::new();
    let mut seen = std::collections::HashSet::new();
    let mut rest = html;

    // Exact class token — avoid matching fp-search-result-logo / -title / etc.
    const RESULT_MARKER: &str = r#"class="fp-search-result">"#;
    while let Some(idx) = rest.find(RESULT_MARKER) {
        rest = &rest[idx..];
        let next = rest[RESULT_MARKER.len()..]
            .find(RESULT_MARKER)
            .map(|i| i + RESULT_MARKER.len())
            .unwrap_or(rest.len());
        let block = &rest[..next];
        rest = &rest[next.min(rest.len())..];

        let Some(id_raw) = block
            .find("/view?id=")
            .map(|i| &block[i + "/view?id=".len()..])
            .and_then(|s| s.get(..36))
        else {
            continue;
        };
        if !looks_like_uuid(id_raw) {
            continue;
        }
        let id = id_raw.to_ascii_lowercase();
        if !seen.insert(id.clone()) {
            continue;
        }

        let title = block
            .find(r#"class="fp-search-result-title""#)
            .and_then(|i| {
                let slice = &block[i..];
                let after_gt = slice.find('>')? + 1;
                let inner = &slice[after_gt..];
                let end = inner.find("</a>")?;
                Some(strip_tags(&inner[..end]))
            })
            .filter(|t| !t.is_empty())
            .unwrap_or_else(|| id.clone());

        let creator = block
            .find(r#"class="fp-search-result-creator""#)
            .and_then(|i| {
                let slice = &block[i..];
                let after_gt = slice.find('>')? + 1;
                let inner = &slice[after_gt..];
                let end = inner.find("</span>")?;
                let raw = strip_tags(&inner[..end]);
                let cleaned = raw.trim_start_matches("by ").trim().to_string();
                if cleaned.is_empty() {
                    None
                } else {
                    Some(cleaned)
                }
            });

        let tags = block
            .find(r#"class="fp-search-result-tags""#)
            .and_then(|i| {
                let slice = &block[i..];
                let after_gt = slice.find('>')? + 1;
                let inner = &slice[after_gt..];
                let end = inner.find("</span>")?;
                Some(
                    strip_tags(&inner[..end])
                        .split(" - ")
                        .map(|t| t.trim().to_string())
                        .filter(|t| !t.is_empty())
                        .collect::<Vec<_>>(),
                )
            })
            .unwrap_or_default();

        let logo = extract_attr(block, "data-src")
            .filter(|u| u.contains("/images/Logos/"))
            .map(|u| u.to_string())
            .or_else(|| logo_url(&id));

        hits.push(SearchHit {
            id,
            title,
            creator,
            tags,
            logo,
        });
    }

    hits
}

fn fetch_search_page(query: &str, page: usize) -> Result<Vec<SearchHit>, String> {
    let url = build_search_url(query, page.max(1));
    let response = client()
        .get(&url)
        .send()
        .map_err(|e| format!("Flashpoint Archive request failed: {e}"))?;

    if !response.status().is_success() {
        return Err(format!(
            "Flashpoint Archive returned HTTP {}",
            response.status()
        ));
    }

    let html = response
        .text()
        .map_err(|e| format!("Flashpoint Archive body read failed: {e}"))?;
    Ok(parse_search_hits(&html))
}

fn hit_to_game(hit: SearchHit) -> Game {
    let source_url = format!("https://flashpointarchive.org/view?id={}", hit.id);
    let description = hit.creator.map(|c| format!("by {c}"));
    let mut categories = vec!["Arcade".to_string(), "Flash".to_string()];
    if let Some(first_tag) = hit.tags.first() {
        if !categories.iter().any(|c| c.eq_ignore_ascii_case(first_tag)) {
            categories.push(first_tag.clone());
        }
    }

    let mut game = base_game(
        &format!("catalog-fp-{}", hit.id),
        hit.title,
        description,
        PROVIDER_ID,
        &hit.id,
        source_url,
        None,
        None,
        hit.logo.or_else(|| logo_url(&hit.id)),
        categories,
        {
            let mut tags = hit.tags;
            tags.push("flashpoint".to_string());
            tags.push("flash".to_string());
            tags
        },
    );
    // Launch URL is resolved on play from the view page.
    game.status = "downloadable".to_string();
    game
}

pub fn fetch_games(query: &str, limit: usize, offset: usize) -> Result<Vec<Game>, String> {
    if limit == 0 {
        return Ok(Vec::new());
    }

    let mut collected = Vec::with_capacity(limit);
    let start_page = offset / SEARCH_PAGE_SIZE + 1;
    let mut skip = offset % SEARCH_PAGE_SIZE;
    let mut page = start_page;

    while collected.len() < limit {
        let hits = fetch_search_page(query, page)?;
        if hits.is_empty() {
            break;
        }

        let page_len = hits.len();
        for hit in hits.into_iter().skip(skip) {
            collected.push(hit_to_game(hit));
            if collected.len() >= limit {
                break;
            }
        }
        skip = 0;

        if page_len < SEARCH_PAGE_SIZE {
            break;
        }
        page += 1;

        // Safety: don't fan out forever on a single request.
        if page > start_page + 3 {
            break;
        }
    }

    Ok(collected)
}

fn extract_launch_command(html: &str) -> Option<String> {
    let marker = "Launch Command:</th>";
    let idx = html.find(marker)?;
    let after = &html[idx + marker.len()..];
    let td_start = after.find("<td>")? + 4;
    let td = &after[td_start..];
    let td_end = td.find("</td>")?;
    let raw = strip_tags(&td[..td_end]);
    let cleaned = raw.trim().trim_matches('"').trim().to_string();
    if cleaned.is_empty() {
        None
    } else {
        Some(cleaned)
    }
}

pub(crate) fn normalize_swf_launch_url(raw: &str) -> Option<String> {
    let trimmed = raw.trim().trim_matches('"').trim();
    if trimmed.is_empty() {
        return None;
    }

    let lower = trimmed.to_ascii_lowercase();
    // Prefer direct SWF launch commands. HTML wrappers are not playable in Ruffle.
    if !lower.contains(".swf") {
        return None;
    }

    // Encode spaces so Url parsing / downloads succeed.
    let candidate = trimmed.replace(' ', "%20");
    let mut parsed = reqwest::Url::parse(&candidate).ok()?;
    if parsed.scheme() == "http" {
        let _ = parsed.set_scheme("https");
    }
    if parsed.scheme() != "https" {
        return None;
    }
    Some(parsed.to_string())
}

pub fn resolve_swf(provider_game_id: &str) -> Result<Option<String>, String> {
    let id = provider_game_id.trim();
    if id.is_empty() {
        return Ok(None);
    }

    let url = format!("https://flashpointarchive.org/view?id={id}");
    let response = client()
        .get(&url)
        .send()
        .map_err(|e| format!("Flashpoint view request failed: {e}"))?;

    if !response.status().is_success() {
        return Err(format!(
            "Flashpoint view returned HTTP {}",
            response.status()
        ));
    }

    let html = response
        .text()
        .map_err(|e| format!("Flashpoint view body read failed: {e}"))?;

    Ok(extract_launch_command(&html).and_then(|cmd| normalize_swf_launch_url(&cmd)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_logo_and_screenshot_urls() {
        let id = "140c4ef1-4661-400b-8973-9dd7362a1158";
        assert_eq!(
            logo_url(id).unwrap(),
            "https://infinity.unstable.life/images/Logos/14/0c/140c4ef1-4661-400b-8973-9dd7362a1158.png?type=jpg"
        );
        assert_eq!(
            screenshot_url(id).unwrap(),
            "https://infinity.unstable.life/images/Screenshots/14/0c/140c4ef1-4661-400b-8973-9dd7362a1158.png?type=jpg"
        );
    }

    #[test]
    fn normalizes_http_swf_launch() {
        let url = normalize_swf_launch_url(
            "http://cache.armorgames.com/files/games/achievement-unlocked-2893.swf",
        )
        .unwrap();
        assert!(url.starts_with("https://"));
        assert!(url.ends_with(".swf"));
    }

    #[test]
    fn rejects_html_launch_commands() {
        assert!(normalize_swf_launch_url("http://example.com/game/index.html").is_none());
    }

    #[test]
    #[ignore = "network"]
    fn live_browse_and_resolve_smoke() {
        let games = fetch_games("", 8, 0).expect("browse");
        assert!(!games.is_empty(), "expected Flashpoint browse results");
        assert!(games.iter().all(|g| g.provider_id.as_deref() == Some(PROVIDER_ID)));
        assert!(games.iter().all(|g| g.cover_url.is_some()));

        let searched = fetch_games("Achievement Unlocked", 5, 0).expect("search");
        assert!(
            searched.iter().any(|g| g.title.to_ascii_lowercase().contains("achievement")),
            "expected title match, got {:?}",
            searched.iter().map(|g| &g.title).collect::<Vec<_>>()
        );

        let id = searched
            .iter()
            .find(|g| g.title.eq_ignore_ascii_case("Achievement Unlocked"))
            .and_then(|g| g.provider_game_id.clone())
            .or_else(|| games[0].provider_game_id.clone())
            .expect("provider id");
        let swf = resolve_swf(&id).expect("resolve").expect("launch command");
        assert!(swf.starts_with("https://"), "{swf}");
        assert!(swf.to_ascii_lowercase().contains(".swf"), "{swf}");
    }

    #[test]
    fn parses_search_result_blocks() {
        let html = r#"
            <div class="fp-search-results">
                <div class="fp-search-result">
                    <a class="fp-search-result-logo" href="/view?id=140c4ef1-4661-400b-8973-9dd7362a1158" data-src="https://infinity.unstable.life/images/Logos/14/0c/140c4ef1-4661-400b-8973-9dd7362a1158.png?type=jpg"></a>
                    <div class="fp-search-result-text">
                        <div class="fp-search-result-header">
                            <a class="fp-search-result-title" href="/view?id=140c4ef1-4661-400b-8973-9dd7362a1158">Achievement Unlocked</a>
                            <span class="fp-search-result-creator">by John Cooney</span>
                        </div>
                        <div class="fp-search-result-info">Flash game - <span class="fp-search-result-tags">Platformer - Puzzle</span></div>
                    </div>
                </div>
            </div>
        "#;
        let hits = parse_search_hits(html);
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].title, "Achievement Unlocked");
        assert_eq!(hits[0].creator.as_deref(), Some("John Cooney"));
        assert_eq!(hits[0].tags, vec!["Platformer", "Puzzle"]);
    }
}
