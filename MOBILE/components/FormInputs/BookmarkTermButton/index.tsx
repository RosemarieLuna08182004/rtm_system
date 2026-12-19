import { showDialog } from '@/components/Dialog';
import { SFC, TermButtonProps, TermStatus } from "@/types";
import React, { useMemo, useCallback, useRef, useState, memo } from "react";
import * as S from '@/styles';
import { BookmarkIcon } from '@/constants';
import { useAuth } from "@/hooks";
import { GestureResponderEvent, Pressable, StyleSheet, TouchableOpacity, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ErrorTitle } from "@/shared";
import { useBookmarkContext, useStudy } from "@/context";
import { bookmarkApi } from "@/services/api";
import { errorMessageFrom } from "@/utils/errors";
import { NoteSheet } from "../../Notes";
import { confirmUnbookmark } from "@/utils/confirmUnbookmark";

// One bookmarked term on the Bookmarks screen: a light row inside its volume's card, with a dot
// in the volume's colour. The round note button is filled (with a dot) when the term has a note
// and opens the notes panel; the bookmark icon removes the bookmark (after asking).
const BookmarkTermButtonComponent: SFC<TermButtonProps & { Accent?: string; Divider?: boolean; Number?: number }> = ({
  Accent = '#2563eb',
  Divider = false,
  ClassName,
  Text = 'NA',
  IsChapter = false,
  Status = TermStatus.lock,
  OnPress,
  Disabled = false,
  data,
  OnRefresh,
  OnUnbookmark,
}) => {
  const { auth } = useAuth();
  const UserId = useMemo(() => auth?.user?.Id ?? 0, [auth]);
  const { updateBookmarkStatus, incrementBookmarkVersion } = useBookmarkContext();
  const { notes } = useStudy();
  const TermId = data?.TermId ?? 0;
  const hasNote = !!(notes[String(TermId)]?.text ?? '').trim();

  const [open, setOpen] = useState(false);
  const removingRef = useRef(false);
  const displayText = useMemo(() => String(Text ?? '').trim(), [Text]);

  // Removed from the list straight away; the server is updated in the background and the
  // list is reloaded if that fails, so the bookmark comes back.
  const removeBookmark = useCallback(async () => {
    if (removingRef.current || !OnUnbookmark || !data?.UserTermsId) return;
    removingRef.current = true;
    OnUnbookmark();
    try {
      await bookmarkApi.setStatus(data.UserTermsId, false);
      if (TermId && UserId) {
        updateBookmarkStatus(TermId, UserId, false);
        incrementBookmarkVersion('remove');
      }
    } catch (error: any) {
      showDialog({ title: ErrorTitle.m0001, message: errorMessageFrom(error), tone: 'danger', confirmText: 'OK' });
      OnRefresh?.();
    } finally {
      removingRef.current = false;
    }
  }, [OnUnbookmark, OnRefresh, data?.UserTermsId, TermId, UserId, updateBookmarkStatus, incrementBookmarkVersion]);

  // Asks first (Dr. Lee's request); the note, if any, is kept.
  const handleUnbookmark = useCallback((event: GestureResponderEvent) => {
    event.stopPropagation();
    confirmUnbookmark(removeBookmark, { term: displayText, hasNote });
  }, [removeBookmark, displayText, hasNote]);

  return (
    <>
      <S.TouchableOpacity onPress={OnPress} disabled={Disabled} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`Open ${displayText}`}>
        <S.View className={`${ClassName ?? ''} w-full flex-row items-center`}>
          <S.View className={`flex-1 flex-row items-center pl-2 min-h-[50px] ${Divider ? 'border-t border-slate-100 dark:border-slate-800' : ''}`}>
            <S.Text className="flex-1 mr-2 text-[15px] text-blue-950 dark:text-slate-100" numberOfLines={2} style={{ fontFamily: 'Poppins_500Medium' }}>
              {displayText}
            </S.Text>
            {/* Note button, next to the bookmark: filled blue (with a dot) when the term has a note. */}
            <TouchableOpacity
              onPress={(e) => { e.stopPropagation(); setOpen(true); }}
              activeOpacity={0.7}
              hitSlop={8}
              style={[styles.noteBtn, hasNote ? styles.noteBtnOn : styles.noteBtnOff]}
              accessibilityRole="button"
              accessibilityLabel={`${hasNote ? 'Edit your note' : 'Add a note'} for ${displayText}`}
            >
              <MaterialCommunityIcons name={hasNote ? 'notebook-edit' : 'notebook-plus-outline'} size={17} color={hasNote ? '#ffffff' : '#1d4ed8'} />
              {hasNote && <View style={styles.dot} />}
            </TouchableOpacity>
            <Pressable
              onPress={handleUnbookmark}
              disabled={Disabled}
              hitSlop={8}
              style={{ height: 44, paddingLeft: 10, paddingRight: 2, justifyContent: 'center' }}
              accessibilityRole="button"
              accessibilityLabel={`Remove bookmark: ${displayText}`}
            >
              <S.Image source={BookmarkIcon} className="w-[20px] h-[20px]" style={{ tintColor: '#1d4ed8' }} />
            </Pressable>
          </S.View>
        </S.View>
      </S.TouchableOpacity>
      <NoteSheet visible={open} termId={TermId} termName={displayText} chapterId={Number((data as any)?.ChapterId) || undefined} volume={(data as any)?.chapterTitle || undefined} onClose={() => setOpen(false)} />
    </>
  );
};

const styles = StyleSheet.create({
  noteBtn: { height: 34, width: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  noteBtnOff: { backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#dbeafe' },
  noteBtnOn: { backgroundColor: '#1d4ed8' },
  dot: { position: 'absolute', top: 0, right: 0, height: 10, width: 10, borderRadius: 5, backgroundColor: '#22d3ee', borderWidth: 2, borderColor: '#ffffff' },
});

export const BookmarkTermButton = memo(BookmarkTermButtonComponent);
