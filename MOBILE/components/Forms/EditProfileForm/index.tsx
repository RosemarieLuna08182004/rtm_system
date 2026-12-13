import { showDialog } from '@/components/Dialog';
import React, { useState } from 'react'
import { useAuth } from "@/hooks"
import * as S from '@/styles'
import { Error, ErrorTitle,} from "@/shared"
import { imageInitial } from "@/types"
import { RoutesChannel } from "@/constants"
import { Controller, useForm } from "react-hook-form"
import { yupResolver } from "@hookform/resolvers/yup"
import { editProfileValidator } from "@/validators"
import { useRouter } from "expo-router"
import { CustomInput } from '../../FormInputs/CustomInput'
import { TouchableButton } from '../../FormInputs/TouchableButton'
import { CountryPicker } from '../../FormInputs/CountryPicker'
import { ActivityIndicator } from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { userApi } from "@/services/api"
import { errorMessageFrom } from '@/utils/errors'

export const EditProfileForm = ({ClassName}) => {
  const {auth,setAuth} = useAuth();
	const router = useRouter();
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [photoBusy, setPhotoBusy] = useState(false);
	const { control, handleSubmit, formState: { errors } } = useForm({
    resolver: yupResolver(editProfileValidator),
		defaultValues: {
      Name: auth?.user?.Name || '',
      Email: auth?.user?.Email || '',
      Country: auth?.user?.Country || undefined,
    }
  });
	const imageSource = auth?.user?.ProfilePhoto 
	? { uri: auth?.user?.ProfilePhoto } 
	: { uri: imageInitial.avatarUrl };

	const setPhoto = (url: string | null) =>
		setAuth((prevAuth) => ({ ...prevAuth, user: { ...prevAuth?.user, ProfilePhoto: url } }))

	// Pick a picture from the phone, crop it square, upload it.
	const choosePhoto = async () => {
		if (photoBusy || !auth?.user?.Id) return
		// Loaded on demand: an app build without the picker still opens this screen.
		let ImagePicker: typeof import('expo-image-picker')
		try {
			ImagePicker = require('expo-image-picker')
		} catch {
			showDialog({ title: 'Not available yet', message: 'Please update the app to choose a profile photo.', tone: 'warning', icon: 'cellphone-arrow-down', confirmText: 'OK' })
			return
		}
		const result = await ImagePicker.launchImageLibraryAsync({
			mediaTypes: ['images'],
			allowsEditing: true,
			aspect: [1, 1],
			quality: 0.6,
		})
		if (result.canceled || !result.assets?.[0]) return
		const asset = result.assets[0]
		const type = asset.mimeType || 'image/jpeg'
		const ext = type.split('/')[1] || 'jpg'
		setPhotoBusy(true)
		try {
			const url = await userApi.uploadPhoto(auth.user.Id, { uri: asset.uri, name: asset.fileName || `profile.${ext}`, type })
			setPhoto(url)
		} catch (error) {
			showDialog({ title: 'Photo not saved', message: errorMessageFrom(error), tone: 'danger', confirmText: 'OK' })
		} finally {
			setPhotoBusy(false)
		}
	}

	const removePhoto = () => {
		if (photoBusy || !auth?.user?.Id) return
		showDialog({
			title: 'Remove photo?',
			message: 'Your profile will show the default picture.',
			tone: 'danger',
			icon: 'image-remove',
			cancelText: 'Cancel',
			confirmText: 'Remove',
			onConfirm: async () => {
				setPhotoBusy(true)
				try {
					await userApi.removePhoto(auth.user.Id)
					setPhoto(null)
				} catch (error) {
					showDialog({ title: 'Photo not removed', message: errorMessageFrom(error), tone: 'danger', confirmText: 'OK' })
				} finally {
					setPhotoBusy(false)
				}
			},
		})
	}

	const onSubmit = async (data:any) => {
		setIsSubmitting(true);
		try{
			const response = await userApi.update(auth?.user?.Id, {
				Name: String(data.Name ?? '').trim(),
				Email: String(data.Email ?? '').trim().toLowerCase(),
				Country: data.Country
			})
			if(response.data){
				setAuth((prevAuth) => ({ 
					...prevAuth, 
					user: { ...prevAuth?.user, Name: String(data.Name ?? '').trim(), Email: String(data.Email ?? '').trim().toLowerCase(), Country: data.Country }
				}))
			}
			router.push(RoutesChannel.PROFILE)
		} catch(error){
			showDialog({ title: ErrorTitle.m0002, message: Error.m0001, tone: 'danger', confirmText: 'OK' })
		} finally {
			setIsSubmitting(false);
		}
	}
  return (
    <S.View className={ClassName}>
      <S.View className={'items-center p-3'}>
			{/* Profile picture: tap to upload one from the phone */}
			<S.View className="mb-6 items-center">
				<S.TouchableOpacity onPress={choosePhoto} disabled={photoBusy} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Upload profile photo">
					<S.Image source={imageSource} className={'w-28 h-28 rounded-full border-4 border-white'} />
					<S.View className="absolute bottom-0 right-0 h-9 w-9 rounded-full items-center justify-center bg-blue-700 border-2 border-white">
						{photoBusy ? <ActivityIndicator size="small" color="#ffffff" /> : <MaterialCommunityIcons name="camera" size={18} color="#ffffff" />}
					</S.View>
				</S.TouchableOpacity>
				<S.View className="flex-row items-center mt-4" style={{ gap: 10 }}>
					<S.TouchableOpacity
						onPress={choosePhoto}
						disabled={photoBusy}
						activeOpacity={0.85}
						className={`flex-row items-center rounded-full px-5 py-2.5 ${photoBusy ? 'bg-slate-400' : 'bg-blue-700'}`}
						style={{ shadowColor: '#1d4ed8', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 }}
						accessibilityRole="button"
					>
						<MaterialCommunityIcons name="image-plus" size={18} color="#ffffff" />
						<S.Text className="ml-2 text-sm font-pbold text-white">{photoBusy ? 'Uploading…' : auth?.user?.ProfilePhoto ? 'Change photo' : 'Upload photo'}</S.Text>
					</S.TouchableOpacity>
					{!!auth?.user?.ProfilePhoto && (
						<S.TouchableOpacity onPress={removePhoto} disabled={photoBusy} activeOpacity={0.85} className="flex-row items-center rounded-full px-4 py-2.5 border border-red-200 bg-white dark:bg-slate-900" accessibilityRole="button">
							<MaterialCommunityIcons name="trash-can-outline" size={18} color="#dc2626" />
							<S.Text className="ml-1.5 text-sm font-psemibold text-red-600">Remove</S.Text>
						</S.TouchableOpacity>
					)}
				</S.View>
			</S.View>
				<Controller
					name="Name"
					control={control}
					render={({ field: { onChange, onBlur, value } }) => (
						<CustomInput
							ClassName="mb-3"
							Text={'Name'} 
							Value={value}
							OnChange={onChange} 
							OnBlur={onBlur} 
							Errors={errors.Name?.message}
						/>
					)}
				/>
				<Controller
					name="Email"
					control={control}
					render={({ field: { onChange, onBlur, value } }) => (
						<CustomInput 
							ClassName="mb-3"
							Text={'Email'} 
							Value={value}
							OnChange={onChange} 
							OnBlur={onBlur} 
							Errors={errors.Email?.message}
							KeyboardType="email-address"
							AutoCapitalize="none"
							AutoCorrect={false}
							AutoComplete="email"
							TextContentType="emailAddress"
						/>
					)}
				/>
				<Controller
					name="Country"
					control={control}
					render={({ field: { onChange, value } }) => (
						<CountryPicker
							ClassName="mb-3 w-full"
							Text={'Country'}
							Value={value}
							OnChange={onChange}
							Errors={errors.Country?.message}
						/>
					)}
				/>
				<TouchableButton 
					ClassName="mt-5 mb-2" 
					OnPress={handleSubmit(onSubmit)} 
					Text={isSubmitting ? 'Saving...' : 'Save Edit'} 
					BgStyle={isSubmitting ? 'bg-gray-400 mt-5' : 'bg-blue-700 mt-5'} 
					TextStyle='text-white font-pbold'
					Disabled={isSubmitting}
				/>
			</S.View>
    </S.View>
  )
}