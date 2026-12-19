import React from 'react';
import * as S from '@/styles';
import { AnimatedSearchProps, SFC } from '@/types';
import { CloseIcon } from '@/constants';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export const AnimatedSearch: SFC<AnimatedSearchProps> = ({ value, onChangeText, pill, placeholder }) => {
  if (pill) {
    return (
      <S.View
        className="flex-row items-center h-[52px] rounded-full bg-white dark:bg-slate-900 border border-blue-100 dark:border-slate-700 pl-5 pr-2"
        style={{ boxShadow: '0px 6px 16px rgba(30, 58, 138, 0.08)' }}
      >
        <MaterialCommunityIcons name="magnify" size={24} color="#1d4ed8" />
        <S.TextInput
          className="flex-1 h-full ml-3 font-pregular text-[15px] text-blue-950 dark:text-slate-100"
          style={{ textAlignVertical: 'center' }}
          placeholder={placeholder ?? 'Search...'}
          accessibilityLabel={placeholder ?? 'Search'}
          returnKeyType="search"
          placeholderTextColor="#7c8db5"
          value={value}
          onChangeText={onChangeText}
        />
        {!!value && (
          <S.TouchableOpacity onPress={() => onChangeText('')} className="h-9 w-9 rounded-full items-center justify-center bg-slate-100 dark:bg-slate-800" accessibilityLabel="Clear search" hitSlop={8}>
            <MaterialCommunityIcons name="close" size={18} color="#64748b" />
          </S.TouchableOpacity>
        )}
      </S.View>
    );
  }
  return (
    <S.View className="relative w-full">
      <S.TextInput
        className="h-12 border-blue-500 border-2 px-4 pr-12 rounded-xl w-full font-pregular bg-white dark:bg-slate-900"
        style={{ textAlignVertical: 'center' }}
        placeholder="Search..."
        accessibilityLabel="Search"
        returnKeyType="search"
        placeholderTextColor="#9CA3AF"
        value={value}
        onChangeText={onChangeText}
      />
      {!!value && (
        <S.TouchableOpacity
          onPress={() => onChangeText('')}
          className="absolute right-0 top-0 bottom-0 w-12 justify-center items-center"
          accessibilityLabel="Clear search"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <S.Image source={CloseIcon} className="w-[20px] h-[20px] opacity-60" />
        </S.TouchableOpacity>
      )}
    </S.View>
  );
};
