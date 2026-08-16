# AI Coding Guidelines - Golden20Utility

This document contains architectural rules, coding standards, and constraints for AI agents modifying the **Golden20Utility** codebase. Golden20Utility is a Windows desktop application that facilitates the 20-20-20 eye care rule using Go + Wails v2 and a Vanilla HTML/CSS/JS frontend.

---

## 1. Architectural Architecture & Core Components

### Backend (Go)
- **[main.go](file:///d:/MiniZuure/Github/ergegananputra/Golden20Utility/main.go)**:
  - Configures the Wails application options.
  - Enables native Windows 11 translucency using `WindowIsTranslucent: true` and `DisableFramelessWindowDecorations: false`.
  - Sets the initial startup bounds to `400 x 400` to prevent bounds clipping by Windows Desktop Window Manager (DWM) during transition animations.
  - Binds the `domReady` method to the `OnDomReady` lifecycle hook.
- **[app.go](file:///d:/MiniZuure/Github/ergegananputra/Golden20Utility/app.go)**:
  - **Settings**: Struct handling user preferences (position dock, sound enabled, duration settings, and test mode). Preserved as JSON in `%APPDATA%/Golden20Utility/settings.json`.
  - **Win32 Layered Window Integration**: Dynamically loads `user32.dll` to call `SetLayeredWindowAttributes` with `LWA_ALPHA` to apply matte window-wide opacity.
  - **ResizeAndPosition(width, height)**: Uses `runtime.ScreenGetAll` to read screen boundaries and centers or docks the window at the top left, top center, or top right (10px margin from top).
  - **Smooth Step Transitions**: To avoid visual lag or stutter when resizing frameless windows, `ResizeAndPosition` runs an asynchronous interpolation (12 steps of 12ms each) using the SmoothStep equation: $t = t^2(3 - 2t)$. Older transition goroutines are automatically cancelled via a channel to prevent frame-resize collisions.
  - **ExitApp()**: Triggers `runtime.Quit()` to safely shut down.

### Frontend (HTML/CSS/JS)
- **[frontend/src/index.html](file:///d:/MiniZuure/Github/ergegananputra/Golden20Utility/frontend/src/index.html)**:
  - Defines the core document skeleton, incorporating the state panels (`#panelIdle`, `#panelFocus`, `#panelBreakPrompt`, `#panelResting`, `#panelContinuePrompt`, `#panelSettings`).
- **[frontend/src/main.css](file:///d:/MiniZuure/Github/ergegananputra/Golden20Utility/frontend/src/main.css)**:
  - Sets up design tokens (colors, surfaces, spacing, and radii).
  - Governs panel crossfades using CSS transitions on opacity and visibility.
  - Implements the **Gemini Ambient Glow**: An animated, rotating `conic-gradient` (`.ambient-bloom`) that pulses gently to represent the mindful resting state.
  - Styles Fluent glassmorphic settings buttons, switches, and sliders.
- **[frontend/src/main.js](file:///d:/MiniZuure/Github/ergegananputra/Golden20Utility/frontend/src/main.js)**:
  - Implements the state machine flow: `IDLE` ➔ `FOCUS` ➔ `BREAK_PROMPT` ➔ `RESTING` ➔ `CONTINUE_PROMPT`.
  - Binds UI event listeners to invoke Go backend methods (`SaveSettings`, `LoadSettings`, `ResizeAndPosition`, `SetOpacity`).
  - Implements a programmatically synthesized sound chime arpeggio using the **Web Audio API** (no external audio files allowed).

---

## 2. Mandatory Rules & Implementation Constraints

When making changes to this codebase, you **must** strictly adhere to the following rules:

### A. Window Translucency & Styling
- The base container (`html`, `body`, and `#islandContainer`) must always be styled with `background: transparent !important;`.
- Never supply a solid background to `.island`. The native window frame translucent Acrylic/Mica backdrop must show through.
- When designing UI panels, use semi-transparent background tints (e.g. `rgba(15, 15, 15, 0.8)`) to maintain the modern Fluent glassmorphism theme.

### B. Size Synchronization & Padding Strategy
- Dimension specifications for all states must be configured inside the `WINDOW_SIZES` object in `main.js`:
  ```javascript
  const WINDOW_SIZES = {
      IDLE:             { width: 240, height: 40 },
      FOCUS_COLLAPSED:  { width: 140, height: 40 },
      FOCUS_EXPANDED:   { width: 240, height: 40 },
      BREAK_PROMPT:     { width: 340, height: 160 },
      RESTING:          { width: 340, height: 160 },
      CONTINUE_PROMPT:  { width: 340, height: 160 },
      SETTINGS:         { width: 320, height: 285 },
  };
  ```
- **The Padding Strategy**:
  - For normal states (`IDLE`, `FOCUS`, `BREAK_PROMPT`, `CONTINUE_PROMPT`, `SETTINGS`), the window size must match the content size exactly (`winWidth = size.width`, `winHeight = size.height`) with **0 padding** so cards align cleanly to the OS window border.
  - For the `RESTING` state, we require a **16px padding on all sides (+32px width and height)** to allow the outer `.ambient-bloom` glow to fade out smoothly to transparent. If we don't apply this margin, the DWM compositor will clip the glow at the window boundary, resulting in ugly flat/hard lines.
  - The `RESTING` state panel `#panelResting` must be inset by `16px` using CSS absolute positioning (`top: 16px; left: 16px; right: 16px; bottom: 16px;`), and `.island.state-resting` must be given `overflow: visible;` to allow the bloom to render outside the card boundary.
  - Keep the Go startup size inside `domReady` (in `app.go`) synchronized with `WINDOW_SIZES.IDLE` (`240, 40`) to prevent initial text overflow on launch.

### C. Dragging and Hit-Testing
- The main capsule `.island` uses `--wails-draggable: drag;` so users can reposition the widget by dragging it.
- **CRITICAL**: Every clickable or interactive element (buttons, ranges, toggles) inside the capsule must have `--wails-draggable: no-drag;` explicitly declared. If missed, mouse clicks will be interpreted as drags, and the buttons will not respond.

### D. Offline Local Assets
- **Do not use online CDNs** for stylesheets, fonts, or icons.
- All iconography must use **Google Fonts Material Symbols Rounded** served locally from **[frontend/src/fonts/MaterialSymbolsRounded.ttf](file:///d:/MiniZuure/Github/ergegananputra/Golden20Utility/frontend/src/fonts/MaterialSymbolsRounded.ttf)**. Add/modify the `@font-face` rules in `main.css` to load local assets.

### E. Manual Relay Flow
- The application enforces a manual workflow (requiring the user to click to transition between Focus, Rest, and Continue). Do not implement automated transitions between states; the user must remain in control to keep eye-care breaks conscious and intentional.

---

## 3. Local Testing & Verification Workflow

- Run **`wails dev`** in the root directory to launch the hot-reloading development environment.
- Use **`wails build`** to compile the final Go-native binary and check for compile-time errors.
- Always verify that the opacity settings and positions work smoothly across multiple monitor configurations.
