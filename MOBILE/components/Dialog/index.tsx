// The app's pop-up dialog, used for every confirmation ("Sign out?", "Unbookmark?") and notice
// ("Volume locked", errors) instead of Android's plain system alert.
//
// A rounded card pops up over a dimmed screen: a coloured icon badge, a bold title, a short
// message, and the choices as two big buttons side by side (Cancel on the left, the action on
// the right: red for things that remove something, blue otherwise).
//
//   showDialog({ title, message, confirmText: 'Sign out', tone: 'danger', onConfirm: signOut });
//   showDialog({ title: 'Volume locked', message: '…', tone: 'warning' });   // one OK button
//
// <DialogHost /> is mounted once in the root layout; it shows one dialog at a time.
import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { usePreferences } from '@/context/PreferencesProvider';
import { tapFeedback } from '@/utils/haptics';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
export type DialogTone = 'danger' | 'primary' | 'warning' | 'success';

export type DialogOptions = {
  title: string;
  message?: string;
  tone?: DialogTone;
  icon?: IconName;
  /** Main button. */
  confirmText?: string;
  /** Second button; leave out for a notice with a single button. */
  cancelText?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
};

const TONES: Record<DialogTone, { icon: IconName; fg: string; soft: string; ring: string; button: string; glow: string }> = {
  danger: { icon: 'alert-circle-outline', fg: '#dc2626', soft: '#fee2e2', ring: '#fef2f2', button: '#dc2626', glow: 'rgba(220, 38, 38, 0.32)' },
  primary: { icon: 'help-circle-outline', fg: '#1d4ed8', soft: '#dbeafe', ring: '#eff6ff', button: '#1d4ed8', glow: 'rgba(29, 78, 216, 0.32)' },
  warning: { icon: 'lock-outline', fg: '#d97706', soft: '#fef3c7', ring: '#fffbeb', button: '#1d4ed8', glow: 'rgba(29, 78, 216, 0.32)' },
  success: { icon: 'check-circle-outline', fg: '#059669', soft: '#d1fae5', ring: '#ecfdf5', button: '#1d4ed8', glow: 'rgba(29, 78, 216, 0.32)' },
};

let enqueue: ((d: DialogOptions) => void) | null = null;
const early: DialogOptions[] = [];

export const showDialog = (options: DialogOptions) => {
  if (enqueue) enqueue(options);
  else early.push(options);
};

/** Ask a yes/no question; resolves true when the main button is pressed. */
export const confirmDialog = (options: Omit<DialogOptions, 'onConfirm' | 'onCancel'>) =>
  new Promise<boolean>((resolve) =>
    showDialog({ cancelText: 'Cancel', ...options, onConfirm: () => resolve(true), onCancel: () => resolve(false) }),
  );

export const DialogHost: React.FC = () => {
  const { isDark } = usePreferences();
  const [queue, setQueue] = useState<DialogOptions[]>([]);
  const [current, setCurrent] = useState<DialogOptions | null>(null);
  const shown = useSharedValue(0);

  useEffect(() => {
    enqueue = (d) => setQueue((q) => [...q, d]);
    if (early.length) setQueue((q) => [...q, ...early.splice(0)]);
    return () => { enqueue = null; };
  }, []);

  useEffect(() => {
    if (!current && queue.length) {
      setCurrent(queue[0]);
      setQueue((q) => q.slice(1));
      shown.value = 0;
      shown.value = withSpring(1, { damping: 18, stiffness: 240, mass: 0.8 });
    }
  }, [current, queue, shown]);

  const finish = useCallback((choice: 'confirm' | 'cancel') => {
    const d = current;
    if (!d) return;
    const after = () => {
      setCurrent(null);
      if (choice === 'confirm') d.onConfirm?.();
      else d.onCancel?.();
    };
    shown.value = withTiming(0, { duration: 160, easing: Easing.in(Easing.quad) }, (done) => { if (done) runOnJS(after)(); });
  }, [current, shown]);

  // Android back button = Cancel (or OK on a one-button notice).
  useEffect(() => {
    if (!current) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { finish(current.cancelText ? 'cancel' : 'confirm'); return true; });
    return () => sub.remove();
  }, [current, finish]);

  const dimStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, shown.value) }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, shown.value * 1.4),
    transform: [{ scale: 0.86 + 0.14 * shown.value }, { translateY: (1 - shown.value) * 24 }] as const,
  }));

  if (!current) return null;
  const tone = TONES[current.tone ?? 'primary'];
  const twoButtons = !!current.cancelText;
  const c = isDark
    ? { card: '#111c33', title: '#f1f5f9', text: '#a8b4cb', cancelBg: '#1e293b', cancelText: '#e2e8f0', soft: tone.fg + '2e', ring: tone.fg + '14' }
    : { card: '#ffffff', title: '#0b1446', text: '#5b6b8f', cancelBg: '#f1f5f9', cancelText: '#334155', soft: tone.soft, ring: tone.ring };

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => finish(twoButtons ? 'cancel' : 'confirm')}>
      <Animated.View collapsable={false} style={[StyleSheet.absoluteFill, styles.dim, dimStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => twoButtons && finish('cancel')} accessibilityLabel="Close" />
      </Animated.View>
      <View style={styles.center} pointerEvents="box-none">
        <Animated.View collapsable={false} style={[styles.card, { backgroundColor: c.card }, cardStyle]} accessibilityViewIsModal accessibilityRole="alert">
          <View style={[styles.ring, { backgroundColor: c.ring }]}>
            <View style={[styles.badge, { backgroundColor: c.soft }]}>
              <MaterialCommunityIcons name={current.icon ?? tone.icon} size={30} color={tone.fg} />
            </View>
          </View>
          <Text style={[styles.title, { color: c.title }]}>{current.title}</Text>
          {!!current.message && <Text style={[styles.message, { color: c.text }]}>{current.message}</Text>}

          <View style={styles.buttons}>
            {twoButtons && (
              // Plain styles: the styling library drops pressed-state style functions on Android.
              <TouchableOpacity
                onPress={() => finish('cancel')}
                activeOpacity={0.7}
                style={[styles.button, { backgroundColor: c.cancelBg }]}
                accessibilityRole="button"
              >
                <Text style={[styles.buttonText, { color: c.cancelText }]} numberOfLines={1} adjustsFontSizeToFit>{current.cancelText}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => { tapFeedback(); finish('confirm'); }}
              activeOpacity={0.8}
              style={[styles.button, { backgroundColor: tone.button, boxShadow: `0px 8px 18px ${tone.glow}` }]}
              accessibilityRole="button"
            >
              <Text style={[styles.buttonText, { color: '#ffffff' }]} numberOfLines={1} adjustsFontSizeToFit>{current.confirmText ?? 'OK'}</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  dim: { backgroundColor: 'rgba(15, 23, 42, 0.5)' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  card: {
    width: '100%', maxWidth: 360, borderRadius: 28, paddingHorizontal: 22, paddingTop: 26, paddingBottom: 20, alignItems: 'center',
    boxShadow: '0px 4px 12px rgba(15, 23, 42, 0.10), 0px 28px 64px rgba(15, 23, 42, 0.30)',
  },
  ring: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  badge: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 19, lineHeight: 26, textAlign: 'center', fontFamily: 'Poppins_700Bold' },
  message: { marginTop: 6, fontSize: 14.5, lineHeight: 21, textAlign: 'center', fontFamily: 'Poppins_400Regular' },
  buttons: { flexDirection: 'row', alignSelf: 'stretch', gap: 12, marginTop: 22 },
  button: { flex: 1, height: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  buttonText: { fontSize: 15.5, fontFamily: 'Poppins_600SemiBold' },
});
