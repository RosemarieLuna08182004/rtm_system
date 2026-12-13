import { showDialog } from '@/components/Dialog';
import React, { useEffect, useState } from "react";
import { Keyboard, LayoutAnimation, Modal, Platform, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePreferences, useStudy } from "@/context";

const MAX = 2000;

// "My notes" for one term, saved online (with a copy on the phone for offline use).
// Shared by the Bookmarks list, the My notes list and the term page.

// Small "Saved online" / "Waiting to sync" sign, so students can see their note is safe.
export const NoteSyncStatus: React.FC<{ termId: number; compact?: boolean }> = ({ termId, compact }) => {
  const { notes, notesPending } = useStudy();
  const id = String(termId);
  const hasNote = !!(notes[id]?.text ?? '').trim();
  const pending = notesPending.includes(id);
  if (!hasNote && !pending) return null;
  const color = pending ? '#d97706' : '#16a34a';
  return (
    <View style={styles.syncRow} accessibilityLabel={pending ? 'Waiting to sync. Your note will be saved online when you are connected.' : 'Saved online'}>
      <MaterialCommunityIcons name={pending ? 'cloud-sync-outline' : 'cloud-check-outline'} size={compact ? 13 : 15} color={color} />
      <Text style={[styles.syncText, { color, fontSize: compact ? 11 : 12 }]}>
        {pending ? (compact ? 'Waiting to sync' : 'Waiting to sync · saves online when connected') : 'Saved online'}
      </Text>
    </View>
  );
};

// Panel that slides up from the bottom to write or edit the note.
export const NoteSheet: React.FC<{ visible: boolean; termId: number; termName: string; chapterId?: number; volume?: string; onClose: () => void }> = ({ visible, termId, termName, chapterId, volume, onClose }) => {
  const { notes, saveNote } = useStudy();
  const { isDark } = usePreferences();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState('');
  // Lift the panel above the keyboard ourselves: with Android's edge-to-edge layout a
  // full-screen modal is not resized when the keyboard opens.
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => { LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity')); setKeyboard(e.endCoordinates.height); });
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => { LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'opacity')); setKeyboard(0); });
    return () => { show.remove(); hide.remove(); };
  }, []);

  useEffect(() => { if (visible) setDraft(notes[String(termId)]?.text ?? ''); }, [visible, termId]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => { saveNote(termId, draft, { term: termName, chapterId, volume }); onClose(); };
  const c = isDark ? dark : light;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1 }}>
        <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close notes" />
        <View style={[styles.sheet, { backgroundColor: c.sheet, paddingBottom: keyboard ? keyboard + 12 : insets.bottom + 20 }]}>
          <View style={[styles.handle, { backgroundColor: c.handle }]} />
          <View style={styles.labelRow}>
            <MaterialCommunityIcons name="notebook-edit-outline" size={18} color="#2563eb" />
            <Text style={styles.label}>MY NOTES</Text>
          </View>
          <Text style={[styles.title, { color: c.text }]} numberOfLines={2}>{termName}</Text>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Mnemonics, exam tips, anything that helps you remember…"
            placeholderTextColor="#94a3b8"
            multiline
            autoFocus
            maxLength={MAX}
            textAlignVertical="top"
            style={[styles.input, { backgroundColor: c.input, borderColor: c.border, color: c.text }]}
            accessibilityLabel={`Notes for ${termName}`}
          />
          <View style={styles.metaRow}>
            <Text style={styles.meta}>{draft.length}/{MAX}</Text>
            {!!draft && (
              <Pressable
                onPress={() => showDialog({
                  title: 'Clear this note?',
                  message: 'Everything you wrote here will be erased when you save.',
                  tone: 'danger',
                  icon: 'eraser',
                  cancelText: 'Keep it',
                  confirmText: 'Clear',
                  onConfirm: () => setDraft(''),
                })}
                hitSlop={8}
                accessibilityRole="button"
              >
                <Text style={styles.clear}>Clear</Text>
              </Pressable>
            )}
          </View>
          <View style={{ marginTop: 6 }}><NoteSyncStatus termId={termId} /></View>
          <TouchableOpacity onPress={close} activeOpacity={0.85} style={styles.save} accessibilityRole="button">
            <Text style={styles.saveText}>Save note</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

// Card on the term page (bookmarked terms): shows the note, or invites writing one.
export const TermNotesCard: React.FC<{ termId: number; termName: string; chapterId?: number; volume?: string }> = ({ termId, termName, chapterId, volume }) => {
  const { notes } = useStudy();
  const { isDark } = usePreferences();
  const [open, setOpen] = useState(false);
  const text = (notes[String(termId)]?.text ?? '').trim();
  const c = isDark ? dark : light;

  return (
    <View style={{ paddingHorizontal: 12, marginBottom: 20 }}>
      <TouchableOpacity onPress={() => setOpen(true)} activeOpacity={0.85} style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]} accessibilityRole="button" accessibilityLabel={text ? `Your notes for ${termName}. Tap to edit` : `Add notes for ${termName}`}>
        <View style={styles.cardHead}>
          <View style={styles.cardIcon}>
            <MaterialCommunityIcons name="notebook-edit-outline" size={18} color="#ffffff" />
          </View>
          <Text style={[styles.cardTitle, { color: c.text }]}>My notes</Text>
          <View style={styles.cardAction}>
            <MaterialCommunityIcons name={text ? 'pencil' : 'plus'} size={14} color="#1d4ed8" />
            <Text style={styles.cardActionText}>{text ? 'Edit' : 'Add'}</Text>
          </View>
        </View>
        <Text style={[styles.cardBody, { color: text ? c.text : c.muted }]}>
          {text || 'Write your own reminders for this term: a mnemonic, an exam tip, anything that helps.'}
        </Text>
        {!!text && <View style={{ marginTop: 10 }}><NoteSyncStatus termId={termId} compact /></View>}
      </TouchableOpacity>
      <NoteSheet visible={open} termId={termId} termName={termName} chapterId={chapterId} volume={volume} onClose={() => setOpen(false)} />
    </View>
  );
};

const light = { sheet: '#ffffff', handle: '#cbd5e1', text: '#0f172a', muted: '#64748b', input: '#f8fafc', border: '#dbeafe', card: '#ffffff' };
const dark = { sheet: '#0f172a', handle: '#334155', text: '#f1f5f9', muted: '#94a3b8', input: '#020617', border: '#1e293b', card: '#0f172a' };

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 12, elevation: 24, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 16 },
  handle: { alignSelf: 'center', width: 48, height: 5, borderRadius: 3, marginBottom: 16 },
  labelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  label: { marginLeft: 6, fontSize: 11, letterSpacing: 1, fontFamily: 'Poppins_700Bold', color: '#2563eb' },
  title: { fontSize: 18, fontFamily: 'Poppins_700Bold', marginBottom: 12 },
  input: { minHeight: 140, maxHeight: 260, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12, fontSize: 15, fontFamily: 'Poppins_400Regular' },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  meta: { fontSize: 11, color: '#94a3b8', fontFamily: 'Poppins_400Regular' },
  clear: { fontSize: 12, color: '#dc2626', fontFamily: 'Poppins_600SemiBold' },
  save: { marginTop: 16, height: 50, borderRadius: 25, backgroundColor: '#1d4ed8', alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#ffffff', fontSize: 16, fontFamily: 'Poppins_700Bold' },
  card: { borderRadius: 20, borderWidth: 1, padding: 16, shadowColor: '#1d4ed8', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  cardHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  cardIcon: { height: 34, width: 34, borderRadius: 12, backgroundColor: '#2563eb', alignItems: 'center', justifyContent: 'center' },
  cardTitle: { flex: 1, marginLeft: 10, fontSize: 16, fontFamily: 'Poppins_700Bold' },
  cardAction: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#eff6ff', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 },
  cardActionText: { marginLeft: 4, fontSize: 12, color: '#1d4ed8', fontFamily: 'Poppins_600SemiBold' },
  cardBody: { fontSize: 14, lineHeight: 21, fontFamily: 'Poppins_400Regular' },
  syncRow: { flexDirection: 'row', alignItems: 'center' },
  syncText: { marginLeft: 5, fontFamily: 'Poppins_500Medium' },
});
