import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as S from '@/styles';
import { MAX_HOME_PICKS, useHomePicks } from '@/context/HomePicks';
import { showMessage } from '@/shared';
import { ToastType } from '@/types';
import { tapFeedback } from '@/utils/haptics';
import type { IllustratedTerm } from '@/services/api';

// Pins an illustration to the Home screen (or unpins it).
// "compact" is the round icon used on the Illustrations grid; otherwise a labelled pill.
export const PinToHomeButton: React.FC<{ item: IllustratedTerm; compact?: boolean }> = ({ item, compact }) => {
  const { isPicked, toggle } = useHomePicks();
  const pinned = isPicked(item.TermId);

  const onPress = () => {
    const result = toggle(item);
    if (result === 'full') {
      showMessage(`You can pin up to ${MAX_HOME_PICKS} illustrations. Unpin one first.`, ToastType.info);
      return;
    }
    tapFeedback();
    showMessage(result === 'added' ? `${item.Term} will show on Home` : `${item.Term} removed from Home`, ToastType.success);
  };

  const label = pinned ? `Unpin ${item.Term} from Home` : `Pin ${item.Term} to Home`;
  if (compact) {
    return (
      <S.TouchableOpacity
        onPress={onPress}
        hitSlop={8}
        className={`h-9 w-9 rounded-full items-center justify-center ${pinned ? 'bg-blue-700' : 'bg-blue-50 dark:bg-slate-800'}`}
        accessibilityRole="button"
        accessibilityState={{ selected: pinned }}
        accessibilityLabel={label}
      >
        <MaterialCommunityIcons name={pinned ? 'pin' : 'pin-outline'} size={18} color={pinned ? '#ffffff' : '#1d4ed8'} />
      </S.TouchableOpacity>
    );
  }
  return (
    <S.TouchableOpacity
      onPress={onPress}
      className={`self-center flex-row items-center rounded-full px-4 py-2.5 mt-3 ${pinned ? 'bg-blue-700' : 'bg-white dark:bg-slate-900 border border-blue-200 dark:border-slate-700'}`}
      accessibilityRole="button"
      accessibilityState={{ selected: pinned }}
      accessibilityLabel={label}
    >
      <MaterialCommunityIcons name={pinned ? 'pin' : 'pin-outline'} size={18} color={pinned ? '#ffffff' : '#1d4ed8'} />
      <S.Text className={`ml-1.5 text-sm font-psemibold ${pinned ? 'text-white' : 'text-blue-700 dark:text-blue-300'}`}>
        {pinned ? 'Pinned to Home' : 'Pin to Home'}
      </S.Text>
    </S.TouchableOpacity>
  );
};
