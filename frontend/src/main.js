// State machine state variables
let currentState = 'IDLE';
let previousState = 'IDLE';
let secondsRemaining = 0;
let timerInterval = null;
let isPaused = false;
let isExpanded = false;
let soundEnabled = true;

// App settings
let appSettings = {
    position: "top-center",
    soundEnabled: true,
    focusDuration: 1200, // 20 mins
    restDuration: 20,    // 20 secs
    testMode: false,
    opacity: 85
};

// DOM elements
let panels = {};
let btnStart, btnFocusPause, btnFocusReset, btnRest, btnRestSkip, btnContinue;
let btnSettingsOpen, btnSettingsClose, btnExitApp;
let posLeftBtn, posCenterBtn, posRightBtn, toggleSoundBtn, toggleTestBtn, optOpacity, opacityVal;
let focusTimerText, restTimerText;
let islandEl;

// Web Audio API chime player
function playChime(type) {
    if (!soundEnabled) return;
    
    try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        const ctx = new AudioContextClass();
        const now = ctx.currentTime;
        
        if (type === 'focus_end') {
            // Calm ascending C Major 7th arpeggio (C5 -> E5 -> G5 -> C6 -> E6)
            const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51];
            const noteDurations = [0.12, 0.12, 0.12, 0.12, 0.60];
            const delays = [0, 0.10, 0.20, 0.30, 0.40];
            
            notes.forEach((freq, i) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + delays[i]);
                
                gain.gain.setValueAtTime(0, now);
                gain.gain.setValueAtTime(0, now + delays[i]);
                gain.gain.linearRampToValueAtTime(0.18, now + delays[i] + 0.03); // Soft attack
                gain.gain.exponentialRampToValueAtTime(0.001, now + delays[i] + noteDurations[i]); // Smooth release
                
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + delays[i]);
                osc.stop(now + delays[i] + noteDurations[i]);
            });
        } else if (type === 'rest_end') {
            // Uplifting focus G Major arpeggio (G5 -> C6 -> E6 -> G6)
            const notes = [783.99, 1046.50, 1318.51, 1567.98];
            const noteDurations = [0.15, 0.15, 0.15, 0.80];
            const delays = [0, 0.12, 0.24, 0.36];
            
            notes.forEach((freq, i) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'triangle'; // Brighter tone for alert
                osc.frequency.setValueAtTime(freq, now + delays[i]);
                
                gain.gain.setValueAtTime(0, now);
                gain.gain.setValueAtTime(0, now + delays[i]);
                gain.gain.linearRampToValueAtTime(0.15, now + delays[i] + 0.02); // Quick attack
                gain.gain.exponentialRampToValueAtTime(0.001, now + delays[i] + noteDurations[i]);
                
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + delays[i]);
                osc.stop(now + delays[i] + noteDurations[i]);
            });
        }
    } catch (e) {
        console.error("Audio Context playback failed:", e);
    }
}

// Helpers
function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

// Size calculations & resizing invocation
function updateWindowSize() {
    let width = 240;
    let height = 40;
    
    switch (currentState) {
        case 'IDLE':
            width = 240;
            height = 40;
            break;
        case 'FOCUS':
            width = isExpanded ? 240 : 140;
            height = 40;
            break;
        case 'BREAK_PROMPT':
            width = 340;
            height = 160;
            break;
        case 'RESTING':
            width = 340;
            height = 160;
            break;
        case 'CONTINUE_PROMPT':
            width = 340;
            height = 160;
            break;
        case 'SETTINGS':
            width = 320;
            height = 285;
            break;
    }
    
    // Add padding (8px left/right, 6px top/bottom) matching #islandContainer
    const winWidth = width + 16;
    const winHeight = height + 12;
    
    if (window.go && window.go.main && window.go.main.App) {
        window.go.main.App.ResizeAndPosition(winWidth, winHeight);
    }
}

// State Machine transitions
function transitionTo(state) {
    if (currentState === 'SETTINGS' && state !== 'SETTINGS') {
        // Exit settings
        islandEl.classList.remove('state-settings');
    }
    
    previousState = currentState;
    currentState = state;
    isExpanded = false;
    
    // Setup classes
    islandEl.className = 'island'; // reset classes
    
    if (state === 'RESTING') {
        islandEl.classList.add('resting');
    } else if (state === 'SETTINGS') {
        islandEl.classList.add('state-settings');
    }
    
    // Add state-specific class for CSS styling if needed
    islandEl.classList.add('state-' + state.toLowerCase());
    
    // Toggle active panel
    Object.keys(panels).forEach(key => {
        if (key === state) {
            panels[key].classList.add('active');
        } else {
            panels[key].classList.remove('active');
        }
    });
    
    // Trigger window resize for the state
    updateWindowSize();
    
    // Stop previous timer if we transition to idle, prompt or settings
    // (Note: we don't clear the timer if entering SETTINGS, so focus/rest timer keeps ticking in background!)
    if (state !== 'SETTINGS' && state !== 'FOCUS' && state !== 'RESTING') {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    
    // Set up timer values
    if (state === 'FOCUS') {
        isPaused = false;
        // Pause button visual reset
        btnFocusPause.innerHTML = '<span class="material-symbols-rounded">pause</span>';
        btnFocusPause.title = "Pause";
        const focusDot = document.querySelector(".focus-dot");
        if (focusDot) {
            focusDot.style.background = "#ef4444";
            focusDot.style.boxShadow = "0 0 8px #ef4444";
        }
        
        const duration = appSettings.testMode ? 10 : appSettings.focusDuration;
        runTimer(duration, focusTimerText, () => {
            transitionTo('BREAK_PROMPT');
        });
    } else if (state === 'RESTING') {
        const duration = appSettings.testMode ? 5 : appSettings.restDuration;
        runTimer(duration, restTimerText, () => {
            transitionTo('CONTINUE_PROMPT');
        });
    } else if (state === 'BREAK_PROMPT') {
        playChime('focus_end');
    } else if (state === 'CONTINUE_PROMPT') {
        playChime('rest_end');
    }
}

function runTimer(duration, textElement, onComplete) {
    clearInterval(timerInterval);
    secondsRemaining = duration;
    textElement.innerText = formatTime(secondsRemaining);
    
    timerInterval = setInterval(() => {
        if (isPaused && currentState === 'FOCUS') return; // only focus supports pause
        
        secondsRemaining--;
        textElement.innerText = formatTime(secondsRemaining);
        
        if (secondsRemaining <= 0) {
            clearInterval(timerInterval);
            timerInterval = null;
            onComplete();
        }
    }, 1000);
}

// UI updates from settings object
function updateSettingsUI() {
    soundEnabled = appSettings.soundEnabled;
    
    // Position buttons
    posLeftBtn.classList.remove('active');
    posCenterBtn.classList.remove('active');
    posRightBtn.classList.remove('active');
    
    if (appSettings.position === 'top-left') posLeftBtn.classList.add('active');
    else if (appSettings.position === 'top-right') posRightBtn.classList.add('active');
    else posCenterBtn.classList.add('active');
    
    // Sound toggle
    if (appSettings.soundEnabled) {
        toggleSoundBtn.innerText = "Enabled";
        toggleSoundBtn.classList.add('active');
    } else {
        toggleSoundBtn.innerText = "Muted";
        toggleSoundBtn.classList.remove('active');
    }
    
    // Test mode toggle
    if (appSettings.testMode) {
        toggleTestBtn.innerText = "On";
        toggleTestBtn.classList.add('active');
    } else {
        toggleTestBtn.innerText = "Off";
        toggleTestBtn.classList.remove('active');
    }
    
    // Opacity sync
    if (appSettings.opacity) {
        optOpacity.value = appSettings.opacity;
        opacityVal.innerText = appSettings.opacity + "%";
    }
}

async function saveSettings() {
    if (window.go && window.go.main && window.go.main.App) {
        appSettings = await window.go.main.App.SaveSettings(appSettings);
        updateSettingsUI();
    }
}

// Startup Initialization
function initApp() {
    islandEl = document.getElementById("island");
    
    // Bind panels
    panels = {
        'IDLE': document.getElementById("panelIdle"),
        'FOCUS': document.getElementById("panelFocus"),
        'BREAK_PROMPT': document.getElementById("panelBreakPrompt"),
        'RESTING': document.getElementById("panelResting"),
        'CONTINUE_PROMPT': document.getElementById("panelContinuePrompt"),
        'SETTINGS': document.getElementById("panelSettings")
    };
    
    // Bind buttons
    btnStart = document.getElementById("btnStart");
    btnFocusPause = document.getElementById("btnFocusPause");
    btnFocusReset = document.getElementById("btnFocusReset");
    btnRest = document.getElementById("btnRest");
    btnRestSkip = document.getElementById("btnRestSkip");
    btnContinue = document.getElementById("btnContinue");
    
    btnSettingsOpen = document.getElementById("btnSettingsOpen");
    btnSettingsClose = document.getElementById("btnSettingsClose");
    btnExitApp = document.getElementById("btnExitApp");
    
    posLeftBtn = document.getElementById("posLeft");
    posCenterBtn = document.getElementById("posCenter");
    posRightBtn = document.getElementById("posRight");
    toggleSoundBtn = document.getElementById("btnToggleSound");
    toggleTestBtn = document.getElementById("btnToggleTest");
    optOpacity = document.getElementById("optOpacity");
    opacityVal = document.getElementById("opacityVal");
    
    focusTimerText = document.getElementById("focusTimer");
    restTimerText = document.getElementById("restTimer");
    
    // Button actions
    btnStart.addEventListener("click", () => transitionTo('FOCUS'));
    
    btnFocusPause.addEventListener("click", (e) => {
        e.stopPropagation();
        isPaused = !isPaused;
        btnFocusPause.innerHTML = isPaused ? '<span class="material-symbols-rounded">play_arrow</span>' : '<span class="material-symbols-rounded">pause</span>';
        btnFocusPause.title = isPaused ? "Resume" : "Pause";
        
        const focusDot = document.querySelector(".focus-dot");
        if (focusDot) {
            if (isPaused) {
                focusDot.style.background = "#eab308";
                focusDot.style.boxShadow = "0 0 8px #eab308";
            } else {
                focusDot.style.background = "#ef4444";
                focusDot.style.boxShadow = "0 0 8px #ef4444";
            }
        }
    });
    
    btnFocusReset.addEventListener("click", (e) => {
        e.stopPropagation();
        transitionTo('IDLE');
    });
    
    btnRest.addEventListener("click", () => transitionTo('RESTING'));
    btnRestSkip.addEventListener("click", (e) => {
        e.stopPropagation();
        transitionTo('CONTINUE_PROMPT');
    });
    
    btnContinue.addEventListener("click", () => transitionTo('FOCUS'));
    
    btnSettingsOpen.addEventListener("click", () => {
        previousState = currentState;
        transitionTo('SETTINGS');
    });
    
    btnSettingsClose.addEventListener("click", () => {
        transitionTo(previousState);
    });
    
    btnExitApp.addEventListener("click", () => {
        if (window.go && window.go.main && window.go.main.App) {
            window.go.main.App.ExitApp();
        }
    });
    
    // Settings settings
    posLeftBtn.addEventListener("click", () => {
        appSettings.position = "top-left";
        saveSettings().then(() => updateWindowSize());
    });
    posCenterBtn.addEventListener("click", () => {
        appSettings.position = "top-center";
        saveSettings().then(() => updateWindowSize());
    });
    posRightBtn.addEventListener("click", () => {
        appSettings.position = "top-right";
        saveSettings().then(() => updateWindowSize());
    });
    
    toggleSoundBtn.addEventListener("click", () => {
        appSettings.soundEnabled = !appSettings.soundEnabled;
        saveSettings();
    });
    
    toggleTestBtn.addEventListener("click", () => {
        appSettings.testMode = !appSettings.testMode;
        saveSettings();
    });

    optOpacity.addEventListener("input", (e) => {
        const val = parseInt(e.target.value);
        opacityVal.innerText = val + "%";
        appSettings.opacity = val;
        
        // Real-time window opacity change via Win32 API
        if (window.go && window.go.main && window.go.main.App) {
            window.go.main.App.SetOpacity(val);
        }
    });
    
    // Hover expansions for collapsed timers
    islandEl.addEventListener("mouseenter", () => {
        if (currentState === 'FOCUS' || currentState === 'RESTING') {
            isExpanded = true;
            updateWindowSize();
        }
    });
    
    islandEl.addEventListener("mouseleave", () => {
        if (currentState === 'FOCUS' || currentState === 'RESTING') {
            isExpanded = false;
            updateWindowSize();
        }
    });
    
    // Load config on startup
    if (window.go && window.go.main && window.go.main.App) {
        window.go.main.App.LoadSettings().then(settings => {
            appSettings = settings;
            updateSettingsUI();
            transitionTo('IDLE');
        }).catch(err => {
            console.error("Failed to load settings from Go backend:", err);
            updateSettingsUI();
            transitionTo('IDLE');
        });
    }
}

// Dom Ready hook
window.addEventListener("DOMContentLoaded", () => {
    // Check if Wails runtime has finished loading
    const wailsCheck = setInterval(() => {
        if (window.go && window.go.main && window.go.main.App) {
            clearInterval(wailsCheck);
            initApp();
        }
    }, 30);
});
