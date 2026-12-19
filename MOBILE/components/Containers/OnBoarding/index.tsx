import { showDialog } from '@/components/Dialog';
import { LinearGradient } from "expo-linear-gradient";
// Onboarding: three swipeable pages from the Figma design, on the soft blue background
// (artwork from Downloads/Images/AI Generated, 19 and 23 Sep).
//   1. About the Author: Dr. Lee Oliva with the brain and body behind him, and his bio card.
//   2. RTM: the logo, the motto, and the book with Roots / Terms / Morphology.
//   3. Linguistic Foundation: the body and open book, and the Start Learning button.
// Always light, like the sign-in pages.
import { SFC } from "@/types";
import React, { useCallback, useRef, useState } from "react";
import { Animated, FlatList, Image, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import { ONBOARDING_SEEN_KEY, RoutesChannel } from "@/constants";
import { setItem } from "@/utils/asyncStorage";
import { useAuth } from "@/hooks";
import { Error, ErrorTitle } from "@/shared";
import { AuthButton } from "@/components/Auth/AuthKit";

const ART = {
  background: require("@/assets/images/onboarding/background.jpg"),
  logo: require("@/assets/images/auth/r-logo.png"), // Dr. Lee's framed R
  hero: require("@/assets/images/onboarding/author-hero.png"),
  brain: require("@/assets/images/onboarding/brain-books.png"),
  rootsTerms: require("@/assets/images/onboarding/roots-terms.png"),
  linguistic: require("@/assets/images/onboarding/linguistic.png"),
};
const RATIO = { logo: 480 / 485, hero: 760 / 725, brain: 420 / 477, rootsTerms: 900 / 716, linguistic: 900 / 757 };

const C = { navy: "#0b1446", blue: "#1d4ed8", muted: "#5b6b8f", page: "#f6faff" };
const PAGES = ["author", "rtm", "linguistic"] as const;

export const OnBoardingCon: SFC = () => {
  const { auth } = useAuth();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const listRef = useRef<FlatList>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const isLast = currentIndex === PAGES.length - 1;

  const onboard = useCallback(async () => {
    try {
      // Seen once is enough; next launch goes straight to Home or Sign In.
      await setItem(ONBOARDING_SEEN_KEY, "true");
      router.replace(auth?.accessToken ? RoutesChannel.HOME : RoutesChannel.SIGN_IN);
    } catch {
      showDialog({ title: ErrorTitle.m0001, message: Error.m0001, tone: 'danger', confirmText: 'OK' });
    }
  }, [auth?.accessToken, router]);

  const renderPage = useCallback(({ item }: { item: (typeof PAGES)[number] }) => (
    <ScrollView
      style={{ width }}
      contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 14, paddingHorizontal: 22, paddingBottom: insets.bottom + 160 }}
      showsVerticalScrollIndicator={false}
      bounces={false}
    >
      {item === "author" && <AuthorPage width={width} />}
      {item === "rtm" && <RtmPage width={width} />}
      {item === "linguistic" && <LinguisticPage width={width} />}
    </ScrollView>
  ), [width, insets.top, insets.bottom]);

  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <StatusBar style="dark" />
      <Image source={ART.background} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
      <Animated.FlatList
        ref={listRef}
        data={PAGES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(p) => p}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        onMomentumScrollEnd={(e) => setCurrentIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: false })}
        scrollEventThrottle={16}
        renderItem={renderPage}
      />

      {/* Footer: Start Learning on the last page, then the page dots (Skip on the others). */}
      <View pointerEvents="box-none" style={[styles.footer, { paddingBottom: insets.bottom + 18 }]}>
        {isLast && (
          <View style={{ width: "100%", paddingHorizontal: 40, marginBottom: 18 }}>
            <AuthButton label={auth?.accessToken ? "Explore Dashboard" : "Start Learning"} onPress={onboard} />
          </View>
        )}
        <View style={styles.dotsRow}>
          {PAGES.map((p, i) => {
            const inputRange = [(i - 1) * width, i * width, (i + 1) * width];
            const fill = scrollX.interpolate({ inputRange, outputRange: [0, 1, 0], extrapolate: "clamp" });
            const scale = scrollX.interpolate({ inputRange, outputRange: [1, 1.35, 1], extrapolate: "clamp" });
            return (
              <TouchableOpacity
                key={p}
                onPress={() => { listRef.current?.scrollToIndex({ index: i, animated: true }); setCurrentIndex(i); }}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Page ${i + 1} of ${PAGES.length}`}
                accessibilityState={{ selected: currentIndex === i }}
              >
                <Animated.View collapsable={false} style={[styles.dot, { transform: [{ scale }] }]}>
                  <Animated.View collapsable={false} style={[styles.dotFill, { opacity: fill }]} />
                </Animated.View>
              </TouchableOpacity>
            );
          })}
        </View>
        {!isLast && (
          <TouchableOpacity
            onPress={onboard}
            style={[styles.skip, { bottom: insets.bottom + 14 }]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Skip introduction"
          >
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

// 1. About the Author
const AuthorPage: React.FC<{ width: number }> = ({ width }) => {
  const heroWidth = width * 0.9;
  const heroHeight = heroWidth / RATIO.hero;
  return (
    <View style={{ flex: 1, justifyContent: "space-evenly" }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Image source={ART.logo} style={{ width: 84, height: 84 / RATIO.logo }} resizeMode="contain" accessibilityLabel="Roots and Morphology logo" />
        <Text style={styles.appKind}>{"ANATOMY & PHYSIOLOGY\nTERMINOLOGY\nLEARNING APP"}</Text>
      </View>

      {/* Dr. Lee's own photo on the artwork; his name in one quiet line below (his request). */}
      <View style={{ alignItems: "center" }}>
        <Image source={ART.hero} style={{ width: heroWidth, height: heroHeight }} resizeMode="contain" accessibilityLabel="Lee Oliva, D.C." />
        {/* Quiet caption, set into the faded bottom of the photo, with hairlines either side. */}
        <View style={styles.nameRow}>
          <LinearGradient colors={["rgba(29, 78, 216, 0)", "rgba(29, 78, 216, 0.35)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.hairline} />
          <View style={styles.nameDot} />
          <Text style={styles.name} accessibilityRole="header">Lee Oliva, D.C.</Text>
          <View style={styles.nameDot} />
          <LinearGradient colors={["rgba(29, 78, 216, 0.35)", "rgba(29, 78, 216, 0)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.hairline} />
        </View>
      </View>

      <View style={styles.card}>
        <LinearGradient colors={["#dbeafe", "rgba(219, 234, 254, 0)"]} style={styles.cardGlow} pointerEvents="none" />
        <Text style={styles.cardTitle}>About the Author</Text>
        <LinearGradient colors={["#1d4ed8", "#60a5fa"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.cardBar} />
        <Text style={[styles.cardText, { paddingRight: width * 0.26 }]}>
          Dr. Lee Oliva, D.C. was educated in the classics in a Catholic Seminary by the Vincentian Missionaries. A Doctor of
          Chiropractic, he graduated from Palmer College of Chiropractic - West, San Jose, California. Received his Bachelor's
          degree in Business Administration, California State University, Los Angeles.
        </Text>
        <Text style={styles.cardOwner}>This App is Owned and Maintained by the Author.</Text>
        <Image
          source={ART.brain}
          style={{ position: "absolute", right: -8, top: 46, width: width * 0.3, height: (width * 0.3) / RATIO.brain }}
          resizeMode="contain"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      </View>
    </View>
  );
};

// 2. RTM: logo, motto, and Roots / Terms / Morphology
const RtmPage: React.FC<{ width: number }> = ({ width }) => {
  const logoWidth = Math.min(width * 0.56, 240);
  const artWidth = width * 0.9;
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <Image source={ART.logo} style={{ width: logoWidth, height: logoWidth / RATIO.logo }} resizeMode="contain" accessibilityLabel="Roots and Morphology logo" />
      <Text style={styles.motto}>A small step back; a giant leap forward to mastery of Anatomy and Physiology.</Text>
      <Image
        source={ART.rootsTerms}
        style={{ width: artWidth, height: artWidth / RATIO.rootsTerms, marginTop: 26 }}
        resizeMode="contain"
        accessibilityLabel="Roots, Terms and Morphology"
      />
    </View>
  );
};

// 3. Linguistic Foundation
const LinguisticPage: React.FC<{ width: number }> = ({ width }) => {
  const artWidth = width * 0.94;
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <Image source={ART.logo} style={{ width: 98, height: 98 / RATIO.logo }} resizeMode="contain" accessibilityLabel="Roots and Morphology logo" />
      <Image
        source={ART.linguistic}
        style={{ width: artWidth, height: artWidth / RATIO.linguistic, marginTop: 18 }}
        resizeMode="contain"
        accessibilityLabel="Anatomy, term and morphology, with an Anatomy and Physiology book"
      />
      <Text style={styles.bigTitle} accessibilityRole="header">Linguistic Foundation</Text>
      <Text style={styles.bigText}>
        Rediscover the linguistic foundation of Anatomy terms metaphorically, figuratively, simile, poetically and literally.
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center" },
  dotsRow: { flexDirection: "row", alignItems: "center", height: 28 },
  dot: { width: 12, height: 12, borderRadius: 6, marginHorizontal: 8, backgroundColor: "#ffffff", borderWidth: 1.5, borderColor: "#c7d6ee", overflow: "hidden" },
  dotFill: { ...StyleSheet.absoluteFillObject, backgroundColor: "#0b2a8a" },
  skip: { position: "absolute", right: 26 },
  skipText: { fontSize: 15, color: C.muted, fontFamily: "Poppins_500Medium" },
  appKind: { textAlign: "right", fontSize: 9.5, lineHeight: 13, letterSpacing: 0.3, color: C.navy, fontFamily: "Poppins_600SemiBold" },
  nameRow: { flexDirection: "row", alignItems: "center", marginTop: -22, width: "86%" },
  hairline: { flex: 1, height: 1 },
  nameDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: "rgba(29, 78, 216, 0.45)", marginHorizontal: 8 },
  name: { fontSize: 13.5, letterSpacing: 1.2, color: "#4a5b80", fontFamily: "Poppins_400Regular" },
  card: {
    marginTop: 4, padding: 18, borderRadius: 22, backgroundColor: "rgba(255, 255, 255, 0.92)", borderWidth: 1, borderColor: "#e3ecfb", overflow: "hidden",
    boxShadow: "0px 2px 6px rgba(15, 23, 42, 0.05), 0px 14px 34px rgba(30, 64, 175, 0.12)",
  },
  cardGlow: { position: "absolute", left: 0, right: 0, top: 0, height: 70 },
  cardTitle: { fontSize: 16, color: C.navy, fontFamily: "Poppins_700Bold" },
  cardBar: { width: 38, height: 3, borderRadius: 2, marginTop: 4, marginBottom: 10 },
  cardText: { fontSize: 12.5, lineHeight: 19, color: C.muted, fontFamily: "Poppins_400Regular" },
  cardOwner: { marginTop: 12, fontSize: 12.5, lineHeight: 18, color: C.blue, fontFamily: "Poppins_600SemiBold" },
  motto: { marginTop: 14, textAlign: "center", fontSize: 15.5, lineHeight: 23, color: C.navy, fontFamily: "Poppins_500Medium", paddingHorizontal: 18 },
  bigTitle: { marginTop: 18, textAlign: "center", fontSize: 27, lineHeight: 34, color: C.navy, fontFamily: "Poppins_700Bold", letterSpacing: -0.3 },
  bigText: { marginTop: 6, textAlign: "center", fontSize: 14, lineHeight: 21, color: C.muted, fontFamily: "Poppins_400Regular", paddingHorizontal: 8 },
});
