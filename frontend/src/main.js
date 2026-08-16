// ============================================================================
// Config — all magic numbers live here so behaviour is easy to tune
// ============================================================================
const CONFIG = {
    testFocusSeconds: 10,
    testRestSeconds: 10,
    hoverCollapseDelayMs: 150, // small grace period before collapsing on mouseleave
};

// Window sizes per state (content box, before island-container padding)
const WINDOW_SIZES = {
    IDLE: { width: 240, height: 40 },
    FOCUS_COLLAPSED: { width: 140, height: 40 },
    FOCUS_EXPANDED: { width: 240, height: 40 },
    BREAK_PROMPT: { width: 340, height: 160 },
    RESTING: { width: 340, height: 160 },
    CONTINUE_PROMPT: { width: 340, height: 160 },
    SETTINGS: { width: 320, height: 285 },
};

// ============================================================================
// State
// ============================================================================
let currentState = 'IDLE';
let previousState = 'IDLE';
let secondsRemaining = 0;
let timerInterval = null;
let isPaused = false;
let isExpanded = false;
let soundEnabled = true;
let hoverCollapseTimeout = null;

let appSettings = {
    position: "top-center",
    soundEnabled: true,
    focusDuration: 1200, // 20 mins
    restDuration: 20,    // 20 secs
    testMode: false,
    opacity: 85,
};

// DOM references (bound in initApp)
let panels = {};
let btnStart, btnFocusPause, btnFocusReset, btnRest, btnRestSkip, btnContinue;
let btnSettingsOpen, btnSettingsClose, btnExitApp;
let posLeftBtn, posCenterBtn, posRightBtn, toggleSoundBtn, toggleTestBtn, optOpacity, opacityVal;
let focusTimerText, restTimerText, focusDot;
let islandEl;

// ============================================================================
// Audio — Web Audio API chime player
// ============================================================================
function playChime(type) {
    if (!soundEnabled) return;

    try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        const ctx = new AudioContextClass();
        const now = ctx.currentTime;

        const chimes = {
            // Ethereal, extended ascending Pentatonic/Suspended chime signaling deep focus initiation and presence (C4 -> G4 -> C5 -> D5 -> G5 -> C6)
            focus_end: {
                notes: [261.63, 392.00, 523.25, 587.33, 783.99, 1046.50],
                durations: [0.40, 0.45, 0.50, 0.55, 0.65, 1.80],
                delays: [0, 0.25, 0.50, 0.75, 1.00, 1.30],
                waveform: 'sine',
                peakGain: 0.16,
            },
            // Warm, descending Lydian/Suspended cascade signaling deep relaxation, grounding, and peaceful rest (F6 -> C6 -> A5 -> F5 -> C5 -> F4)
            rest_end: {
                notes: [1396.91, 1046.50, 880.00, 698.46, 523.25, 349.23],
                durations: [0.50, 0.55, 0.60, 0.70, 0.90, 2.20],
                delays: [0, 0.30, 0.60, 0.90, 1.25, 1.60],
                waveform: 'triangle',
                peakGain: 0.14,
            },
        };

        const chime = chimes[type];
        if (!chime) return;

        chime.notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = chime.waveform;
            osc.frequency.setValueAtTime(freq, now + chime.delays[i]);

            gain.gain.setValueAtTime(0, now);
            gain.gain.setValueAtTime(0, now + chime.delays[i]);
            gain.gain.linearRampToValueAtTime(chime.peakGain, now + chime.delays[i] + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, now + chime.delays[i] + chime.durations[i]);

            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + chime.delays[i]);
            osc.stop(now + chime.delays[i] + chime.durations[i]);
        });
    } catch (e) {
        console.error("Audio Context playback failed:", e);
    }
}

// ============================================================================
// Helpers
// ============================================================================
function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function getWindowSizeKey() {
    if (currentState === 'FOCUS') {
        return isExpanded ? 'FOCUS_EXPANDED' : 'FOCUS_COLLAPSED';
    }
    return currentState;
}

// Resize & reposition the native window to match the active panel.
function updateWindowSize() {
    const size = WINDOW_SIZES[getWindowSizeKey()] || WINDOW_SIZES.IDLE;
    const winWidth = size.width;
    const winHeight = size.height;

    if (window.go?.main?.App) {
        window.go.main.App.ResizeAndPosition(winWidth, winHeight);
    }
}

function setFocusDotState(paused) {
    if (!focusDot) return;
    focusDot.classList.toggle('paused', paused);
}

// ============================================================================
// State Machine
// ============================================================================
function transitionTo(state) {
    if (state === currentState) return;

    previousState = currentState;
    currentState = state;
    isExpanded = false;

    // Reset base classes, then layer on the state-specific one. CSS handles
    // the actual crossfade between panels — we just flip "active" and let
    // the transition on .state-panel do the rest.
    islandEl.className = 'island';
    islandEl.classList.add('state-' + state.toLowerCase());

    Object.keys(panels).forEach((key) => {
        panels[key].classList.toggle('active', key === state);
    });

    updateWindowSize();

    // Stop the active countdown unless we're entering a state that owns one,
    // or SETTINGS (which is allowed to sit on top of a running Focus/Rest timer).
    if (state !== 'SETTINGS' && state !== 'FOCUS' && state !== 'RESTING') {
        clearInterval(timerInterval);
        timerInterval = null;
    }

    if (state === 'FOCUS') {
        isPaused = false;
        btnFocusPause.innerHTML = '<span class="material-symbols-rounded">pause</span>';
        btnFocusPause.title = "Pause";
        setFocusDotState(false);

        const duration = appSettings.testMode ? CONFIG.testFocusSeconds : appSettings.focusDuration;
        runTimer(duration, focusTimerText, () => transitionTo('BREAK_PROMPT'));
    } else if (state === 'RESTING') {
        const duration = appSettings.testMode ? CONFIG.testRestSeconds : appSettings.restDuration;
        runTimer(duration, restTimerText, () => transitionTo('CONTINUE_PROMPT'));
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
        if (isPaused && currentState === 'FOCUS') return; // only Focus supports pause

        secondsRemaining--;
        textElement.innerText = formatTime(secondsRemaining);

        if (secondsRemaining <= 0) {
            clearInterval(timerInterval);
            timerInterval = null;
            onComplete();
        }
    }, 1000);
}

// ============================================================================
// Settings UI
// ============================================================================
function updateSettingsUI() {
    soundEnabled = appSettings.soundEnabled;

    posLeftBtn.classList.toggle('active', appSettings.position === 'top-left');
    posCenterBtn.classList.toggle('active', appSettings.position !== 'top-left' && appSettings.position !== 'top-right');
    posRightBtn.classList.toggle('active', appSettings.position === 'top-right');

    toggleSoundBtn.innerText = appSettings.soundEnabled ? "Enabled" : "Muted";
    toggleSoundBtn.classList.toggle('active', appSettings.soundEnabled);

    toggleTestBtn.innerText = appSettings.testMode ? "On" : "Off";
    toggleTestBtn.classList.toggle('active', appSettings.testMode);

    if (appSettings.opacity) {
        optOpacity.value = appSettings.opacity;
        opacityVal.innerText = appSettings.opacity + "%";
    }
}

async function saveSettings() {
    if (window.go?.main?.App) {
        appSettings = await window.go.main.App.SaveSettings(appSettings);
        updateSettingsUI();
    }
}

// ============================================================================
// Startup
// ============================================================================
function initApp() {
    islandEl = document.getElementById("island");

    panels = {
        'IDLE': document.getElementById("panelIdle"),
        'FOCUS': document.getElementById("panelFocus"),
        'BREAK_PROMPT': document.getElementById("panelBreakPrompt"),
        'RESTING': document.getElementById("panelResting"),
        'CONTINUE_PROMPT': document.getElementById("panelContinuePrompt"),
        'SETTINGS': document.getElementById("panelSettings"),
    };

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
    focusDot = document.getElementById("focusDot");

    // --- Primary controls ---
    btnStart.addEventListener("click", () => transitionTo('FOCUS'));

    btnFocusPause.addEventListener("click", (e) => {
        e.stopPropagation();
        isPaused = !isPaused;
        btnFocusPause.innerHTML = isPaused
            ? '<span class="material-symbols-rounded">play_arrow</span>'
            : '<span class="material-symbols-rounded">pause</span>';
        btnFocusPause.title = isPaused ? "Resume" : "Pause";
        setFocusDotState(isPaused);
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

    btnSettingsOpen.addEventListener("click", () => transitionTo('SETTINGS'));
    btnSettingsClose.addEventListener("click", () => transitionTo(previousState));

    btnExitApp.addEventListener("click", () => {
        window.go?.main?.App?.ExitApp();
    });

    // --- Settings controls ---
    posLeftBtn.addEventListener("click", () => {
        appSettings.position = "top-left";
        saveSettings().then(updateWindowSize);
    });
    posCenterBtn.addEventListener("click", () => {
        appSettings.position = "top-center";
        saveSettings().then(updateWindowSize);
    });
    posRightBtn.addEventListener("click", () => {
        appSettings.position = "top-right";
        saveSettings().then(updateWindowSize);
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
        const val = parseInt(e.target.value, 10);
        opacityVal.innerText = val + "%";
        appSettings.opacity = val;
        window.go?.main?.App?.SetOpacity(val);
    });

    // --- Hover-to-expand for the collapsed Focus timer ---
    // A short delay on collapse avoids flicker when the cursor briefly
    // grazes the island edge instead of deliberately leaving it.
    islandEl.addEventListener("mouseenter", () => {
        if (currentState !== 'FOCUS') return;
        clearTimeout(hoverCollapseTimeout);
        if (!isExpanded) {
            isExpanded = true;
            updateWindowSize();
        }
    });

    islandEl.addEventListener("mouseleave", () => {
        if (currentState !== 'FOCUS') return;
        hoverCollapseTimeout = setTimeout(() => {
            isExpanded = false;
            updateWindowSize();
        }, CONFIG.hoverCollapseDelayMs);
    });

    // --- Load persisted settings, then boot into IDLE ---
    if (window.go?.main?.App) {
        window.go.main.App.LoadSettings()
            .then((settings) => {
                appSettings = settings;
                updateSettingsUI();
                transitionTo('IDLE');
            })
            .catch((err) => {
                console.error("Failed to load settings from Go backend:", err);
                updateSettingsUI();
                transitionTo('IDLE');
            });
    }
}

// Wait for the Wails runtime bridge before booting the app
window.addEventListener("DOMContentLoaded", () => {
    const wailsCheck = setInterval(() => {
        if (window.go?.main?.App) {
            clearInterval(wailsCheck);
            initApp();
        }
    }, 30);
});