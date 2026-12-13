import React from "react"
import { SingInForm } from "@/components"
import { RoutesChannel } from "@/constants"
import { useRouter } from "expo-router"
import AuthRedirect from "@/context/AuthRedirect"
import { AuthScreen } from "@/components/Auth/AuthKit"

export default function SignIn() {
    const router = useRouter()
    return (
        <AuthRedirect>
            <AuthScreen
                illustration="anatomy"
                pushDown={68}
                title="Welcome"
                accent="Back"
                subtitle="Continue your journey in Anatomy & Physiology terminology."
                footerText="Don't have an account?"
                footerLink="Sign up"
                onFooterPress={() => router.push(RoutesChannel.SIGN_UP)}
            >
                <SingInForm />
            </AuthScreen>
        </AuthRedirect>
    )
}
