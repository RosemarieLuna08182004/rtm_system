import React from 'react';
import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { FloatingTabBar, TAB_ICONS } from '@/components/Navigation/FloatingTabBar';

const TABS = ['home', 'volumes', 'bookmark', 'profile'];

import { AppErrorBoundary } from '@/components/States/AppErrorBoundary';
// A screen that crashes shows a friendly 'Try again' page instead of closing the app.
export { AppErrorBoundary as ErrorBoundary }
import { CountryPrompt } from '@/components/Modals/CountryPrompt';

export default function TabsLayout() {
    return (
        <>
            <Tabs
                // Floating rounded bar with a sliding blue pill on the open tab.
                tabBar={(props) => <FloatingTabBar {...props} />}
                screenOptions={{
                    headerShown: false,
                    // All four tabs are prepared once at start, so switching never has to build a
                    // screen mid-animation (that build is what made switching stutter).
                    lazy: false,
                    // No tab-switch animation: on Android it could leave a newly opened tab blank.
                    // Each tab's cards still fade in when it opens.
                }}>
                {TABS.map((name) => (
                    <Tabs.Screen key={name} name={name} options={{ tabBarAccessibilityLabel: TAB_ICONS[name].label }} />
                ))}
            </Tabs>
            {/* Every tab has a blue header, so light status-bar icons in both themes. */}
            <StatusBar style="light" />
            {/* Asks once for a country if the account has none (older accounts) */}
            <CountryPrompt />
        </>
    );
};
