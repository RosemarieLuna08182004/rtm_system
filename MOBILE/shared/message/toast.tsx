import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { Platform, Text, TouchableOpacity, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ToastType } from '@/types';
import { usePreferences } from '@/context/PreferencesProvider';

// The app's short messages ("Saved", "Could not load", ...): a floating card under the status
// bar that slides in, stays ~2.5 s, and can be tapped away. Same call as before:
// showMessage(text, ToastType.success).
// Only opacity/transform animate (see components/Motion/useAppear for why).

type Toast = { id: number; text: string; type: ToastType };

let current: Toast | null = null;
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => current;

export const showMessage = (content: string, type: ToastType) => {
  current = { id: nextId++, text: String(content ?? ''), type };
  emit();
};

const hide = (id: number) => {
  if (current?.id === id) { current = null; emit(); }
};

const TONES: Record<ToastType, { icon: React.ComponentProps<typeof MaterialCommunityIcons>['name']; color: string; soft: string; softDark: string }> = {
  [ToastType.success]: { icon: 'check-bold', color: '#16a34a', soft: '#dcfce7', softDark: '#14532d' },
  [ToastType.error]: { icon: 'alert-circle-outline', color: '#dc2626', soft: '#fee2e2', softDark: '#7f1d1d' },
  [ToastType.warning]: { icon: 'alert-outline', color: '#d97706', soft: '#fef3c7', softDark: '#78350f' },
  [ToastType.info]: { icon: 'information-variant', color: '#2563eb', soft: '#dbeafe', softDark: '#1e3a8a' },
};

const VISIBLE_MS = 2600;

const ToastCard: React.FC<{ toast: Toast }> = ({ toast }) => {
  const insets = useSafeAreaInsets();
  const { isDark } = usePreferences();
  const shown = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const close = () => {
    if (timer.current) clearTimeout(timer.current);
    shown.value = withTiming(0, { duration: 180, easing: Easing.in(Easing.cubic) }, (done) => {
      if (done) runOnJS(hide)(toast.id);
    });
  };

  useEffect(() => {
    shown.value = 0;
    shown.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) });
    timer.current = setTimeout(close, VISIBLE_MS);
    return () => { if (timer.current) clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast.id]);

  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: (1 - shown.value) * -24 }, { scale: 0.96 + shown.value * 0.04 }] as const,
  }));

  const tone = TONES[toast.type] ?? TONES[ToastType.info];
  return (
    <Animated.View
      collapsable={false}
      pointerEvents="box-none"
      style={[{ position: 'absolute', left: 16, right: 16, top: insets.top + 10, alignItems: 'center', zIndex: 9999, elevation: 30 }, style]}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={close}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${toast.text}. Tap to dismiss`}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          maxWidth: 440,
          width: '100%',
          paddingVertical: 12,
          paddingLeft: 12,
          paddingRight: 16,
          borderRadius: 20,
          backgroundColor: isDark ? '#0f172a' : '#ffffff',
          borderWidth: 1,
          borderColor: isDark ? 'rgba(71, 85, 105, 0.7)' : 'rgba(219, 234, 254, 0.9)',
          boxShadow: isDark
            ? '0px 12px 28px rgba(0, 0, 0, 0.55), 0px 2px 6px rgba(0, 0, 0, 0.4)'
            : '0px 12px 30px rgba(29, 78, 216, 0.18), 0px 2px 6px rgba(15, 23, 42, 0.08)',
        }}
      >
        <View style={{ height: 34, width: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? tone.softDark : tone.soft }}>
          <MaterialCommunityIcons name={tone.icon} size={20} color={isDark ? '#ffffff' : tone.color} />
        </View>
        <Text
          numberOfLines={3}
          style={{
            flex: 1,
            marginLeft: 12,
            fontFamily: 'Poppins_500Medium',
            fontSize: 14,
            lineHeight: 20,
            color: isDark ? '#e2e8f0' : '#0b1446',
            ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
          }}
        >
          {toast.text}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

// Mounted once in app/_layout.tsx, after the navigation so it shows above every screen.
const ToasterManager: React.FC = () => {
  const toast = useSyncExternalStore(subscribe, snapshot, snapshot);
  if (!toast) return null;
  return <ToastCard key={toast.id} toast={toast} />;
};

export { ToasterManager };
