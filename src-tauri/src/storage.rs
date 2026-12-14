use crate::error::{AppError, Result};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{
    collections::BTreeMap,
    fs::{self, File},
    io::Write,
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;

pub struct Storage(pub Mutex<()>);
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Names {
    me: String,
    partner: String,
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct Entry {
    status: Option<String>,
    previous_watch_status: Option<String>,
    favorite: bool,
    added_at: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    watched_at: Option<f64>,
    scores: BTreeMap<String, f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    comment: Option<String>,
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct Collection {
    id: String,
    title: String,
    description: String,
    movie_ids: Vec<String>,
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct LocalProfile {
    status: String,
    avatar: Option<String>,
    banner: Option<String>,
    favorite_ids: Vec<String>,
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct Library {
    profiles: Option<BTreeMap<String, LocalProfile>>,
    v: u8,
    authed: bool,
    names: Names,
    active: String,
    theme: String,
    tonight_id: Option<String>,
    entries: BTreeMap<String, Entry>,
    collections: Vec<Collection>,
}

pub fn validate(value: &Value) -> Result<()> {
    let data: Library = serde_json::from_value(value.clone()).map_err(|_| AppError::invalid())?;
    if data.v != 1
        || !["me", "partner"].contains(&data.active.as_str())
        || !["dark", "light"].contains(&data.theme.as_str())
        || data.names.me.len() > 1000
        || data.names.partner.len() > 1000
        || data.entries.len() > 100_000
        || data.collections.len() > 10_000
    {
        return Err(AppError::invalid());
    }
    for e in data.entries.values() {
        if e.status
            .as_deref()
            .is_some_and(|s| !["want", "watched", "later"].contains(&s))
            || e.previous_watch_status
                .as_deref()
                .is_some_and(|s| !["want", "later"].contains(&s))
            || !e.added_at.is_finite()
            || e.scores
                .iter()
                .any(|(r, s)| !["me", "partner"].contains(&r.as_str()) || !(1.0..=10.0).contains(s))
        {
            return Err(AppError::invalid());
        }
    }
    for (role, profile) in data.profiles.iter().flatten() {
        let valid_image = |image: &str, limit| {
            image.len() <= limit
                && [
                    "data:image/webp;base64,",
                    "data:image/png;base64,",
                    "data:image/jpeg;base64,",
                ]
                .iter()
                .any(|prefix| image.starts_with(prefix))
        };
        if !["me", "partner"].contains(&role.as_str())
            || profile.status.len() > 1000
            || profile.favorite_ids.len() > 100
            || profile
                .avatar
                .as_deref()
                .is_some_and(|s| !valid_image(s, 300_000))
            || profile
                .banner
                .as_deref()
                .is_some_and(|s| !valid_image(s, 800_000))
        {
            return Err(AppError::invalid());
        }
    }
    let mut ids = std::collections::HashSet::new();
    if data
        .collections
        .iter()
        .any(|c| c.id.is_empty() || !ids.insert(&c.id))
    {
        return Err(AppError::invalid());
    }
    Ok(())
}
fn location(app: &AppHandle) -> Result<PathBuf> {
    app.path()
        .app_data_dir()
        .map(|p| p.join("library.json"))
        .map_err(|_| AppError::storage())
}
pub fn read(path: &Path) -> Result<Value> {
    if fs::metadata(path).map_err(|_| AppError::storage())?.len() > 20_000_000 {
        return Err(AppError::invalid());
    }
    let data: Value = serde_json::from_slice(&fs::read(path).map_err(|_| AppError::storage())?)
        .map_err(|_| AppError::invalid())?;
    validate(&data)?;
    Ok(data)
}
pub fn atomic_write(path: &Path, data: &[u8]) -> Result<()> {
    let parent = path.parent().ok_or_else(AppError::storage)?;
    fs::create_dir_all(parent).map_err(|_| AppError::storage())?;
    let mut temp = tempfile::NamedTempFile::new_in(parent).map_err(|_| AppError::storage())?;
    temp.write_all(data)
        .and_then(|_| temp.as_file().sync_all())
        .map_err(|_| AppError::storage())?;
    temp.persist(path).map_err(|_| AppError::storage())?;
    if let Some(parent) = path.parent() {
        if let Ok(dir) = File::open(parent) {
            let _ = dir.sync_all();
        }
    }
    Ok(())
}
#[tauri::command]
pub fn library_load(app: AppHandle, storage: State<Storage>) -> Result<Option<Value>> {
    let _guard = storage.0.lock().map_err(|_| AppError::storage())?;
    let path = location(&app)?;
    if !path.exists() {
        return Ok(None);
    }
    match read(&path) {
        Ok(data) => Ok(Some(data)),
        Err(_) => read(&path.with_extension("json.backup")).map(Some),
    }
}
#[tauri::command]
pub fn library_save(app: AppHandle, storage: State<Storage>, data: Value) -> Result<()> {
    validate(&data)?;
    let bytes = serde_json::to_vec_pretty(&data).map_err(|_| AppError::invalid())?;
    if bytes.len() > 20_000_000 {
        return Err(AppError::invalid());
    }
    let _guard = storage.0.lock().map_err(|_| AppError::storage())?;
    let path = location(&app)?;
    if path.exists() && read(&path).is_ok() {
        atomic_write(
            &path.with_extension("json.backup"),
            &fs::read(&path).map_err(|_| AppError::storage())?,
        )?;
    }
    atomic_write(&path, &bytes)
}
fn read_import(path: &Path) -> Result<Value> {
    if fs::metadata(path).map_err(|_| AppError::storage())?.len() > 20_000_000 {
        return Err(AppError::invalid());
    }
    let raw: Value = serde_json::from_slice(&fs::read(path).map_err(|_| AppError::storage())?)
        .map_err(|_| AppError::invalid())?;
    if raw.get("v").is_some() {
        validate(&raw)?;
        return Ok(raw);
    }
    if raw.get("version").and_then(Value::as_u64) != Some(1)
        || raw.get("accountId").and_then(Value::as_str).is_none()
    {
        return Err(AppError::invalid());
    }
    let mut entries = raw
        .get("entries")
        .and_then(Value::as_object)
        .cloned()
        .ok_or_else(AppError::invalid)?;
    for entry in entries.values_mut() {
        entry
            .as_object_mut()
            .ok_or_else(AppError::invalid)?
            .entry("scores")
            .or_insert_with(|| serde_json::json!({}));
    }
    let data = serde_json::json!({ "v": 1, "authed": true, "active": "me", "theme": "dark", "names": { "me": "Никита", "partner": "Полина" }, "entries": entries, "collections": raw.get("collections"), "tonightId": raw.get("tonightId") });
    validate(&data)?;
    Ok(data)
}

#[tauri::command]
pub async fn library_import(app: AppHandle) -> Result<Option<Value>> {
    tauri::async_runtime::spawn_blocking(move || {
        let selected = app
            .dialog()
            .file()
            .add_filter("CineTogether JSON", &["json"])
            .blocking_pick_file();
        selected
            .map(|p| {
                p.into_path()
                    .map_err(|_| AppError::storage())
                    .and_then(|p| read_import(&p))
            })
            .transpose()
    })
    .await
    .map_err(|_| AppError::storage())?
}
#[tauri::command]
pub async fn library_export(app: AppHandle, data: Value) -> Result<bool> {
    validate(&data)?;
    tauri::async_runtime::spawn_blocking(move || {
        let selected = app
            .dialog()
            .file()
            .set_file_name("CineTogether-library.json")
            .add_filter("CineTogether JSON", &["json"])
            .blocking_save_file();
        if let Some(file) = selected {
            let path = file.into_path().map_err(|_| AppError::storage())?;
            let bytes = serde_json::to_vec_pretty(&data).map_err(|_| AppError::invalid())?;
            atomic_write(&path, &bytes)?;
            Ok(true)
        } else {
            Ok(false)
        }
    })
    .await
    .map_err(|_| AppError::storage())?
}
#[cfg(test)]
mod tests {
    use super::*;
    fn sample() -> Value {
        serde_json::json!({"v":1,"authed":true,"names":{"me":"A","partner":"B"},"active":"me","theme":"dark","tonightId":null,"entries":{},"collections":[]})
    }
    #[test]
    fn validates_library_and_rejects_secrets_and_invalid_scores() {
        let mut data = sample();
        assert!(validate(&data).is_ok());
        data["apiKey"] = Value::String("secret".into());
        assert!(validate(&data).is_err());
        let mut data = sample();
        data["entries"]["m-1"] =
            serde_json::json!({"status":"watched","favorite":false,"addedAt":1,"scores":{"me":11}});
        assert!(validate(&data).is_err());
    }
    #[test]
    fn atomic_file_roundtrip() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("Имя пользователя/Моя библиотека.json");
        let adjacent = path.with_extension("json.tmp");
        atomic_write(&adjacent, b"keep").unwrap();
        atomic_write(&path, &serde_json::to_vec(&sample()).unwrap()).unwrap();
        assert_eq!(read(&path).unwrap(), sample());
        let mut updated = sample();
        updated["names"]["me"] = serde_json::json!("Иван");
        atomic_write(&path, &serde_json::to_vec(&updated).unwrap()).unwrap();
        assert_eq!(read_import(&path).unwrap(), updated);
        assert_eq!(fs::read(adjacent).unwrap(), b"keep");
    }
}

fn validate_catalog(data: &Value) -> Result<()> {
    let items = data.as_object().ok_or_else(AppError::invalid)?;
    if items.len() > 20_000 {
        return Err(AppError::invalid());
    }
    for (id, movie) in items {
        if movie.get("id").and_then(Value::as_str) != Some(id)
            || movie.get("title").and_then(Value::as_str).is_none()
            || movie.get("genres").and_then(Value::as_array).is_none()
        {
            return Err(AppError::invalid());
        }
        if movie
            .get("poster")
            .and_then(Value::as_str)
            .is_some_and(|p| !p.is_empty() && !p.starts_with("https://image.tmdb.org/t/p/"))
        {
            return Err(AppError::invalid());
        }
    }
    Ok(())
}
#[tauri::command]
pub fn catalog_load(app: AppHandle, storage: State<Storage>) -> Result<Value> {
    let _guard = storage.0.lock().map_err(|_| AppError::storage())?;
    let path = app
        .path()
        .app_cache_dir()
        .map_err(|_| AppError::storage())?
        .join("catalog.json");
    if !path.exists() {
        return Ok(serde_json::json!({}));
    }
    let bytes = fs::read(path).map_err(|_| AppError::storage())?;
    if bytes.len() > 30_000_000 {
        return Err(AppError::invalid());
    }
    let data = serde_json::from_slice(&bytes).map_err(|_| AppError::invalid())?;
    validate_catalog(&data)?;
    Ok(data)
}
#[tauri::command]
pub fn catalog_save(app: AppHandle, storage: State<Storage>, data: Value) -> Result<()> {
    validate_catalog(&data)?;
    let bytes = serde_json::to_vec(&data).map_err(|_| AppError::invalid())?;
    if bytes.len() > 30_000_000 {
        return Err(AppError::invalid());
    }
    let _guard = storage.0.lock().map_err(|_| AppError::storage())?;
    let path = app
        .path()
        .app_cache_dir()
        .map_err(|_| AppError::storage())?
        .join("catalog.json");
    atomic_write(&path, &bytes)
}
