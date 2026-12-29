const STORAGE_KEY = "deadline_settings_v1";

const DEFAULTS = {
  resolution: "low", // 'low' | 'medium' | 'high'
  screenShake: true,
  showFps: false,
  autoSave: true,
};

let cache = null;

function loadAll() {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    cache = { ...DEFAULTS, ...(raw ? JSON.parse(raw) : {}) };
  } catch {
    cache = { ...DEFAULTS };
  }
  return cache;
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch {}
}

export default class Settings {
  static get(key) {
    return loadAll()[key];
  }

  static set(key, value) {
    loadAll()[key] = value;
    persist();
  }

  static toggle(key) {
    Settings.set(key, !Settings.get(key));
    return Settings.get(key);
  }

  static getDpr() {
    const r = Settings.get("resolution");
    if (r === "high") return 2;
    if (r === "medium") return 1.5;
    return 1;
  }
}
