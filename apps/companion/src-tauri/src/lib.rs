//! tibiarise Companion: a tray app that sends the events the Tibia client
//! captures in its auto screenshots to the player's tibiarise profile.

mod commands;
mod hotkeys;
mod live;
mod mirrors;
mod overlays;
mod runtime;
mod snip;
mod state;
mod timers;
mod toast;
mod tray;
mod updates;
mod windows;

use std::sync::Arc;

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Manager, WindowEvent};
use tauri_plugin_autostart::MacosLauncher;
use tauri_plugin_opener::OpenerExt as _;

use live::LiveHost;
use mirrors::MirrorHost;
use runtime::Companion;
use timers::TimersHost;

const MINIMIZED_ARG: &str = "--minimized";

fn build_tray(app: &tauri::App) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Abrir Companion", true, None::<&str>)?;
    // The first line says what the app is doing; it is not a button.
    let status = MenuItem::with_id(app, "status", "Observando · fila vazia", false, None::<&str>)?;
    let pause = MenuItem::with_id(app, "pause", "Pausar", true, None::<&str>)?;
    let profile = MenuItem::with_id(app, "profile", "Abrir meu perfil", true, None::<&str>)?;
    let folder = MenuItem::with_id(app, "folder", "Abrir pasta de screenshots", true, None::<&str>)?;
    let mirrors = MenuItem::with_id(app, "mirrors", "Esconder / mostrar mirrors", true, None::<&str>)?;
    let editor = MenuItem::with_id(app, "editor", "Ajustar mirrors", true, None::<&str>)?;
    let preset = MenuItem::with_id(app, "preset", "Próximo preset de mirrors", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Sair", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &status,
            &PredefinedMenuItem::separator(app)?,
            &open,
            &pause,
            &profile,
            &folder,
            &PredefinedMenuItem::separator(app)?,
            &editor,
            &mirrors,
            &preset,
            &PredefinedMenuItem::separator(app)?,
            &quit,
        ],
    )?;

    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("tibiarise Companion")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| {
            let companion = app.state::<Arc<Companion>>().inner().clone();
            match event.id.as_ref() {
                "open" => windows::show_main(app),
                "pause" => {
                    let paused = !companion.lock().settings.paused;
                    companion.lock().settings.paused = paused;
                    companion.save_settings();
                    companion.changed();
                }
                "profile" => {
                    let _ = app.opener().open_url(
                        format!("{}/dashboard/companion", companion.site_url()),
                        None::<&str>,
                    );
                }
                "folder" => {
                    if let Some(folder) = companion.lock().folder.clone() {
                        let _ = app
                            .opener()
                            .open_path(folder.display().to_string(), None::<&str>);
                    }
                }
                // Off the main thread: these may open windows, which
                // deadlocks there on Windows.
                "mirrors" => {
                    if let Some(mirrors) = app.try_state::<Arc<MirrorHost>>() {
                        let mirrors = mirrors.inner().clone();
                        std::thread::spawn(move || mirrors.toggle_hidden());
                    }
                }
                "editor" => {
                    if let Some(mirrors) = app.try_state::<Arc<MirrorHost>>() {
                        let (app, mirrors) = (app.clone(), mirrors.inner().clone());
                        std::thread::spawn(move || {
                            if let Err(message) = mirrors.toggle_editor() {
                                toast::show(&app, false, &message);
                            }
                        });
                    }
                }
                "preset" => {
                    if let Some(mirrors) = app.try_state::<Arc<MirrorHost>>() {
                        let mirrors = mirrors.inner().clone();
                        std::thread::spawn(move || mirrors.next_preset());
                    }
                }
                "quit" => app.exit(0),
                _ => {}
            }
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                windows::show_main(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    let tray = tray.build(app)?;
    app.manage(tray::TrayHandles::new(tray, status, pause));
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Must be the first plugin: a second launch only focuses the first.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            windows::show_main(app);
        }))
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(log::LevelFilter::Info)
                .max_file_size(2_000_000)
                .build(),
        )
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec![MINIMIZED_ARG]),
        ))
        .plugin(hotkeys::plugin())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let companion = Companion::start(app.handle().clone());
            // Start with Windows is opt-out. Debug builds skip it so a dev
            // run never registers the debug binary at login.
            if !cfg!(debug_assertions) && companion.lock().settings.take_first_run_autostart() {
                use tauri_plugin_autostart::ManagerExt as _;
                if let Err(error) = app.autolaunch().enable() {
                    log::warn!("could not turn on autostart: {error}");
                }
                companion.save_settings();
            }
            let paired = companion.lock().token.is_some();
            app.manage(companion.clone());
            overlays::start(app.handle());
            app.manage(snip::Pending::default());
            app.manage(LiveHost::start(app.handle().clone(), companion.clone()));
            if let Ok(data_dir) = app.path().app_data_dir() {
                app.manage(MirrorHost::start(app.handle().clone(), data_dir.clone()));
                app.manage(TimersHost::start(app.handle().clone(), companion, data_dir));
            }
            hotkeys::start(app.handle());
            hotkeys::refresh(app.handle());
            build_tray(app)?;
            tray::refresh(app.handle());
            tray::start(app.handle());
            // A dev run has no signed release to compare with.
            if !cfg!(debug_assertions) {
                updates::start(app.handle().clone());
            }

            let started_hidden = std::env::args().any(|arg| arg == MINIMIZED_ARG);
            if !(paired && started_hidden) {
                windows::show_main(app.handle());
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::Moved(position) = event {
                if let Some(mirrors) = window.try_state::<Arc<MirrorHost>>() {
                    mirrors.moved(window.label(), position.x, position.y);
                }
                if window.label() == "live" {
                    if let Some(live) = window.try_state::<Arc<LiveHost>>() {
                        live.moved(position.x, position.y);
                    }
                }
            }
            // Closing the main window keeps the app running in the tray.
            if let WindowEvent::Resized(size) = event {
                if let Some(mirrors) = window.try_state::<Arc<MirrorHost>>() {
                    mirrors.resized(window.label(), size.width, size.height);
                }
            }
            // Closed some other way (Alt+F4): lock the mirrors all the same.
            if matches!(event, WindowEvent::Destroyed) && window.label() == mirrors::EDITOR {
                if let Some(mirrors) = window.try_state::<Arc<MirrorHost>>() {
                    let mirrors = mirrors.inner().clone();
                    std::thread::spawn(move || mirrors.close_editor());
                }
            }
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_state,
            commands::choose_folder,
            commands::set_clipboard,
            commands::set_paused,
            commands::get_autostart,
            commands::set_autostart,
            commands::answer_backfill,
            commands::get_hunt,
            commands::save_hunt,
            commands::save_profit,
            commands::dismiss_hunt,
            commands::open_site,
            commands::open_folder,
            commands::disconnect,
            commands::set_hotkeys,
            commands::set_overlays_follow,
            commands::set_show_pet,
            commands::set_ignored_events,
            commands::hunts,
            commands::timers_state,
            commands::timers_act,
            commands::snip_image,
            commands::snip_crop,
            commands::snip_cancel,
            commands::live_state,
            commands::live_set,
            commands::mirror_state,
            commands::mirror_act,
            commands::mirror_open_editor,
            commands::mirror_close_editor,
            commands::mirror_editor_info,
            commands::mirror_place_area,
            commands::mirror_recapture,
            commands::mirror_draw,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tibiarise Companion");
}
