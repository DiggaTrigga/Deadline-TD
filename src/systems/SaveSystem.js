const STORAGE_KEY = "deadline_saves_v1";

export default class SaveSystem {
  static getAll() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  static setAll(saves) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saves));
      return true;
    } catch {
      return false;
    }
  }

  static list() {
    const all = SaveSystem.getAll();
    return Object.entries(all)
      .map(([key, data]) => ({ key, ...data }))
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }

  static latest() {
    const list = SaveSystem.list();
    return list.length > 0 ? list[0] : null;
  }

  static hasAny() {
    return SaveSystem.list().length > 0;
  }

  static autoSave(data) {
    const all = SaveSystem.getAll();
    all.auto = { ...data, timestamp: Date.now() };
    return SaveSystem.setAll(all);
  }

  static saveManual(data) {
    const all = SaveSystem.getAll();
    const key = `manual_${Date.now()}`;
    all[key] = { ...data, timestamp: Date.now() };
    SaveSystem.setAll(all);
    return key;
  }

  static load(key) {
    const all = SaveSystem.getAll();
    return all[key] || null;
  }

  static delete(key) {
    const all = SaveSystem.getAll();
    delete all[key];
    SaveSystem.setAll(all);
  }
}
