import AsyncStorage from "@react-native-async-storage/async-storage";

// Copies of what the app loaded (volumes, term lists, terms, bookmarks, the term index),
// kept on the phone so those screens still open without internet. Keys include the
// user's Id, so accounts never see each other's data. Old entries are dropped once
// there are more than MAX_ENTRIES, oldest first.
const PREFIX = "offline.v1.";
const INDEX_KEY = `${PREFIX}__index`;
const MAX_ENTRIES = 400;

let index: string[] | null = null;
let writing: Promise<void> = Promise.resolve();

const loadIndex = async (): Promise<string[]> => {
  if (index) return index;
  try {
    const raw = await AsyncStorage.getItem(INDEX_KEY);
    index = raw ? JSON.parse(raw) : [];
  } catch {
    index = [];
  }
  if (!Array.isArray(index)) index = [];
  return index;
};

export const readOffline = async <T>(key: string): Promise<T | undefined> => {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
};

// Writes run one after another so the index stays consistent.
export const saveOffline = (key: string, value: unknown): Promise<void> => {
  writing = writing.then(async () => {
    try {
      const keys = (await loadIndex()).filter((k) => k !== key);
      keys.push(key);
      const dropped = keys.length > MAX_ENTRIES ? keys.splice(0, keys.length - MAX_ENTRIES) : [];
      index = keys;
      await AsyncStorage.setItem(PREFIX + key, JSON.stringify(value));
      if (dropped.length) await AsyncStorage.multiRemove(dropped.map((k) => PREFIX + k));
      await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(keys));
    } catch {
      // Phone storage full or unavailable: the app simply works online-only.
    }
  });
  return writing;
};

// Called on sign-out so the next person on this phone starts clean.
export const clearOffline = (): Promise<void> => {
  writing = writing.then(async () => {
    try {
      const keys = await loadIndex();
      await AsyncStorage.multiRemove([...keys.map((k) => PREFIX + k), INDEX_KEY]);
    } catch {
      // ignore
    }
    index = [];
  });
  return writing;
};
