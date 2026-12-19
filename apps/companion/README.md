# TibiaRise Companion

A small Windows tray app that sends what happens in your game to your TibiaRise profile:

- **Achievements, bestiary, bosses, level and skill ups, deaths and treasures.** It reads them from the screenshots the Tibia client saves on its own.
- **Party hunts.** When you copy the Party Hunt Analyser, it asks if you want to save the session to one of your parties.
- **Live alerts on your OBS overlay.** New events show up on stream within a few seconds.
- **Mirrors.** Small floating windows that show a crop of the Tibia window, such as the amulet slot or a spell's cooldown icon. Two clicks make one. Save them as presets.
- **Snap.** One hotkey copies the screenshot the client just saved to the clipboard, or only an area you drag.
- **Timers.** Countdowns you start by hand, with a sound and a hotkey. They show over the game, in a list or under a mirror.
- **Party Live (off for now).** An overlay that shows who in your party is connected. Behind a feature flag; see below.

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

## Mirrors, Snap and timers

The main window has one page per feature in a sidebar. It can be resized and maximised.

On the Mirrors page, click **Novo mirror** (or press `Ctrl+Shift+E` in the game). A transparent layer covers the screen and the game keeps running below it. Click an icon, or drag over a larger area, then click where the mirror goes. That is the whole flow: the mirror is named for you and you can make the next one right away. On the same layer you can:

- drag a mirror to move it (it lines up with the others; hold Alt to place it freely) or drag its dot to resize it;
- rename it, give it a border, capture it again or delete it (`Ctrl+Z` undoes);
- join a timer to it, so the countdown shows right below the picture;
- drag the list of running timers.

**Pronto** (or Esc) closes the layer and locks everything. A locked mirror lets clicks through to whatever is below it, as if it were not there, so it never steals the mouse or the keyboard from Tibia. Mirrors on another monitor keep their own window while the layer is open and are dragged there.

A preset keeps a set of mirrors; switch presets on the page, with a hotkey, or from the tray.

Mirrors and timers only show while Tibia (or the companion) is the window in front. Switch to the browser and they hide; come back to Tibia and they return. Turn this off in Configurações.

The **Hunts** page lists the hunts you saved lately, from copied analysers and from the site, each with a **Ver no site** link. In Configurações, the **Screenshots** tab holds the folder, the pause switch and the events the app reads; an event you switch off is never read, queued or sent.

### The tray and the pet

The first line of the tray menu says what the app is doing (`Observando · fila vazia`, the size of the queue, `Pausado`, `Sem conexão`). With a Riseling on your account and **Mostrar o pet** on, the tray icon is the pet: normal, napping after 30 minutes with no screenshot, holding the trophy for 30 minutes after a boss. Without a pet, or with the switch off, it is the brand mark. A level up or a boss the site just accepted also shows a Windows notification with the pet's line. Imported history never does.

### Mirrors only show, never read

Windows draws the crop inside the mirror's window for us (the DWM thumbnail API, the one behind Alt+Tab previews). The picture never reaches the app: there is no frame to read, analyse, save or send. The rules are fixed and tested:

1. **No pixels in our code.** Nothing reads, filters, recognises or stores what a mirror shows. The mirror code cannot use OCR, images, the clipboard, the network or any call that copies pixels out of a window; a test fails the build if it tries (`core/src/mirror/mod.rs`).
2. **No input.** The app never sends a key or a click to Tibia. An unlocked mirror takes its own clicks (to be dragged); a locked one is ignored by the mouse, and Windows delivers the click to the window below. The app never passes input on.
3. **Nothing on the screen triggers anything.** No sound, alert, timer or request depends on what a mirror shows. A timer starts only when you press its button or hotkey.
4. **No process access.** It never opens, hooks or injects into Tibia. It lists window titles and sizes only, to find the client and to read the character name for Party Live.
5. **Pure copy.** No filters, highlights or contrast changes. Resizing only enlarges the crop you chose, and the border and the countdown sit around it, never on it.

CipSoft's rules decide what is allowed in the end; read them before using any tool next to the client. Mirrors work with Tibia in windowed or borderless mode. In exclusive full screen Windows cannot draw them; with DirectX 11 or 12 chosen in Tibia, its full screen is a borderless window and they work.

### Snap

Take the screenshot in Tibia as usual, then press the Snap hotkey (default `Ctrl+Shift+S`): the image the client saved goes to your clipboard. `Ctrl+Shift+D` opens that screenshot so you can drag only the part you want. The app keeps no copy and sends nothing.

### Party Live (behind a flag)

Off by default. The site says whether it is on for a player in `GET /api/companion/me` (`features.partyLive`), from the PostHog flag `companion-party-live`. Without the flag, with no PostHog key, or when PostHog does not answer, it is off: the page and the tile are hidden, no heartbeat is sent, no party is read and no overlay opens. The app asks again every 10 minutes.

Pick a party in the Party Live card. Each member's companion tells TibiaRise whether Tibia is logged in and as which character (read from the window title, `Tibia - Eldra`). A change is sent at once and a keepalive every 30 seconds; the party is read every 10 seconds, and only while the overlay, the alert sound or the app window is on. The site sets both paces in its answers (`nextMs`), can pause Party Live for every app (`Retry-After`), and can move these requests to the Party Live service (`liveUrl`, see `apps/live`). A drop plays a sound after the tolerance you set (3 s by default). "Avisar que estou online" turns your own heartbeat off. A drop that leaves the window title unchanged cannot be seen.

### Timers

Write a name and a time in one line (`Utito Tempo 10s`, `Boss 20h`, `Prey 1:30`) and press a key. Each timer has a sound (or the Windows voice saying its name), a warning before the end, and can repeat until you stop it. Pressing its key again restarts it, or pauses it if you choose so.

Running timers show over the game, the next to end first, in a list you can place anywhere or below the mirror you join them to. The mouse goes through it. A timer that is running survives closing the app.

A timer starts from your key, not from the game: if the spell fails, the timer starts anyway, and it cannot know about Momentum. Mirror the spell's icon next to it when that matters.

The app only watches the keyboard and hands every key on, so a timer can use the same key as its spell. A key without Ctrl or Alt only counts while Tibia is the window in front, so writing in Discord starts nothing. Writing in Tibia's own chat does press those keys; use Ctrl or Alt if you play with the chat on. A combination another feature uses is refused.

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
- `npm run dev --workspace=@tibiarise/companion` runs the windows in a plain browser, on any system, with a drawn stand-in for Tibia (`src/dev`). `?view=editor` is the mirror editor and `?partyLive` turns that flag on.
- Releases are built by `.github/workflows/companion-release.yml` on `windows-latest`. Run it by hand or push a `companion-v*` tag. It creates a draft GitHub release and publishes the installer on `downloads.tibiarise.app`, a Cloudflare R2 bucket (`scripts/upload-installer.mjs`). It needs the repository variables `R2_ACCOUNT_ID` and `R2_DOWNLOADS_BUCKET` and the secrets `R2_DOWNLOADS_ACCESS_KEY_ID` and `R2_DOWNLOADS_SECRET_ACCESS_KEY`, from a token limited to that bucket.
- The site's download button points at `https://downloads.tibiarise.app/companion/TibiaRise-Companion-x64-setup.exe`, overwritten on every release and cached for 5 minutes. `NEXT_PUBLIC_COMPANION_DOWNLOAD_URL` points it elsewhere, for example at a test build.
- Apps up to 0.2.1 look for updates on the old Vercel Blob store. While the secret `BLOB_READ_WRITE_TOKEN` exists, each release updates that manifest too. Keep the store until nobody runs those versions.

### Updates

The installed app checks `https://downloads.tibiarise.app/companion/latest.json` a minute after it starts and every 6 hours, verifies the update with the public key in `tauri.conf.json`, and installs it (a small progress window, then the app restarts). It waits while the hunt popup is open. Debug builds don't check.

- The release workflow signs the installer with `TAURI_SIGNING_PRIVATE_KEY` (a repository secret, plus `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` if the key has a password) and `scripts/upload-installer.mjs` uploads the manifest last. The build fails without the key.
- Losing that key means installed apps can never update again. Generate a new pair with `npm exec --workspace=@tibiarise/companion tauri signer generate`, put the public key in `tauri.conf.json`, and ask everyone to reinstall.

### Code signing

The release workflow signs the installer with Azure Artifact Signing when the secrets `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `AZURE_TENANT_ID` and the variables `AZURE_SIGNING_ENDPOINT`, `AZURE_SIGNING_ACCOUNT`, `AZURE_SIGNING_PROFILE` all exist. Without them it still builds, unsigned, with a warning. Signing only removes the SmartScreen warning once the certificate has reputation, which can take a few downloads.

### Checks

`.github/workflows/companion-ci.yml` runs the Rust tests on Linux (core only) and on Windows (the whole workspace), builds the installer, and keeps it as the `companion-installer` artifact for 7 days. The Windows behaviour that CI cannot see is checked by hand before a release.

Not done yet:
- macOS and Linux builds. The core already compiles there, but only Windows is released.
