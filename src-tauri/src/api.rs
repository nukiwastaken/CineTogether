use crate::error::{AppError, Result};
use reqwest::Client;
use serde_json::Value;
use std::{
    collections::HashMap,
    sync::Arc,
    time::{Duration, Instant},
};
use tauri::State;
use tokio::sync::{Mutex, Semaphore};

pub struct Api {
    client: Client,
    cache: Mutex<HashMap<String, (Instant, Value)>>,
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
            requests: Arc::new(Semaphore::new(6)),
        })
    }
}
fn network(error: reqwest::Error) -> AppError {
    if error.is_timeout() {
        AppError::new("timeout", "Wikidata не ответил за 20 секунд. Повторите запрос.")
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
        401 | 403 => Err(AppError::new("rejected", "Wikidata отклонила запрос.")),
        404 => Err(AppError::new("not_found", "Данные не найдены.")),
        429 => Err(AppError::new(
            "rate_limited",
            "Лимит Wikidata исчерпан. Подождите и повторите запрос.",
        )),
        _ => Err(AppError::new(
            "upstream",
            "Ошибка сервиса Wikidata. Повторите позже.",
        )),
    }
}
fn numeric_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 12 && id.bytes().all(|c| c.is_ascii_digit())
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
}
