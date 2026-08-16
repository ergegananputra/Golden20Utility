# Golden20Utility - Dynamic Island 20-20-20 Eye Care Utility

Golden20Utility is a Windows desktop application that acts like a **Dynamic Island** (a floating capsule at the top of the screen) to facilitate the **20-20-20** eye care rule (20 minutes of focus, 20 seconds of rest while looking at an object 20 feet/6 meters away).

Unlike typical automated timers, this app implements a **Manual Relay System** where users consciously press the transition buttons (Start ➔ Rest ➔ Continue) so they are fully aware of their current eye care phase.

---

## 🚀 Key Features

- **Floating Notch Design**: A minimalist capsule floating at the top of the screen that is frameless, always-on-top, and utilizes Windows 11 native translucent Acrylic/Mica styling.
- **Manual Relay System**:
  - `IDLE`: Waiting to start.
  - `FOCUS`: 20-minute timer (the capsule collapses; hover your mouse to expand it and reveal the countdown timer and Pause/Reset controls).
  - `BREAK_PROMPT`: Plays a gentle chime and prompts the user to start their break.
  - `RESTING`: 20-second countdown rest timer featuring a beautiful, slow-rotating green Gemini-style ambient glow.
  - `CONTINUE_PROMPT`: Plays a chime prompting the user to continue back to the focus phase.
- **Programmatic Melodies**: Generates clean chime arpeggios locally via the frontend *Web Audio API* (extended C Major 7th arpeggio when focus ends, and a warm descending Lydian/Suspended cascade when rest ends) without needing external audio files.
- **Settings Menu**:
  - Change the island's dock position instantly (**Top Left**, **Top Center**, **Top Right** of the screen).
  - Toggle alert sound (Mute/Unmute).
  - Window Opacity Slider: Easily adjust the window's opacity to blend seamlessly into your desktop.
  - **Test Mode**: Shortens the Focus duration to 10 seconds and Rest duration to 10 seconds to make debugging and testing quick and easy.
- **100% Offline Support**: Google Fonts Material Symbols are downloaded and bundled locally within the executable, ensuring instant rendering and full functionality without requiring an active internet connection.

---

## 📁 Project Structure

```text
├── main.go             # Wails window initialization (Acrylic backdrop, frameless, start hidden)
├── app.go              # Go Application Logic: settings JSON loader, screen geometry calculations & window resizing/repositioning
├── wails.json          # Wails project configuration
├── AGENTS.md           # Guidelines for AI coding agents modifying this codebase
├── .memo/
│   └── memo.md         # System requirements and TODO list tracker
└── frontend/
    └── src/
        ├── fonts/
        │   └── MaterialSymbolsRounded.ttf  # Embedded offline icon font file
        ├── index.html  # HTML layout for the capsule and its state panels
        ├── main.css    # Styling tokens, Fluent glassmorphic layouts, and ambient glow animations
        └── main.js     # UI state machine, Web Audio synth, and event triggers invoking the Go backend
```

---

## 🛠️ Development Guide (Live Development)

### Prerequisites
1. **Go SDK** (version 1.25 or newer).
2. **Wails v2 CLI** (installed in `go/bin`):
   ```powershell
   go install github.com/wailsapp/wails/v2/cmd/wails@latest
   ```
3. **Microsoft WebView2 Runtime** (pre-installed on Windows 10/11).

### How to Run Dev Mode (Hot Reload)
Open a terminal in the project root directory and run:
```powershell
wails dev
```
This runs the app in hot-reload mode; modifying frontend or Go files will instantly rebuild and refresh the app.

### 💡 Important Notes for Developers
1. **Window Translucency & Resizing (Windows DWM)**:
   Windows DWM defines the translucent window hits and bounds based on the initial window sizing. To prevent the WebView2 canvas from rendering solid fallback background boxes when resized, the window size in main.go starts at 400x400 hidden. Make sure to keep `WindowIsTranslucent: true` and set transparent styling in CSS.
2. **Draggable Areas**:
   To allow the user to drag the floating island, we use the custom CSS property `--wails-draggable: drag;`. Make sure all buttons, inputs, and interactive elements use `--wails-draggable: no-drag;` so they remain clickable.
3. **Settings Storage Path**:
   User settings and preferences are saved as JSON at `%APPDATA%/Golden20Utility/settings.json`.

---

## 📦 Compilation (Production Build)

### 1. Build Standalone Binary
To compile the application into a single standalone `.exe` binary without the terminal console in the background:

```powershell
wails build
```

The final compiled binary ready for distribution will be located at:
👉 `build/bin/Golden20Utility.exe`

### 2. Build Windows Installer (NSIS)
If you have **NSIS** (Nullsoft Scriptable Install System) installed and added to your system's Environment Variables (Path), you can package the application into a professional Windows installer:

```powershell
wails build -nsis
```

The compiled installer will be located at:
👉 `build/bin/Golden20Utility-installer.exe`

