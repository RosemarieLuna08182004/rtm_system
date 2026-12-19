import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, {
  Extrapolation, interpolate, runOnJS, SharedValue,
  useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue,
} from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as S from '@/styles';
import ImageZoomViewer from '@/components/ImageZoomViewer';
import { IllustratedTerm } from '@/services/api';
import { useAppear } from '@/components/Motion/useAppear';

// Fades the whole carousel up into place (opacity/transform only; see useAppear).
const CarouselAppear: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const appear = useAppear({ delay: 60, duration: 500 });
  return <Animated.View collapsable={false} style={[{ marginHorizontal: -18 }, appear]}>{children}</Animated.View>;
};

const GAP = 14;
const AUTO_PLAY_MS = 4800;     // time on each card when nobody is touching it
const RESUME_AFTER_MS = 7000;  // quiet time after a swipe before auto-play carries on
const PARALLAX = 0.12;         // how far the picture drifts inside its frame (share of card width)

interface Props {
  items: IllustratedTerm[];
  onOpen: (item: IllustratedTerm) => void;
}

// One illustration card. As it moves away from the middle it shrinks, fades, turns slightly in 3D and
// tucks behind its neighbour; the picture drifts the other way inside the frame (parallax) and the
// caption sinks and fades, so only the card in front reads clearly.
const Card: React.FC<{ item: IllustratedTerm; index: number; width: number; height: number; scrollX: SharedValue<number>; onOpen: Props['onOpen']; onBroken: (id: number) => void }> = ({ item, index, width, height, scrollX, onOpen, onBroken }) => {
  const step = width + GAP;
  const tuck = width * 0.1;

  const cardStyle = useAnimatedStyle(() => {
    const input = [(index - 1) * step, index * step, (index + 1) * step];
    const focus = interpolate(scrollX.value, input, [0, 1, 0], Extrapolation.CLAMP);
    // A card waiting on the right is pulled left (and one on the left pulled right) so it peeks out from behind.
    const translateX = interpolate(scrollX.value, input, [-tuck, 0, tuck], Extrapolation.CLAMP);
    const rotateY = interpolate(scrollX.value, input, [-18, 0, 18], Extrapolation.CLAMP);
    return {
      zIndex: Math.round(focus * 10),
      opacity: 0.6 + focus * 0.4,
      transform: [{ perspective: 900 }, { translateX }, { rotateY: `${rotateY}deg` }, { scale: 0.88 + focus * 0.12 }] as const,
      // The blue glow grows with the card instead of switching on and off.
      boxShadow: `0px ${8 + focus * 8}px ${16 + focus * 16}px rgba(29, 78, 216, ${0.22 + focus * 0.26})`,
    };
  });

  const pictureStyle = useAnimatedStyle(() => {
    const input = [(index - 1) * step, index * step, (index + 1) * step];
    return { transform: [{ translateX: interpolate(scrollX.value, input, [width * PARALLAX, 0, -width * PARALLAX], Extrapolation.CLAMP) }] };
  });

  const captionStyle = useAnimatedStyle(() => {
    const focus = interpolate(scrollX.value, [(index - 1) * step, index * step, (index + 1) * step], [0, 1, 0], Extrapolation.CLAMP);
    return { opacity: interpolate(focus, [0.5, 1], [0, 1], Extrapolation.CLAMP), transform: [{ translateY: (1 - focus) * 18 }] };
  });

  return (
    <Animated.View collapsable={false} style={[{ width, height, marginRight: GAP, borderRadius: 28 }, cardStyle]}>
      <S.LinearGradient colors={['#1e3a8a', '#2563eb', '#38bdf8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, borderRadius: 28, padding: 4 }}>
        <S.View className="flex-1 rounded-[24px] bg-white overflow-hidden">
          <ImageZoomViewer images={[{ uri: item.Illustration }]} imageIndex={0}>
            {/* Wider than the frame so it has room to drift. */}
            <Animated.Image
              source={{ uri: item.Illustration }}
              style={[{ width: width * (1 + PARALLAX * 2), height: '100%', marginLeft: -width * PARALLAX }, pictureStyle]}
              resizeMode="cover"
              onError={() => onBroken(item.TermId)}
              accessibilityLabel={`Illustration of ${item.Term}. Tap to enlarge`}
            />
          </ImageZoomViewer>

          <S.View className="absolute top-3.5 right-3.5 h-11 w-11 rounded-full items-center justify-center bg-white/95" style={{ boxShadow: '0px 4px 10px rgba(15, 23, 42, 0.18)' }} pointerEvents="none" accessibilityElementsHidden>
            <MaterialCommunityIcons name="magnify-plus-outline" size={22} color="#1d4ed8" />
          </S.View>

          {/* Dark fade so the white text reads on any picture. */}
          <S.LinearGradient
            colors={['rgba(15,23,42,0)', 'rgba(15,23,42,0.6)', 'rgba(15,23,42,0.93)']}
            locations={[0, 0.45, 1]}
            pointerEvents="box-none"
            style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '52%', justifyContent: 'flex-end', paddingHorizontal: 18, paddingBottom: 18 }}
          >
            <Animated.View collapsable={false} style={captionStyle} pointerEvents="box-none">
              <S.View className="self-start rounded-full bg-white/20 border border-white/30 px-3 py-1" pointerEvents="none">
                <S.Text className="text-white text-[10px] uppercase tracking-widest font-pbold" numberOfLines={1}>{item.ChapterTitle}</S.Text>
              </S.View>
              <S.Text className="text-white text-2xl font-pbold mt-2" numberOfLines={2} pointerEvents="none">{item.Term}</S.Text>
              <S.View className="flex-row items-center justify-between mt-3">
                <S.Text className="text-slate-300 text-xs font-pregular">Swipe for more</S.Text>
                <S.TouchableOpacity
                  onPress={() => onOpen(item)}
                  activeOpacity={0.8}
                  className="flex-row items-center bg-white rounded-full px-4 py-2"
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${item.Term}`}
                >
                  <S.Text className="text-blue-700 text-sm font-pbold mr-1">Open term</S.Text>
                  <MaterialCommunityIcons name="arrow-right" size={16} color="#1d4ed8" />
                </S.TouchableOpacity>
              </S.View>
            </Animated.View>
          </S.LinearGradient>
        </S.View>
      </S.LinearGradient>
    </Animated.View>
  );
};

const Dot: React.FC<{ index: number; step: number; scrollX: SharedValue<number> }> = ({ index, step, scrollX }) => {
  const animated = useAnimatedStyle(() => {
    const input = [(index - 1) * step, index * step, (index + 1) * step];
    return {
      // Grows with scale (not width): animating size or position values while screens were
      // being built made Android crash, so only transform and opacity move here.
      transform: [{ scale: interpolate(scrollX.value, input, [1, 1.45, 1], Extrapolation.CLAMP) }] as const,
      opacity: interpolate(scrollX.value, input, [0.35, 1, 0.35], Extrapolation.CLAMP),
    };
  });
  return <Animated.View collapsable={false} style={[{ width: 7, height: 7, borderRadius: 4, marginHorizontal: 4, backgroundColor: '#2563eb' }, animated]} />;
};

// Swipeable illustrations for Home. Cards whose picture fails to load are left out.
export const IllustrationCarousel: React.FC<Props> = ({ items, onOpen }) => {
  const { width: screen } = useWindowDimensions();
  // Narrow enough that a strip of the previous and next card peeks in at each edge.
  const cardWidth = Math.min(300, Math.round(screen * 0.7));
  const cardHeight = Math.round(cardWidth * 1.3);
  const step = cardWidth + GAP;
  const side = (screen - cardWidth) / 2;
  const scrollX = useSharedValue(0);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const [broken, setBroken] = useState<Set<number>>(new Set());
  const shown = useMemo(() => items.filter((i) => !broken.has(i.TermId)), [items, broken]);
  const markBroken = (id: number) => setBroken((prev) => new Set(prev).add(id));

  // Auto-play: moves on by itself, waits after the student swipes, and stays still when the phone
  // asks for less motion or Home isn't on screen.
  const reduceMotion = useReducedMotion();
  const isFocused = useIsFocused();
  const quietUntil = useRef(0);
  const pause = () => { quietUntil.current = Date.now() + RESUME_AFTER_MS; };
  useEffect(() => {
    if (reduceMotion || !isFocused || shown.length < 2) return;
    const timer = setInterval(() => {
      if (Date.now() < quietUntil.current) return;
      const next = (Math.round(scrollX.value / step) + 1) % shown.length;
      scrollRef.current?.scrollTo({ x: next * step, animated: true });
    }, AUTO_PLAY_MS);
    return () => clearInterval(timer);
  }, [reduceMotion, isFocused, shown.length, step, scrollX, scrollRef]);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => { scrollX.value = e.contentOffset.x; },
    onBeginDrag: () => { runOnJS(pause)(); },
  });

  if (shown.length === 0) return null;
  // Its own fade-in: a flattened (hardware-layer) wrapper would cut the glow off at the edges.
  return (
    <CarouselAppear>
      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        decelerationRate="fast"
        onScroll={onScroll}
        scrollEventThrottle={16}
        onTouchStart={pause}
        contentContainerStyle={{ paddingHorizontal: side, paddingTop: 8, paddingBottom: 34 }}
        accessibilityLabel="Illustrations"
      >
        {shown.map((item, index) => (
          <Card key={item.TermId} item={item} index={index} width={cardWidth} height={cardHeight} scrollX={scrollX} onOpen={onOpen} onBroken={markBroken} />
        ))}
      </Animated.ScrollView>
      {shown.length > 1 && (
        <S.View className="flex-row justify-center -mt-3" accessibilityElementsHidden>
          {shown.map((item, index) => <Dot key={item.TermId} index={index} step={step} scrollX={scrollX} />)}
        </S.View>
      )}
    </CarouselAppear>
  );
};
