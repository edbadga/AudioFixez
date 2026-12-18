# AudioFixez

AudioFixez is a **Windows audio channel repair** utility. It finds application audio sessions whose left, right, or other channel levels have been reduced and restores the selected application's channel levels to 100%.

This can happen in browsers too. If **Microsoft Edge sounds quiet even though its main volume is 100%**, check its individual channel levels. The same type of Windows session problem can affect Google Chrome, Mozilla Firefox, and other apps. AudioFixez repairs reduced session channel levels; it does not amplify sound or fix every possible cause of low browser volume.

## Microsoft Edge demo

<img src="assets/demo.gif" alt="AudioFixez restoring Microsoft Edge audio channels from 12.6% to 100%" width="360">

Edge starts with both channels at **12.6%** while the master volume is **100%**. After **Repair channels**, both channels read **100%**.

## What it repairs

- Reduced per-channel volume in a Windows application audio session, including left/right imbalance.
- Sessions belonging to the selected application, after you confirm the repair.

It does **not** change the application's master volume, mute state, output device, Windows system balance, audio driver, or speaker hardware. Intentional channel balance settings in the selected app's sessions will be reset.

## Run on Windows

Requirements: Node.js, Rust with the MSVC toolchain, Visual Studio C++ Build Tools, Windows SDK, and WebView2. In PowerShell:

```powershell
git clone https://github.com/edbadga/AudioFixez.git
cd AudioFixez
npm install
npm run dev
```

`npm run portable` builds an executable without an installer. `npm run build` builds the NSIS installer. Download the Windows x64 installer from [Releases](https://github.com/edbadga/AudioFixez/releases/latest).

## Use

1. Play audio in the affected app or browser, then click **Scan**.
2. Select the app. AudioFixez shows the lowest channel levels across its visible sessions.
3. If it finds reduced channels, lower your speaker volume and click **Repair channels**. Confirm the action.
4. Scan again to verify the channel levels. The app reports sessions it could not read.

## Source

- `src-tauri/src/main.rs`: Windows audio session scanning and channel repair.
- `src-tauri/src/icon.cpp`: application icon extraction.
- `ui/`: compact interface with system light and dark themes.

If an older AudioFixez build changed an application's output device, restore its original output in Windows Volume Mixer. This version does not use the old `route-recovery.json` record.

Author: https://github.com/edbadga

Support: https://www.paypal.com/donate/?hosted_button_id=TJ6QT65ZCJKGS
