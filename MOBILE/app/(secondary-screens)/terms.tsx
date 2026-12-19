import { showDialog } from '@/components/Dialog';
import { tapFeedback } from "@/utils/haptics"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { FlatList, Keyboard, Text, TouchableOpacity, View, NativeScrollEvent, NativeSyntheticEvent, RefreshControl, TextInput } from "react-native"
import { useRouter } from "expo-router"
import { useRoute, useFocusEffect } from "@react-navigation/native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { MaterialCommunityIcons } from "@expo/vector-icons"
import Animated, { ReduceMotion, FadeInDown, ZoomIn, ZoomOut } from "react-native-reanimated"
import * as S from '@/styles'
import { FadeInItem, StateView } from "@/components"
import { BookmarkButton } from "@/components/FormInputs"
import { RequireAuth, usePreferences, useStudy } from "@/context"
import { useAuth, useDebounce, useGetAllTerms, useGetVolume } from "@/hooks"
import { RoutesChannel } from "@/constants"
import { TermStatus } from "@/types"

import { subjectStyle } from "@/utils/subjectStyle"

const FIND_BAR = {
	flexDirection: 'row' as const, alignItems: 'center' as const, height: 54, marginTop: -27, marginHorizontal: 18, paddingLeft: 16, paddingRight: 6,
	borderRadius: 27, borderWidth: 1, zIndex: 5, boxShadow: '0px 10px 24px rgba(30, 58, 138, 0.16)',
}
const FIND_BTN = { width: 36, height: 36, borderRadius: 18, alignItems: 'center' as const, justifyContent: 'center' as const }
const HEADER_BTN = { height: 44, width: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' } as const

interface TermRow {
	TermId: number
	Term: string
	Status: string
	UserTermsId: number
}

// One term row. Memoised: rows only re-render when their own term, highlight or viewed state
// changes, so long volumes scroll and update smoothly.
// While searching, the matched letters are marked and the current match gets a gold outline.
const TermRowItem = React.memo(function TermRowItem({ item, index, highlighted, viewed, onOpen, find, current }: { item: TermRow; index: number; highlighted: boolean; viewed: boolean; onOpen: (t: TermRow) => void; find: string; current: boolean }) {
	const locked = item.Status === TermStatus.lock
	const at = find ? item.Term.toLowerCase().indexOf(find) : -1
	return (
			<FadeInItem index={index}>
			<S.TouchableOpacity
				onPress={() => onOpen(item)}
				activeOpacity={0.9}
				className="mb-3"
				accessibilityRole="button"
				accessibilityLabel={`${item.Term}${highlighted ? ', last viewed' : ''}${viewed ? ', viewed' : ''}${locked ? ', locked' : ''}`}
			>
				<S.LinearGradient
					colors={highlighted ? ['#1e3a8a', '#1d4ed8'] : ['#3b82f6', '#60a5fa']}
					start={{ x: 0, y: 0 }}
					end={{ x: 1, y: 0 }}
					style={{
						borderRadius: 18,
						paddingVertical: 10,
						paddingRight: 12,
						paddingLeft: highlighted ? 8 : 12,
						flexDirection: 'row',
						alignItems: 'center',
						borderLeftWidth: highlighted ? 5 : 0,
							borderLeftColor: '#22d3ee',
							...(current ? { borderWidth: 3, borderLeftWidth: 3, borderColor: '#fbbf24', paddingLeft: 9 } : null),
						shadowColor: '#1d4ed8',
						shadowOpacity: 0.18,
						shadowRadius: 8,
						shadowOffset: { width: 0, height: 3 },
						elevation: 3,
					}}
				>
					<S.Text className="flex-1 ml-2 py-3 text-white text-base font-psemibold" numberOfLines={2}>
						{at < 0 ? item.Term : (
								<>
									{item.Term.slice(0, at)}
									<S.Text style={{ backgroundColor: '#fde68a', color: '#0b1446', borderRadius: 4 }}>{item.Term.slice(at, at + find.length)}</S.Text>
									{item.Term.slice(at + find.length)}
								</>
							)}
						</S.Text>
					<MaterialCommunityIcons name={locked ? 'lock-outline' : 'chevron-right'} size={24} color="#ffffff" style={{ marginRight: 8 }} />
					<BookmarkButton
						Variant="tile"
						Status={item.Status}
						TermId={item.TermId}
						UserTermsId={item.UserTermsId}
						NoLoading
					/>
				</S.LinearGradient>
			</S.TouchableOpacity>
		</FadeInItem>
	)
})

// Terms of one volume (every volume uses this screen).
export default function TermScreen() {
	const router = useRouter()
	const insets = useSafeAreaInsets()
	const { isDark } = usePreferences()
	const { auth } = useAuth()
	const { recent, viewedSet } = useStudy()
	const UserId = useMemo(() => auth?.user?.Id ?? 0, [auth])
	const route: any = useRoute()
	const ChapterId = Number(route.params?.ChapterId ?? 0)
	const { records: volume, refetch: refetchVolume, error: volumeError } = useGetVolume(ChapterId, UserId)
	const { records, refetch: refetchTerms, loading, error: termsError } = useGetAllTerms(ChapterId, UserId)
	const [query, setQuery] = useState('')
	const [finding, setFinding] = useState(false)
	const [current, setCurrent] = useState(0)
	const [descending, setDescending] = useState(false)
	const debounced = useDebounce(query, 150)

	// Long volumes: once scrolled down, show floating "Top" and "Search" buttons.
	const listRef = useRef<FlatList<TermRow>>(null)
	const searchRef = useRef<TextInput>(null)
	const [scrolledDown, setScrolledDown] = useState(false)
	const lastY = useRef(0)
	const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
		lastY.current = e.nativeEvent.contentOffset.y
		const down = e.nativeEvent.contentOffset.y > 250
		setScrolledDown((prev) => (prev === down ? prev : down))
	}, [])
	// Smooth scroll back to the top of the list.
	const scrollToTop = useCallback(() => {
		listRef.current?.scrollToOffset({ offset: 0, animated: true })
	}, [])
	// Search stays where you are: it opens a bar pinned under the header (Dr. Lee's request).
	const openFind = useCallback(() => {
		setFinding(true)
		setTimeout(() => searchRef.current?.focus(), 60)
	}, [])
	const closeFind = useCallback(() => {
		setFinding(false)
		setQuery('')
		Keyboard.dismiss()
	}, [])

	const title = String(volume?.Title ?? '').trim()
	const style = subjectStyle(title)
	const loadError = termsError ?? volumeError

	// Bookmarks can change on other screens, so refresh when coming back here.
	const refetch = useCallback(() => {
		refetchVolume()
		refetchTerms()
	}, [refetchVolume, refetchTerms])
	useFocusEffect(useCallback(() => { refetch() }, [refetch]))

	const terms = useMemo<TermRow[]>(() => {
		const rows = (records as any[]).map((r) => ({
			TermId: Number(r.TermId ?? r.Id),
			Term: String(r.Term ?? '').trim(),
			Status: String(r.Status ?? ''),
			UserTermsId: Number(r.UserTermsId ?? 0),
		})).filter((r) => r.TermId && r.Term)
		return descending ? [...rows].reverse() : rows   // already A→Z from the hook
	}, [records, descending])

	// Every term containing the typed letters, in list order. ▲ / ▼ step through them.
	const find = debounced.trim().toLowerCase()
	const matches = useMemo(
		() => (find ? terms.reduce<number[]>((acc, t, i) => (t.Term.toLowerCase().includes(find) ? (acc.push(i), acc) : acc), []) : []),
		[terms, find],
	)
	useEffect(() => { setCurrent(0) }, [matches])
	const currentTermId = matches.length ? terms[matches[Math.min(current, matches.length - 1)]]?.TermId : undefined
	const scrollToMatch = useCallback((index: number) => {
		listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.35 })
	}, [])
	useEffect(() => {
		if (matches.length) scrollToMatch(matches[Math.min(current, matches.length - 1)])
	}, [matches, current, scrollToMatch])
	const step = useCallback((dir: 1 | -1) => {
		if (!matches.length) return
		tapFeedback()
		setCurrent((c) => (c + dir + matches.length) % matches.length)
	}, [matches.length])
	// Rows have different heights; if the row isn't measured yet, get close first and try again.
	const onScrollToIndexFailed = useCallback((info: { index: number; averageItemLength: number }) => {
		listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false })
		setTimeout(() => listRef.current?.scrollToIndex({ index: info.index, animated: true, viewPosition: 0.35 }), 120)
	}, [])

	// The term you last opened in this volume is highlighted.
	const lastViewedId = useMemo(() => recent.find((r) => r.ChapterId === ChapterId)?.TermId, [recent, ChapterId])

	const titleRef = useRef('')
	titleRef.current = title
	const openTerm = useCallback((term: TermRow) => {
		if (term.Status === TermStatus.lock) {
			showDialog({ title: 'Term locked', message: `“${term.Term}” isn’t unlocked yet.`, tone: 'warning', icon: 'lock-outline', confirmText: 'OK' })
			return
		}
		router.push({ pathname: RoutesChannel.TERM_LINE, params: { ChapterId, TermId: term.TermId, Term: term.Term, Volume: titleRef.current } })
	}, [router, ChapterId])
	const renderRow = useCallback(({ item, index }: { item: TermRow; index: number }) => (
		<TermRowItem item={item} index={index} highlighted={item.TermId === lastViewedId} viewed={viewedSet.has(item.TermId)} onOpen={openTerm} find={find} current={item.TermId === currentTermId} />
	), [lastViewedId, viewedSet, openTerm, find, currentTermId])

	const muted = isDark ? '#64748b' : '#94a3b8'
	const accent = isDark ? '#93c5fd' : '#2563eb'

	const listHeader = (
		<S.View className="pt-6 pb-3">
			<S.View className="flex-row items-center">
				<MaterialCommunityIcons name="book-open-page-variant" size={22} color={accent} />
				<S.Text className="ml-3 text-lg font-pbold tracking-wider text-blue-950 dark:text-slate-100" accessibilityRole="header">
					TERMS <S.Text className="font-pregular text-slate-400 dark:text-slate-500">({terms.length})</S.Text>
				</S.Text>
			</S.View>
			<S.View className="flex-row items-center mt-4">
				<TouchableOpacity
						onPress={openFind}
						activeOpacity={0.8}
						style={{ flex: 1, flexDirection: 'row', alignItems: 'center', height: 56, paddingHorizontal: 16, borderRadius: 28, borderWidth: 1, backgroundColor: isDark ? '#0f172a' : '#ffffff', borderColor: isDark ? '#334155' : '#dbeafe', boxShadow: '0px 2px 8px rgba(30, 58, 138, 0.06)' }}
						accessibilityRole="search"
						accessibilityLabel={`Search terms in ${title}`}
					>
						<MaterialCommunityIcons name="magnify" size={22} color={accent} />
						<S.Text className="flex-1 ml-3 text-base font-pregular" style={{ color: muted }}>Search...</S.Text>
					</TouchableOpacity>
				<S.TouchableOpacity
					onPress={() => setDescending((d) => !d)}
					className="ml-3 h-14 w-14 rounded-full items-center justify-center bg-white dark:bg-slate-900 border border-blue-100 dark:border-slate-700"
					accessibilityRole="button"
					accessibilityLabel={descending ? 'Sort A to Z' : 'Sort Z to A'}
				>
					<MaterialCommunityIcons name={descending ? 'sort-alphabetical-descending' : 'filter-variant'} size={22} color={accent} />
				</S.TouchableOpacity>
			</S.View>
		</S.View>
	)

	return (
		<RequireAuth>
			<S.View className="flex-1 bg-slate-50 dark:bg-slate-950">
				{/* Gradient header with the volume's icon */}
				<S.LinearGradient
					colors={['#1e3a8a', '#1d4ed8', '#3b82f6']}
					start={{ x: 0, y: 0 }}
					end={{ x: 1, y: 1 }}
					style={{ paddingTop: insets.top + 14, paddingBottom: 26, paddingHorizontal: 18, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden' }}
				>
					<S.View className="absolute -right-6 -bottom-8 opacity-15" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
						<MaterialCommunityIcons name={style.icon} size={124} color="#ffffff" />
					</S.View>
					<S.View className="flex-row items-center">
						<S.TouchableOpacity
							onPress={() => router.back()}
							className="h-12 w-12 rounded-full items-center justify-center bg-white/15 border border-white/20"
							accessibilityRole="button"
							accessibilityLabel="Go back"
						>
							<MaterialCommunityIcons name="arrow-left" size={24} color="#ffffff" />
						</S.TouchableOpacity>
						<S.View className="flex-1 ml-4 mr-2">
							<S.Text className="text-white text-2xl font-pbold" numberOfLines={2} accessibilityRole="header">{title || 'Terms'}</S.Text>
							<S.Text className="text-blue-100 text-sm font-pregular mt-0.5">Learn  •  Explore  •  Master</S.Text>
						</S.View>
						{/* Always-visible Search and Top buttons in the header's top-right corner. */}
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<TouchableOpacity onPress={finding ? closeFind : openFind} activeOpacity={0.75} hitSlop={6} style={HEADER_BTN} accessibilityRole="button" accessibilityLabel="Search terms">
								<MaterialCommunityIcons name="magnify" size={22} color="#ffffff" />
							</TouchableOpacity>
							{scrolledDown && (
								<Animated.View collapsable={false} entering={ZoomIn.duration(180).reduceMotion(ReduceMotion.System)} exiting={ZoomOut.duration(150).reduceMotion(ReduceMotion.System)}>
									<TouchableOpacity onPress={() => scrollToTop()} activeOpacity={0.75} hitSlop={6} style={[HEADER_BTN, { backgroundColor: '#ffffff' }]} accessibilityRole="button" accessibilityLabel="Back to top">
										<MaterialCommunityIcons name="arrow-collapse-up" size={20} color="#1d4ed8" />
									</TouchableOpacity>
								</Animated.View>
							)}
						</View>
					</S.View>
				</S.LinearGradient>

				{finding && (
					<Animated.View collapsable={false} entering={FadeInDown.duration(180).reduceMotion(ReduceMotion.System)} style={[FIND_BAR, { backgroundColor: isDark ? '#0f172a' : '#ffffff', borderColor: isDark ? '#334155' : '#dbeafe' }]}>
						<MaterialCommunityIcons name="magnify" size={21} color={accent} />
						<TextInput
							ref={searchRef}
							value={query}
							onChangeText={setQuery}
							placeholder="Find a term..."
							placeholderTextColor={muted}
							autoCorrect={false}
							autoCapitalize="none"
							returnKeyType="next"
							submitBehavior="submit"
							onSubmitEditing={() => step(1)}
							style={{ flex: 1, marginLeft: 8, height: '100%', fontSize: 15.5, fontFamily: 'Poppins_400Regular', color: isDark ? '#f1f5f9' : '#1e293b' }}
							accessibilityLabel={`Find a term in ${title}`}
						/>
						{!!find && (
							<Text style={{ fontSize: 13, fontFamily: 'Poppins_500Medium', color: matches.length ? muted : '#dc2626', marginRight: 6 }} accessibilityLiveRegion="polite">
								{matches.length ? `${Math.min(current, matches.length - 1) + 1} / ${matches.length}` : 'No match'}
							</Text>
						)}
						<View style={{ width: 1, height: 26, backgroundColor: isDark ? '#334155' : '#e2e8f0', marginHorizontal: 4 }} />
						<TouchableOpacity onPress={() => step(-1)} disabled={!matches.length} activeOpacity={0.7} hitSlop={4} style={[FIND_BTN, { opacity: matches.length ? 1 : 0.35 }]} accessibilityRole="button" accessibilityLabel="Previous match">
							<MaterialCommunityIcons name="chevron-up" size={24} color={accent} />
						</TouchableOpacity>
						<TouchableOpacity onPress={() => step(1)} disabled={!matches.length} activeOpacity={0.7} hitSlop={4} style={[FIND_BTN, { opacity: matches.length ? 1 : 0.35 }]} accessibilityRole="button" accessibilityLabel="Next match">
							<MaterialCommunityIcons name="chevron-down" size={24} color={accent} />
						</TouchableOpacity>
						<TouchableOpacity onPress={closeFind} activeOpacity={0.7} hitSlop={4} style={FIND_BTN} accessibilityRole="button" accessibilityLabel="Close search">
							<MaterialCommunityIcons name="close" size={20} color={muted} />
						</TouchableOpacity>
					</Animated.View>
				)}

				{loading && terms.length === 0 ? (
					<StateView Kind="loading" Title="Loading terms..." />
				) : loadError && terms.length === 0 ? (
					<StateView Kind="error" Title="Could not load terms" Message={loadError} OnRetry={refetch} />
				) : (
					<FlatList
						initialNumToRender={20}
						windowSize={11}
						ref={listRef}
						onScroll={onScroll}
						scrollEventThrottle={32}
						data={terms}
							onScrollToIndexFailed={onScrollToIndexFailed}
						keyExtractor={(t) => String(t.TermId)}
						ListHeaderComponent={listHeader}
						keyboardShouldPersistTaps="handled"
						onScrollBeginDrag={Keyboard.dismiss}
						contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 30 }}
						refreshControl={<RefreshControl refreshing={loading && terms.length > 0} onRefresh={refetch} />}
						ListEmptyComponent={<StateView ClassName="py-12" Kind="empty" Icon="book-open-blank-variant" Title="No terms here yet" Message="Terms added to this volume will show up here." />}
							extraData={`${lastViewedId}|${find}|${currentTermId}`}
						renderItem={renderRow}
					/>
				)}
			</S.View>
		</RequireAuth>
	)
}
