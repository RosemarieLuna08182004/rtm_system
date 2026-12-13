import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useAuth } from '@/hooks/useAuth';
import { getItem, setItem } from '@/utils/asyncStorage';
import { notesApi } from '@/services/api';

// Per-account study data: viewed terms (progress), recently viewed terms ("Continue where
// you left off") and recent searches stay on this device. Notes are saved online, so they
// survive unbookmarking, reinstalling and changing phones; a copy is kept here too, so they
// show and can be edited offline. Edits made offline are sent when the app is next online.

export interface RecentTerm {
  TermId: number;
  ChapterId: number;
  Term: string;
  viewedAt: number;
}

export interface TermNote {
  text: string;
  updatedAt: number;
  // For the "My notes" list (kept so it also works offline).
  term?: string;
  chapterId?: number;
  volume?: string;
}

export interface NoteMeta {
  term?: string;
  chapterId?: number;
  volume?: string;
}

interface StudyData {
  viewed: number[];
  recent: RecentTerm[];
  searches: string[];
  notes: Record<string, TermNote>;
  // Notes changed here but not yet saved online (term ids).
  notesPending: string[];
  // Notes from versions that kept them only on the phone have been uploaded once.
  notesImported: boolean;
}

interface StudyContextType extends StudyData {
  loaded: boolean;
  viewedSet: Set<number>;
  recordView: (term: Omit<RecentTerm, 'viewedAt'>) => void;
  addSearch: (query: string) => void;
  clearSearches: () => void;
  saveNote: (TermId: number, text: string, meta?: NoteMeta) => void;
}

const EMPTY: StudyData = { viewed: [], recent: [], searches: [], notes: {}, notesPending: [], notesImported: false };
const MAX_NOTE = 2000;
const MAX_RECENT = 10;
const MAX_SEARCHES = 8;
const StudyContext = createContext<StudyContextType | undefined>(undefined);

export const StudyProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { auth } = useAuth();
  const userId: number = auth?.user?.Id ?? 0;
  const storageKey = userId ? `study.v1.${userId}` : '';
  const [data, setData] = useState<StudyData>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load this account's data whenever the signed-in user changes.
  useEffect(() => {
    let active = true;
    setLoaded(false);
    setData(EMPTY);
    if (!storageKey) return;
    (async () => {
      try {
        const saved = await getItem(storageKey);
        const parsed = saved ? JSON.parse(saved) : null;
        if (active && parsed) {
          setData({
            viewed: Array.isArray(parsed.viewed) ? parsed.viewed : [],
            recent: Array.isArray(parsed.recent) ? parsed.recent : [],
            searches: Array.isArray(parsed.searches) ? parsed.searches : [],
            notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
            notesPending: Array.isArray(parsed.notesPending) ? parsed.notesPending : [],
            notesImported: parsed.notesImported === true,
          });
        }
      } catch {
        // Start fresh if the saved data can't be read.
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => { active = false; };
  }, [storageKey]);

  // Save shortly after changes (batches quick successive updates).
  const update = useCallback((change: (prev: StudyData) => StudyData) => {
    setData((prev) => {
      const next = change(prev);
      if (storageKey) {
        if (saveTimer.current) clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => setItem(storageKey, JSON.stringify(next)), 400);
      }
      return next;
    });
  }, [storageKey]);

  const recordView = useCallback((term: Omit<RecentTerm, 'viewedAt'>) => {
    if (!term.TermId) return;
    update((prev) => ({
      ...prev,
      viewed: prev.viewed.includes(term.TermId) ? prev.viewed : [...prev.viewed, term.TermId],
      recent: [{ ...term, viewedAt: Date.now() }, ...prev.recent.filter((r) => r.TermId !== term.TermId)].slice(0, MAX_RECENT),
    }));
  }, [update]);

  const addSearch = useCallback((query: string) => {
    const q = query.trim();
    if (q.length < 2) return;
    update((prev) => ({
      ...prev,
      searches: [q, ...prev.searches.filter((s) => s.toLowerCase() !== q.toLowerCase())].slice(0, MAX_SEARCHES),
    }));
  }, [update]);

  const clearSearches = useCallback(() => update((prev) => ({ ...prev, searches: [] })), [update]);

  // ---- Notes, saved online ----
  const dataRef = useRef(data);
  dataRef.current = data;
  const syncing = useRef(false);
  const syncAgain = useRef(false);

  // Uploads phone-only notes once, sends pending edits, then takes the online copy.
  const syncNotes = useCallback(async () => {
    if (!userId || syncing.current) { syncAgain.current = true; return; }
    syncing.current = true;
    try {
      do {
        syncAgain.current = false;
        const current = dataRef.current;

        if (!current.notesImported) {
          const local = Object.entries(current.notes)
            .filter(([, n]) => n?.text?.trim())
            .map(([TermId, n]) => ({ TermId: Number(TermId), Note: n.text, UpdatedAt: new Date(n.updatedAt || Date.now()).toISOString() }));
          if (local.length) await notesApi.importMine(local);
          update((prev) => ({ ...prev, notesImported: true, notesPending: prev.notesPending.filter((id) => !local.some((l) => String(l.TermId) === id)) }));
        }

        for (const id of [...dataRef.current.notesPending]) {
          const text = dataRef.current.notes[id]?.text ?? '';
          await notesApi.save(Number(id), text);
          // Done unless it was edited again meanwhile (that edit stays pending).
          const sentText = text;
          update((prev) => ((prev.notes[id]?.text ?? '') === sentText
            ? { ...prev, notesPending: prev.notesPending.filter((p) => p !== id) }
            : prev));
        }

        const online = await notesApi.getMine();
        update((prev) => {
          const notes: Record<string, TermNote> = {};
          for (const n of online ?? []) {
            notes[String(n.TermId)] = {
              text: n.Note,
              updatedAt: new Date(n.DateUpdated).getTime() || Date.now(),
              term: n.Term ?? prev.notes[String(n.TermId)]?.term,
              chapterId: n.ChapterId ?? prev.notes[String(n.TermId)]?.chapterId,
              volume: n.Volume ?? prev.notes[String(n.TermId)]?.volume,
            };
          }
          // Edits not yet sent win over the online copy.
          for (const id of prev.notesPending) {
            if (prev.notes[id]) notes[id] = prev.notes[id];
            else delete notes[id];
          }
          return { ...prev, notes };
        });
      } while (syncAgain.current);
    } catch {
      // Offline or the server is unreachable: the notes stay on the phone and are sent later.
    } finally {
      syncing.current = false;
    }
  }, [userId, update]);

  // Sync once this account's saved data has loaded, whenever the app comes back to the front,
  // and the moment the internet comes back (so notes written offline are sent right away).
  useEffect(() => {
    if (!loaded || !userId) return;
    syncNotes();
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') syncNotes(); });
    let wasOnline: boolean | null = null;
    const stopNet = NetInfo.addEventListener((state) => {
      const online = state.isConnected === true && state.isInternetReachable !== false;
      if (online && wasOnline === false) syncNotes();
      wasOnline = online;
    });
    return () => { sub.remove(); stopNet(); };
  }, [loaded, userId, syncNotes]);

  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveNote = useCallback((TermId: number, text: string, meta?: NoteMeta) => {
    if (!TermId) return;
    const id = String(TermId);
    update((prev) => {
      const notes = { ...prev.notes };
      const clean = text.slice(0, MAX_NOTE);
      const before = prev.notes[id]?.text ?? '';
      if (before === clean || (!before.trim() && !clean.trim())) return prev; // nothing changed
      if (clean.trim()) {
        const old = prev.notes[id];
        notes[id] = {
          text: clean,
          updatedAt: Date.now(),
          term: meta?.term || old?.term,
          chapterId: meta?.chapterId || old?.chapterId,
          volume: meta?.volume || old?.volume,
        };
      }
      else delete notes[id];
      return { ...prev, notes, notesPending: prev.notesPending.includes(id) ? prev.notesPending : [...prev.notesPending, id] };
    });
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => { syncNotes(); }, 300);
  }, [update, syncNotes]);

  const value = useMemo<StudyContextType>(() => ({
    ...data,
    loaded,
    viewedSet: new Set(data.viewed),
    recordView,
    addSearch,
    clearSearches,
    saveNote,
  }), [data, loaded, recordView, addSearch, clearSearches, saveNote]);

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
};

export const useStudy = (): StudyContextType => {
  const context = useContext(StudyContext);
  if (!context) throw new Error('useStudy must be used within a StudyProvider');
  return context;
};
