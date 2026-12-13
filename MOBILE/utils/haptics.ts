// A light tap felt when switching tabs. Uses expo-haptics when the installed app includes
// it (10.3.0 and later builds); older test builds without it simply skip the vibration.
let Haptics: typeof import('expo-haptics') | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Haptics = require('expo-haptics');
} catch {
  Haptics = null;
}

export const tapFeedback = () => {
  try {
    Haptics?.selectionAsync().catch(() => {});
  } catch {
    // Not available on this build.
  }
};
