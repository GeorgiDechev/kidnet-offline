# Offline KidNet

100% offline, zero-external-dependency Progressive Web App (PWA) for children aged 3–6 on tablets (landscape and portrait), bilingual in Bulgarian (default) and English.

## Features (PR 1 MVP)

- **Explore (Space Planetarium):** Interactive SVG solar system (Sun + 8 planets) with harmonic Web Audio tones, 3 icon-backed short facts per body, and optional offline voice narration.
- **Learn (Discovery Cards):** Dinosaurs, Oceans, and Nature & Animals tabs with 12 custom SVG cards, playful sounds, short facts, and a 3-question mini-quiz per category with star rewards.
- **Play (Calm Offline Games):** Memory Match (`2x3`, `3x4`, `4x4`) and deterministic Odd-One-Out visual logic puzzles.
- **Create (Art & Sound Studio):** Full `PointerEvent` sketchpad (finger + stylus pressure sensitivity, 8 colors, eraser, 3 brush sizes, 4 vector stamps, 15-step Undo, local `IndexedDB` gallery, PNG download) and an 8-bar C-major pentatonic xylophone.
- **Caregiver Gate & Break-Time Lock:** Discrete 3-second press-and-hold **Parents** button, salted SHA-256 PIN (`1234` default with security warning banner), 30-second lockout after 5 failed attempts, persistent daily screen-time timer, full-screen sleeping moon Break-Time overlay that survives reloads, language toggle (`BG`/`EN`), sound/TTS toggles, per-module switches, and Change PIN flow.

## Hard Offline & Security Design

- Strict `<meta http-equiv="Content-Security-Policy">` blocking external requests (`connect-src 'none'`).
- Zero CDNs, zero Google Fonts, zero analytics, zero npm/build step.
- Dictionaries (`js/i18n/bg.json`, `js/i18n/en.json`) load via static ES module JSON imports.
- All icons and illustrations are custom local/inline SVGs.

## Run Locally on Windows 11

### Option 1: PowerShell Launcher (Recommended)

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start_kidnet.ps1
```

### Option 2: Direct Python 3.12+

```powershell
python .\scripts\serve_local.py
```

The server binds `0.0.0.0:8080` and prints both:

- Local desktop preview: `http://localhost:8080`
- Tablet LAN/Wi-Fi preview: `http://<YOUR-LAN-IP>:8080`

If Windows Firewall prompts when first serving on your home Wi-Fi, allow access on **Private networks** only.

## GitHub Pages HTTPS Auto-Deploy & Tablet Airplane-Mode Install

Offline KidNet auto-deploys over HTTPS to GitHub Pages on every push to `main` (gated by `python scripts/audit_offline.py`) and precaches all 192 local BG/EN audio clips (~5.20 MiB) for true 100% airplane-mode use.

1. **Enable GitHub Pages (one-time):** In your GitHub repository, open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
2. **One-time tablet install:** Open `https://georgidechev.github.io/kidnet-offline/` in Android Chrome, press-and-hold **Родители / Parents** (3 seconds, default PIN `1234`) to verify **`192 / 192`** Offline Ready (or tap **Синхронизирай офлайн кеша / Verify & Preload Offline Pack**), then open the Chrome menu and tap **Install app / Add to Home Screen**.
3. **Test in Airplane Mode:** Enable **Airplane Mode** on the tablet, launch **KidNet** from the home screen icon, and verify every module, letter, planet, vehicle, and audio clip plays smoothly with zero network access.

## Tablet Testing & PWA "Add to Home Screen" (Local LAN)

1. Connect the tablet to the same local Wi-Fi network as the Windows 11 PC.
2. Open the printed `http://<YOUR-LAN-IP>:8080` URL in the tablet browser.
3. For full offline Service Worker caching and standalone "Add to Home Screen" installation, browsers require a secure context (`http://localhost:8080`, `https://` over local LAN TLS, or an approved local origin flag in Chromium/Edge).
4. Once installed on the home screen, launch Offline KidNet in fullscreen tablet mode (landscape or portrait).

## Caregiver Access

- **Open Parents Panel:** Press and hold the **Parents** / **Родители** lock button for **3 seconds** until the progress ring completes.
- **Default PIN:** `1234` (please change it inside the Caregiver Dashboard right after setup).
- **Daily Timer:** Resets automatically only when the local calendar date (`YYYY-MM-DD`) changes. Reloading or reopening the app never clears today's usage or break-time lock.
