package main

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"sync"
	"syscall"
	"time"
	"unsafe"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

var (
	user32                     = syscall.NewLazyDLL("user32.dll")
	findWindowW                = user32.NewProc("FindWindowW")
	getWindowLongW             = user32.NewProc("GetWindowLongW")
	setWindowLongW             = user32.NewProc("SetWindowLongW")
	setLayeredWindowAttributes = user32.NewProc("SetLayeredWindowAttributes")
)

const (
	GWL_EXSTYLE   = -20
	WS_EX_LAYERED = 0x00080000
	LWA_COLORKEY  = 0x00000001
	LWA_ALPHA     = 0x00000002
)

// Settings represents the application configurations
type Settings struct {
	Position      string `json:"position"`      // "top-left", "top-center", "top-right"
	SoundEnabled  bool   `json:"soundEnabled"`  // true/false
	FocusDuration int    `json:"focusDuration"` // in seconds (default 1200 / 20 mins)
	RestDuration  int    `json:"restDuration"`  // in seconds (default 20 / 20 secs)
	TestMode      bool   `json:"testMode"`      // true/false
	Opacity       int    `json:"opacity"`       // percentage (default 85 / 85%)
}

// App struct
type App struct {
	ctx          context.Context
	settings     Settings
	cancelResize chan struct{}
	resizeMutex  sync.Mutex
}

// NewApp creates a new App application struct
func NewApp() *App {
	return &App{}
}

// startup is called at application startup
func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	a.LoadSettings()
}

// domReady is called after front-end resources have been loaded
func (a *App) domReady(ctx context.Context) {
	a.ctx = ctx
	a.LoadSettings()

	// Initial size for IDLE state (240x40)
	a.ResizeAndPosition(240, 40)

	// Apply opacity from settings
	a.applyOpacity(a.settings.Opacity)

	// Show window now that it's correctly sized and positioned
	runtime.WindowShow(ctx)
}

// beforeClose is called when the application is about to quit
func (a *App) beforeClose(ctx context.Context) (prevent bool) {
	return false
}

// shutdown is called at application termination
func (a *App) shutdown(ctx context.Context) {
}

// ExitApp exits the application
func (a *App) ExitApp() {
	if a.ctx != nil {
		runtime.Quit(a.ctx)
	}
}

// getSettingsPath returns the path to settings.json in User Config Directory
func (a *App) getSettingsPath() (string, error) {
	configDir, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	appDir := filepath.Join(configDir, "The Golden 20 Utility")
	if err := os.MkdirAll(appDir, 0755); err != nil {
		return "", err
	}
	return filepath.Join(appDir, "settings.json"), nil
}

// LoadSettings loads the settings from disk or creates default settings
func (a *App) LoadSettings() Settings {
	path, err := a.getSettingsPath()
	if err != nil {
		a.settings = a.defaultSettings()
		return a.settings
	}

	file, err := os.ReadFile(path)
	if err != nil {
		a.settings = a.defaultSettings()
		// Save default settings so the file exists
		_ = a.SaveSettings(a.settings)
		return a.settings
	}

	var settings Settings
	if err := json.Unmarshal(file, &settings); err != nil {
		a.settings = a.defaultSettings()
		return a.settings
	}

	if settings.Opacity == 0 {
		settings.Opacity = 85
	}

	a.settings = settings
	return a.settings
}

// SaveSettings saves the settings to disk
func (a *App) SaveSettings(settings Settings) Settings {
	a.settings = settings

	path, err := a.getSettingsPath()
	if err == nil {
		data, err := json.MarshalIndent(settings, "", "  ")
		if err == nil {
			_ = os.WriteFile(path, data, 0644)
		}
	}

	return a.settings
}

// defaultSettings returns default configurations
func (a *App) defaultSettings() Settings {
	return Settings{
		Position:      "top-center",
		SoundEnabled:  true,
		FocusDuration: 1200, // 20 minutes
		RestDuration:  20,   // 20 seconds
		TestMode:      false,
		Opacity:       85, // 85% opacity
	}
}

// ResizeAndPosition resizes the window and positions it based on preferred setting with smooth animation
func (a *App) ResizeAndPosition(width, height int) {
	if a.ctx == nil {
		return
	}

	a.resizeMutex.Lock()
	// Cancel previous transition if running
	if a.cancelResize != nil {
		close(a.cancelResize)
		a.cancelResize = nil
	}

	// Create a new cancel channel
	cancelChan := make(chan struct{})
	a.cancelResize = cancelChan
	a.resizeMutex.Unlock()

	// Run transition in a goroutine
	go func() {
		// Get current size and position
		currW, currH := runtime.WindowGetSize(a.ctx)
		currX, currY := runtime.WindowGetPosition(a.ctx)

		// Calculate target position
		targetX, targetY := a.calculateTargetPosition(width, height)

		// If current size and position are already correct, do nothing
		if currW == width && currH == height && currX == targetX && currY == targetY {
			return
		}

		// Animation parameters: 12 steps of 12ms (total ~144ms duration)
		steps := 12
		stepDuration := 12 * time.Millisecond

		for i := 1; i <= steps; i++ {
			select {
			case <-cancelChan:
				// Transition was cancelled by a newer one
				return
			default:
				// Interpolate with SmoothStep easing (t = t * t * (3 - 2 * t))
				t := float64(i) / float64(steps)
				t = t * t * (3 - 2*t)

				w := int(float64(currW) + (float64(width-currW) * t))
				h := int(float64(currH) + (float64(height-currH) * t))
				x := int(float64(currX) + (float64(targetX-currX) * t))
				y := int(float64(currY) + (float64(targetY-currY) * t))

				runtime.WindowSetSize(a.ctx, w, h)
				runtime.WindowSetPosition(a.ctx, x, y)

				time.Sleep(stepDuration)
			}
		}

		// Ensure final step reaches exact target values
		select {
		case <-cancelChan:
			return
		default:
			runtime.WindowSetSize(a.ctx, width, height)
			runtime.WindowSetPosition(a.ctx, targetX, targetY)

			a.resizeMutex.Lock()
			if a.cancelResize == cancelChan {
				a.cancelResize = nil
			}
			a.resizeMutex.Unlock()
		}
	}()
}

// calculateTargetPosition calculates the X and Y coordinates of the window based on position settings
func (a *App) calculateTargetPosition(width, height int) (int, int) {
	screens, err := runtime.ScreenGetAll(a.ctx)
	if err != nil {
		screens = []runtime.Screen{
			{Width: 1920, Height: 1080, IsPrimary: true},
		}
	}

	var targetScreen runtime.Screen
	for _, s := range screens {
		if s.IsPrimary {
			targetScreen = s
			break
		}
	}
	if targetScreen.Width == 0 {
		if len(screens) > 0 {
			targetScreen = screens[0]
		} else {
			targetScreen.Width = 1920
			targetScreen.Height = 1080
		}
	}

	x := 0
	y := 10 // Floating notch distance from the top

	switch a.settings.Position {
	case "top-left":
		x = 20
	case "top-right":
		x = targetScreen.Width - width - 20
	default: // "top-center"
		x = (targetScreen.Width - width) / 2
	}

	return x, y
}

// applyOpacity applies the window opacity and transparency color key
func (a *App) applyOpacity(percent int) {
	if percent < 10 {
		percent = 10
	}
	if percent > 100 {
		percent = 100
	}

	// Convert percentage (10-100) to alpha (25-255)
	alpha := byte(percent * 255 / 100)

	title, _ := syscall.UTF16PtrFromString("The Golden 20 Utility")
	hwnd, _, _ := findWindowW.Call(0, uintptr(unsafe.Pointer(title)))
	if hwnd == 0 {
		return
	}

	var gwlExStyle int32 = GWL_EXSTYLE
	currStyle, _, _ := getWindowLongW.Call(hwnd, uintptr(gwlExStyle))
	setWindowLongW.Call(hwnd, uintptr(gwlExStyle), currStyle|WS_EX_LAYERED)

	// Set Alpha opacity only (dwFlags = LWA_ALPHA = 2)
	setLayeredWindowAttributes.Call(hwnd, 0, uintptr(alpha), LWA_ALPHA)
}

// SetOpacity sets the window opacity from the frontend (10-100)
func (a *App) SetOpacity(percent int) {
	a.settings.Opacity = percent
	a.SaveSettings(a.settings)
	a.applyOpacity(percent)
}
