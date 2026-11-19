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

## Mirrors, presets and Snap (0.3.0, never run on Windows yet)

The mirror window code (`src-tauri/src/mirrors.rs`) and the DWM calls (`core/src/mirror/thumbnail.rs`) compile for Windows but nothing has drawn a thumbnail yet.

- [ ] **Find Tibia.** With Tibia open on a character, the Mirrors card has no "Abra o Tibia" notice. With Tibia closed it shows the notice and **Nova área** is disabled.
- [ ] **New area.** **Nova área** puts a dim layer exactly over the game's client area and the game stays visible and live below it. Drag a box over the amulet slot, name it, pick 2×, **Criar**: a small window shows the slot live, 2× bigger.
- [ ] **Exact pixels.** The crop starts and ends on the pixels drawn (arrow keys move it 1 px). On a 125% / 150% display scale the crop is still the slot, not a shifted one.
- [ ] **No focus theft.** Opening or moving a mirror does not take keyboard focus from Tibia.
- [ ] **Drag, then lock.** Unlocked, a mirror has a purple frame and drags by its surface; drop the amulet mirror near the character. After **Travar posição** the frame goes, it does not move, and a click on it lands on Tibia below (the keyboard stays in Tibia). It reopens at the same place after a restart, also with Windows display scale at 125% or 150%.
- [ ] **Free size.** Unlocked, drag any edge or corner of a mirror: it takes exactly that size and the crop stretches to fill it. Locked, the edges do nothing. The size survives a restart; picking 1×, 2× or 3× on the Mirrors page goes back to that scale.
- [ ] **Hotkeys pass through.** Give a preset `Ctrl+M` and a Tibia action on `Ctrl+M`: pressing it switches the preset and the Tibia action runs too. Typing in Notepad is never blocked.
- [ ] **Only over Tibia.** With Tibia in front the mirrors and the party list show. Switch to the browser: they hide within a moment. Back to Tibia: they show. With the option off in Configurações they stay up.
- [ ] **Persistence.** Restart the app: the mirrors come back at the positions they were left in.
- [ ] **Tibia restarts.** Close Tibia: the mirrors show "Aguardando o Tibia". Open it again: they draw again within about a second, with no click.
- [ ] **Window modes.** Windowed and borderless show the mirrors. In exclusive full screen they cannot; the note in the card says so.
- [ ] **Minimised / behind other windows.** Note what DWM shows when Tibia is minimised or covered, and write it in the README.
- [ ] **Presets.** Create "Boss", switch between presets in the segmented bar and with their hotkey: the old mirrors close, the new ones open where they were saved. Duplicate and delete work; a duplicate has no hotkey.
- [ ] **FPS.** Ten mirrors open do not lower Tibia's frame rate (compare with Tibia's own FPS counter).
- [ ] **Hide all / lock hotkeys.** The hide-all hotkey toggles every mirror. A hotkey another program also uses works in both: the companion never swallows the key.
- [ ] **Snap.** Take a screenshot in Tibia, press the Snap hotkey (or press it first, then take the screenshot within 3 s) and paste into Discord: it is that screenshot. With no new screenshot the card says so.
- [ ] **Guardrails.** Process Monitor on the app while mirrors run: no handle to the Tibia process is opened, and no file is written by a mirror window.

## Party Live (0.3.0, never run on Windows yet)

Needs two paired players in the same party, each with the companion open. The migration `20261109120000_companion_presence` must be applied.

- [ ] **Heartbeat.** With Tibia logged in as Eldra, the site marks Eldra online in the party list within about 10 s of logging in. On the Tibia login screen (title "Tibia") or with Tibia closed, Eldra shows as offline within about 10 s; a PC switched off or a network cut shows as offline after the 75 s grace.
- [ ] **Connection lost.** Cut Tibia's connection (unplug the network) without closing the client: write down whether the window title changes. If it keeps saying "Tibia - Eldra", Party Live cannot see that kind of drop (the title is the only game signal it uses) and the spec must say so.
- [ ] **Request rate.** In the network log the app sends one heartbeat on each login/logout and one every 30 s otherwise, and reads the party every 10 s. With the overlay and the alert off and the window closed, it does not read the party at all. With `COMPANION_LIVE_PAUSED=1` on the site, both stop for 10 minutes.
- [ ] **Minimised Tibia.** Minimising the client keeps the player online (the window title is still read).
- [ ] **Overlay stays.** Against a site without the presence route (production before this ships), the overlay stays open with "Sem conexão" and the chosen party is kept.
- [ ] **Overlay.** Choosing a party in the Party Live card opens a small always-on-top window with the members. It does not take focus from Tibia, drags when unlocked and stays put after **Travar overlay**, and reopens at the same place after a restart.
- [ ] **Alert.** One player closes the Tibia client: after the tolerance (default 3 s) the other hears the drop sound once, and the member shows "caiu" with a square marker, not only a colour. Logging back in plays the return sound.
- [ ] **No false alarm.** Opening the app while someone is already offline plays nothing. A blip shorter than the tolerance plays nothing. The player's own drop plays nothing.
- [ ] **Sound.** The alert is played by Windows (no window needed), also with the companion closed to the tray; volume 0 is silent.
- [ ] **Privacy switch.** With "Avisar que estou online" off, the others see this player as offline and the app sends no heartbeat (check the network log).
- [ ] **No companion.** A member who never paired shows "sem companion" and never triggers an alert.
- [ ] **Left the party.** Leaving the party on the site clears the overlay on the next tick instead of showing an error.
- [ ] **Offline.** Turn the network off: the overlay keeps the last state with "Sem conexão".

## Timers, Snap area, edit areas, toast and tray (0.4.0, never run on Windows yet)

- [ ] **Timer.** Create "Utito Tempo", 10 s; click the hotkey field and press `Ctrl+1`. With Tibia focused the hotkey starts it, and Tibia still gets the key: a Tibia hotkey on `Ctrl+1` runs too; a second press restarts it (or pauses, with "Pausa" chosen). At zero the sound plays once. No window opens at any point.
- [ ] **Timer never self-starts.** Nothing that appears in the game starts a timer. Restarting the app leaves every timer stopped.
- [ ] **No freezes.** Nova área, choosing a party, creating a timer, switching presets by hotkey and from the tray: none leaves a "Not Responding" window.
- [ ] **Snap area.** Take a screenshot in Tibia, press `Ctrl+Shift+D` (or press it first and take the screenshot within 3 s): the saved screenshot opens full screen. Drag an area, release: the crop (and only the crop) is on the clipboard. Esc cancels and copies nothing. Check it on a 150% display scale: the crop lines up with what was dragged.
- [ ] **Edit areas.** In **Nova área**, drag an existing dashed area to move it and a corner handle to resize it; arrow keys nudge the selected one by 1 px (Shift 10). The mirror window follows at once and the change survives a restart.
- [ ] **Toast.** A Snap result shows a small message near the bottom of the screen for about 2.5 s. It never takes focus and clicks go through it to the game.
- [ ] **Tray.** "Esconder / mostrar mirrors" toggles every mirror. "Próximo preset" cycles the presets and does nothing with only one.
- [ ] **Preset and timer hotkeys.** A hotkey recorded as `Ctrl+Alt+1` switches the preset. Pressing a combination another feature uses shows "Em uso" and saves nothing.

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
