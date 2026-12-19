// Building blocks of the sign-in and sign-up screens, from the Figma design
// ("Roots and Morphology/Assets/sign in & sign up"). The backgrounds are the design's own artwork
// (Downloads/Images/AI Generated, 19 Sep): a white-blue page with the muscle body or the heart in
// the top-right corner and soft waves along the bottom. On top: the RTM logo, a two-colour title,
// pale filled fields with an icon and the label inside, and a blue gradient button.
// These screens are always light, as in the design.
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, Image, Keyboard, Pressable, StyleSheet, Text, TextInput, TextInputProps, TouchableOpacity, useWindowDimensions, View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { StatusBar } from 'expo-status-bar';

export const AUTH = {
  page: '#f9fbfe',
  navy: '#0b1446',
  blue: '#2563eb',
  muted: '#7b89a6',
  field: '#f4f8fd',
  fieldBorder: '#e1e9f5',
  placeholder: '#a3b0c6',
  error: '#dc2626',
};

// Chips on the dots of the sign-in artwork, as in the mockup. Positions are in the image's pixels.
type Chip = { label: string; x: number; y: number };
const BACKGROUNDS: Record<'anatomy' | 'heart', { source: number; width: number; height: number; chips: Chip[] }> = {
  anatomy: {
    source: require('@/assets/images/auth/signin-bg.jpg'),
    width: 889,
    height: 1768,
    chips: [
      { label: 'anatomy', x: 552, y: 262 },
      { label: 'term', x: 640, y: 352 },
      { label: 'morphology', x: 497, y: 438 },
    ],
  },
  heart: { source: require('@/assets/images/auth/signup-bg.jpg'), width: 887, height: 1774, chips: [] },
};
const LOGO = require('@/assets/images/auth/r-logo.png'); // Dr. Lee's framed R
const LOGO_RATIO = 480 / 485;

const useKeyboardOpen = () => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  return open;
};

// The artwork fills the screen width. Phones are taller than the picture, so its top part (the
// illustration) is pinned to the top and its bottom part (the waves) to the bottom; the plain
// middle of the page fills the space between.
const AuthBackground: React.FC<{ kind: keyof typeof BACKGROUNDS }> = ({ kind }) => {
  const { width, height: screenHeight } = useWindowDimensions();
  const bg = BACKGROUNDS[kind];
  const scale = width / bg.width;
  const imageHeight = bg.height * scale;
  const topPart = Math.min(imageHeight * 0.55, screenHeight);
  const bottomPart = imageHeight * 0.32;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: AUTH.page }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: bottomPart, overflow: 'hidden' }}>
        <Image source={bg.source} style={{ position: 'absolute', bottom: 0, width, height: imageHeight }} />
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: topPart, overflow: 'hidden' }}>
        <Image source={bg.source} style={{ position: 'absolute', top: 0, width, height: imageHeight }} />
        {bg.chips.map((chip) => (
          <View key={chip.label} style={{ position: 'absolute', left: chip.x * scale - 60, top: chip.y * scale - 13, width: 120, alignItems: 'center' }}>
            <View style={styles.chip}>
              <Text style={styles.chipText}>{chip.label}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

type AuthScreenProps = {
  illustration: keyof typeof BACKGROUNDS;
  title: string;
  accent: string; // the blue word(s) at the end of the title
  subtitle: string;
  onBack?: () => void;
  footerText: string;
  footerLink: string;
  onFooterPress: () => void;
  /** Extra space between the logo and the title, to sit the form lower on the page. */
  pushDown?: number;
  children: React.ReactNode;
};

export const AuthScreen: React.FC<AuthScreenProps> = ({ illustration, title, accent, subtitle, onBack, footerText, footerLink, onFooterPress, pushDown = 0, children }) => {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();

  return (
    <View style={{ flex: 1, backgroundColor: AUTH.page }}>
      {/* Dark status-bar icons on the white page, even in dark mode. */}
      <StatusBar style="dark" />
      <AuthBackground kind={illustration} />
      <KeyboardAwareScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 12, paddingHorizontal: 24 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        enableOnAndroid
        extraScrollHeight={24}
      >
        <View style={{ height: 40, justifyContent: 'center' }}>
          {onBack && (
            <TouchableOpacity onPress={onBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Go back" style={{ alignSelf: 'flex-start' }}>
              <MaterialCommunityIcons name="chevron-left" size={30} color={AUTH.navy} style={{ marginLeft: -8 }} />
            </TouchableOpacity>
          )}
        </View>
        <Image source={LOGO} style={{ width: 100, height: 100 / LOGO_RATIO, marginTop: 8 }} resizeMode="contain" accessibilityLabel="Roots and Morphology logo" />

        {pushDown > 0 && <View style={{ height: pushDown }} />}
        <Text style={styles.title} accessibilityRole="header">
          {title} <Text style={{ color: AUTH.blue }}>{accent}</Text>
        </Text>
        <Text style={styles.subtitle}>{subtitle}</Text>

        <View style={{ marginTop: 26 }}>{children}</View>

        <View style={{ flex: 1, minHeight: 40 }} />
        {!keyboardOpen && (
          <View style={{ paddingTop: 16, paddingBottom: insets.bottom + 24 }}>
            <Text style={styles.footer}>
              {footerText}{'  '}
              <Text style={styles.footerLink} onPress={onFooterPress} accessibilityRole="link">{footerLink}</Text>
            </Text>
          </View>
        )}
      </KeyboardAwareScrollView>
    </View>
  );
};

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

type AuthFieldProps = Omit<TextInputProps, 'style'> & {
  icon: IconName;
  label: string;
  error?: string;
  secure?: boolean; // password field with a show/hide eye
};

// Pale filled field: icon on the left, the label above the text inside the box.
export const AuthField = React.forwardRef<TextInput, AuthFieldProps>(({ icon, label, error, secure, onFocus, onBlur, ...input }, ref) => {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const borderColor = error ? AUTH.error : focused ? '#3b82f6' : AUTH.fieldBorder;
  return (
    <View style={{ marginBottom: 14 }}>
      <View
        style={[
          styles.field,
          { borderColor, backgroundColor: focused ? '#ffffff' : AUTH.field },
          focused && { boxShadow: '0px 4px 14px rgba(37, 99, 235, 0.12)' },
        ]}
      >
        <MaterialCommunityIcons name={icon} size={22} color={focused ? AUTH.blue : '#33416b'} />
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={styles.fieldLabel}>{label}</Text>
          <TextInput
            ref={ref}
            {...input}
            secureTextEntry={secure ? hidden : input.secureTextEntry}
            placeholderTextColor={AUTH.placeholder}
            selectionColor="#3b82f6"
            accessibilityLabel={label}
            onFocus={(e) => { setFocused(true); onFocus?.(e); }}
            onBlur={(e) => { setFocused(false); onBlur?.(e); }}
            style={styles.fieldInput}
          />
        </View>
        {secure && (
          <TouchableOpacity
            onPress={() => setHidden((h) => !h)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          >
            <MaterialCommunityIcons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={21} color="#5b6b8f" />
          </TouchableOpacity>
        )}
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
});
AuthField.displayName = 'AuthField';

// Same look as AuthField, but a button (used for the country list).
export const AuthSelectField: React.FC<{ icon: IconName; label: string; value?: string; placeholder: string; error?: string; onPress: () => void }> = ({ icon, label, value, placeholder, error, onPress }) => (
  <View style={{ marginBottom: 14 }}>
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value ?? 'not selected'}. Tap to choose.`}
      style={[styles.field, { borderColor: error ? AUTH.error : AUTH.fieldBorder, backgroundColor: AUTH.field }]}
    >
      <MaterialCommunityIcons name={icon} size={22} color="#33416b" />
      <View style={{ flex: 1, marginLeft: 14 }}>
        <Text style={styles.fieldLabel}>{label}</Text>
        <Text style={[styles.fieldInput, { color: value ? AUTH.navy : AUTH.placeholder }]} numberOfLines={1}>{value ?? placeholder}</Text>
      </View>
      <MaterialCommunityIcons name="chevron-down" size={22} color="#5b6b8f" />
    </TouchableOpacity>
    {!!error && <Text style={styles.error}>{error}</Text>}
  </View>
);

// Blue gradient button with an arrow, lifted by a soft blue shadow.
export const AuthButton: React.FC<{ label: string; onPress: () => void; loading?: boolean; loadingLabel?: string }> = ({ label, onPress, loading, loadingLabel }) => (
  <Pressable
    onPress={onPress}
    disabled={loading}
    // Never merged into its parent. While loading the button is disabled (not focusable), so
    // Android would otherwise merge this wrapper away and move the gradient to a new parent,
    // just as sign-in swaps the screen for Home: "View already has a parent" crash (10.3.0).
    collapsable={false}
    accessibilityRole="button"
    accessibilityState={{ disabled: !!loading, busy: !!loading }}
    style={{ marginTop: 8, borderRadius: 14, boxShadow: '0px 10px 22px rgba(37, 99, 235, 0.28), 0px 2px 6px rgba(37, 99, 235, 0.2)' }}
  >
    {({ pressed }) => (
      <LinearGradient
        colors={['#2f5bd0', '#4f9bfa']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.button, { opacity: loading ? 0.75 : pressed ? 0.88 : 1 }]}
      >
        {loading ? <ActivityIndicator color="#ffffff" style={{ marginRight: 10 }} /> : null}
        <Text style={styles.buttonText}>{loading ? loadingLabel ?? label : label}</Text>
        {!loading && <MaterialCommunityIcons name="arrow-right" size={22} color="#ffffff" style={{ marginLeft: 10 }} />}
      </LinearGradient>
    )}
  </Pressable>
);

export const AuthCheckbox: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string }> = ({ checked, onChange, label }) => (
  <Pressable
    onPress={() => onChange(!checked)}
    hitSlop={8}
    accessibilityRole="checkbox"
    accessibilityState={{ checked }}
    style={{ flexDirection: 'row', alignItems: 'center' }}
  >
    <View style={[styles.box, checked ? { backgroundColor: AUTH.blue, borderColor: AUTH.blue } : null]}>
      {checked && <MaterialCommunityIcons name="check" size={15} color="#ffffff" />}
    </View>
    <Text style={styles.checkLabel}>{label}</Text>
  </Pressable>
);

export const AuthError: React.FC<{ message?: string }> = ({ message }) =>
  message ? (
    <View style={styles.errorBox} accessibilityLiveRegion="polite">
      <MaterialCommunityIcons name="alert-circle-outline" size={18} color={AUTH.error} />
      <Text style={styles.errorBoxText}>{message}</Text>
    </View>
  ) : null;

const styles = StyleSheet.create({
  chip: { backgroundColor: 'rgba(255, 255, 255, 0.92)', borderWidth: 1, borderColor: '#cfe0fb', borderRadius: 14, paddingHorizontal: 11, paddingVertical: 3, boxShadow: '0px 2px 8px rgba(37, 99, 235, 0.12)' },
  chipText: { fontSize: 11.5, lineHeight: 17, color: '#1d4ed8', fontFamily: 'Poppins_500Medium' },
  title: { marginTop: 22, fontSize: 31, lineHeight: 40, color: AUTH.navy, fontFamily: 'Poppins_700Bold', letterSpacing: -0.5 },
  subtitle: { marginTop: 4, fontSize: 15, lineHeight: 23, color: AUTH.muted, fontFamily: 'Poppins_400Regular', maxWidth: 320 },
  field: { flexDirection: 'row', alignItems: 'center', minHeight: 68, borderRadius: 14, borderWidth: 1, paddingHorizontal: 18, paddingVertical: 10 },
  fieldLabel: { fontSize: 13.5, lineHeight: 18, color: AUTH.navy, fontFamily: 'Poppins_600SemiBold' },
  fieldInput: { padding: 0, margin: 0, marginTop: 2, fontSize: 15, lineHeight: 21, minHeight: 22, color: AUTH.navy, fontFamily: 'Poppins_400Regular' },
  error: { marginTop: 6, marginLeft: 6, fontSize: 12.5, color: AUTH.error, fontFamily: 'Poppins_500Medium' },
  button: { height: 56, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#ffffff', fontSize: 17, fontFamily: 'Poppins_600SemiBold' },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: '#b8c4da', alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' },
  checkLabel: { marginLeft: 10, fontSize: 14, color: '#33416b', fontFamily: 'Poppins_500Medium' },
  footer: { textAlign: 'center', fontSize: 14.5, color: '#5b6b8f', fontFamily: 'Poppins_400Regular' },
  footerLink: { color: AUTH.blue, fontFamily: 'Poppins_700Bold' },
  errorBox: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, padding: 12, borderRadius: 12, backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca' },
  errorBoxText: { flex: 1, marginLeft: 8, fontSize: 13.5, lineHeight: 19, color: '#b91c1c', fontFamily: 'Poppins_500Medium' },
});
