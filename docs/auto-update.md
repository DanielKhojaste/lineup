# Auto-update

The desktop app checks for a newer version a few seconds after it opens. If there is one, a small card in the corner offers **Update and restart** or **Later**. Nothing is downloaded until the coach agrees, and development builds never check.

## How it works

1. A version tag (`v1.0.1`) runs **Desktop builds**. Each installer is **signed** with your private key.
2. The release job writes `latest.json` (`scripts/updater-manifest.mjs`): the new version number, and for each system the installer's address and signature.
3. Once you publish the release, the app finds it at `https://github.com/DanielKhojaste/lineup/releases/latest/download/latest.json`.
4. The app downloads the installer for its system and checks the signature against the **public key** inside the app (`src-tauri/tauri.conf.json` › `plugins.updater.pubkey`). A file that isn't signed with your private key is refused, so nobody else can push an update.

Draft releases and pre-releases are never offered: only the latest **published** release.

## One-time set-up (Daniel)

1. Make the key pair (on your computer, in the `lineup` folder):
   ```
   npm run tauri signer generate -- -w "%USERPROFILE%\.tauri\lineup.key"
   ```
   It asks for a password and prints a **public key**.
2. Keep `lineup.key` and its password safe (a password manager, and a backup). **If you lose them, installed copies can't update any more**: people would have to download the next version by hand.
3. On GitHub: the `lineup` repo › Settings › Secrets and variables › Actions › **New repository secret**:
   - `TAURI_SIGNING_PRIVATE_KEY`: the whole contents of `lineup.key`
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: its password
4. Send the **public key** (it's safe to share), or paste it into `tauri.conf.json` › `plugins.updater.pubkey` yourself, and set `bundle.createUpdaterArtifacts` to `true`.

Until then, builds work as before and the app's check finds nothing.

## Testing an update

1. Install a release build of version N.
2. Tag and publish version N + 1 (with the keys set up).
3. Open version N: the card appears after a few seconds. **Update and restart** installs N + 1.
