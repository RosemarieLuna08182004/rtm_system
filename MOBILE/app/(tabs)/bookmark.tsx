import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { LayoutAnimation, StyleSheet, RefreshControl, ScrollView, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { BookmarkOutlineIcon } from '@/constants';
import { AnimatedSearch } from '@/components/Filters/SearchFilter';
import * as S from '@/styles';
import { ActivityIndicator, Header, StateView } from '@/components';
import { RequireAuth, useBookmarkContext, useStudy, useThemeColors } from '@/context';
import { useAuth, useGetMyBookmarks } from '@/hooks';
import { TermTable } from '@/types/tables';
import { RoutesChannel } from '@/constants';
import { BookmarkTermButton } from '@/components/FormInputs';
import { TermStatus } from '@/types/components/status';
import { responsiveDimension } from '@/utils';
import { useTabBarSpace } from '@/components/Navigation/FloatingTabBar';
import { MyNotesList } from '@/components/Notes/MyNotesList';
import { getItem, setItem } from '@/utils/asyncStorage';
import { subjectStyle } from '@/utils/subjectStyle';
import { tapFeedback } from '@/utils/haptics';
import Animated, { Easing, interpolate, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

// One volume: its header and, below it, its bookmarked terms, which unfold by animating the
// height of the block. Header colours cross-fade from the white card to the blue gradient and
// the arrow turns, all on one timeline. Nothing is rebuilt while it moves (no flicker).
const DROPDOWN_MS = 320;
const VolumeBlock: React.FC<{
  title: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  blockRef: (view: View | null) => void;
  children: React.ReactNode;
}> = ({ title, count, open, onToggle, blockRef, children }) => {
  const reduceMotion = useReducedMotion();
  const style = subjectStyle(title);
  const progress = useSharedValue(open ? 1 : 0);
  const contentHeight = useSharedValue(0);
  // The terms stay mounted while closing, until the block has folded up.
  const [showBody, setShowBody] = useState(open);

  useEffect(() => {
    if (open) setShowBody(true);
    progress.value = withTiming(open ? 1 : 0, { duration: reduceMotion ? 0 : DROPDOWN_MS, easing: Easing.bezier(0.33, 1, 0.68, 1) }, (done) => {
      if (done && !open) runOnJS(setShowBody)(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const bodyStyle = useAnimatedStyle(() => ({ height: contentHeight.value * progress.value }));
  const contentStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.35, 1], [0, 0.4, 1]) }));
  const gradientStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const plainStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const arrowStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.value * 180}deg` }] as const }));

  const countLabel = `${count} bookmarked ${count === 1 ? 'term' : 'terms'}`;
  const watermark = (color: string, opacity: number) => (
    <View pointerEvents="none" style={{ position: 'absolute', right: 46, top: -10, bottom: -10, justifyContent: 'center', opacity }}>
      <MaterialCommunityIcons name={style.icon} size={80} color={color} />
    </View>
  );
  // Same layout twice: navy text on white (closed) under white text on blue (open).
  const headerRow = (onBlue: boolean) => (
    <>
      {watermark(onBlue ? '#ffffff' : style.iconColor, onBlue ? 0.14 : 0.1)}
      <View style={{ height: 47, width: 47, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: onBlue ? '#ffffff' : undefined }}>
        {!onBlue && <S.View className={`absolute inset-0 rounded-[15px] ${style.tile}`} />}
        <MaterialCommunityIcons name={style.icon} size={25} color={style.iconColor} />
      </View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <S.Text className={`text-base font-psemibold ${onBlue ? 'text-white' : 'text-blue-950 dark:text-slate-100'}`} numberOfLines={2}>{title}</S.Text>
        <S.Text className={`text-xs font-pregular ${onBlue ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>{countLabel}</S.Text>
      </View>
      <S.View
        className={onBlue ? '' : 'bg-blue-50 dark:bg-slate-800'}
        style={{ height: 36, width: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', ...(onBlue ? { backgroundColor: 'rgba(255,255,255,0.22)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' } : null) }}
      >
        <Animated.View collapsable={false} style={arrowStyle}>
          <MaterialCommunityIcons name="chevron-down" size={22} color={onBlue ? '#ffffff' : '#1d4ed8'} />
        </Animated.View>
      </S.View>
    </>
  );
  const rowStyle = { flexDirection: 'row' as const, alignItems: 'center' as const, paddingLeft: 14, paddingRight: 12, paddingVertical: 12 };

  return (
    <View ref={blockRef} collapsable={false} style={{ paddingHorizontal: 20, marginBottom: 12 }}>
      <S.View className="rounded-[20px] bg-white dark:bg-slate-900" style={{ boxShadow: '0px 6px 16px rgba(30, 58, 138, 0.10)' }}>
        <S.TouchableOpacity
          onPress={onToggle}
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={`${title}, ${countLabel}`}
          style={{ borderRadius: 20, overflow: 'hidden' }}
        >
          <Animated.View collapsable={false} style={[rowStyle, plainStyle]}>
            {headerRow(false)}
          </Animated.View>
          {/* Blue edge of a closed card. */}
          <Animated.View collapsable={false} pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: '#2563eb' }, plainStyle]} />
          <Animated.View collapsable={false} pointerEvents="none" style={[StyleSheet.absoluteFill, gradientStyle]}>
            <S.LinearGradient colors={['#1e3a8a', '#1d4ed8', '#3b82f6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, rowStyle]}>
              {headerRow(true)}
            </S.LinearGradient>
          </Animated.View>
        </S.TouchableOpacity>
        <Animated.View collapsable={false} style={[{ overflow: 'hidden' }, bodyStyle]}>
          {showBody && (
            <Animated.View
              collapsable={false}
              style={[{ position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 12, paddingVertical: 2 }, contentStyle]}
              onLayout={(e) => { contentHeight.value = e.nativeEvent.layout.height; }}
            >
              {children}
            </Animated.View>
          )}
        </Animated.View>
      </S.View>
    </View>
  );
};

// Switch at the top of the page: the bookmarked terms, or every note the student wrote.
const ModeSwitch: React.FC<{ mode: 'bookmarks' | 'notes'; onChange: (m: 'bookmarks' | 'notes') => void; notesCount: number }> = ({ mode, onChange, notesCount }) => (
  <S.View className="px-6 z-[100]" style={{ marginTop: -28 }}>
    <S.View
      className="flex-row bg-white dark:bg-slate-900 rounded-full p-1.5 border border-white dark:border-slate-800"
      style={{ boxShadow: '0px 10px 24px rgba(30, 58, 138, 0.16)' }}
    >
      {([['bookmarks', 'Bookmarks', 'bookmark-outline'], ['notes', 'My notes', 'notebook-outline']] as const).map(([key, label, icon]) => {
        const active = mode === key;
        return (
          <S.TouchableOpacity
            key={key}
            onPress={() => onChange(key)}
            activeOpacity={0.85}
            className={`flex-1 flex-row items-center justify-center py-3 rounded-full ${active ? 'bg-blue-700' : ''}`}
            style={active ? { boxShadow: '0px 6px 14px rgba(29, 78, 216, 0.35)' } : undefined}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <MaterialCommunityIcons name={active ? (key === 'bookmarks' ? 'bookmark' : 'notebook') : icon} size={19} color={active ? '#ffffff' : '#1d4ed8'} />
            <S.Text className={`ml-2 text-[15px] ${active ? 'text-white font-psemibold' : 'text-blue-900 dark:text-slate-300 font-pmedium'}`}>
              {label}{key === 'notes' && notesCount > 0 ? ` (${notesCount})` : ''}
            </S.Text>
          </S.TouchableOpacity>
        );
      })}
    </S.View>
  </S.View>
);

// Memoized BookmarkTermButton to prevent unnecessary re-renders
const MemoizedBookmarkTermButton = React.memo(({ Text, OnPress, Status, data, IsChapter, Disabled, OnUnbookmark, OnRefresh, Divider }: any) => (
  <BookmarkTermButton
    Divider={Divider}
    Text={Text}
    OnPress={OnPress}
    Status={Status}
    data={data}
    IsChapter={IsChapter}
    Disabled={Disabled}
    OnUnbookmark={OnUnbookmark}
    OnRefresh={OnRefresh}
  />
));

MemoizedBookmarkTermButton.displayName = 'MemoizedBookmarkTermButton';

interface TermWithChapter extends Omit<TermTable, 'Status' | 'TermId' | 'UserTermsId'> {
  chapterTitle: string;
  Status: TermStatus | string;
  TermId: number;
  UserTermsId: number;
  ChapterId: number;
}

interface ChapterSection {
  title: string;
  data: TermWithChapter[];
  chapterId: number;
  sortTitle?: string;
}

const styles = StyleSheet.create({
  sectionHeader: {
    marginBottom: 8,
  },
  sectionHeaderText: {
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
    color: '#6c757d',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    minHeight: '100%',
  },
  emptyContent: {
    justifyContent: 'center',
    marginBottom: 30,
    width: '100%',
    paddingVertical: 40,
  },
  iconContainer: {
    backgroundColor: '#dbeafe',
    padding: 16,
    borderRadius: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: 'Poppins_600SemiBold',
    color: '#1f2937',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: 'Poppins_400Regular',
    color: '#6b7280',
    textAlign: 'center',
    paddingHorizontal: 20,
    lineHeight: 24,
  },
  instructionsContainer: {
    width: '100%',
    maxWidth: 400,
    padding: 24,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  instructionsTitle: {
    fontSize: 18,
    fontFamily: 'Poppins_600SemiBold',
    color: '#111827',
    marginBottom: 16,
    width: '100%',
    textAlign: 'center',
  },
  stepContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
    width: '100%',
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    alignSelf: 'flex-start',
    marginTop: 2,
    flexShrink: 0,
  },
  stepNumberText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  stepText: {
    flex: 1,
    color: '#4b5563',
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    lineHeight: 22,
    paddingTop: 3,
  },
});

// Dr. Oliva's message to professors, shown at the top of Bookmarks. ✕ hides it (remembered on
// this phone; "Show note" next to the title brings it back).
const PROF_NOTE_HIDDEN_KEY = 'bookmarks.professorNoteHidden';
const ProfessorNote: React.FC<{ onHide?: () => void }> = ({ onHide }) => (
  <S.View
    className="flex-row rounded-2xl p-4 bg-blue-50 dark:bg-slate-900 border border-blue-200 dark:border-blue-900"
    style={{ shadowColor: '#1d4ed8', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 }}
  >
    {onHide && (
      <S.TouchableOpacity
        onPress={onHide}
        hitSlop={10}
        className="absolute right-2 top-2 h-8 w-8 rounded-full items-center justify-center z-10"
        accessibilityRole="button"
        accessibilityLabel="Hide the note for professors"
      >
        <MaterialCommunityIcons name="close" size={18} color="#64748b" />
      </S.TouchableOpacity>
    )}
    <S.View className="h-10 w-10 rounded-full items-center justify-center bg-blue-700">
      <MaterialCommunityIcons name="school-outline" size={22} color="#ffffff" />
    </S.View>
    <S.View className="flex-1 ml-3">
      <S.Text className="text-sm uppercase tracking-wider font-pbold text-blue-800 dark:text-blue-300 pr-6">Dear A&P Professors</S.Text>
      <S.Text className="mt-1 text-sm font-pregular leading-5 text-slate-700 dark:text-slate-300">
        Introduce important and testable terms from the index of terms. Encourage students to{' '}
        <S.Text className="font-pbold text-blue-800 dark:text-blue-300">BOOKMARK</S.Text>.
      </S.Text>
      <S.Text className="mt-1 text-sm font-pregular leading-5 text-slate-700 dark:text-slate-300">
        Bookmarked terms are expandable for further notes: tap{' '}
        <MaterialCommunityIcons name="notebook-plus-outline" size={15} color="#1d4ed8" /> next to a term, or open the term to see your notes.
      </S.Text>
    </S.View>
  </S.View>
);

export default function Bookmark() {
  const tabBarSpace = useTabBarSpace();
  const [mode, setMode] = useState<'bookmarks' | 'notes'>('bookmarks');
  const listRef = useRef<ScrollView>(null);
  const router = useRouter();

  // Professors' note: hidden with ✕ (remembered), or once the student scrolls past it (this visit).
  const [noteHidden, setNoteHidden] = useState(false);
  const [noteScrolledAway, setNoteScrolledAway] = useState(false);
  const noteHeight = useRef(0);
  useEffect(() => { getItem(PROF_NOTE_HIDDEN_KEY).then((v) => setNoteHidden(v === '1')); }, []);
  const hideNote = useCallback(() => {
    tapFeedback();
    LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'opacity'));
    setNoteHidden(true);
    setItem(PROF_NOTE_HIDDEN_KEY, '1');
  }, []);
  const showNote = useCallback(() => {
    tapFeedback();
    setNoteHidden(false);
    setNoteScrolledAway(false);
    setItem(PROF_NOTE_HIDDEN_KEY, '0');
    listRef.current?.scrollTo({ y: 0, animated: true });
  }, []);
  const noteVisible = !noteHidden && !noteScrolledAway;
  // Once the note has scrolled fully out of view, drop it and shift the list by its height, so
  // nothing on screen moves and it doesn't come back when scrolling up again.
  const onListScroll = useCallback((e: any) => {
    const y = e.nativeEvent.contentOffset.y;
    if (noteVisible && noteHeight.current > 0 && y > noteHeight.current + 10) {
      const height = noteHeight.current;
      setNoteScrolledAway(true);
      requestAnimationFrame(() => listRef.current?.scrollTo({ y: Math.max(0, y - height), animated: false }));
    }
  }, [noteVisible]);
  const { auth } = useAuth();
  const UserId = auth?.user?.Id ?? 0;
  // One request for every bookmark, grouped by chapter (was one request per chapter).
  const { groups, loading, error, refreshing, refetch } = useGetMyBookmarks(UserId);
  const { bookmarkVersion } = useBookmarkContext();
  const theme = useThemeColors();
  const [sections, setSections] = useState<ChapterSection[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const { notes } = useStudy();
  // Volumes start closed (Dr. Lee: volumes first, tap one to drop down its bookmarked terms).
  // Only one volume open at a time: opening one closes the other. The opened volume is then
  // brought to the top once the other has folded up (it may have moved).
  const [openId, setOpenId] = useState<number | null>(null);
  const blocks = useRef<Record<number, View | null>>({});
  const toggleVolume = useCallback((chapterId: number) => {
    tapFeedback();
    setOpenId((prev) => {
      if (prev === chapterId) return null;
      // Measured after the other volume has folded up, so the position is current.
      setTimeout(() => {
        const block = blocks.current[chapterId];
        const content = (listRef.current as any)?.getInnerViewRef?.();
        if (!block || !content) return;
        block.measureLayout(content, (_x, y) => listRef.current?.scrollTo({ y: Math.max(0, y - 14), animated: true }), () => {});
      }, DROPDOWN_MS + 30);
      return chapterId;
    });
  }, []);

  // Server data -> list sections (already sorted by the server).
  useEffect(() => {
    setSections(groups.map((group) => ({
      title: group.Title || `Chapter ${group.ChapterId}`,
      chapterId: group.ChapterId,
      data: group.terms.map((term) => ({
        ...term,
        chapterTitle: group.Title,
      })) as unknown as TermWithChapter[],
    })));
  }, [groups]);

  // Reload on focus only when a bookmark changed somewhere since the last load.
  const loadedVersionRef = useRef(bookmarkVersion);
  useFocusEffect(
    useCallback(() => {
      if (loadedVersionRef.current !== bookmarkVersion) {
        loadedVersionRef.current = bookmarkVersion;
        refetch(true);
      }
    }, [bookmarkVersion, refetch])
  );

  // Search the term name and the user's own notes.
  const filteredSections = useMemo(() => {
    const inVolume = sections;
    if (!searchQuery.trim()) return inVolume;
    const query = searchQuery.toLowerCase().trim();
    return inVolume
      .map(section => ({
        ...section,
        data: section.data.filter(term =>
          (term.Term ?? '').toLowerCase().includes(query) ||
          (notes[String(term.TermId)]?.text ?? '').toLowerCase().includes(query)
        )
      }))
      .filter(section => section.data.length > 0);
  }, [sections, searchQuery, notes]);

  const totalFilteredCount = useMemo(
    () => filteredSections.reduce((sum, s) => sum + s.data.length, 0),
    [filteredSections]
  );

  // Unbookmarked on this screen: remove the row immediately.
  // The removed row fades out and the rows below glide up (FlashList needs a heads-up first).
  const handleRemoveBookmark = useCallback((termId: number, chapterId: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(240, 'easeInEaseOut', 'opacity'));
    setSections(prevSections => prevSections
      .map(section => section.chapterId === chapterId
        ? { ...section, data: section.data.filter(term => term.TermId !== termId) }
        : section)
      .filter(section => section.data.length > 0));
  }, []);

  // One bookmarked term inside an open volume (thin line above all but the first).
  const renderTerm = useCallback((term: TermWithChapter, i: number) => (
        <MemoizedBookmarkTermButton
          key={`${term.TermId}-${term.ChapterId}`}
          Divider={i > 0}
          Text={term.Term}
          OnPress={() => {
            router.push({
              pathname: RoutesChannel.TERM_LINE,
              params: {
                ChapterId: term.ChapterId,
                TermId: term.TermId,
                Term: term.Term,
              },
            });
          }}
          Status={term.Status as TermStatus}
          data={{
            TermId: term.TermId,
            UserTermsId: term.UserTermsId
          }}
          IsChapter={false}
          Disabled={false}
          OnUnbookmark={() => handleRemoveBookmark(term.TermId, term.ChapterId)}
          OnRefresh={() => refetch(true)}
        />
  ), [router, handleRemoveBookmark, refetch]);

  const handleRefresh = useCallback(() => {
    loadedVersionRef.current = bookmarkVersion;
    refetch(true);
  }, [bookmarkVersion, refetch]);

  const isInitialLoading = loading && sections.length === 0;
  const isRefreshing = refreshing;
  const showErrorState = !loading && !!error && sections.length === 0;
  const showEmptyState = !loading && !error && sections.length === 0;

  return (
    <RequireAuth>
      <S.View className="flex-1 bg-[#eef3ff] dark:bg-slate-950 pt-12">
        {/* Blue behind the status bar, so the header's rounded bottom shows the page colour. */}
        <S.LinearGradient colors={['#0b1f6b', '#1d4ed8', '#3b82f6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 80 }} />
        <Header ClassName="z-90" title="Bookmarks" subtitle="Your saved terms, always here." />
        <ModeSwitch mode={mode} onChange={setMode} notesCount={Object.values(notes).filter((n) => (n?.text ?? '').trim()).length} />
        {mode === 'notes' ? (
          <S.View className="flex-1 bg-[#eef3ff] dark:bg-slate-950 pt-3">
            <MyNotesList bottomSpace={tabBarSpace} />
          </S.View>
        ) : showErrorState ? (
          <StateView Kind="error" Title="Could not load bookmarks" Message={error ?? undefined} OnRetry={handleRefresh} />
        ) : isInitialLoading ? (
          <S.View className="flex-1 bg-[#eef3ff] dark:bg-slate-950 items-center justify-center">
            <ActivityIndicator />
            <S.Text className="text-gray-700 dark:text-slate-200 text-lg mt-4 font-pmedium">Loading bookmarks...</S.Text>
          </S.View>
        ) : (
          <S.View className="flex-1 bg-[#eef3ff] dark:bg-slate-950">
            {/* Header with count and search */}
            {sections.length > 0 && !showEmptyState && (
              <S.View className="z-10 px-4 pt-4 pb-3">
                <S.View className="w-full mb-4">
                  <AnimatedSearch pill placeholder="Search bookmarks..." value={searchQuery} onChangeText={setSearchQuery} />
                </S.View>
                <S.View className="px-2">
                  <S.View className="flex-row items-center">
                    <S.View className="h-5 w-1 rounded-full bg-blue-700 mr-2.5" />
                    <S.Text className="uppercase text-blue-950 dark:text-slate-200 text-lg font-pbold tracking-wider">
                      Bookmarks <S.Text className="text-blue-400 dark:text-slate-500 text-base font-pregular">({totalFilteredCount})</S.Text>
                    </S.Text>
                  </S.View>
                  {!noteVisible && (
                    <S.TouchableOpacity onPress={showNote} hitSlop={8} className="absolute right-3 top-1 flex-row items-center" accessibilityRole="button" accessibilityLabel="Show the note for professors">
                      <MaterialCommunityIcons name="school-outline" size={16} color="#1d4ed8" />
                      <S.Text className="ml-1 text-xs font-psemibold text-blue-700 dark:text-blue-300">Show note</S.Text>
                    </S.TouchableOpacity>
                  )}
                </S.View>
              </S.View>
            )}
            
            {showEmptyState ? (
              <S.ScrollView
                contentContainerStyle={{
                  flexGrow: 1,
                  paddingHorizontal: responsiveDimension(10),
                  paddingBottom: tabBarSpace,
                }}
                refreshControl={
                  <RefreshControl
                    refreshing={isRefreshing}
                    onRefresh={handleRefresh}
                    colors={['#3b82f6']}
                    tintColor="#3b82f6"
                  />
                }
              >
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                  <View style={{ maxWidth: 400, width: '100%', padding: 20 }}>
                    {!noteHidden && (
                      <View style={{ marginBottom: 24 }}>
                        <ProfessorNote onHide={hideNote} />
                      </View>
                    )}
                    <View style={{ alignItems: 'center', marginBottom: 24 }}>
                      <View style={[styles.iconContainer, { backgroundColor: theme.card }]}>
                        <S.Image 
                          source={BookmarkOutlineIcon} 
                          style={{ width: 48, height: 48, tintColor: '#3b82f6' }}
                        />
                      </View>
                      <S.Text style={[styles.emptyTitle, { color: theme.text }]}>
                        No bookmarks yet
                      </S.Text>
                      <S.Text style={[styles.emptySubtitle, { color: theme.mutedText }]}>
                        Your bookmarked terms will appear here
                      </S.Text>
                    </View>

                    <View style={[styles.instructionsContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
                      <S.Text style={[styles.instructionsTitle, { color: theme.text }]}>How to bookmark:</S.Text>
                      {[
                        { step: '1', text: 'Open a volume from the Volumes tab' },
                        {
                          step: '2',
                          text: 'Tap the bookmark icon next to a term to save it',
                          icon: true
                        },
                      ].map(({ step, text, icon }) => (
                        <View key={step} style={styles.stepContainer}>
                          <View style={styles.stepNumber}>
                            <S.Text style={styles.stepNumberText}>{step}</S.Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <S.Text style={[styles.stepText, { color: theme.mutedText }]}>
                              {icon ? (
                                <>
                                  Tap the <S.Image source={BookmarkOutlineIcon} style={{ width: 16, height: 16, tintColor: '#3b82f6', marginTop: 2 }} /> icon next to a term to save it
                                </>
                              ) : (
                                text
                              )}
                            </S.Text>
                          </View>
                        </View>
                      ))}
                    </View>

                    <S.TouchableOpacity
                      onPress={() => router.push(RoutesChannel.VOLUMES)}
                      className="mt-6 self-center flex-row items-center rounded-full px-6 py-3 bg-blue-700 dark:bg-blue-600"
                      accessibilityRole="button"
                      accessibilityLabel="Browse volumes"
                    >
                      <S.Text className="text-white font-psemibold">Browse volumes</S.Text>
                    </S.TouchableOpacity>
                  </View>
                </View>
              </S.ScrollView>
            ) : (
              <View style={{ flex: 1 }}>
                <ScrollView
                  ref={listRef}
                  onScroll={onListScroll}
                  scrollEventThrottle={64}
                  contentContainerStyle={{
                    paddingBottom: tabBarSpace + 8,
                    paddingTop: 10,
                    paddingHorizontal: 12,
                  }}
                  refreshControl={
                    <RefreshControl
                      refreshing={isRefreshing}
                      onRefresh={handleRefresh}
                      colors={['#3b82f6']}
                      tintColor="#3b82f6"
                    />
                  }
                >
                  {/* The professors' tip scrolls away with the list (Dr. Lee's request) and is
                      dropped once scrolled past; the title and search stay at the top. */}
                  {noteVisible && (
                    <View style={{ paddingHorizontal: 20, paddingBottom: 18 }} onLayout={(e) => { noteHeight.current = e.nativeEvent.layout.height; }}>
                      <ProfessorNote onHide={hideNote} />
                    </View>
                  )}
                  {filteredSections.map((section) => (
                    <VolumeBlock
                      key={section.chapterId}
                      title={section.title}
                      count={section.data.length}
                      // While searching, every volume with a match opens so the results show.
                      open={!!searchQuery.trim() || openId === section.chapterId}
                      onToggle={() => toggleVolume(section.chapterId)}
                      blockRef={(view) => { blocks.current[section.chapterId] = view; }}
                    >
                      {section.data.map(renderTerm)}
                    </VolumeBlock>
                  ))}
                </ScrollView>
              </View>
            )}
          </S.View>
        )}
      </S.View>
    </RequireAuth>
  );
}
