import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, LayoutChangeEvent, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as S from '../../styles';
import { usePreferences } from '@/context';
import { tapFeedback } from '@/utils/haptics';

// Floating, rounded bottom navigation with a blue pill that glides to the open tab.
// The open tab shows a filled white icon; the others show grey outlines. The colours
// cross-fade in step with the pill, so nothing snaps. All motion runs on the UI thread,
// so it stays smooth even while the new tab's screen is loading.

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
export const TAB_ICONS: Record<string, { label: string; on: IconName; off: IconName }> = {
  home: { label: 'Home', on: 'home', off: 'home-outline' },
  volumes: { label: 'Volumes', on: 'bookshelf', off: 'bookshelf' },
  bookmark: { label: 'Bookmarks', on: 'bookmark', off: 'bookmark-outline' },
  profile: { label: 'Profile', on: 'account', off: 'account-outline' },
};

// One smooth glide: gentle start, soft finish, no bounce.
const GLIDE = { duration: 340, easing: Easing.bezier(0.33, 1, 0.68, 1) };
const PILL_GAP = 6;
// Corners: the bar is a rounded rectangle and the open-tab pill sits inside it with
// matching (concentric) corners, so at the first and last tab their edges run parallel.
const BAR_RADIUS = 26;
const BAR_BORDER = 1.5;
const PILL_RADIUS = BAR_RADIUS - BAR_BORDER - PILL_GAP;

// Size and position of the bar. It floats above the phone's own navigation (buttons or
// gesture line): the safe-area inset follows that, so the bar moves up or down by itself
// when the phone's navigation bar is shown, hidden or switched between buttons and gestures.
const GAP_ABOVE_SYSTEM_NAV = 14;
const metrics = (insetBottom: number, displayScale: number) => {
  const scale = Math.min(displayScale || 1, 1.4);
  const barHeight = Math.round(64 * scale);
  const bottom = Math.max(insetBottom, 6) + GAP_ABOVE_SYSTEM_NAV;
  return { scale, barHeight, bottom };
};

// Space a tab screen leaves at the end of its scrolling content, so the last item can be
// scrolled clear of the floating bar.
export const useTabBarSpace = () => {
  const insets = useSafeAreaInsets();
  const { displayScale } = usePreferences();
  const { barHeight, bottom } = metrics(insets.bottom, displayScale);
  return barHeight + bottom + 12;
};

interface TabItemProps {
  index: number;
  tabWidth: number;
  pillX: SharedValue<number>;
  meta: { label: string; on: IconName; off: IconName };
  focused: boolean;
  scale: number;
  inactive: string;
  accessibilityLabel: string;
  onPress: () => void;
  onLongPress: () => void;
}

// One tab: a grey layer and a white layer on top of each other. How white it looks
// follows how close the pill is, so the colour changes exactly as the pill arrives.
const TabItem = React.memo(function TabItem({ index, tabWidth, pillX, meta, focused, scale, inactive, accessibilityLabel, onPress, onLongPress }: TabItemProps) {
  const pressed = useSharedValue(1);
  const home = index * tabWidth + PILL_GAP;

  const activeStyle = useAnimatedStyle(() => {
    const near = tabWidth ? Math.max(0, 1 - Math.abs(pillX.value - home) / tabWidth) : (focused ? 1 : 0);
    return { opacity: near };
  });
  const inactiveStyle = useAnimatedStyle(() => {
    const near = tabWidth ? Math.max(0, 1 - Math.abs(pillX.value - home) / tabWidth) : (focused ? 1 : 0);
    return { opacity: 1 - near };
  });
  const contentStyle = useAnimatedStyle(() => {
    const near = tabWidth ? Math.max(0, 1 - Math.abs(pillX.value - home) / tabWidth) : (focused ? 1 : 0);
    return { transform: [{ scale: pressed.value * (1 + 0.05 * near) }] };
  });

  const iconSize = Math.round(23 * scale);
  const fontSize = Math.round(11.5 * scale);
  const layer = (on: boolean) => (
    <>
      <MaterialCommunityIcons name={on ? meta.on : meta.off} size={iconSize} color={on ? '#ffffff' : inactive} />
      <S.Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        className={on ? 'font-psemibold' : 'font-pmedium'}
        style={{ marginTop: 2, fontSize, color: on ? '#ffffff' : inactive }}
      >
        {meta.label}
      </S.Text>
    </>
  );

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => { pressed.value = withTiming(0.92, { duration: 90 }); }}
      onPressOut={() => { pressed.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.quad) }); }}
      style={styles.tab}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={accessibilityLabel}
      android_ripple={{ color: 'transparent' }}
    >
      <Animated.View collapsable={false} style={[styles.tabContent, contentStyle]}>
        <Animated.View collapsable={false} style={[styles.tabContent, inactiveStyle]}>{layer(false)}</Animated.View>
        <Animated.View collapsable={false} pointerEvents="none" style={[StyleSheet.absoluteFill, styles.tabContent, activeStyle]}>{layer(true)}</Animated.View>
      </Animated.View>
    </Pressable>
  );
});

export function FloatingTabBar({ state, navigation, descriptors }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { isDark, displayScale } = usePreferences();
  const { scale, barHeight, bottom } = metrics(insets.bottom, displayScale);
  const [width, setWidth] = useState(0);
  const count = state.routes.length;
  const tabWidth = width / Math.max(count, 1);

  // Pill position. It starts gliding the moment a tab is tapped (before the new screen
  // renders), and also follows any tab change made some other way.
  const x = useSharedValue(0);
  const shown = useSharedValue(0);
  // Where the pill is heading, so a glide already under way is never restarted (a restart
  // is what makes motion hitch).
  const heading = useRef(-1);
  const glideTo = (target: number) => {
    if (heading.current === target) return;
    heading.current = target;
    x.value = withTiming(target, GLIDE);
  };
  useEffect(() => {
    if (!tabWidth) return;
    const target = state.index * tabWidth + PILL_GAP;
    if (shown.value === 0) { heading.current = target; x.value = target; shown.value = withTiming(1, { duration: 220 }); }
    else glideTo(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.index, tabWidth]);
  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], opacity: shown.value }));

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  // Out of the way while typing (e.g. searching), so it doesn't ride up on the keyboard.
  // The bar stays mounted and only slides/fades (transform and opacity). Removing it, or
  // animating its 'bottom', while the tabs were being built right after sign-in crashed
  // Android in 10.3.0 ("addViewAt: failed to insert view").
  const [keyboardOpen, setKeyboardOpen] = useState(() => Platform.OS === 'android' && Keyboard.isVisible());
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const away = useSharedValue(keyboardOpen ? 1 : 0);
  useEffect(() => { away.value = withTiming(keyboardOpen ? 1 : 0, { duration: 180 }); }, [keyboardOpen, away]);
  const awayStyle = useAnimatedStyle(() => ({
    opacity: 1 - away.value,
    transform: [{ translateY: away.value * (barHeight + bottom + 20) }],
  }));

  const inactive = isDark ? '#94a3b8' : '#475569';
  return (
    // No strip behind the bar: it floats over the page (only the bar itself takes taps).
    <Animated.View collapsable={false} pointerEvents={keyboardOpen ? 'none' : 'box-none'} style={[{ position: 'absolute', left: 14, right: 14, bottom }, awayStyle]}>
      <View
        onLayout={onLayout}
        style={[
          styles.bar,
          {
            height: barHeight,
            backgroundColor: isDark ? '#0f172a' : '#fafcff',
            borderColor: isDark ? 'rgba(71, 85, 105, 0.8)' : '#ffffff',
            // Lifted off the page: a wide soft glow plus a tight shadow underneath.
            boxShadow: isDark
              ? '0px 14px 32px rgba(0, 0, 0, 0.60), 0px 3px 8px rgba(0, 0, 0, 0.45)'
              : '0px 14px 34px rgba(29, 78, 216, 0.30), 0px 3px 10px rgba(15, 23, 42, 0.14)',
          },
        ]}
      >
        {/* The gliding blue pill behind the open tab */}
        {tabWidth > 0 && (
          <Animated.View collapsable={false}
            pointerEvents="none"
            style={[styles.pill, { width: tabWidth - PILL_GAP * 2, top: PILL_GAP, bottom: PILL_GAP }, pillStyle]}
          >
            <LinearGradient
              colors={isDark ? ['#3b82f6', '#1d4ed8'] : ['#1a7bff', '#0b3fd1']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0.6, y: 1 }}
              style={[StyleSheet.absoluteFill, { borderRadius: PILL_RADIUS }]}
            />
          </Animated.View>
        )}

        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const meta = TAB_ICONS[route.name] ?? { label: route.name, on: 'circle' as IconName, off: 'circle-outline' as IconName };
          const options = descriptors[route.key]?.options;
          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (focused || event.defaultPrevented) return;
            tapFeedback(); // light tap felt on switching tabs
            // Start gliding now, and switch the screen on the next frame, so the glide is
            // already moving before the new screen is drawn.
            if (tabWidth) glideTo(index * tabWidth + PILL_GAP);
            requestAnimationFrame(() => navigation.navigate(route.name, route.params));
          };
          const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });
          return (
            <TabItem
              key={route.key}
              index={index}
              tabWidth={tabWidth}
              pillX={x}
              meta={meta}
              focused={focused}
              scale={scale}
              inactive={inactive}
              accessibilityLabel={options?.tabBarAccessibilityLabel ?? meta.label}
              onPress={onPress}
              onLongPress={onLongPress}
            />
          );
        })}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderRadius: BAR_RADIUS,
    borderWidth: BAR_BORDER,
    overflow: 'visible',
  },
  pill: {
    position: 'absolute',
    left: 0,
    borderRadius: PILL_RADIUS,
    boxShadow: '0px 8px 18px rgba(29, 78, 216, 0.55), 0px 2px 5px rgba(29, 78, 216, 0.35)',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  tabContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
