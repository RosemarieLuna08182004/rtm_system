import React from 'react';
import { Dimensions, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Modal from 'react-native-modal';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ModalComponentProps, SFC } from '@/types';
import { usePreferences } from '@/context/PreferencesProvider';

const { height: screenHeight } = Dimensions.get('window');

// Same look as the app's pop-up dialog (components/Dialog): icon badge, bold title, message,
// and two buttons side by side: the left one secondary (grey), the right one the main action (blue).
export const ModalComponent: SFC<ModalComponentProps> = ({
  isVisible,
  onClose,
  title,
  content,
  leftButtonLabel,
  rightButtonLabel,
  onLeftButtonPress,
  onRightButtonPress,
}) => {
  const { isDark } = usePreferences();
  const c = isDark
    ? { card: '#111c33', title: '#f1f5f9', text: '#a8b4cb', cancelBg: '#1e293b', cancelText: '#e2e8f0', soft: 'rgba(29, 78, 216, 0.18)', ring: 'rgba(29, 78, 216, 0.08)' }
    : { card: '#ffffff', title: '#0b1446', text: '#5b6b8f', cancelBg: '#f1f5f9', cancelText: '#334155', soft: '#dbeafe', ring: '#eff6ff' };

  return (
    <Modal
      isVisible={isVisible}
      onBackdropPress={onClose}
      onBackButtonPress={onClose}
      backdropColor="#0f172a"
      backdropOpacity={0.5}
      animationIn="zoomIn"
      animationOut="fadeOut"
      animationInTiming={240}
      animationOutTiming={160}
      style={{ margin: 0, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 28 }}
      deviceHeight={screenHeight}
      statusBarTranslucent
      coverScreen
      hasBackdrop
      useNativeDriver
      hideModalContentWhileAnimating
    >
      <View style={[styles.card, { backgroundColor: c.card }]} accessibilityViewIsModal>
        <View style={[styles.ring, { backgroundColor: c.ring }]}>
          <View style={[styles.badge, { backgroundColor: c.soft }]}>
            <MaterialCommunityIcons name="book-open-page-variant-outline" size={28} color="#1d4ed8" />
          </View>
        </View>
        <Text style={[styles.title, { color: c.title }]}>{title}</Text>
        {!!content && <Text style={[styles.message, { color: c.text }]}>{content}</Text>}
        <View style={styles.buttons}>
          {leftButtonLabel && (
            <TouchableOpacity
              style={[styles.button, { backgroundColor: c.cancelBg }]}
              activeOpacity={0.7}
              onPress={() => (onLeftButtonPress ? onLeftButtonPress() : onClose())}
              accessibilityRole="button"
            >
              <Text style={[styles.buttonText, { color: c.cancelText }]} numberOfLines={1} adjustsFontSizeToFit>{leftButtonLabel}</Text>
            </TouchableOpacity>
          )}
          {rightButtonLabel && (
            <TouchableOpacity
              style={[styles.button, { backgroundColor: '#1d4ed8', boxShadow: '0px 8px 18px rgba(29, 78, 216, 0.32)' }]}
              activeOpacity={0.8}
              onPress={() => onRightButtonPress()}
              accessibilityRole="button"
            >
              <Text style={[styles.buttonText, { color: '#ffffff' }]} numberOfLines={1} adjustsFontSizeToFit>{rightButtonLabel}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '100%', maxWidth: 360, borderRadius: 28, paddingHorizontal: 22, paddingTop: 26, paddingBottom: 20, alignItems: 'center',
    boxShadow: '0px 4px 12px rgba(15, 23, 42, 0.10), 0px 28px 64px rgba(15, 23, 42, 0.30)',
  },
  ring: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  badge: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 19, lineHeight: 26, textAlign: 'center', fontFamily: 'Poppins_700Bold' },
  message: { marginTop: 6, fontSize: 14.5, lineHeight: 21, textAlign: 'center', fontFamily: 'Poppins_400Regular' },
  buttons: { flexDirection: 'row', alignSelf: 'stretch', gap: 12, marginTop: 22 },
  button: { flex: 1, height: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  buttonText: { fontSize: 15.5, fontFamily: 'Poppins_600SemiBold' },
});
