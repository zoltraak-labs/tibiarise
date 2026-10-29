# Companion: Windows UAT

Nothing in the companion has run on real Windows yet (T1 and SHOT-01 in the feature's validation notes). CI compiles the Windows code and runs the Rust tests on `windows-latest`, but it can't open a tray, a keychain or the Tibia client. This list is what a person has to check by hand once, on a Windows 10 or 11 machine, before the first release.

Get the installer from the `companion-installer` artifact on a Companion CI run (7 days), or from the release workflow's draft release. For a local site, start the app with `TIBIARISE_SERVER_URL`.

Mark each line with the date and the build (`0.1.0`, commit).

## Install and first run

- [ ] Installer runs without an admin prompt and installs for the current user.
- [ ] SmartScreen: unsigned build shows "Windows protected your PC" and **More info › Run anyway** works. A signed build shows the publisher name instead.
- [ ] The installer language follows Windows (Portuguese, English, Spanish).
- [ ] The app opens with an 8-character pairing code. Typing it on **My account › Companion** pairs it.
- [ ] A tray icon appears. Left click opens the window, the menu has the five entries, **Sair** quits.
- [ ] Closing the window leaves the app in the tray.
- [ ] Launching the app a second time only focuses the first one.

## Windows-only code

- [ ] **Credential Manager.** After pairing, an entry for the app exists under *Windows Credential Manager › Windows credentials*. Restarting the app keeps it paired. **Desconectar** removes the entry.
- [ ] **Default folder (SHOT-01).** With Tibia's auto screenshots on, the app picks `%LOCALAPPDATA%\Tibia\packages\Tibia\screenshots` by itself, with no folder dialog.
- [ ] **Other folder.** If the default doesn't exist, the app asks for the folder, and the choice survives a restart.
- [ ] **OCR.** A real *achievement* and a *bestiary* screenshot arrive on the profile timeline with the right names. In the app's data folder `app.log`, note which engine read them (`ocrs` or Windows.Media.Ocr). If a screenshot fails on one engine, check the other reads it.
- [ ] **Clipboard.** With "Save copied hunts" on, copying a party Party Hunt Analyser opens the popup. Copying anything else does nothing and leaves no trace in the log.
- [ ] **Autostart.** On a release build the first run turns on start with Windows (*Task Manager › Startup apps*). After a reboot the app starts hidden in the tray when it is already paired, and visible when it isn't. The toggle in the window turns it off.

## Events end to end

- [ ] A level up, a skill up, a death and a treasure screenshot each reach the timeline within a few seconds. Deaths stay hidden on the public profile until enabled.
- [ ] A screenshot for a character that isn't verified is skipped, and the app names it.
- [ ] The OBS overlay shows the alert.
- [ ] Offline: turn the network off, take a screenshot, turn it back on. The event arrives once.
- [ ] First run with an existing screenshots folder offers the history import once, and imported events don't reach the overlay.
- [ ] No screenshot for 30 minutes shows the "check Auto Screenshots" hint.

## Updates

Needs two releases, so do it when the second one exists. Until then, the updater is only checked up to the compile.

- [ ] Install release N. Publish release N+1 with the release workflow. Within 6 hours (or after restarting the app, plus a minute) the installer's small progress window appears, the app restarts on N+1 and stays paired.
- [ ] While the hunt popup is open, the update waits and installs after the popup is answered or dismissed.
- [ ] With the network off the app keeps running and logs `update check failed`.
- [ ] A manifest with a wrong signature is refused (edit `latest.json` in a test Blob store, never the production one).

## Uninstall

- [ ] **Settings › Apps** removes the app, the autostart entry and the tray icon. The Credential Manager entry is gone too, or the README says to revoke the device on the site.
