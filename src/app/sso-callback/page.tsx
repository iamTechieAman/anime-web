"use client";
import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";

import { useAuthConfigured } from "@/context/OptionalAuth";
import Link from "next/link";

export default function SSOCallback() {
  const configured = useAuthConfigured();
  if (!configured) return <main className="min-h-dvh flex flex-col items-center justify-center gap-4"><p>Authentication is not configured.</p><Link href="/" className="underline">Continue as guest</Link></main>;
  return (
    <div className="min-h-dvh flex items-center justify-center bg-[#09090B]">
      <div className="flex flex-col items-center gap-4">
        <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        <p className="text-[var(--text-muted)] text-xs uppercase tracking-widest font-bold animate-pulse">
          Authenticating...
        </p>
      </div>
      <AuthenticateWithRedirectCallback />
    </div>
  );
}
