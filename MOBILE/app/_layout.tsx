import '../global.css';
import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import { initialWindowMetrics } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Stack, SplashScreen } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, BookmarkProvider, PreferencesProvider, StudyProvider } from '@/context';
import { ToasterManager } from '@/shared';
import { useNetworkStatus } from '@/hooks';
import { useAppFonts } from '@/hooks/useFonts';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ScreenZoom } from '@/components/Motion/ScreenZoom';
import { DialogHost } from '@/components/Dialog';
import { AppErrorBoundary } from '@/components/States/AppErrorBoundary';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { usePreferences } from '@/context';

SplashScreen.preventAutoHideAsync();

// A screen that crashes shows a friendly 'Try again' page instead of closing the app.
export { AppErrorBoundary as ErrorBoundary }

// Navigation background follows the app theme, so screen transitions never flash white in dark mode.
const LIGHT_NAV = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: '#f8fafc', card: '#ffffff' } };
const DARK_NAV = { ...DarkTheme, colors: { ...DarkTheme.colors, background: '#020617', card: '#0f172a' } };
const ThemedNavigation: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isDark } = usePreferences();
  return <ThemeProvider value={isDark ? DARK_NAV : LIGHT_NAV}>{children}</ThemeProvider>;
};

export default function RootLayout() {
  const isConnected = useNetworkStatus(); 
  const fontsLoaded = useAppFonts();
  
  useEffect(()=>{
      if (fontsLoaded) SplashScreen.hideAsync();
  },[fontsLoaded])

  if (!fontsLoaded) return null
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PreferencesProvider>
        <AuthProvider>
          <StudyProvider>
          <BookmarkProvider>
            <DialogHost />
              {/* Pinch with two fingers to magnify any screen. */}
              <ThemedNavigation>
              <ScreenZoom>
              {/* Cross-fade between sign-in and the main app. */}
              <Stack screenOptions={{ animation: 'fade' }}>
                <Stack.Screen name="index" options={{ headerShown: false }} />
                <Stack.Screen name="(auth)" options={{ headerShown: false }} />
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="(secondary-screens)" options={{ headerShown: false }} />
              </Stack>
              </ScreenZoom>
              </ThemedNavigation>
            {/* Short messages float above every screen. */}
            <ToasterManager />
          </BookmarkProvider>
          </StudyProvider>
        </AuthProvider>
      </PreferencesProvider>
    {/* Offline: the app keeps working with what was opened before (saved on the phone);
        a small banner says so instead of covering the screen. */}
    {!isConnected && (
      <View
        pointerEvents="none"
        accessibilityLiveRegion="polite"
        style={{ position: 'absolute', left: 0, right: 0, top: (initialWindowMetrics?.insets.top ?? 24) + 4, alignItems: 'center' }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#0f172a', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7, opacity: 0.92 }}>
          <MaterialCommunityIcons name="wifi-off" size={16} color="#ffffff" />
          <Text style={{ color: '#ffffff', fontSize: 12, fontFamily: 'Poppins_500Medium', marginLeft: 6 }}>Offline: showing terms saved on this phone</Text>
        </View>
      </View>
    )}
    <StatusBar style="light" />
    </GestureHandlerRootView>
  );
};
