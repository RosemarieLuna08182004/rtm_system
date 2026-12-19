import { HeaderProps, SFC } from "@/types";
import React from "react";
import { RLogoWhiteIcon } from "@/constants/icons";
import { StyleSheet, TouchableOpacity } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as S from '@/styles'
import { useRouter } from "expo-router";

// Blue tab header: R logo | screen title, and the "About the Author" pill.
export const Header: SFC<HeaderProps> = ({ ClassName, tintColor, title, subtitle, artIcon }) => {
	const router = useRouter();
	const tall = !!subtitle;

	return (
		<S.View className={`${tall ? '' : 'bg-blue-700'} ${ClassName ?? ''}`}>
			<S.LinearGradient
				colors={tall ? ['#0b1f6b', '#1d4ed8', '#3b82f6'] : ['#1d4ed8', '#1d4ed8', '#2563eb']}
				start={{ x: 0, y: 0 }}
				end={{ x: 1, y: 1 }}
				style={tall
					? { paddingTop: 14, paddingBottom: 46, paddingHorizontal: 18, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' }
					: { paddingVertical: 12, paddingHorizontal: 18 }}
			>
				{artIcon && (
					<S.View pointerEvents="none" style={{ position: 'absolute', right: 120, top: -30, opacity: 0.12 }}>
						<MaterialCommunityIcons name={artIcon as any} size={170} color="#ffffff" />
					</S.View>
				)}
				<S.View className="flex-row items-center min-h-14">
					<S.View className="flex-1 flex-row items-center">
						<S.Image source={RLogoWhiteIcon} className="w-[44px] h-[44px]" resizeMode="contain" tintColor={tintColor ?? ""} />
						{title && (
							<>
								<S.View className="h-8 w-px bg-white/50 mx-4" />
								<S.View className="flex-shrink">
									<S.Text
										className="text-white text-2xl font-pbold"
										style={styles.titleText}
										numberOfLines={1}
										accessibilityRole="header"
									>
										{title}
									</S.Text>
									{subtitle && <S.Text className="text-blue-100 text-xs font-pregular" numberOfLines={1}>{subtitle}</S.Text>}
								</S.View>
							</>
						)}
					</S.View>

					<TouchableOpacity
						onPress={() => router.push('/?showOnboarding=true')}
						accessibilityRole="button"
						accessibilityLabel="About the Author"
						className="flex-row items-center bg-white/20 px-4 py-2.5 rounded-full border border-white/30 ml-2"
					>
						<MaterialCommunityIcons name="account" size={18} color="#ffffff" />
						<S.Text className="text-white text-xs font-psemibold ml-1.5">About the Author</S.Text>
					</TouchableOpacity>
				</S.View>
			</S.LinearGradient>
		</S.View>
	)
}

const styles = StyleSheet.create({
	titleText: {
		textShadowColor: 'rgba(0, 0, 0, 0.2)',
		textShadowOffset: { width: 0, height: 1 },
		textShadowRadius: 2,
	},
});
