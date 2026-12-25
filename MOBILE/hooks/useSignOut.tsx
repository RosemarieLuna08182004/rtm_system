import { useCallback, useState } from "react";
import { useAuth } from "./useAuth";
import { clearSecureAuth, removeItem } from '@/utils';
import { authInitial } from "@/shared";
import { clearOffline } from "@/utils/offlineCache";

export const useSignOut = () => {
    const { setAuth } = useAuth();
    const [loading, setLoading] = useState<boolean>(false);

    // Clears tokens (secure storage), saved profile data and in-memory session.
    // BookmarkProvider resets itself when the session ends; RequireAuth handles navigation.
    const signOut = useCallback(async () => {
        setLoading(true);
        try {
            await clearSecureAuth();
            await Promise.all(["auth", "token", "user"].map((key) => removeItem(key)));
            // Left behind by versions up to 10.3.2, which had a home-screen widget.
            await Promise.all(["widget.snapshot.v1", "widget.shuffle.v1"].map((key) => removeItem(key)));
            // Saved offline copies belong to this account.
            await clearOffline();
        } catch (error: any) {
            console.error('Sign out error:', error);
        } finally {
            setAuth(authInitial);
            setLoading(false);
        }
    }, [setAuth]);

    return { signOut, loading };
};
