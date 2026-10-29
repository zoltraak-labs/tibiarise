# TibiaRise Companion

A small Windows tray app that sends what happens in your game to your TibiaRise profile:

- **Achievements, bestiary, bosses, level and skill ups, deaths and treasures.** It reads them from the screenshots the Tibia client saves on its own.
- **Party hunts.** When you copy the Party Hunt Analyser, it asks if you want to save the session to one of your parties.
- **Live alerts on your OBS overlay.** New events show up on stream within a few seconds.

It never opens, reads or changes the Tibia process. It only looks at the screenshots folder and at text you copy that starts with `Session data`.

## Install

1. On tibiarise.app, go to **My account › Companion** and click **Download for Windows**.
2. Run it. It installs for your Windows user only, so it doesn't ask for admin rights.
3. Windows may show **"Windows protected your PC"** (SmartScreen). The installer isn't code-signed yet. Click **More info**, then **Run anyway**.

## Connect it to your account

1. Open the app. It shows an 8-character code.
2. On tibiarise.app, go to **My account › Companion** and type the code. It expires in 10 minutes. The app asks for a new one on its own.
3. Only characters you have **verified** on TibiaRise get events. Events for other characters are skipped, and the app tells you which ones.

## Turn on Auto Screenshots in Tibia

The app only sees events the client saves as screenshots. In the client options, turn on **Auto Screenshots** and tick the events you want: level up, skill up, achievement, bestiary, boss defeated, death and treasure.

The app looks for the client's default folder, `%LOCALAPPDATA%\Tibia\packages\Tibia\screenshots`. If yours is elsewhere, choose it in the app. If no screenshot arrives in 30 minutes, the app reminds you to check the setting.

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

Not done yet:
- Code signing. It needs a certificate or Azure Artifact Signing.
- Auto-update. The GitHub repository is private, so the app can't fetch release files without a token.
- macOS and Linux builds. The core already compiles there, but only Windows is released.
