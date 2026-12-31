const pianoKeys = document.querySelectorAll(".piano-keys .key");
const pianoKeysList = document.querySelector(".piano-keys");
const volumeSlider = document.querySelector(".volume-slider input");
const sustainToggle = document.querySelector("#sustainToggle");
const labelButtons = document.querySelectorAll(".seg-btn");
const octaveDown = document.querySelector("#octaveDown");
const octaveUp = document.querySelector("#octaveUp");
const octaveValue = document.querySelector("#octaveValue");
const finishButtons = document.querySelectorAll(".swatch");
const themeColorMeta = document.querySelector('meta[name="theme-color"]');

const recordBtn = document.querySelector("#recordBtn");
const recordLabel = document.querySelector("#recordLabel");
const playBtn = document.querySelector("#playBtn");
const clearBtn = document.querySelector("#clearBtn");
const songSelect = document.querySelector("#songSelect");
const takeInfo = document.querySelector("#takeInfo");
const liveStatus = document.querySelector("#liveStatus");

const STORAGE_SETTINGS = "piano.settings.v1";
const STORAGE_TAKE = "piano.take.v1";
const DEFAULT_HOLD_MS = 180;
const MAX_RECORD_MS = 60000;
const MAX_TAKE_EVENTS = 2000;
const COUNT_IN_BEATS = 4;
const COUNT_IN_INTERVAL = 600;

const FINISHES = ["walnut", "black", "ivory"];
const FINISH_NAMES = { walnut: "Walnut", black: "Black lacquer", ivory: "Ivory" };
const FINISH_COLORS = { walnut: "#331608", black: "#0a0a0d", ivory: "#e6d5b6" };

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const NOTE_OFFSETS = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };

const allKeys = [];
const notes = {};
const voices = new Set();
// key -> { user, playback } holds; a key is damped on release only when nothing holds it.
const holds = new Map();
const pointerHolds = new Map(); // pointerId -> key currently held by that pointer
const pressedKeys = new Set(); // keyboard-held keys

let sustainOn = true;
let labelMode = "keys";
let transpose = 0; // octaves: -1, 0 or +1
let finish = "walnut";
let take = [];
let recording = false;
let recordStart = 0;
let recordEvents = [];
let countIn = null; // { remaining, timers }
let audioCtx = null;
let playback = null; // { kind: "take" | "demo", title, timers: [] }

const demoSongs = {
  ode: {
    title: "Ode to Joy",
    beat: 390,
    notes: [
      ["d", 1], ["d", 1], ["f", 1], ["g", 1],
      ["g", 1], ["f", 1], ["d", 1], ["s", 1],
      ["a", 1], ["a", 1], ["s", 1], ["d", 1],
      ["d", 1.5], ["s", 0.5], ["s", 2],
      ["d", 1], ["d", 1], ["f", 1], ["g", 1],
      ["g", 1], ["f", 1], ["d", 1], ["s", 1],
      ["a", 1], ["a", 1], ["s", 1], ["d", 1],
      ["s", 1.5], ["a", 0.5], ["a", 2],
    ],
  },
  twinkle: {
    title: "Twinkle Twinkle",
    beat: 340,
    notes: [
      ["a", 1], ["a", 1], ["g", 1], ["g", 1], ["h", 1], ["h", 1], ["g", 2],
      ["f", 1], ["f", 1], ["d", 1], ["d", 1], ["s", 1], ["s", 1], ["a", 2],
      ["g", 1], ["g", 1], ["f", 1], ["f", 1], ["d", 1], ["d", 1], ["s", 2],
      ["g", 1], ["g", 1], ["f", 1], ["f", 1], ["d", 1], ["d", 1], ["s", 2],
      ["a", 1], ["a", 1], ["g", 1], ["g", 1], ["h", 1], ["h", 1], ["g", 2],
      ["f", 1], ["f", 1], ["d", 1], ["d", 1], ["s", 1], ["s", 1], ["a", 2],
    ],
  },
};

/* ---------- Storage ---------- */

const readStore = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStore = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable (private mode, file://, quota); the piano still works.
  }
};

const loadSettings = () => {
  let stored = {};
  try {
    stored = JSON.parse(readStore(STORAGE_SETTINGS) || "{}") || {};
  } catch {
    stored = {};
  }

  const volume = Number(stored.volume);
  if (Number.isFinite(volume)) {
    volumeSlider.value = String(Math.min(1, Math.max(0, volume)));
  }
  sustainOn = stored.sustain !== false;
  sustainToggle.checked = sustainOn;
  labelMode = ["keys", "notes", "off"].includes(stored.labelMode) ? stored.labelMode : "keys";
  const savedTranspose = Number(stored.transpose);
  transpose = Number.isInteger(savedTranspose) && savedTranspose >= -1 && savedTranspose <= 1 ? savedTranspose : 0;
  finish = FINISHES.includes(stored.finish) ? stored.finish : "walnut";
};

const saveSettings = () => {
  writeStore(
    STORAGE_SETTINGS,
    JSON.stringify({
      volume: Number(volumeSlider.value),
      labelMode,
      sustain: sustainOn,
      transpose,
      finish,
    })
  );
};

const isValidEvent = (event) =>
  event &&
  typeof event === "object" &&
  Number.isFinite(event.t) &&
  event.t >= 0 &&
  event.t <= MAX_RECORD_MS &&
  typeof event.key === "string" &&
  allKeys.includes(event.key) &&
  Number.isFinite(event.d) &&
  event.d >= 0 &&
  event.d <= MAX_RECORD_MS;

const loadTake = () => {
  try {
    const raw = JSON.parse(readStore(STORAGE_TAKE) || "null");
    if (Array.isArray(raw) && raw.length > 0 && raw.length <= MAX_TAKE_EVENTS && raw.every(isValidEvent)) {
      take = raw
        .map(({ t, key, d }) => ({ t: Math.round(t), key, d: Math.max(60, Math.round(d)) }))
        .sort((a, b) => a.t - b.t);
    }
  } catch {
    take = [];
  }
};

const saveTake = () => {
  writeStore(STORAGE_TAKE, JSON.stringify(take));
};

/* ---------- Sound and key holds ---------- */

const transposeRate = () => Math.pow(2, transpose);

const transposeNote = (note) => {
  const match = /^([A-G]#?)(-?\d)$/.exec(note);
  if (!match) return note;
  const midi = (Number(match[2]) + 1) * 12 + NOTE_OFFSETS[match[1]] + transpose * 12;
  return NOTE_NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
};

const isHeld = (key) => holds.has(key);

const countHold = (key, source) => {
  const entry = holds.get(key) || { user: 0, playback: 0 };
  entry[source] += 1;
  holds.set(key, entry);
};

const releaseHold = (key, source) => {
  const entry = holds.get(key);
  if (!entry || !entry[source]) return;

  entry[source] -= 1;
  const stillHeld = entry.user > 0 || entry.playback > 0;
  if (!stillHeld) holds.delete(key);

  if (source === "user") finalizeRecordingFor(key);
  if (!stillHeld && !sustainOn) dampVoicesFor(key);
};

const fadeVoice = (voice, fadeMs = 240) => {
  if (voice.released) return;
  voice.released = true;

  const startVolume = voice.audio.volume;
  const started = performance.now();

  const step = (now) => {
    const progress = Math.min(1, (now - started) / fadeMs);
    voice.audio.volume = Math.max(0, startVolume * (1 - progress));
    if (progress < 1) {
      voice.raf = requestAnimationFrame(step);
    } else {
      voice.audio.pause();
      voices.delete(voice);
    }
  };

  voice.raf = requestAnimationFrame(step);
};

const dampVoicesFor = (key) => {
  voices.forEach((voice) => {
    if (voice.key === key) fadeVoice(voice);
  });
};

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const FLOATING_GLYPHS = ["♪", "♫", "♩", "♬"];
const floatingNotes = new Set();

const launchFloatingNote = (keyEl) => {
  if (!keyEl || prefersReducedMotion.matches) return;

  while (floatingNotes.size >= 14) {
    const oldest = floatingNotes.values().next().value;
    oldest.remove();
    floatingNotes.delete(oldest);
  }

  const rect = keyEl.getBoundingClientRect();
  const note = document.createElement("span");
  note.className = "floating-note";
  note.setAttribute("aria-hidden", "true");
  note.textContent = FLOATING_GLYPHS[Math.floor(Math.random() * FLOATING_GLYPHS.length)];
  note.style.left = `${rect.left + rect.width / 2 + (Math.random() - 0.5) * rect.width * 0.3}px`;
  note.style.top = `${rect.top + rect.height * 0.58}px`;
  note.style.fontSize = `${20 + Math.random() * 8}px`;
  note.style.setProperty("--dx", `${(Math.random() - 0.5) * 44}px`);
  note.style.setProperty("--rot", `${(Math.random() - 0.5) * 30}deg`);

  document.body.appendChild(note);
  floatingNotes.add(note);

  const cleanup = () => {
    note.remove();
    floatingNotes.delete(note);
  };

  note.addEventListener("animationend", cleanup, { once: true });
  setTimeout(cleanup, 1100);
};

const playTune = (key, options = {}) => {
  const sample = notes[key];
  if (!sample) return;

  const audio = sample.cloneNode();
  audio.volume = Number(volumeSlider.value);
  // Changing playbackRate shifts pitch only when pitch preservation is off.
  audio.preservesPitch = false;
  audio.mozPreservesPitch = false;
  audio.webkitPreservesPitch = false;
  audio.playbackRate = transposeRate();
  audio.play().catch(() => {});

  const voice = { audio, key, released: false, raf: 0 };
  voices.add(voice);
  audio.addEventListener("ended", () => {
    if (voice.raf) cancelAnimationFrame(voice.raf);
    voices.delete(voice);
  });

  if (recording && options.record) {
    const elapsed = performance.now() - recordStart;
    if (elapsed <= MAX_RECORD_MS && recordEvents.length < MAX_TAKE_EVENTS) {
      const event = { t: Math.round(elapsed), key, d: DEFAULT_HOLD_MS, open: true };
      recordEvents.push(event);
      voice.recordEvent = event;
      if (recording) updateTransport();
    }
    if (elapsed >= MAX_RECORD_MS) stopRecording();
  }

  const visibleKey = document.querySelector(`[data-key="${key}"]`);
  if (visibleKey) {
    visibleKey.classList.add("active");
    clearTimeout(visibleKey.releaseTimer);
    visibleKey.releaseTimer = setTimeout(
      () => visibleKey.classList.remove("active"),
      options.visualMs || 150
    );
    if (options.record) launchFloatingNote(visibleKey);
  }
};

/* ---------- Labels, volume, sustain, transpose, finish ---------- */

const announce = (message) => {
  liveStatus.textContent = "";
  requestAnimationFrame(() => {
    liveStatus.textContent = message;
  });
};

const applyLabelMode = (mode) => {
  labelMode = ["keys", "notes", "off"].includes(mode) ? mode : "keys";
  pianoKeysList.classList.toggle("notes-mode", labelMode === "notes");

  pianoKeys.forEach((key) => {
    const label = key.querySelector("span");
    if (labelMode === "off") {
      key.classList.add("hide");
    } else {
      key.classList.remove("hide");
      label.textContent = labelMode === "notes" ? transposeNote(key.dataset.note) : key.dataset.key;
    }
  });

  labelButtons.forEach((button) => {
    const active = button.dataset.labelMode === labelMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  saveSettings();
};

labelButtons.forEach((button) => {
  button.addEventListener("click", () => applyLabelMode(button.dataset.labelMode));
});

const handleVolume = () => {
  const value = Math.min(1, Math.max(0, Number(volumeSlider.value)));
  volumeSlider.setAttribute("aria-valuetext", `${Math.round(value * 100)}%`);
  voices.forEach((voice) => {
    if (!voice.released) voice.audio.volume = value;
  });
  saveSettings();
};

volumeSlider.addEventListener("input", handleVolume);

sustainToggle.addEventListener("change", () => {
  sustainOn = sustainToggle.checked;
  if (!sustainOn) {
    voices.forEach((voice) => {
      if (!isHeld(voice.key)) fadeVoice(voice);
    });
  }
  saveSettings();
});

const applyTranspose = (value, options = {}) => {
  const next = Math.max(-1, Math.min(1, Math.round(Number(value) || 0)));
  transpose = next;
  const rate = transposeRate();

  octaveValue.textContent = transpose === 0 ? "0" : transpose > 0 ? `+${transpose}` : `−${Math.abs(transpose)}`;
  const range = `${transposeNote("C4")}–${transposeNote("E5")}`;
  octaveValue.title = `Range ${range}`;
  octaveDown.disabled = transpose <= -1;
  octaveUp.disabled = transpose >= 1;

  voices.forEach((voice) => {
    if (!voice.released) voice.audio.playbackRate = rate;
  });

  if (labelMode === "notes") {
    pianoKeys.forEach((key) => {
      key.querySelector("span").textContent = transposeNote(key.dataset.note);
    });
  }

  if (options.silent !== true) {
    announce(`Octave ${transpose === 0 ? "reset" : transpose > 0 ? "up" : "down"}. Range ${range}`);
  }
  if (options.save !== false) saveSettings();
};

octaveDown.addEventListener("click", () => applyTranspose(transpose - 1));
octaveUp.addEventListener("click", () => applyTranspose(transpose + 1));

const applyFinish = (name, options = {}) => {
  finish = FINISHES.includes(name) ? name : "walnut";
  document.body.dataset.finish = finish;
  finishButtons.forEach((button) => {
    const active = button.dataset.finish === finish;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  if (themeColorMeta) themeColorMeta.setAttribute("content", FINISH_COLORS[finish]);
  if (options.announce) announce(`${FINISH_NAMES[finish]} finish`);
  if (options.save !== false) saveSettings();
};

finishButtons.forEach((button) => {
  button.addEventListener("click", () => applyFinish(button.dataset.finish, { announce: true }));
});

/* ---------- Playing the keys (click, slide, keyboard) ---------- */

const findKeyAt = (x, y) => {
  const element = document.elementFromPoint(x, y);
  const keyEl = element && element.closest ? element.closest(".piano-keys .key") : null;
  return keyEl ? keyEl.dataset.key : null;
};

const startPointerNote = (pointerId, note) => {
  pointerHolds.set(pointerId, note);
  countHold(note, "user");
  playTune(note, { record: true });
};

const slidePointer = (event) => {
  const current = pointerHolds.get(event.pointerId);
  if (!current) return;
  if (event.pointerType === "mouse" && event.buttons === 0) {
    endPointer(event);
    return;
  }
  const next = findKeyAt(event.clientX, event.clientY);
  if (!next || next === current) return;
  releaseHold(current, "user");
  startPointerNote(event.pointerId, next);
};

pianoKeys.forEach((key) => {
  const note = key.dataset.key;
  allKeys.push(note);

  const sample = new Audio(`tunes/${note}.wav`);
  sample.preload = "auto";
  notes[note] = sample;

  key.addEventListener("pointerdown", (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    if (pointerHolds.has(event.pointerId)) return;
    startPointerNote(event.pointerId, note);
  });
});

const endPointer = (event) => {
  const note = pointerHolds.get(event.pointerId);
  if (!note) return;
  pointerHolds.delete(event.pointerId);
  releaseHold(note, "user");
};

window.addEventListener("pointermove", slidePointer);
window.addEventListener("pointerup", endPointer);
window.addEventListener("pointercancel", endPointer);

const isTypingTarget = (target) =>
  target instanceof Element && target.closest("select, textarea, input[type='text'], input[type='search']");

document.addEventListener("keydown", (event) => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (isTypingTarget(event.target)) return;

  const key = event.key.toLowerCase();
  if (!allKeys.includes(key) || pressedKeys.has(key)) return;

  event.preventDefault();
  pressedKeys.add(key);
  countHold(key, "user");
  playTune(key, { record: true });
});

document.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  if (!pressedKeys.has(key)) return;
  pressedKeys.delete(key);
  releaseHold(key, "user");
});

const releaseUserHolds = () => {
  pointerHolds.clear();
  pressedKeys.clear();
  pianoKeys.forEach((key) => key.classList.remove("active"));

  [...holds.keys()].forEach((key) => {
    const entry = holds.get(key);
    if (!entry.user) return;
    entry.user = 0;
    if (!entry.playback) holds.delete(key);
    finalizeRecordingFor(key);
    if (!isHeld(key) && !sustainOn) dampVoicesFor(key);
  });
};

window.addEventListener("blur", releaseUserHolds);

/* ---------- Count-in click ---------- */

const getAudioContext = () => {
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  return audioCtx;
};

const playClick = (accent) => {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(accent ? 1320 : 880, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(accent ? 0.34 : 0.22, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
    osc.addEventListener("ended", () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Already disconnected.
      }
    });
  } catch {
    // Audio is unavailable; the count-in still runs on timers.
  }
};

/* ---------- Recording and playback ---------- */

const takeDuration = (events) => events.reduce((max, event) => Math.max(max, event.t + event.d), 0);

const finalizeRecordingFor = (key) => {
  if (!recording) return;
  const elapsed = Math.min(MAX_RECORD_MS, performance.now() - recordStart);
  recordEvents.forEach((event) => {
    if (event.key === key && event.open) {
      event.open = false;
      event.d = Math.max(90, Math.round(elapsed - event.t));
    }
  });
};

const updateTransport = () => {
  const hasTake = take.length > 0;
  const playing = playback !== null;
  const counting = countIn !== null;

  recordBtn.disabled = playing;
  recordBtn.classList.toggle("is-recording", recording);
  recordBtn.classList.toggle("is-counting", counting);
  recordLabel.textContent = recording ? "Stop" : counting ? "Cancel" : "Record";
  recordBtn.setAttribute(
    "aria-label",
    recording ? "Stop recording" : counting ? "Cancel count-in" : "Start recording"
  );

  playBtn.disabled = recording || counting || !(hasTake || playing);
  playBtn.textContent = playing ? "Stop" : "Play";
  playBtn.classList.toggle("is-active", playing);
  playBtn.setAttribute("aria-label", playing ? "Stop playback" : "Play recording");

  clearBtn.disabled = recording || counting || playing || !hasTake;
  songSelect.disabled = recording || counting || playing;

  if (counting) {
    takeInfo.textContent = `Count-in · ${countIn.remaining}`;
  } else if (recording) {
    takeInfo.textContent = `Recording… ${recordEvents.length} note${recordEvents.length === 1 ? "" : "s"}`;
  } else if (playing && playback.kind === "demo") {
    takeInfo.textContent = `Playing ${playback.title}…`;
  } else if (playing) {
    takeInfo.textContent = "Playing take…";
  } else if (hasTake) {
    takeInfo.textContent = `Take · ${take.length} note${take.length === 1 ? "" : "s"} · ${(takeDuration(take) / 1000).toFixed(1)}s`;
  } else {
    takeInfo.textContent = "No take yet";
  }
};

const startRecording = () => {
  recording = true;
  recordStart = performance.now();
  recordEvents = [];
  updateTransport();
  announce("Recording started");
};

const stopRecording = () => {
  if (!recording) return;
  const elapsed = Math.min(MAX_RECORD_MS, performance.now() - recordStart);
  recording = false;

  if (recordEvents.length > 0) {
    recordEvents.forEach((event) => {
      if (event.open) {
        event.open = false;
        event.d = Math.max(90, Math.round(elapsed - event.t));
      }
    });
    take = recordEvents.map(({ t, key, d }) => ({ t, key, d: Math.max(60, d) })).sort((a, b) => a.t - b.t);
    saveTake();
    announce(`Recorded ${take.length} note${take.length === 1 ? "" : "s"}`);
  } else {
    announce("Nothing recorded");
  }

  recordEvents = [];
  updateTransport();
};

const cancelCountIn = () => {
  if (!countIn) return;
  countIn.timers.forEach(clearTimeout);
  countIn = null;
  updateTransport();
  announce("Count-in cancelled");
};

const startCountIn = () => {
  if (countIn || recording || playback) return;
  const state = { remaining: COUNT_IN_BEATS, timers: [] };
  countIn = state;

  const tick = (remaining) => {
    if (countIn !== state) return;
    state.remaining = remaining;
    playClick(remaining === COUNT_IN_BEATS);
    updateTransport();

    if (remaining > 1) {
      state.timers.push(setTimeout(() => tick(remaining - 1), COUNT_IN_INTERVAL));
      return;
    }

    state.timers.push(
      setTimeout(() => {
        if (countIn !== state) return;
        countIn = null;
        startRecording();
      }, COUNT_IN_INTERVAL)
    );
  };

  announce("Count-in started");
  tick(COUNT_IN_BEATS);
};

recordBtn.addEventListener("click", () => {
  if (countIn) {
    cancelCountIn();
  } else if (recording) {
    stopRecording();
  } else {
    startCountIn();
  }
});

const releasePlaybackHolds = () => {
  [...holds.keys()].forEach((key) => {
    const entry = holds.get(key);
    if (!entry.playback) return;
    entry.playback = 0;
    if (!entry.user) holds.delete(key);
    if (!isHeld(key) && !sustainOn) dampVoicesFor(key);
  });
};

const stopPlayback = (message = false) => {
  if (!playback) return;
  playback.timers.forEach(clearTimeout);
  playback = null;
  releasePlaybackHolds();
  // Stop cuts the sound like a damper; natural finishes let the last notes ring out.
  voices.forEach((voice) => {
    if (!isHeld(voice.key)) fadeVoice(voice, 160);
  });
  if (message) announce("Playback stopped");
  updateTransport();
};

const finishPlayback = () => {
  if (!playback) return;
  const kind = playback.kind;
  playback.timers.forEach(clearTimeout);
  playback = null;
  releasePlaybackHolds();
  updateTransport();
  announce(kind === "demo" ? "Song finished" : "Playback finished");
};

const triggerPlaybackNote = (key, holdMs, visualMs) => {
  if (!playback) return;
  countHold(key, "playback");
  playTune(key, { record: false, visualMs });

  const timer = setTimeout(() => {
    releaseHold(key, "playback");
  }, Math.max(80, holdMs));
  playback.timers.push(timer);
};

const startPlayback = (events, kind, title) => {
  if (playback) stopPlayback();
  if (!events.length) return;

  const list = events.slice().sort((a, b) => a.t - b.t);
  const end = takeDuration(list);
  playback = { kind, title, timers: [] };

  list.forEach((event) => {
    playback.timers.push(
      setTimeout(() => {
        triggerPlaybackNote(event.key, event.d, Math.min(Math.max(event.d, 160), 460));
      }, event.t)
    );
  });

  playback.timers.push(
    setTimeout(() => {
      finishPlayback();
    }, end + 350)
  );

  updateTransport();
  announce(kind === "demo" ? `Playing ${title}` : "Playing recording");
};

playBtn.addEventListener("click", () => {
  if (playback) {
    stopPlayback(true);
    return;
  }
  if (take.length === 0) return;
  startPlayback(take, "take", "take");
});

clearBtn.addEventListener("click", () => {
  if (recording || countIn || playback) return;
  take = [];
  saveTake();
  updateTransport();
  announce("Recording cleared");
});

const buildDemoEvents = (song) => {
  const events = [];
  let time = 0;

  song.notes.forEach(([key, beats]) => {
    const duration = beats * song.beat;
    events.push({ t: Math.round(time), key, d: Math.round(duration * 0.92) });
    time += duration;
  });

  return events;
};

songSelect.addEventListener("change", () => {
  const song = demoSongs[songSelect.value];
  songSelect.value = "";
  if (!song || recording || countIn || playback) return;
  startPlayback(buildDemoEvents(song), "demo", song.title);
});

/* ---------- Start up ---------- */

loadSettings();
loadTake();
applyFinish(finish);
applyTranspose(transpose, { silent: true });
applyLabelMode(labelMode);
handleVolume();
updateTransport();
