"use client";

import { createContext, useContext, type ComponentProps, type ReactNode } from 'react';
import { ClerkProvider, useUser as useClerkUser, useClerk as useClerkClient } from '@clerk/nextjs';
import { useSignIn as useClerkSignIn } from '@clerk/nextjs/legacy';

// Hooks are invoked ONLY inside RealAuthBridge; unconfigured guest mode never
// instantiates ClerkProvider or calls a Clerk hook.
type UserState = ReturnType<typeof useClerkUser>;
type SignInState = ReturnType<typeof useClerkSignIn>;
type ClerkState = Pick<ReturnType<typeof useClerkClient>, 'openSignIn' | 'signOut'>;
type AuthContextValue = {
    configured: boolean;
    user: UserState;
    signIn: SignInState;
    clerk: Partial<ClerkState>;
};
const guest: AuthContextValue = {
    configured: false,
    user: { isLoaded: true, isSignedIn: false, user: null },
    signIn: { isLoaded: false, signIn: undefined, setActive: undefined } as SignInState,
    clerk: {},
};
const AuthContext = createContext<AuthContextValue>(guest);
function RealAuthBridge({children}: {children: ReactNode}) {
    const user = useClerkUser();
    const signIn = useClerkSignIn();
    const clerk = useClerkClient();
    return <AuthContext.Provider value={{configured:true,user,signIn,clerk}}>{children}</AuthContext.Provider>;
}
type ProviderProps = Omit<ComponentProps<typeof ClerkProvider>, 'publishableKey'> & {publishableKey?: string, children: ReactNode};
export function OptionalAuthProvider({publishableKey, children, ...props}: ProviderProps) {
    if (!publishableKey) return <AuthContext.Provider value={guest}>{children}</AuthContext.Provider>;
    return <ClerkProvider publishableKey={publishableKey} {...props}><RealAuthBridge>{children}</RealAuthBridge></ClerkProvider>;
}
export function useUser() { return useContext(AuthContext).user; }
export function useSignIn() { return useContext(AuthContext).signIn; }
export function useClerk() { return useContext(AuthContext).clerk; }
export function useAuthConfigured() { return useContext(AuthContext).configured; }
