import React, { useRef } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useAppear } from './useAppear';

interface Props {
  // Position in a list: each item starts a little after the one before it (capped).
  index?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

// Rows only animate as a screen opens. Rows that mount later (scrolling a long list, search
// results, coming back to the top) show at once: animating those left blank gaps while
// scrolling and made long lists stutter.
const OPENING_WINDOW_MS = 1500;
const MAX_ANIMATED_INDEX = 10;
let screenOpenedAt = 0;

// Called by the navigation layer whenever the visible screen changes.
export const markScreenOpened = () => { screenOpenedAt = Date.now(); };

// The fading version: only the first rows of a freshly opened screen use it.
const Fading: React.FC<Props> = ({ index = 0, style, children }) => {
  // Opacity/transform only (see useAppear): Reanimated's entering animations crashed Android.
  const appear = useAppear({ delay: index * 45 });
  return (
    <Animated.View collapsable={false}
      style={[style, appear]}
      // Fade as one layer: on Android, card shadows inside a fading view otherwise show as dark boxes.
      renderToHardwareTextureAndroid
      needsOffscreenAlphaCompositing
    >
      {children}
    </Animated.View>
  );
};

// Slides content up into place while it fades in. Skipped when the phone asks for less motion.
// Every other row is a plain view with no animation work at all, which keeps long lists
// (hundreds of terms) light while scrolling.
export const FadeInItem: React.FC<Props> = (props) => {
  // Decided once, when the row first mounts, so a row never switches between the two.
  const animate = useRef((props.index ?? 0) < MAX_ANIMATED_INDEX && Date.now() - screenOpenedAt < OPENING_WINDOW_MS).current;
  if (animate) return <Fading {...props} />;
  return <View collapsable={false} style={props.style}>{props.children}</View>;
};
