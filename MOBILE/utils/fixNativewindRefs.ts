// Fixes refs on NativeWind-styled components (must run before the app renders).
//
// NativeWind (react-native-css-interop 0.1.22) wraps React Native components so they accept
// className. For components that are plain functions (View, Text, ScrollView, TextInput,
// TouchableOpacity... in React Native 0.81 / React 19) its wrapper calls the styling code
// with `ref = undefined`, so the ref given to the component is dropped. That silently broke
// scrollTo / scrollToOffset (Top button, carousel auto-play), focus() on text boxes (Search
// button) and measure(). React 19 passes ref as a normal prop to function components, so
// these replacements hand that ref on. Same styling behaviour otherwise.
//
// Remove once NativeWind ships a fix (check: a FlatList's scrollToOffset works without this).
import {
  ActivityIndicator, Image, ScrollView, Switch, Text, TextInput,
  TouchableHighlight, TouchableOpacity, TouchableWithoutFeedback, View,
} from 'react-native';

/* eslint-disable @typescript-eslint/no-require-imports */
const api = require('react-native-css-interop/dist/runtime/native/api');
const { interop } = require('react-native-css-interop/dist/runtime/native/native-interop');
const { getNormalizeConfig } = require('react-native-css-interop/dist/runtime/config');
// Registers NativeWind's own wrappers first, so ours replace them (not the other way round).
require('react-native-css-interop/dist/runtime/components');
/* eslint-enable @typescript-eslint/no-require-imports */

// The same className mappings NativeWind registers for these components.
const style = { className: 'style' };
const MAPPINGS: [any, Record<string, unknown>][] = [
  [Image, style],
  [Switch, style],
  [Text, style],
  [TouchableHighlight, style],
  [TouchableOpacity, style],
  [TouchableWithoutFeedback, style],
  [View, style],
  [ActivityIndicator, { className: { target: 'style', nativeStyleToProp: { color: true } } }],
  [ScrollView, { className: 'style', contentContainerClassName: 'contentContainerStyle' }],
  [TextInput, { className: { target: 'style', nativeStyleToProp: { textAlign: true } } }],
];

const interopComponents: Map<unknown, any> | undefined = api?.interopComponents;
if (interopComponents && typeof interop === 'function' && typeof getNormalizeConfig === 'function') {
  for (const [Base, mapping] of MAPPINGS) {
    const current = interopComponents.get(Base);
    // Only replace NativeWind's plain-function wrapper (the one that drops the ref).
    if (typeof current !== 'function' || (current as any).$$typeof) continue;
    const configs = getNormalizeConfig(mapping);
    const fixed = (props: any) => interop(Base, configs, props, props.ref);
    (fixed as any).displayName = current.displayName ?? `CssInterop.${Base.displayName ?? Base.name ?? 'Component'}`;
    interopComponents.set(Base, fixed);
  }
}

export {};
