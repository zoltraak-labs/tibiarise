# TibiaRise Companion

A small Windows tray app that sends what happens in your game to your TibiaRise profile:

- **Achievements, bestiary, bosses, level and skill ups, deaths and treasures.** It reads them from the screenshots the Tibia client saves on its own.
- **Party hunts.** When you copy the Party Hunt Analyser, it asks if you want to save the session to one of your parties.
- **Live alerts on your OBS overlay.** New events show up on stream within a few seconds.
- **Mirrors.** Small floating windows that show a crop of the Tibia window, such as the amulet slot or a spell's cooldown icon. Save them as presets.
- **Snap.** One hotkey copies the screenshot the client just saved to the clipboard, or only an area you drag.
- **Party Live.** An overlay that shows who in your party is connected, with a sound when someone drops.
- **Timers.** Countdowns you start by hand, with a sound and a global hotkey.

It never opens, reads or changes the Tibia process. It only looks at the screenshots folder, at text you copy that starts with `Session data`, and at the title and size of the Tibia window, as the taskbar does.

## Install

1. On tibiarise.app, go to **My account › Companion** and click **Download for Windows**.
2. Run it. It installs for your Windows user only, so it doesn't ask for admin rights.
3. Windows may show **"Windows protected your PC"** (SmartScreen). While the installer isn't code-signed, click **More info**, then **Run anyway**.

## Connect it to your account

1. Open the app. It shows an 8-character code.
2. On tibiarise.app, go to **My account › Companion** and type the code. It expires in 10 minutes. The app asks for a new one on its own.
3. Only characters you have **verified** on TibiaRise get events. Events for other characters are skipped, and the app tells you which ones.

## Turn on Auto Screenshots in Tibia

The app only sees events the client saves as screenshots. In the client options, turn on **Auto Screenshots** and tick the events you want: level up, skill up, achievement, bestiary, boss defeated, death and treasure.

The app looks for the client's default folder, `%LOCALAPPDATA%\Tibia\packages\Tibia\screenshots`. If yours is elsewhere, choose it in the app. If no screenshot arrives in 30 minutes, the app reminds you to check the setting.

## Mirrors, Snap, Party Live and timers

The main window has one page per feature in a sidebar: Início, Mirrors, Party Live, Timers, Snap and Configurações. It can be resized and maximised.

On the Mirrors page, click **Nova área**. A transparent layer covers the Tibia window and the game keeps running below it. Drag the exact area you want (an equipment slot is about 32 px), name it, pick 1×, 2× or 3×. While unlocked, drag a mirror's edges to make it exactly the size you want; picking 1×, 2× or 3× again goes back to that scale. You can move or resize an existing area on the same layer. A preset keeps a set of areas; switch presets on the page, with a hotkey, or from the tray.

Each mirror is a small window you place anywhere, for example the amulet slot next to your character. While unlocked it has a purple frame and drags by its surface. **Travar posição** fixes every mirror where it is; a locked mirror lets clicks through to whatever is below it, as if it were not there, so it never steals the keyboard from Tibia.

Mirrors and the party list only show while Tibia (or the companion) is the window in front. Switch to the browser and they hide; come back to Tibia and they return. Turn this off in Configurações.

### Mirrors only show, never read

Windows draws the crop inside the mirror's window for us (the DWM thumbnail API, the one behind Alt+Tab previews). The picture never reaches the app: there is no frame to read, analyse, save or send. The rules are fixed and tested:

1. **No pixels in our code.** Nothing reads, filters, recognises or stores what a mirror shows. The mirror code cannot use OCR, images, the clipboard, the network or any call that copies pixels out of a window; a test fails the build if it tries (`core/src/mirror/mod.rs`).
2. **No input.** The app never sends a key or a click to Tibia. An unlocked mirror takes its own clicks (to be dragged); a locked one is ignored by the mouse, and Windows delivers the click to the window below. The app never passes input on.
3. **Nothing on the screen triggers anything.** No sound, alert, timer or request depends on what a mirror shows. A timer starts only when you press its button or hotkey.
4. **No process access.** It never opens, hooks or injects into Tibia. It lists window titles and sizes only, to find the client and to read the character name for Party Live.
5. **Pure copy.** No filters, highlights or contrast changes. 2× and 3× only enlarge the crop you chose.

CipSoft's rules decide what is allowed in the end; read them before using any tool next to the client. Mirrors work with Tibia in windowed or borderless mode. In exclusive full screen Windows cannot draw them.

### Snap

Take the screenshot in Tibia as usual, then press the Snap hotkey (default `Ctrl+Shift+S`): the image the client saved goes to your clipboard. `Ctrl+Shift+D` opens that screenshot so you can drag only the part you want. The app keeps no copy and sends nothing.

### Party Live

Pick a party in the Party Live card. Each member's companion tells TibiaRise whether Tibia is logged in and as which character (read from the window title, `Tibia - Eldra`). A change is sent at once and a keepalive every 30 seconds; the party is read every 10 seconds, and only while the overlay, the alert sound or the app window is on. The site sets both paces in its answers (`nextMs`), can pause Party Live for every app (`Retry-After`), and can move these requests to the Party Live service (`liveUrl`, see `apps/live`). A drop plays a sound after the tolerance you set (3 s by default). "Avisar que estou online" turns your own heartbeat off. A drop that leaves the window title unchanged cannot be seen.

### Timers

Create a timer with a name, a duration (`90`, `1:30` or `1:00:00`), a sound and an optional hotkey. The button starts, pauses or resumes it; the hotkey restarts it (or pauses, if you choose so on the page). Timers open no window: the countdown shows on the Timers page and the sound is played by Windows, even with the app closed to the tray.

Hotkeys are set by clicking the field and pressing the combination. The app only watches the keyboard and hands every key on, so a combination Tibia also uses does both things. Letters and digits need Ctrl or Alt so they never stop typing in the game; F keys can be used alone. A combination another feature uses is refused.

## First run: your history

If the folder already holds screenshots, the app counts them by character and asks once whether to import them. Imported events go to your profile timeline, but never to the stream overlay.

## Privacy

- **Screenshots stay on your PC.** The app reads achievement and creature names with OCR on your machine. Only the event type, the time, the character and that name are sent.
- **The clipboard is only checked while "Save copied hunts" is on.** Anything that isn't a Party Hunt Analyser copy is dropped right away. It isn't stored, logged or sent.
- **Your login stays in Windows Credential Manager.** The app holds a device token, not your password. Revoke it any time under **My account › Companion**.
- **You choose what's public.** Deaths are hidden from your profile until you turn them on, and you pick which events show up as stream alerts.

## Uninstall

Use **Settings › Apps** in Windows. Then revoke the device on the site if you won't use it again.

## Development

Needs Node 24 and Rust stable. From the repository root:

```bash
npm install
npm run models --workspace=@tibiarise/companion
TIBIARISE_SERVER_URL=http://localhost:3000 npm run tauri dev --workspace=@tibiarise/companion
```

- `TIBIARISE_SERVER_URL` points the app at a local or preview site. Without it the app talks to `https://tibiarise.app`. You can also set `serverUrl` in `settings.json` in the app's data folder.
- `core/` holds the logic and its tests: `cd apps/companion && cargo test --workspace`. The OCR test runs on real models when `OCRS_MODELS_DIR` points to an absolute path to `src-tauri/resources/models`.
- `src-tauri/` is the desktop shell, and `src/` holds the React windows.
- Releases are built by `.github/workflows/companion-release.yml` on `windows-latest`. Run it by hand or push a `companion-v*` tag. It creates a draft GitHub release and uploads the installer to the site's Vercel Blob store (`scripts/upload-installer.mjs`), which needs the `BLOB_READ_WRITE_TOKEN` repository secret.
- The site's download button reads `NEXT_PUBLIC_COMPANION_DOWNLOAD_URL`. Point it at the stable Blob link the workflow prints (`…/companion/TibiaRise-Companion-x64-setup.exe`). It is overwritten on every release and cached for 5 minutes.

### Updates

The installed app checks `companion/latest.json` in the site's Blob store a minute after it starts and every 6 hours, verifies the update with the public key in `tauri.conf.json`, and installs it (a small progress window, then the app restarts). It waits while the hunt popup is open. Debug builds don't check.

- The release workflow signs the installer with `TAURI_SIGNING_PRIVATE_KEY` (a repository secret, plus `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` if the key has a password) and `scripts/upload-installer.mjs` uploads the manifest last. The build fails without the key.
- Losing that key means installed apps can never update again. Generate a new pair with `npm exec --workspace=@tibiarise/companion tauri signer generate`, put the public key in `tauri.conf.json`, and ask everyone to reinstall.

### Code signing

The release workflow signs the installer with Azure Artifact Signing when the secrets `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `AZURE_TENANT_ID` and the variables `AZURE_SIGNING_ENDPOINT`, `AZURE_SIGNING_ACCOUNT`, `AZURE_SIGNING_PROFILE` all exist. Without them it still builds, unsigned, with a warning. Signing only removes the SmartScreen warning once the certificate has reputation, which can take a few downloads.

### Checks

`.github/workflows/companion-ci.yml` runs the Rust tests on Linux (core only) and on Windows (the whole workspace), builds the installer, and keeps it as the `companion-installer` artifact for 7 days. `WINDOWS-UAT.md` is what has to be checked by hand on a Windows machine.

Not done yet:
- macOS and Linux builds. The core already compiles there, but only Windows is released.
