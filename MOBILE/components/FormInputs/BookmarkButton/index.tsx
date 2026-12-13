import { showDialog } from '@/components/Dialog';
import React, { memo, useCallback, useMemo, useRef, useState, useEffect } from "react";
import { BookmarkButtonProps, SFC, TermStatus } from "@/types";
import * as S from "../../../styles";
import { useAuth } from "@/hooks";
import { BookmarkIcon, BookmarkOutlineIcon } from "@/constants";
import { bookmarkApi } from "@/services/api";
import { renderStatus } from "@/utils";
import { GestureResponderEvent, ActivityIndicator } from "react-native";
import { ErrorTitle } from "@/shared";
import { useBookmarkContext, useStudy } from "@/context";
import { confirmUnbookmark } from "@/utils/confirmUnbookmark";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { errorMessageFrom } from "@/utils/errors";

export const BookmarkButton: SFC<BookmarkButtonProps> = memo(
  ({
    ClassName,
    Status = TermStatus.lock,
    Disabled = false,
    UserTermsId = 0,
    TermId = 0,
    OnUnbookmark,
    IsChapter = false,
    NoLoading = false,
    Variant = 'default'
  }) => {
    const status = renderStatus(Status, IsChapter);
    const { auth } = useAuth();
    const UserId = useMemo(()=>auth?.user?.Id ?? 0,[auth]);
    const { updateBookmarkStatus, incrementBookmarkVersion } = useBookmarkContext();
    const { notes } = useStudy();

    // Local copy of the server state. The row Id is kept after the first bookmark so
    // later taps toggle the same row instead of creating a new one.
    const [isBookmark, setIsBookmark] = useState<boolean>(Status === TermStatus.bookmark);
    // The icon changes the moment it is tapped; saving happens in the background.
    const isLoading = false;
    const pendingRef = useRef(false);
    const wantedRef = useRef<boolean>(Status === TermStatus.bookmark);
    const savedRef = useRef<boolean>(Status === TermStatus.bookmark);
    const BookmarkIcons = isBookmark ? BookmarkIcon : BookmarkOutlineIcon;

    // Sync when fresh data arrives from the API.
    useEffect(() => {
      if (pendingRef.current) return;
      const value = Status === TermStatus.bookmark;
      setIsBookmark(value);
      wantedRef.current = value;
      savedRef.current = value;
    }, [Status]);
    const idRef = useRef<number>(UserTermsId);
    useEffect(() => { if (UserTermsId) idRef.current = UserTermsId; }, [UserTermsId]);

    const saveBookmark = useCallback(async (bookmarked: boolean): Promise<void> => {
      if (idRef.current) {
        await bookmarkApi.setStatus(idRef.current, bookmarked);
        return;
      }
      // No row yet: create (or reuse) it, then apply the requested state.
      const newId = await bookmarkApi.bookmark(TermId, UserId);
      if (newId) idRef.current = newId;
      if (!bookmarked && newId) await bookmarkApi.setStatus(newId, false);
    }, [TermId, UserId]);

    // Saves until the server matches the last tap, so quick repeated taps never get lost
    // and never wait for each other.
    const flush = useCallback(async () => {
      if (pendingRef.current) return;
      pendingRef.current = true;
      try {
        while (wantedRef.current !== savedRef.current) {
          const target = wantedRef.current;
          await saveBookmark(target);
          savedRef.current = target;
          updateBookmarkStatus(TermId, UserId, target);
          incrementBookmarkVersion(target ? 'add' : 'remove');
          if (!target) OnUnbookmark?.();
        }
      } catch (error: any) {
        wantedRef.current = savedRef.current;
        setIsBookmark(savedRef.current); // back to what the server has
        showDialog({ title: ErrorTitle.m0001, message: errorMessageFrom(error), tone: 'danger', confirmText: 'OK' });
      } finally {
        pendingRef.current = false;
      }
    }, [saveBookmark, TermId, UserId, updateBookmarkStatus, incrementBookmarkVersion, OnUnbookmark]);

    const handleBookmarkToggle = useCallback(
      (event: GestureResponderEvent) => {
        event.stopPropagation?.();
        if (!TermId || !UserId) return;
        const next = !wantedRef.current;
        const apply = () => {
          wantedRef.current = next;
          setIsBookmark(next);
          flush();
        };
        // Bookmarking is instant; removing one asks first.
        if (next) apply();
        else confirmUnbookmark(apply, { hasNote: !!(notes[String(TermId)]?.text ?? '').trim() });
      },
      [TermId, UserId, flush, notes]
    );

    const canToggle = Status === TermStatus.bookmark || Status === TermStatus.unbookmark;

    // Plain white bookmark in the term screen header.
    if (Variant === 'header') {
      if (!canToggle) return null;
      return (
        <S.TouchableOpacity
          className={`h-12 w-12 items-center justify-center ${ClassName ?? ''}`}
          onPress={handleBookmarkToggle}
          disabled={Disabled || isLoading}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={isBookmark ? "Remove bookmark" : "Bookmark this term"}
          accessibilityState={{ selected: isBookmark, busy: isLoading }}
        >
          <MaterialCommunityIcons name={isBookmark ? 'bookmark' : 'bookmark-outline'} size={32} color="#ffffff" />
        </S.TouchableOpacity>
      );
    }

    // Square white-on-blue button used on the Terms screen rows.
    if (Variant === 'tile') {
      return (
        <S.TouchableOpacity
          className={`h-11 w-11 rounded-xl items-center justify-center bg-white/20 border border-white/25 ${ClassName ?? ''}`}
          onPress={handleBookmarkToggle}
          disabled={!canToggle || Disabled || isLoading}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          accessibilityRole="button"
          accessibilityLabel={canToggle ? (isBookmark ? "Remove bookmark" : "Bookmark this term") : "Locked"}
          accessibilityState={{ selected: isBookmark, busy: isLoading, disabled: !canToggle }}
        >
          {isLoading && !NoLoading ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <MaterialCommunityIcons name={!canToggle ? 'lock-outline' : isBookmark ? 'bookmark' : 'bookmark-outline'} size={22} color="#ffffff" />
          )}
        </S.TouchableOpacity>
      );
    }

    // Conditional rendering for bookmarked/unlocked state
    if (canToggle) {
      return (
        <S.TouchableOpacity
          className={`w-3/12 flex justify-center items-end h-12 pr-3 ${ClassName}`}
          onPress={handleBookmarkToggle}
          disabled={Disabled || isLoading}
          accessibilityRole="button"
          accessibilityLabel={isBookmark ? "Remove bookmark" : "Bookmark this term"}
          accessibilityState={{ selected: isBookmark, busy: isLoading }}
        >
          <S.View className="flex flex-row justify-end items-center">
            {isLoading && !NoLoading ? (
              <ActivityIndicator size="small" color={status.IconColor} />
            ) : (
              <S.Image
                className="w-[25px] h-[25px]"
                source={BookmarkIcons}
                tintColor={status.IconColor}
              />
            )}
          </S.View>
        </S.TouchableOpacity>
      );
    }

    return (
      <S.View
        className={`flex flex-row justify-end items-center h-12 w-3/12 pr-3 ${ClassName}`}
      >
        <S.Image
          className="w-[25px] h-[25px]"
          source={status.Icon}
          tintColor={status.IconColor}
        />
      </S.View>
    );
  }
);
