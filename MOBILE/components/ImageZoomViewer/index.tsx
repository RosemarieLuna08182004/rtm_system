import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, StatusBar, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Full-screen illustration viewer with smooth zooming:
// - pinch zooms around your fingers (not the middle of the screen), and you can move
//   while pinching; going a little past the limits stretches softly and eases back;
// - double-tap zooms in on the spot you tapped, double-tap again to zoom back out;
// - when zoomed, drag to look around: it keeps gliding after a flick and stops softly
//   at the edges;
// - + / − buttons and a reset button, with the current zoom shown;
// - single tap hides or shows the buttons; swipe down (when not zoomed) to close.
// Everything moves on the UI thread, so it stays smooth.

const MIN = 1;
const MAX = 6;
const DOUBLE_TAP_ZOOM = 2.5;
const STEP = 1.6; // + / − buttons
const EASE = { duration: 300, easing: Easing.out(Easing.cubic) };
const SPRING = { damping: 22, stiffness: 220, mass: 0.9 };

interface ImageZoomViewerProps {
  images: { uri: string }[];
  children: React.ReactNode;
  imageIndex?: number;
}

const clamp = (v: number, lo: number, hi: number) => {
  'worklet';
  return Math.min(Math.max(v, lo), hi);
};

const ZoomStage: React.FC<{ uri: string; onClose: () => void }> = ({ uri, onClose }) => {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [pct, setPct] = useState(100);
  const [controls, setControls] = useState(true);
  const toggleControls = useCallback(() => setControls((c) => !c), []);

  // Size of the picture when it fits the screen.
  const fit = natural ? Math.min(W / natural.w, H / natural.h) : 1;
  const cw = natural ? natural.w * fit : W;
  const ch = natural ? natural.h * fit : H;

  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const closeY = useSharedValue(0); // swipe-down-to-close offset
  const start = useSharedValue({ s: 1, x: 0, y: 0, fx: 0, fy: 0 });

  const maxX = (s: number) => {
    'worklet';
    return Math.max(0, (cw * s - W) / 2);
  };
  const maxY = (s: number) => {
    'worklet';
    return Math.max(0, (ch * s - H) / 2);
  };

  // Zoom to `s` keeping the screen point (px, py) (relative to the centre) still.
  const zoomTo = (s: number, px = 0, py = 0) => {
    'worklet';
    const target = clamp(s, MIN, MAX);
    const k = target / scale.value;
    const nx = clamp(px - (px - tx.value) * k, -maxX(target), maxX(target));
    const ny = clamp(py - (py - ty.value) * k, -maxY(target), maxY(target));
    scale.value = withTiming(target, EASE);
    tx.value = withTiming(nx, EASE);
    ty.value = withTiming(ny, EASE);
  };

  // Show the zoom level (rounded) while it changes.
  useAnimatedReaction(
    () => Math.round(scale.value * 10) * 10,
    (now, before) => { if (now !== before) runOnJS(setPct)(now); },
  );

  const pinch = Gesture.Pinch()
    .onStart((e) => {
      start.value = { s: scale.value, x: tx.value, y: ty.value, fx: e.focalX - W / 2, fy: e.focalY - H / 2 };
    })
    .onUpdate((e) => {
      const st = start.value;
      // Soft stretch past the limits.
      let s = st.s * e.scale;
      if (s < MIN) s = MIN - (MIN - s) * 0.4;
      if (s > MAX) s = MAX + (s - MAX) * 0.25;
      const k = s / st.s;
      const fx = e.focalX - W / 2;
      const fy = e.focalY - H / 2;
      scale.value = s;
      tx.value = fx - (st.fx - st.x) * k;
      ty.value = fy - (st.fy - st.y) * k;
    })
    .onEnd(() => {
      const s = clamp(scale.value, MIN, MAX);
      scale.value = withSpring(s, SPRING);
      tx.value = withSpring(clamp(tx.value, -maxX(s), maxX(s)), SPRING);
      ty.value = withSpring(clamp(ty.value, -maxY(s), maxY(s)), SPRING);
    });

  const pan = Gesture.Pan()
    .maxPointers(1)
    .onStart(() => {
      start.value = { ...start.value, x: tx.value, y: ty.value };
    })
    .onUpdate((e) => {
      if (scale.value <= 1.01) {
        // Not zoomed: drag down (or up) to close.
        closeY.value = e.translationY;
        return;
      }
      const s = scale.value;
      const mx = maxX(s);
      const my = maxY(s);
      const rubber = (v: number, m: number) => (v > m ? m + (v - m) * 0.35 : v < -m ? -m + (v + m) * 0.35 : v);
      tx.value = rubber(start.value.x + e.translationX, mx);
      ty.value = rubber(start.value.y + e.translationY, my);
    })
    .onEnd((e) => {
      if (scale.value <= 1.01) {
        if (Math.abs(closeY.value) > 120 || Math.abs(e.velocityY) > 900) {
          const dir = Math.sign(closeY.value || e.velocityY) || 1;
          closeY.value = withTiming(dir * H, { duration: 220 }, () => { runOnJS(onClose)(); });
        } else {
          closeY.value = withSpring(0, SPRING);
        }
        return;
      }
      const s = scale.value;
      const mx = maxX(s);
      const my = maxY(s);
      // Keep gliding after a flick, stopping softly at the edges.
      if (Math.abs(tx.value) > mx) tx.value = withSpring(clamp(tx.value, -mx, mx), SPRING);
      else tx.value = withDecay({ velocity: e.velocityX, clamp: [-mx, mx], deceleration: 0.994 });
      if (Math.abs(ty.value) > my) ty.value = withSpring(clamp(ty.value, -my, my), SPRING);
      else ty.value = withDecay({ velocity: e.velocityY, clamp: [-my, my], deceleration: 0.994 });
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDelay(260)
    .onEnd((e) => {
      if (scale.value > 1.05) zoomTo(1);
      else zoomTo(DOUBLE_TAP_ZOOM, e.x - W / 2, e.y - H / 2);
    });

  const singleTap = Gesture.Tap().onEnd(() => { runOnJS(toggleControls)(); });

  const gestures = Gesture.Simultaneous(pinch, pan, Gesture.Exclusive(doubleTap, singleTap));

  const imageStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value + closeY.value }, { scale: scale.value }] as const,
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(Math.abs(closeY.value) / (H * 0.6), 0.85),
  }));

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Animated.View collapsable={false} style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, backdropStyle]} />
      <GestureDetector gesture={gestures}>
        <View style={styles.stage} collapsable={false}>
          {failed ? (
            <Text style={styles.failed}>This illustration could not be loaded.</Text>
          ) : (
            <Animated.View collapsable={false} style={[{ width: cw, height: ch }, imageStyle]}>
              <Image
                source={{ uri }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="contain"
                onLoad={(e) => {
                  const src = e.nativeEvent?.source;
                  if (src?.width && src?.height) setNatural({ w: src.width, h: src.height });
                }}
                onError={() => setFailed(true)}
                accessibilityLabel="Illustration, enlarged"
              />
              {!natural && !failed && <ActivityIndicator style={StyleSheet.absoluteFill} color="#ffffff" />}
            </Animated.View>
          )}
        </View>
      </GestureDetector>

      {controls && (
        <>
          <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
            <TouchableOpacity style={styles.round} onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close picture">
              <MaterialCommunityIcons name="close" size={24} color="#ffffff" />
            </TouchableOpacity>
          </View>
          <View style={[styles.bottom, { paddingBottom: insets.bottom + 18 }]} pointerEvents="box-none">
            <View style={styles.toolbar}>
              <TouchableOpacity style={styles.tool} onPress={() => zoomTo(scale.value / STEP)} disabled={pct <= 100} accessibilityRole="button" accessibilityLabel="Zoom out">
                <MaterialCommunityIcons name="minus" size={22} color={pct <= 100 ? '#64748b' : '#ffffff'} />
              </TouchableOpacity>
              <Pressable onPress={() => zoomTo(1)} style={styles.pct} accessibilityRole="button" accessibilityLabel={`Zoom ${pct} percent. Tap to reset`}>
                <Text style={styles.pctText}>{pct}%</Text>
              </Pressable>
              <TouchableOpacity style={styles.tool} onPress={() => zoomTo(scale.value * STEP)} disabled={pct >= MAX * 100} accessibilityRole="button" accessibilityLabel="Zoom in">
                <MaterialCommunityIcons name="plus" size={22} color={pct >= MAX * 100 ? '#64748b' : '#ffffff'} />
              </TouchableOpacity>
            </View>
            <Text style={styles.hint}>Pinch or double-tap to zoom · swipe down to close</Text>
          </View>
        </>
      )}
    </GestureHandlerRootView>
  );
};

const ImageZoomViewer: React.FC<ImageZoomViewerProps> = ({ images, children, imageIndex = 0 }) => {
  const [visible, setVisible] = useState(false);
  const uri = images[imageIndex]?.uri ?? images[0]?.uri;

  // Preload so the enlarged picture appears straight away.
  useEffect(() => {
    images.forEach((image) => {
      // A missing picture just isn't preloaded.
      Image.prefetch(image.uri).catch(() => {});
    });
  }, [images]);

  const open = () => { setVisible(true); StatusBar.setHidden(true, 'fade'); };
  const close = useCallback(() => { setVisible(false); StatusBar.setHidden(false, 'fade'); }, []);

  return (
    <>
      <TouchableOpacity onPress={open} activeOpacity={0.9} style={styles.container}>
        {children}
      </TouchableOpacity>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
        {visible && !!uri && <ZoomStage uri={uri} onClose={close} />}
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  failed: { color: '#e2e8f0', fontSize: 15, fontFamily: 'Poppins_500Medium', textAlign: 'center', paddingHorizontal: 32 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'flex-end', paddingHorizontal: 14 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15, 23, 42, 0.6)' },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' },
  toolbar: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(15, 23, 42, 0.72)', borderRadius: 26, padding: 4, borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.25)' },
  tool: { width: 46, height: 44, alignItems: 'center', justifyContent: 'center' },
  pct: { minWidth: 70, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(37, 99, 235, 0.9)', paddingHorizontal: 10 },
  pctText: { color: '#ffffff', fontSize: 14, fontFamily: 'Poppins_600SemiBold' },
  hint: { marginTop: 10, color: 'rgba(226, 232, 240, 0.75)', fontSize: 12, fontFamily: 'Poppins_400Regular' },
});

export default ImageZoomViewer;
