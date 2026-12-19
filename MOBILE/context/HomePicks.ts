import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { getItem, setItem } from '@/utils/asyncStorage';
import { useAuth } from '@/hooks';
import type { IllustratedTerm } from '@/services/api';

// Illustrations the student pinned to Home (Dr. Oliva approved, Dec 2026).
// Saved on this phone, per account. Home shows them first, after Dr. Oliva's featured terms.

export const MAX_HOME_PICKS = 12;
const keyFor = (userId: number) => `homePicks.${userId}`;

let picks: IllustratedTerm[] = [];
let loadedFor = -1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => picks;

const load = async (userId: number) => {
  if (loadedFor === userId) return;
  loadedFor = userId;
  picks = [];
  emit();
  try {
    const raw = await getItem(keyFor(userId));
    const parsed = raw ? JSON.parse(raw) : [];
    if (loadedFor === userId && Array.isArray(parsed)) { picks = parsed; emit(); }
  } catch {}
};

const save = (userId: number) => { setItem(keyFor(userId), JSON.stringify(picks)); };

export type PickResult = 'added' | 'removed' | 'full';

export const useHomePicks = () => {
  const { auth } = useAuth();
  const userId = Number(auth?.user?.Id ?? 0);
  useEffect(() => { if (userId) load(userId); }, [userId]);
  const list = useSyncExternalStore(subscribe, snapshot, snapshot);

  const isPicked = useCallback((termId: number) => list.some((p) => p.TermId === termId), [list]);

  const toggle = useCallback((item: IllustratedTerm): PickResult => {
    if (!userId) return 'full';
    if (picks.some((p) => p.TermId === item.TermId)) {
      picks = picks.filter((p) => p.TermId !== item.TermId);
      emit(); save(userId);
      return 'removed';
    }
    if (picks.length >= MAX_HOME_PICKS) return 'full';
    const { TermId, Term, ChapterId, ChapterTitle, Illustration } = item;
    picks = [...picks, { TermId, Term, ChapterId, ChapterTitle, Illustration }];
    emit(); save(userId);
    return 'added';
  }, [userId]);

  return { picks: list, isPicked, toggle };
};

// Home carousel order: Dr. Oliva's featured terms, then the student's picks, then today's selection.
export const orderForHome = (daily: IllustratedTerm[], picked: IllustratedTerm[], limit = 12) => {
  const seen = new Set<number>();
  const out: IllustratedTerm[] = [];
  const add = (t: IllustratedTerm) => { if (!seen.has(t.TermId) && out.length < limit) { seen.add(t.TermId); out.push(t); } };
  daily.filter((t) => t.Featured).forEach(add);
  picked.forEach(add);
  daily.forEach(add);
  return out;
};
