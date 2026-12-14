mod api;
mod error;
mod keychain;
mod storage;
mod tmdb_credential;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{Emitter, Manager};

struct Lifecycle {
    quitting: AtomicBool,
}

#[tauri::command]
fn app_quit(app: tauri::AppHandle, state: tauri::State<Lifecycle>) {
    state.quitting.store(true, Ordering::SeqCst);
    app.exit(0);
}

fn native_menu(app: &tauri::AppHandle) -> tauri::Result<()> {
    let settings = MenuItem::with_id(app, "settings", "Settings…", true, Some("CmdOrCtrl+,"))?;
    let import = MenuItem::with_id(app, "import", "Import Library…", true, Some("CmdOrCtrl+O"))?;
    let merge = MenuItem::with_id(app, "merge", "Merge Library Backup…", true, None::<&str>)?;
    let export = MenuItem::with_id(
        app,
        "export",
        "Export Library…",
        true,
        Some("CmdOrCtrl+Shift+S"),
    )?;
    let search = MenuItem::with_id(app, "search", "Search", true, Some("CmdOrCtrl+F"))?;
    let home = MenuItem::with_id(app, "home", "Home", true, Some("CmdOrCtrl+1"))?;
    let fullscreen = MenuItem::with_id(
        app,
        "fullscreen",
        "Toggle Full Screen",
        true,
        Some("Ctrl+CmdOrCtrl+F"),
    )?;
    let help = MenuItem::with_id(app, "help", "CineTogether Help", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit CineTogether", true, Some("CmdOrCtrl+Q"))?;
    let menu=Menu::with_items(app,&[
        &Submenu::with_items(app,"CineTogether",true,&[
            &PredefinedMenuItem::about(app,Some("About CineTogether"),Some(tauri::menu::AboutMetadata { name:Some("CineTogether".into()),version:Some(env!("CARGO_PKG_VERSION").into()), comments:Some("Локальная кинобиблиотека для двоих. This product uses the TMDB API but is not endorsed or certified by TMDB.".into()), ..Default::default() }))?,
            &settings,&PredefinedMenuItem::separator(app)?,&PredefinedMenuItem::services(app,None)?,&PredefinedMenuItem::separator(app)?,&PredefinedMenuItem::hide(app,None)?,&PredefinedMenuItem::hide_others(app,None)?,&PredefinedMenuItem::show_all(app,None)?,&PredefinedMenuItem::separator(app)?,&quit])?,
        &Submenu::with_items(app,"File",true,&[&import,&merge,&export,&PredefinedMenuItem::separator(app)?,&PredefinedMenuItem::close_window(app,None)?])?,
        &Submenu::with_items(app,"Edit",true,&[&PredefinedMenuItem::undo(app,None)?,&PredefinedMenuItem::redo(app,None)?,&PredefinedMenuItem::separator(app)?,&PredefinedMenuItem::cut(app,None)?,&PredefinedMenuItem::copy(app,None)?,&PredefinedMenuItem::paste(app,None)?,&PredefinedMenuItem::select_all(app,None)?])?,
        &Submenu::with_items(app,"View",true,&[&home,&search,&fullscreen])?,
        &Submenu::with_items(app,"Window",true,&[&PredefinedMenuItem::minimize(app,None)?,&PredefinedMenuItem::maximize(app,None)?])?,
        &Submenu::with_items(app,"Help",true,&[&help])?,
    ])?;
    app.set_menu(menu)?;
    app.on_menu_event(|app, event| {
        let _ = app.emit("desktop-menu", event.id().as_ref());
    });
    Ok(())
}
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .manage(Lifecycle {
            quitting: AtomicBool::new(false),
        })
        .manage(storage::Storage(std::sync::Mutex::new(())))
        .manage(api::Api::new().expect("Unable to initialize HTTPS client"))
        .invoke_handler(tauri::generate_handler![
            app_quit,
            api::tmdb_request,
            api::tmdb_key_status,
            api::tmdb_key_save,
            api::tmdb_key_delete,
            api::tmdb_test,
            api::wikidata_request,
            storage::library_load,
            storage::library_save,
            storage::library_import,
            storage::library_export,
            storage::catalog_load,
            storage::catalog_save
        ])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .setup(|app| {
            native_menu(app.handle())?;
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Unable to build CineTogether");
    app.run(|app, event| {
        if let tauri::RunEvent::ExitRequested { api, .. } = &event {
            if !app.state::<Lifecycle>().quitting.load(Ordering::SeqCst) {
                api.prevent_exit();
                let _ = app.emit("desktop-menu", "quit");
            }
        }
        if let tauri::RunEvent::Reopen { .. } = event {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }
    });
}
