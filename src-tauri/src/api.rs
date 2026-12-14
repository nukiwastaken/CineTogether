use crate::{
    error::{AppError, Result},
    keychain,
};
use reqwest::Client;
use serde::Serialize;
use serde_json::Value;
use std::{
    collections::{BTreeMap, HashMap},
    sync::Arc,
    time::{Duration, Instant},
};
use tauri::State;
use tokio::sync::{Mutex, RwLock, Semaphore};

const FAMILY_KEY: &str = include_str!(concat!(env!("OUT_DIR"), "/tmdb-family-key"));

fn family_key() -> Option<&'static str> {
    (!FAMILY_KEY.is_empty()).then_some(FAMILY_KEY)
}

async fn current_key() -> Result<Option<String>> {
    if let Some(key) = family_key() {
        return Ok(Some(key.to_owned()));
    }
    tauri::async_runtime::spawn_blocking(keychain::read)
        .await
        .map_err(|_| AppError::new("keychain", "Связка ключей недоступна."))?
}

fn require_personal_build() -> Result<()> {
    if family_key().is_some() {
        return Err(AppError::new(
            "embedded_key",
            "Для замены ключа TMDB установите новую семейную сборку.",
        ));
    }
    Ok(())
}

pub struct Api {
    client: Client,
    cache: Mutex<HashMap<String, (Instant, Value)>>,
    // Credential changes exclude in-flight reads, so deleted credentials cannot repopulate caches.
    credential: RwLock<()>,
    requests: Arc<Semaphore>,
}
impl Api {
    pub fn new() -> std::result::Result<Self, reqwest::Error> {
        Ok(Self {
            client: Client::builder()
                .timeout(Duration::from_secs(20))
                .connect_timeout(Duration::from_secs(8))
                .redirect(reqwest::redirect::Policy::none())
                .user_agent(concat!(
                    "CineTogether/",
                    env!("CARGO_PKG_VERSION"),
                    " (desktop)"
                ))
                .build()?,
            cache: Mutex::new(HashMap::new()),
            credential: RwLock::new(()),
            requests: Arc::new(Semaphore::new(6)),
        })
    }
}
fn network(error: reqwest::Error) -> AppError {
    // Never serialize reqwest errors: they may contain a URL with api_key.
    if error.is_timeout() {
        AppError::new("timeout", "TMDB не ответил за 20 секунд. Повторите запрос.")
    } else {
        AppError::new(
            "upstream",
            "Сервис недоступен. Проверьте подключение к интернету.",
        )
    }
}
fn status(status: reqwest::StatusCode) -> Result<()> {
    match status.as_u16() {
        200..=299 => Ok(()),
        401 | 403 => Err(AppError::new("rejected", "TMDB отклонил ключ или токен.")),
        404 => Err(AppError::new("not_found", "Данные не найдены.")),
        429 => Err(AppError::new(
            "rate_limited",
            "Лимит TMDB исчерпан. Подождите и повторите запрос.",
        )),
        _ => Err(AppError::new(
            "upstream",
            "Ошибка сервиса TMDB. Повторите позже.",
        )),
    }
}
fn allowed_path(path: &str) -> bool {
    let parts: Vec<_> = path.split('/').collect();
    match parts.as_slice() {
        ["", "configuration"] | ["", "trending", "movie", "week"] => true,
        ["", "genre", "movie" | "tv", "list"] => true,
        ["", "discover", "movie" | "tv"] | ["", "search", "movie" | "tv" | "multi"] => true,
        ["", "movie" | "tv", id] => numeric_id(id),
        ["", "movie" | "tv", id, "recommendations" | "external_ids" | "credits" | "images"] => {
            numeric_id(id)
        }
        _ => false,
    }
}
fn numeric_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 12 && id.bytes().all(|c| c.is_ascii_digit())
}
fn validate_request(path: &str, params: &BTreeMap<String, String>) -> Result<()> {
    const PARAMS: &[&str] = &[
        "query",
        "page",
        "vote_count.gte",
        "year",
        "first_air_date_year",
        "primary_release_year",
        "with_genres",
        "sort_by",
        "include_adult",
        "language",
    ];
    if !allowed_path(path)
        || params.len() > 12
        || params
            .iter()
            .any(|(k, v)| !PARAMS.contains(&k.as_str()) || v.len() > 1000)
    {
        return Err(AppError::new(
            "invalid_request",
            "Недопустимый запрос каталога.",
        ));
    }
    Ok(())
}
async fn request(
    api: &Api,
    path: &str,
    params: &BTreeMap<String, String>,
    key: &str,
) -> Result<Value> {
    let mut query = BTreeMap::from([
        ("language".to_string(), "ru-RU".to_string()),
        ("include_adult".to_string(), "false".to_string()),
    ]);
    query.extend(params.clone());
    let mut builder = api
        .client
        .get(format!("https://api.themoviedb.org/3{path}"))
        .header("accept", "application/json");
    if key.starts_with("eyJ") {
        builder = builder.bearer_auth(key);
    } else {
        query.insert("api_key".into(), key.into());
    }
    let response = builder.query(&query).send().await.map_err(network)?;
    status(response.status())?;
    response.json().await.map_err(network)
}
#[tauri::command]
pub async fn tmdb_request(
    api: State<'_, Api>,
    path: String,
    params: BTreeMap<String, String>,
) -> Result<Value> {
    validate_request(&path, &params)?;
    let _credential = api.credential.read().await;
    let key = current_key()
        .await?
        .ok_or_else(|| AppError::new("missing_key", "Добавьте ключ в Settings → API → TMDB."))?;
    let cache_key = format!(
        "{path}?{}",
        serde_json::to_string(&params).unwrap_or_default()
    );
    let ttl = if path.starts_with("/search/") || path.starts_with("/discover/") {
        Duration::from_secs(1800)
    } else {
        Duration::from_secs(21600)
    };
    {
        let cache = api.cache.lock().await;
        if let Some((at, value)) = cache.get(&cache_key) {
            if at.elapsed() < ttl {
                return Ok(value.clone());
            }
        }
    }
    let _permit = api
        .requests
        .acquire()
        .await
        .map_err(|_| AppError::new("upstream", "Каталог закрыт."))?;
    let value = request(&api, &path, &params, &key).await?;
    let mut cache = api.cache.lock().await;
    cache.retain(|_, (at, _)| at.elapsed() < Duration::from_secs(86400));
    if cache.len() >= 512 {
        if let Some(oldest) = cache
            .iter()
            .min_by_key(|(_, (at, _))| *at)
            .map(|(k, _)| k.clone())
        {
            cache.remove(&oldest);
        }
    }
    cache.insert(cache_key, (Instant::now(), value.clone()));
    Ok(value)
}
#[derive(Serialize)]
pub struct KeyStatus {
    configured: bool,
    embedded: bool,
}
#[tauri::command]
pub async fn tmdb_key_status() -> Result<KeyStatus> {
    Ok(KeyStatus {
        configured: current_key().await?.is_some(),
        embedded: family_key().is_some(),
    })
}
#[tauri::command]
pub async fn tmdb_key_save(api: State<'_, Api>, key: String) -> Result<()> {
    require_personal_build()?;
    let key = key.trim().to_owned();
    keychain::validate(&key)?;
    let _credential = api.credential.write().await;
    tauri::async_runtime::spawn_blocking(move || keychain::save(&key))
        .await
        .map_err(|_| AppError::new("keychain", "Связка ключей недоступна."))??;
    api.cache.lock().await.clear();
    Ok(())
}
#[tauri::command]
pub async fn tmdb_key_delete(api: State<'_, Api>) -> Result<()> {
    require_personal_build()?;
    let _credential = api.credential.write().await;
    tauri::async_runtime::spawn_blocking(keychain::delete)
        .await
        .map_err(|_| AppError::new("keychain", "Связка ключей недоступна."))??;
    api.cache.lock().await.clear();
    Ok(())
}
#[tauri::command]
pub async fn tmdb_test(api: State<'_, Api>, key: Option<String>) -> Result<()> {
    let _credential = api.credential.read().await;
    let candidate = match key {
        Some(key) if !key.trim().is_empty() => key.trim().to_owned(),
        _ => current_key()
            .await?
            .ok_or_else(|| AppError::new("missing_key", "Сначала введите ключ."))?,
    };
    keychain::validate(&candidate)?;
    request(&api, "/configuration", &BTreeMap::new(), &candidate)
        .await
        .map(|_| ())
}
#[tauri::command]
pub async fn wikidata_request(api: State<'_, Api>, qid: String) -> Result<Value> {
    if !qid.starts_with('Q') || !numeric_id(&qid[1..]) {
        return Err(AppError::new(
            "invalid_request",
            "Недопустимый ID Wikidata.",
        ));
    }
    let cache_key = format!("wikidata:{qid}");
    if let Some((at, value)) = api.cache.lock().await.get(&cache_key) {
        if at.elapsed() < Duration::from_secs(86400) {
            return Ok(value.clone());
        }
    }
    let _permit = api
        .requests
        .acquire()
        .await
        .map_err(|_| AppError::new("upstream", "Каталог закрыт."))?;
    let response = api
        .client
        .get(format!(
            "https://www.wikidata.org/wiki/Special:EntityData/{qid}.json"
        ))
        .send()
        .await
        .map_err(network)?;
    if response.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(Value::Null);
    }
    status(response.status())?;
    let value: Value = response.json().await.map_err(network)?;
    let mut cache = api.cache.lock().await;
    if cache.len() < 512 {
        cache.insert(cache_key, (Instant::now(), value.clone()));
    }
    Ok(value)
}
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn family_build_uses_embedded_key_and_disables_keychain_changes() {
        let family_build = std::env::var_os("CINETOGETHER_FAMILY_KEY_FILE").is_some();
        assert_eq!(family_key().is_some(), family_build);
        assert_eq!(require_personal_build().is_err(), family_build);

        if family_build {
            tauri::async_runtime::block_on(async {
                let status = tmdb_key_status().await.unwrap();
                assert!(status.configured && status.embedded);
                assert!(current_key().await.unwrap().as_deref() == family_key());
            });
        }
    }

    #[test]
    #[ignore = "requires a private family build and network access to TMDB"]
    fn family_catalog_online() {
        tauri::async_runtime::block_on(async {
            let key = family_key().expect("Build with a family credential");
            let api = Api::new().unwrap();
            let query = BTreeMap::from([("query".to_string(), "Interstellar".to_string())]);
            let response = request(&api, "/search/movie", &query, key).await.unwrap();
            assert!(response["results"].as_array().is_some_and(|movies| {
                movies.iter().any(|movie| movie["poster_path"].is_string())
            }));
        });
    }

    #[test]
    fn restricts_remote_transport() {
        assert!(allowed_path("/movie/157336/recommendations"));
        for path in [
            "https://evil.test",
            "/movie/../configuration",
            "/authentication/token/new",
            "/movie/1?api_key=bad",
        ] {
            assert!(!allowed_path(path));
        }
        assert!(validate_request(
            "/movie/1",
            &BTreeMap::from([("api_key".into(), "secret".into())])
        )
        .is_err());
    }
    #[test]
    fn maps_http_errors() {
        assert_eq!(
            status(reqwest::StatusCode::UNAUTHORIZED).unwrap_err().code,
            "rejected"
        );
        assert_eq!(
            status(reqwest::StatusCode::TOO_MANY_REQUESTS)
                .unwrap_err()
                .code,
            "rate_limited"
        );
    }
    #[test]
    fn rejects_invalid_credential_without_exposing_it() {
        assert!(keychain::validate("not a key").is_err());
        assert!(keychain::validate(&"a".repeat(32)).is_ok());
        assert!(
            !serde_json::to_string(&keychain::validate("SECRET_TEST_VALUE").unwrap_err())
                .unwrap()
                .contains("SECRET_TEST_VALUE")
        );
    }
}
