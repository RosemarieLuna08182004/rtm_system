import React, { useCallback, useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AnimatedSearch } from '@/components/Filters/SearchFilter';
import { usePreferences, useStudy } from '@/context';
import { RoutesChannel } from '@/constants';

// "My notes": every note the student has written, newest first, grouped by day like an
// inbox (Today, Yesterday, This week, then by month). Notes stay even after a term is
// unbookmarked, so this is where they can always be found again.

interface NoteRow {
  termId: number;
  text: string;
  updatedAt: number;
  term: string;
  chapterId?: number;
  volume?: string;
}

interface Section {
  title: string;
  data: NoteRow[];
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
const daysAgo = (ms: number) => Math.round((startOfDay(new Date()) - startOfDay(new Date(ms))) / 86400000);

const sectionTitle = (ms: number) => {
  const days = daysAgo(ms);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return 'This week';
  const d = new Date(ms);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

// Time on the right of a row: "2:15 PM" for today and yesterday, the weekday this week,
// otherwise "Dec 3".
const rowTime = (ms: number) => {
  const d = new Date(ms);
  const days = daysAgo(ms);
  if (days <= 1) {
    const h = d.getHours();
    return `${((h + 11) % 12) + 1}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  }
  if (days < 7) return DAYS[d.getDay()].slice(0, 3);
  return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`;
};

export const MyNotesList: React.FC<{ bottomSpace: number }> = ({ bottomSpace }) => {
  const { notes, notesPending } = useStudy();
  const { isDark } = usePreferences();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const c = isDark ? dark : light;

  const rows = useMemo<NoteRow[]>(() => Object.entries(notes)
    .filter(([, n]) => (n?.text ?? '').trim())
    .map(([id, n]) => ({
      termId: Number(id),
      text: n.text.trim().replace(/\s+/g, ' '),
      updatedAt: n.updatedAt || 0,
      term: n.term?.trim() || 'Untitled term',
      chapterId: n.chapterId,
      volume: n.volume?.trim() || undefined,
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt), [notes]);

  const sections = useMemo<Section[]>(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? rows.filter((r) => r.term.toLowerCase().includes(q) || r.text.toLowerCase().includes(q) || (r.volume ?? '').toLowerCase().includes(q))
      : rows;
    const out: Section[] = [];
    for (const r of list) {
      const title = sectionTitle(r.updatedAt);
      const last = out[out.length - 1];
      if (last && last.title === title) last.data.push(r);
      else out.push({ title, data: [r] });
    }
    return out;
  }, [rows, query]);

  const shownCount = useMemo(() => sections.reduce((n, s) => n + s.data.length, 0), [sections]);

  const open = useCallback((r: NoteRow) => {
    router.push({
      pathname: RoutesChannel.TERM_LINE,
      params: { TermId: r.termId, ChapterId: r.chapterId ?? '', Term: r.term, Volume: r.volume ?? '' },
    });
  }, [router]);

  // Each note is one compact box in the app's blue, with three clearly different parts:
  // a small volume tag and the time, the term in bold, then the note itself in a shaded strip.
  const renderItem = useCallback(({ item }: { item: NoteRow }) => {
    const pending = notesPending.includes(String(item.termId));
    return (
      // A plain style (not the pressed-function form, which the styling library drops on Android).
      <TouchableOpacity
        onPress={() => open(item)}
        activeOpacity={0.7}
        style={[styles.box, { backgroundColor: c.card, borderColor: c.border, boxShadow: c.shadow }]}
        accessibilityRole="button"
        accessibilityLabel={`Note on ${item.term}${item.volume ? `, ${item.volume}` : ''}. ${item.text}`}
      >
        <View style={styles.metaLine}>
          {item.volume ? (
            <View style={[styles.tag, { backgroundColor: c.tagBg }]}>
              <MaterialCommunityIcons name="bookshelf" size={11} color={c.tagText} style={{ marginRight: 4 }} />
              <Text style={[styles.label, { color: c.tagText, opacity: 0.75, marginRight: 4 }]}>VOLUME</Text>
              <Text style={[styles.tagText, { color: c.tagText, flexShrink: 1 }]} numberOfLines={1}>{item.volume}</Text>
            </View>
          ) : <View />}
          <View style={styles.timeWrap}>
            {pending
              ? <MaterialCommunityIcons name="cloud-sync-outline" size={12} color="#d97706" style={{ marginRight: 3 }} />
              : <MaterialCommunityIcons name="clock-outline" size={11} color={c.faint} style={{ marginRight: 3 }} />}
            <Text style={[styles.time, { color: c.faint }]}>{pending ? 'Waiting to sync' : `Edited ${rowTime(item.updatedAt)}`}</Text>
          </View>
        </View>
        <View style={styles.termLine}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: c.faint }]}>TERM</Text>
            <Text style={[styles.term, { color: c.text }]} numberOfLines={1}>{item.term}</Text>
          </View>
          <View style={[styles.go, { backgroundColor: c.tagBg }]}>
            <MaterialCommunityIcons name="chevron-right" size={16} color={c.tagText} />
          </View>
        </View>
        <View style={[styles.noteStrip, { backgroundColor: c.strip, borderLeftColor: c.accent }]}>
          <View style={styles.noteHead}>
            <MaterialCommunityIcons name="note-text-outline" size={12} color={c.accent} style={{ marginRight: 4 }} />
            <Text style={[styles.label, { color: c.accent }]}>MY NOTE</Text>
          </View>
          <Text style={[styles.preview, { color: c.muted }]} numberOfLines={2}>{item.text}</Text>
        </View>
      </TouchableOpacity>
    );
  }, [c, open, isDark, notesPending]);

  const renderSectionHeader = useCallback(({ section }: { section: Section }) => (
    <View style={styles.sectionHead}>
      <Text style={[styles.sectionTitle, { color: c.text }]}>{section.title}</Text>
      <View style={[styles.countBubble, { backgroundColor: c.tagBg }]}>
        <Text style={[styles.sectionCount, { color: c.tagText }]}>{section.data.length}</Text>
      </View>
    </View>
  ), [c]);

  if (rows.length === 0) {
    return (
      <View style={[styles.empty, { paddingBottom: bottomSpace }]}>
        <View style={[styles.emptyIcon, { backgroundColor: c.card }]}>
          <MaterialCommunityIcons name="notebook-plus-outline" size={36} color="#2563eb" />
        </View>
        <Text style={[styles.emptyTitle, { color: c.text }]}>Start your first note</Text>
        <Text style={[styles.emptyText, { color: c.muted }]}>
          Open any term and tap the note button to save a mnemonic or exam tip. Notes are saved online and stay here, even if you unbookmark the term.
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 32, paddingTop: 2, paddingBottom: 2 }}>
        <AnimatedSearch value={query} onChangeText={setQuery} />
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(r) => String(r.termId)}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: bottomSpace + 8 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={query.trim()
          ? <Text style={[styles.summary, { color: c.faint }]}>{`${shownCount} of ${rows.length} notes`}</Text>
          : null}
        ListEmptyComponent={<Text style={[styles.noMatch, { color: c.muted }]}>No notes match "{query.trim()}".</Text>}
      />
    </View>
  );
};

const light = { card: '#ffffff', border: '#e4ebf7', text: '#0f172a', muted: '#334155', faint: '#94a3b8', accent: '#2563eb', strip: '#f3f7fe', tagBg: '#e8efff', tagText: '#1d4ed8', shadow: '0px 3px 12px rgba(30, 64, 175, 0.07)' };
const dark = { card: '#0f172a', border: '#1e293b', text: '#f1f5f9', muted: '#cbd5e1', faint: '#64748b', accent: '#60a5fa', strip: '#16213a', tagBg: 'rgba(59, 130, 246, 0.18)', tagText: '#93c5fd', shadow: '0px 3px 12px rgba(0, 0, 0, 0.35)' };

const styles = StyleSheet.create({
  summary: { fontSize: 12, fontFamily: 'Poppins_500Medium', paddingHorizontal: 4, paddingTop: 2 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, paddingTop: 10, paddingBottom: 8 },
  sectionTitle: { fontSize: 13.5, fontFamily: 'Poppins_700Bold' },
  countBubble: { marginLeft: 7, minWidth: 20, height: 18, borderRadius: 9, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  sectionCount: { fontSize: 10.5, lineHeight: 14, fontFamily: 'Poppins_600SemiBold' },
  box: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 11, marginBottom: 10 },
  go: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  metaLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tag: { flexDirection: 'row', alignItems: 'center', borderRadius: 7, paddingHorizontal: 7, paddingVertical: 2, maxWidth: '72%' },
  tagText: { fontSize: 10.5, fontFamily: 'Poppins_600SemiBold', letterSpacing: 0.2 },
  timeWrap: { flexDirection: 'row', alignItems: 'center' },
  time: { fontSize: 11, fontFamily: 'Poppins_500Medium' },
  termLine: { flexDirection: 'row', alignItems: 'center', marginTop: 7 },
  term: { fontSize: 15, lineHeight: 20, fontFamily: 'Poppins_700Bold' },
  label: { fontSize: 9.5, lineHeight: 13, letterSpacing: 0.8, fontFamily: 'Poppins_600SemiBold' },
  noteHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  noteStrip: { marginTop: 8, borderRadius: 10, borderLeftWidth: 3, paddingHorizontal: 10, paddingVertical: 7 },
  preview: { fontSize: 13, lineHeight: 18, fontFamily: 'Poppins_400Regular' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36 },
  emptyIcon: { width: 76, height: 76, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyTitle: { fontSize: 18, fontFamily: 'Poppins_700Bold', marginBottom: 6 },
  emptyText: { fontSize: 14, lineHeight: 21, textAlign: 'center', fontFamily: 'Poppins_400Regular' },
  noMatch: { textAlign: 'center', marginTop: 24, fontSize: 14, fontFamily: 'Poppins_400Regular' },
});
