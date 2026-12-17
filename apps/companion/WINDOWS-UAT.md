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

- [ ] **Find Tibia.** With Tibia open on a character, the Mirrors card has no "Abra o Tibia" notice. With Tibia closed it shows the notice and **Novo mirror** is disabled.
- [ ] **No focus theft.** Opening or moving a mirror does not take keyboard focus from Tibia.
- [ ] **Hotkeys pass through.** Give a preset `Ctrl+M` and a Tibia action on `Ctrl+M`: pressing it switches the preset and the Tibia action runs too. Typing in Notepad is never blocked.
- [ ] **Only over Tibia.** With Tibia in front the mirrors and the running timers show. Switch to the browser: they hide within a moment. Back to Tibia: they show. With the option off in Configurações they stay up.
- [ ] **Persistence.** Restart the app: the mirrors come back at the positions they were left in.
- [ ] **Tibia restarts.** Close Tibia: the mirrors show "Aguardando o Tibia". Open it again: they draw again within about a second, with no click.
- [ ] **Minimised / behind other windows.** Note what DWM shows when Tibia is minimised or covered, and write it in the README.
- [ ] **Presets.** Create "Boss", switch between presets in the segmented bar and with their hotkey: the old mirrors close, the new ones open where they were saved. Duplicate and delete work; a duplicate has no hotkey.
- [ ] **FPS.** Ten mirrors open do not lower Tibia's frame rate (compare with Tibia's own FPS counter).
- [ ] **Hide all / lock hotkeys.** The hide-all hotkey toggles every mirror. A hotkey another program also uses works in both: the companion never swallows the key.
- [ ] **Snap.** Take a screenshot in Tibia, press the Snap hotkey (or press it first, then take the screenshot within 3 s) and paste into Discord: it is that screenshot. With no new screenshot the card says so.
- [ ] **Guardrails.** Process Monitor on the app while mirrors run: no handle to the Tibia process is opened, and no file is written by a mirror window.

## Party Live (0.3.0, never run on Windows yet)

- [ ] **Flag off.** With `companion-party-live` off (or missing) in PostHog, there is no Party Live page or tile, no overlay, and the network log shows no presence request. Turn the flag on for this account: within 10 minutes (or after a restart) the page appears. Turn it off again: the overlay closes.

The rest needs the flag on.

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

## Mirror editor (0.4.0, never run on Windows yet)

This is the part most likely to surprise on real hardware: Windows draws several crops inside one transparent window.

- [ ] **Opens over the game.** **Novo mirror** (and `Ctrl+Shift+E` in the game) covers the screen Tibia is on. The game stays visible and moving. The companion window steps aside.
- [ ] **Crops draw on the layer.** Existing mirrors show their live picture inside their dashed outline, at the exact place their windows had. The magnifier by the mouse shows the live crop. Note if any of them stays blank.
- [ ] **Two clicks.** Click the amulet slot: the live crop sticks to the mouse. Click next to the character: it stays. Drag over the spell bar instead of clicking: the same with that area. The wheel changes the square, then the size being carried.
- [ ] **Exact pixels.** The crop is the slot, not a shifted one, also at 125% and 150% display scale, and with Tibia in a window.
- [ ] **Panel.** The panel opens beside the mirror and no crop is drawn over it. Rename, size, border, capture again, delete and `Ctrl+Z` work.
- [ ] **Pronto.** The layer closes, the mirrors are where they were on the layer, a message says everything is locked, and a click on a mirror lands on Tibia. Esc and Alt+F4 end the same way.
- [ ] **Smooth.** Carrying a mirror follows the mouse without visible lag, and Tibia's FPS does not drop while the layer is open.
- [ ] **Two monitors.** With a mirror on the second monitor, open the layer: that mirror keeps its window with a purple frame and can be dragged and resized there. After **Pronto** it is locked. Repeat with the monitors at different display scales.
- [ ] **Tibia closes.** Close Tibia with the layer open: the layer closes by itself.
- [ ] **Window modes.** Windowed, borderless, and full screen with DirectX 11 or 12 show the mirrors and the layer. With OpenGL full screen they cannot.
- [ ] **Row pictures.** The Mirrors page shows each mirror live in its row. Scroll the page with many mirrors: a row half out of view shows no picture, and none is left floating.

## Timers, Snap area, toast and tray (0.4.0, never run on Windows yet)

- [ ] **Same key as the spell.** Create "Utito Tempo 10s" with the key of that spell. In the game the key casts the spell and starts the timer. In Discord or Notepad, writing that character starts nothing.
- [ ] **List over the game.** The running timer shows in the list with no window frame and no background around it, in the place chosen on the layer. Clicks go through it. It turns gold for the last seconds, says "acabou" and leaves after about 4 s.
- [ ] **Under a mirror.** Join a timer to a mirror and start it: the countdown appears right below the picture, the picture does not move or shrink, and the strip leaves at the end. Hide that mirror: the timer shows in the list instead.
- [ ] **Sounds.** The warning beep comes before the end, then each sound. "Voz" says the timer's name; note which language the voice uses. Volume 0 is silent.
- [ ] **Repeat.** A repeating timer starts over at zero until it is paused or reset.
- [ ] **Survives a restart.** Start a 20 min timer, quit from the tray and open the app a minute later: it is still running with a minute less. A timer that ended meanwhile is stopped, with no sound.
- [ ] **Timer never self-starts.** Nothing that appears in the game starts a timer.

- [ ] **No freezes.** Novo mirror, Pronto, creating a timer, switching presets by hotkey and from the tray: none leaves a "Not Responding" window.
- [ ] **Snap area.** Take a screenshot in Tibia, press `Ctrl+Shift+D` (or press it first and take the screenshot within 3 s): the saved screenshot opens full screen. Drag an area, release: the crop (and only the crop) is on the clipboard. Esc cancels and copies nothing. Check it on a 150% display scale: the crop lines up with what was dragged.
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
- [ ] A manifest with a wrong signature is refused (serve an edited `latest.json` from a test host, never the production one).
- [ ] **From 0.2.1.** With 0.2.1 installed, publish 0.4.0: the app finds it through the old Blob manifest, downloads it from `downloads.tibiarise.app` and restarts on 0.4.0.

## Uninstall

- [ ] **Settings › Apps** removes the app, the autostart entry and the tray icon. The Credential Manager entry is gone too, or the README says to revoke the device on the site.
