use serde::Serialize;
use std::time::Duration;
use tauri::AppHandle;
use tauri_plugin_updater::UpdaterExt;

#[cfg(target_os = "macos")]
use std::sync::Mutex;
#[cfg(target_os = "macos")]
use tauri::{ipc::Channel, Manager, State};
#[cfg(target_os = "macos")]
use tauri_plugin_updater::Update;

#[cfg(target_os = "macos")]
#[derive(Default)]
pub struct PendingUpdate(Mutex<Option<Update>>);

#[derive(Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum UpdateStatus {
    Unconfigured,
    Current,
    Available {
        version: String,
        notes: Option<String>,
        automatic: bool,
    },
}

#[tauri::command]
pub async fn check_update(app: AppHandle) -> Result<UpdateStatus, String> {
    if app
        .config()
        .plugins
        .0
        .get("updater")
        .and_then(|config| config["pubkey"].as_str())
        .is_none_or(|key| key.trim().is_empty())
    {
        return Ok(UpdateStatus::Unconfigured);
    }

    let updater = app.updater().map_err(|error| error.to_string())?;
    let update = tokio::time::timeout(Duration::from_secs(15), updater.check())
        .await
        .map_err(|error| error.to_string())?
        .map_err(|error| error.to_string())?;
    let status = match &update {
        Some(update) => UpdateStatus::Available {
            version: update.version.clone(),
            notes: update.body.clone(),
            automatic: cfg!(target_os = "macos"),
        },
        None => UpdateStatus::Current,
    };

    #[cfg(target_os = "macos")]
    {
        let pending = app.state::<PendingUpdate>();
        *pending.0.lock().map_err(|error| error.to_string())? = update;
    }
    Ok(status)
}

#[cfg(target_os = "macos")]
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgress {
    downloaded: usize,
    total: Option<u64>,
}

#[cfg(target_os = "macos")]
#[tauri::command]
pub async fn install_update(
    pending: State<'_, PendingUpdate>,
    version: String,
    progress: Channel<DownloadProgress>,
) -> Result<(), String> {
    let update = {
        let mut pending = pending.0.lock().map_err(|error| error.to_string())?;
        if pending
            .as_ref()
            .is_none_or(|update| update.version != version)
        {
            return Err("The requested update is no longer available".into());
        }
        pending
            .take()
            .ok_or("The requested update is no longer available")?
    };

    let mut downloaded = 0;
    update
        .download_and_install(
            |chunk_length, total| {
                downloaded += chunk_length;
                let _ = progress.send(DownloadProgress { downloaded, total });
            },
            || {},
        )
        .await
        .map_err(|error| error.to_string())
}
