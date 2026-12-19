import { useEffect } from 'react';
import { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

// Fade (and optionally slide up) into place when a view first appears.
//
// Why not Reanimated's `entering={FadeInDown...}`: those "layout animations" move native
// views around outside React's view tree. On Android (new architecture) that raced with
// screens being built and crashed the app right after sign-in in 10.3.0
// ("addViewAt: failed to insert view ... index=1 count=0"). This hook only animates
// opacity and transform, which never touch the view tree.
//
// Always put `collapsable={false}` on the Animated.View that gets this style. Otherwise
// Android merges the wrapper into its parent the moment the fade ends (opacity 1, no
// transform), moving its children mid-build: "View already has a parent" crash.
export const useAppear = ({ delay = 0, duration = 380, distance = 14, enabled = true }: {
  delay?: number;
  duration?: number;
  distance?: number;
  enabled?: boolean;
} = {}) => {
  const reduceMotion = useReducedMotion();
  const animate = enabled && !reduceMotion;
  const progress = useSharedValue(animate ? 0 : 1);

  useEffect(() => {
    if (!animate) return;
    progress.value = withDelay(delay, withTiming(1, { duration, easing: Easing.out(Easing.cubic) }));
    // Runs once, when the view first appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * distance }] as const,
  }));
};
