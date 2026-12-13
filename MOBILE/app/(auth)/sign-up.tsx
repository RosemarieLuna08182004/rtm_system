import React from "react"
import { SignUpForm } from "@/components"
import { useRouter } from "expo-router"
import { RoutesChannel } from "@/constants"
import AuthRedirect from "@/context/AuthRedirect"
import { AuthScreen } from "@/components/Auth/AuthKit"

export default function SignUp() {
    const router = useRouter()
    return (
        <AuthRedirect>
            <AuthScreen
                illustration="heart"
                title="Create Your"
                accent="Account"
                subtitle="Start learning Anatomy & Physiology today."
                onBack={() => (router.canGoBack() ? router.back() : router.replace(RoutesChannel.SIGN_IN))}
                footerText="Already have an account?"
                footerLink="Sign in"
                onFooterPress={() => router.replace(RoutesChannel.SIGN_IN)}
            >
                <SignUpForm />
            </AuthScreen>
        </AuthRedirect>
    )
}
