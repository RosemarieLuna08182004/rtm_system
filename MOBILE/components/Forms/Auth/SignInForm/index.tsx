import React, { useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { signInValidator } from '@/validators';
import { SFC } from '@/types';
import { useRouter } from "expo-router";
import { RoutesChannel } from '@/constants';
import { useAuth } from '@/hooks';
import { authApi } from "@/services/api";
import { errorMessageFrom } from "@/utils/errors";
import { AUTH, AuthButton, AuthCheckbox, AuthError, AuthField } from '@/components/Auth/AuthKit';

export const SingInForm: SFC = ({ClassName}) => {
  const router = useRouter()
  const { setAuth, persist, setPersist } = useAuth()
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const passwordRef = useRef<TextInput>(null)
  const { control, handleSubmit, formState: { errors } } = useForm({resolver: yupResolver(signInValidator)});
  // On success this screen is left exactly once (AuthRedirect moves to Home when the token
  // appears) and the button stays on "Signing in..." until the screen is gone. Changing the
  // button, or switching to Home twice, while the screen was being removed crashed Android
  // in 10.3.0 ("View already has a parent ... LinearGradientView").
  const onSubmit = async (data: any) => {
    try {
      setIsLoading(true)
      setErrorMessage('')
      const response = await authApi.login(String(data.Email ?? '').trim().toLowerCase(), data.Password)
      if (response.data) {
        const { user, accessToken, refreshToken } = response.data;
        setAuth({ user, accessToken, roles: user?.AccountType ? [user.AccountType as any] : [], refreshToken });
        return;
      }
      setErrorMessage(response.message)
    } catch (error: any) {
      setErrorMessage(errorMessageFrom(error));
    }
    setIsLoading(false)
  };

  return (
    <View className={ClassName}>
      <AuthError message={errorMessage} />
      <Controller
        name="Email"
        control={control}
        render={({ field: { onChange, onBlur, value } }) => (
          <AuthField
            icon="email-outline"
            label="Email"
            placeholder="e.g. juan.delacruz@gmail.com"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.Email?.message}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
        )}
      />
      <Controller
        name="Password"
        control={control}
        render={({ field: { onChange, onBlur, value } }) => (
          <AuthField
            ref={passwordRef}
            icon="lock-outline"
            label="Password"
            placeholder="Enter your password"
            secure
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.Password?.message}
            autoCapitalize="none"
            autoComplete="password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={handleSubmit(onSubmit)}
          />
        )}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2, marginBottom: 22 }}>
        {/* Off: this sign-in is not saved on the phone, so the app asks again next time it opens. */}
        <AuthCheckbox checked={persist} onChange={setPersist} label="Remember me" />
        <Text
          onPress={() => router.push(RoutesChannel.FORGOT_PASSWORD)}
          accessibilityRole="link"
          style={{ color: AUTH.blue, fontSize: 14, fontFamily: 'Poppins_500Medium' }}
          suppressHighlighting
        >
          Forgot password?
        </Text>
      </View>
      <AuthButton label="Sign In" loading={isLoading} loadingLabel="Signing in..." onPress={handleSubmit(onSubmit)} />
    </View>
  );
}
