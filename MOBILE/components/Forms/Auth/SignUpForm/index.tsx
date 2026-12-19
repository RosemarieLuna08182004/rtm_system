import React, { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useRouter } from 'expo-router';

import { singUpValidator } from '@/validators';
import { SFC, ToastType } from '@/types';
import { CountryPicker } from '@/components/FormInputs';
import { countryFlag, deviceCountry } from '@/shared/data/countries';
import { RoutesChannel } from '@/constants';
import { showMessage } from '@/shared';
import { useAuth } from '@/hooks';
import { authApi } from "@/services/api";
import { errorMessageFrom } from "@/utils/errors";
import { AuthButton, AuthError, AuthField, AuthSelectField } from '@/components/Auth/AuthKit';

// The sign-up rules plus "type your password again" (checked on the phone only).
const signUpWithConfirm = singUpValidator.shape({
  ConfirmPassword: yup.string()
    .required('Please type your password again')
    .oneOf([yup.ref('Password')], 'Passwords do not match'),
});

export const SignUpForm: SFC = ({ClassName}) => {
  const router = useRouter();
  const { setAuth } = useAuth();
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);
  const { control, handleSubmit, formState: { errors } } = useForm({
    resolver: yupResolver(signUpWithConfirm),
    // Pre-filled from the phone's region; the user can change it
    defaultValues: { Country: deviceCountry() ?? undefined },
  });

  const onSubmit = async (data: any) => {
    try {
      setIsLoading(true);
      setErrorMessage(''); // Clear previous errors
      const Email = String(data.Email ?? '').trim().toLowerCase();
      const response = await authApi.register({ Name: String(data.Name ?? '').trim(), Email, Password: data.Password, Country: data.Country });
      
      if (response.data) {
        // Auto-login after successful sign-up
        const loginResponse = await authApi.login(Email, data.Password);

        if (loginResponse.data) {
          const { user, accessToken, refreshToken } = loginResponse.data;
          
          // AuthProvider persists the session (tokens go to secure storage).
          setAuth({
            user,
            accessToken,
            roles: user?.AccountType ? [user.AccountType as any] : [],
            refreshToken
          });
          
          // AuthRedirect moves to Home once the token appears. Leave the button as it is
          // (no second navigation, no state change) while this screen is removed: doing
          // either crashed Android in 10.3.0.
          return;
        } else {
          // If auto-login fails, redirect to sign-in
          showMessage('Account created successfully! Please sign in.', ToastType.success);
          router.replace(RoutesChannel.SIGN_IN);
        }
      } else {
        const errorMsg = response.message || 'Failed to create account. Please try again.';
        setErrorMessage(errorMsg);
        showMessage(errorMsg, ToastType.error);
      }
    } catch (error: any) {
      const errorMsg = errorMessageFrom(error);
      setErrorMessage(errorMsg);
      showMessage(errorMsg, ToastType.error);
    }
    setIsLoading(false);
  };

  return (
    <View className={ClassName}>
      <Controller
        name="Name"
        control={control}
        render={({ field: { onChange, onBlur, value } }) => (
          <AuthField
            icon="account-outline"
            label="Name"
            placeholder="e.g. Juan Dela Cruz"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.Name?.message}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => emailRef.current?.focus()}
          />
        )}
      />
      <Controller
        name="Email"
        control={control}
        render={({ field: { onChange, onBlur, value } }) => (
          <AuthField
            ref={emailRef}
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
        name="Country"
        control={control}
        render={({ field: { onChange, value } }) => (
          <CountryPicker
            Value={value}
            OnChange={onChange}
            Errors={errors.Country?.message}
            RenderField={({ open, selected, errors: countryError }) => (
              <AuthSelectField
                icon="earth"
                label="Country"
                placeholder="Select your country"
                value={selected ? `${countryFlag(selected.Code)}  ${selected.Name}` : undefined}
                error={countryError}
                onPress={open}
              />
            )}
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
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => confirmRef.current?.focus()}
          />
        )}
      />
      <Controller
        name="ConfirmPassword"
        control={control}
        render={({ field: { onChange, onBlur, value } }) => (
          <AuthField
            ref={confirmRef}
            icon="lock-check-outline"
            label="Confirm Password"
            placeholder="Enter your password again"
            secure
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.ConfirmPassword?.message}
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={handleSubmit(onSubmit)}
          />
        )}
      />
      <AuthError message={errorMessage} />
      <View style={{ height: 8 }} />
      <AuthButton label="Register" loading={isLoading} loadingLabel="Creating account..." onPress={handleSubmit(onSubmit)} />
    </View>
  );
}
