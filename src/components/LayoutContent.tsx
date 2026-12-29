"use client";

import AppearanceSync from "@/components/AppearanceSync";
import { PointerMicroInteractions } from "@/components/MicroInteractions";

import { Suspense, useEffect, useState, useRef } from "react";
import DesktopSidebar from "@/components/DesktopSidebar";
import Header from "@/components/Header";
import MobileNav from "@/components/MobileNav";
import MobileModals from "@/components/MobileModals";
import ErrorBoundary from "@/components/ErrorBoundary";
import { usePathname } from "next/navigation";
import { useMobileUI } from "@/context/MobileUIContext";
import Footer from "@/components/Footer";
import { AnimatePresence, MotionConfig } from "framer-motion";
import RandomizerFloatingTrigger from "@/components/RandomizerFloatingTrigger";
import dynamic from "next/dynamic";
import ProfileGate from "@/components/ProfileGate";
import { useUserStore, Profile, getAvatarUrl, isDefaultAvatar, defaultProfiles } from "@/store/userStore";
import OpeningAnimation from "@/components/OpeningAnimation";
import { useUser } from "@/context/OptionalAuth";



const RandomizerModal = dynamic(() => import("@/components/RandomizerModal"), { ssr: false });
const CommandPalette = dynamic(() => import("@/components/CommandPalette"), { ssr: false });
const LoginModal = dynamic(() => import("@/components/LoginModal"), { ssr: false });
const ProfileEditModal = dynamic(() => import("@/components/ProfileEditModal"), { ssr: false });
const SettingsModal = dynamic(() => import("@/components/SettingsModal"), { ssr: false });

export default function LayoutContent({ children }: { children: React.ReactNode }) {
  const { activeProfileId, setActiveProfile, profileOwner } = useUserStore();
  const [mounted, setMounted] = useState(false);
  const [hasHydrated, setHasHydrated] = useState(false);
  const { user, isLoaded } = useUser();
  // Keep local secondary profiles partitioned by verified Clerk subject. Legacy
  // unscoped profiles are never uploaded or assigned to a newly signed-in account.
  const scopedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isLoaded || !hasHydrated) return;
    const subject = user?.id || 'guest';
    if (scopedRef.current === subject && profileOwner === subject) return;
    const previous = useUserStore.getState();
    if (previous.profileOwner && previous.profileOwner !== subject) {
      try { localStorage.setItem('toonplayer_scoped_profiles_' + previous.profileOwner, JSON.stringify(previous.profiles)); } catch {}
    }
    const primary = user ? `profile-${subject}` : 'profile-guest';
    const valid = (p: Profile) => typeof p?.id === 'string' && (p.id === primary || p.id.startsWith(`profile-${subject}:local:`));
    let selected: Profile[] = [];
    try {
      const stored = JSON.parse(localStorage.getItem('toonplayer_scoped_profiles_' + subject) || '[]');
      if (Array.isArray(stored)) selected = stored.filter(valid);
    } catch {}
    // Restore only profiles already scoped to this exact subject. Never restore arbitrary
    // Clerk unsafeMetadata profile IDs from older releases that merged browser-local data.
    for (const profile of previous.profiles.filter(valid)) if (!selected.some(p => p.id === profile.id)) selected.push(profile);
    if (!selected.some(p => p.id === primary)) {
      const name = user?.firstName || user?.username || 'Main';
      const avatar = user?.imageUrl && !isDefaultAvatar(user.imageUrl) ? user.imageUrl : getAvatarUrl(name, 'red');
      selected.unshift(user ? { id: primary, name, avatar, type: 'adult', isKids: false, theme: 'red' } : defaultProfiles.find(p => p.id === primary)!);
    }
    if (!user) for (const profile of defaultProfiles) if (!selected.some(p => p.id === profile.id)) selected.push(profile);
    scopedRef.current = subject;
    useUserStore.setState({ profiles: selected, profileOwner: subject });
    const active = selected.find(p => p.id === previous.activeProfileId)?.id || primary;
    setActiveProfile(active);
  }, [isLoaded, user, hasHydrated, profileOwner, setActiveProfile]);

  useEffect(() => {
    setMounted(true);
    const hydrated = useUserStore.persist.hasHydrated();
    setHasHydrated(hydrated);

    // Sync active profile synchronously inside useEffect during mounting
    if (typeof window !== "undefined") {
      let activeId = useUserStore.getState().activeProfileId;
      if (!activeId) {
        try {
          const storeData = window.localStorage.getItem("toonplayer-unified-store");
          if (storeData) {
            const parsed = JSON.parse(storeData);
            if (parsed && parsed.state && parsed.state.activeProfileId) {
              activeId = parsed.state.activeProfileId;
            }
          }
        } catch (e) {}

        if (!activeId) {
          const match = document.cookie.match(/(^|;)\s*toonplayer_active_profile_id\s*=\s*([^;]+)/);
          if (match) {
            activeId = match[2];
          }
        }
      }

      if (activeId) {
        setActiveProfile(activeId);
      } else {
        // Auto-assign guest profile to guarantee seamless public visitor access
        setActiveProfile('profile-guest');
      }
    }
    
    const unsubHydrate = useUserStore.persist.onHydrate(() => setHasHydrated(false));
    const unsubFinishHydration = useUserStore.persist.onFinishHydration(() => {
      setHasHydrated(true);
      // Active profile remains persistent across refreshes/tab close. No sessionStorage check.
    });
    return () => {
      unsubHydrate();
      unsubFinishHydration();
    };
  }, [setActiveProfile]);

  const { showProfileSettings, setShowProfileSettings } = useMobileUI();
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0 });
    }
  }, [pathname]);

  const isWatchPage = pathname?.startsWith('/watch');
  const isHomePage = pathname === '/';
  
  const [deviceMode, setDeviceMode] = useState<"mobile" | "pc" | "tv">("pc");
  const [isRandomizerOpen, setIsRandomizerOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    const detectDevice = () => {
      if (typeof window !== "undefined") {
        const ua = navigator.userAgent;
        const width = window.innerWidth;
        const isTVUA = /SmartTV|GoogleTV|AppleTV|Roku|CastTV|Tizen|Web0S|NetCast|Opera TV|Viera|Bravia|PlayStation|Xbox/i.test(ua);
        if (isTVUA || width >= 2500) {
          setDeviceMode("tv");
        } else if (width < 1024) {
          setDeviceMode("mobile");
        } else {
          setDeviceMode("pc");
        }
      }
    };
    detectDevice();
    window.addEventListener("resize", detectDevice);
    return () => window.removeEventListener("resize", detectDevice);
  }, []);

  // Keyboard listeners for Surprise Me and Command Palette + Custom Modal Event Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target && (
          target.tagName === "INPUT" || 
          target.tagName === "TEXTAREA" || 
          target.isContentEditable ||
          target.closest("input, textarea, [contenteditable]")
        )
      ) {
        return;
      }
      // If any modal is already open, ignore shortcut keys
      if (isRandomizerOpen || isCommandPaletteOpen || isLoginOpen || isProfileOpen || isSettingsOpen) {
        return;
      }
      if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        setIsRandomizerOpen(true);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen(true);
      }
    };

    const closeAllModals = () => {
      setIsRandomizerOpen(false);
      setIsCommandPaletteOpen(false);
      setIsLoginOpen(false);
      setIsProfileOpen(false);
      setIsSettingsOpen(false);
    };

    const handleEvent = () => {
      closeAllModals();
      setIsRandomizerOpen(true);
    };
    const handlePaletteEvent = () => {
      closeAllModals();
      setIsCommandPaletteOpen(true);
    };
    const handleLoginEvent = () => {
      closeAllModals();
      setIsLoginOpen(true);
    };
    const handleProfileEvent = () => {
      closeAllModals();
      setIsProfileOpen(true);
    };
    const handleSettingsEvent = () => {
      closeAllModals();
      setIsSettingsOpen(true);
    };
    const handleProfileGateEvent = () => {
      closeAllModals();
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem("toonplayer-explicit-switch", "true");
      }
      setActiveProfile(null);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("openRandomizer", handleEvent);
    window.addEventListener("openCommandPalette", handlePaletteEvent);
    window.addEventListener("openLoginModal", handleLoginEvent);
    window.addEventListener("openProfileModal", handleProfileEvent);
    window.addEventListener("openSettingsModal", handleSettingsEvent);
    window.addEventListener("openProfileGate", handleProfileGateEvent);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("openRandomizer", handleEvent);
      window.removeEventListener("openCommandPalette", handlePaletteEvent);
      window.removeEventListener("openLoginModal", handleLoginEvent);
      window.removeEventListener("openProfileModal", handleProfileEvent);
      window.removeEventListener("openSettingsModal", handleSettingsEvent);
      window.removeEventListener("openProfileGate", handleProfileGateEvent);
    };
  }, [isRandomizerOpen, isCommandPaletteOpen, isLoginOpen, isProfileOpen, isSettingsOpen, setActiveProfile]);


  
  const [isSidebarPinned, setIsSidebarPinned] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem("toonplayer_sidebar_pinned") === "true") {
        setIsSidebarPinned(true);
      }
    } catch {}
    const onPin = (e: any) => setIsSidebarPinned(Boolean(e.detail));
    window.addEventListener("sidebarPinnedChange", onPin);
    return () => window.removeEventListener("sidebarPinnedChange", onPin);
  }, []);

  const showSidebar = !isWatchPage;
  // Only activate profile gate if explicitly triggered by the user, never intercepting public guest visitors or watch pages
  const isExplicitSwitch = typeof window !== "undefined" && window.sessionStorage.getItem("toonplayer-explicit-switch") === "true";
  const isProfileGateActive = mounted && hasHydrated && !activeProfileId && isExplicitSwitch && !isWatchPage;

  const contentPlClass = showSidebar 
    ? (isSidebarPinned ? "pl-0 md:pl-[260px]" : "pl-0 md:pl-[72px]")
    : "pl-0";

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-dvh bg-bg-main text-[var(--text-main)] w-full m-0 p-0 relative max-w-full overflow-x-hidden">
      <AppearanceSync />
      <PointerMicroInteractions route={pathname || "/"} />
      <OpeningAnimation />
      {showSidebar && (
        <Suspense fallback={<aside className="fixed left-0 top-0 bottom-0 w-[72px] hidden md:block bg-[#0c0d12]/95 border-r border-white/[0.06]" />}>
          <DesktopSidebar />
        </Suspense>
      )}
      
      <Suspense fallback={<div className="h-14 md:h-16 w-full skeleton-shine animate-pulse" />}>
        <Header />
      </Suspense>

      {/* Content area: adaptive padding based on sidebar visibility */}
      <div className={`flex flex-col min-h-dvh relative max-w-full overflow-x-hidden ${contentPlClass} transition-[padding,opacity] duration-[250ms] ease-apple ${isWatchPage ? 'theme-dark watch-page' : ''} ${
        isProfileGateActive ? 'select-none pointer-events-none opacity-0 invisible' : 'opacity-100'
      }`}>

        {/* pt-[60px] = mobile header height, pt-[64px] = desktop header height */}
        <main className={`flex-1 flex flex-col min-w-0 relative ${
          (isWatchPage || isHomePage) ? '' : 'pt-[72px]'
        } isolate bg-[var(--bg-main)]`}>
          {/* Subtle global ambient glow */}
          <div className="absolute bottom-0 left-0 right-0 h-[20vh] bg-gradient-to-t from-accent/[0.04] to-transparent pointer-events-none z-0" />
          <ErrorBoundary resetKey={pathname ?? undefined}>
            <Suspense fallback={
              <div className="flex items-center justify-center min-h-[50vh]">
                <div className="flex flex-col items-center gap-4">
                  <div className="w-8 h-8 border-2 border-accent-warm border-t-transparent rounded-full animate-spin" />
                  <p className="text-[var(--text-muted)] text-xs uppercase tracking-widest font-bold animate-pulse">Loading</p>
                </div>
              </div>
            }>
                {children}
            </Suspense>
          </ErrorBoundary>
        </main>
        <Suspense fallback={null}>
          <MobileNav />
        </Suspense>
        <Footer />
      </div>
      <MobileModals />
      <RandomizerFloatingTrigger />
      <AnimatePresence mode="wait">
        {isRandomizerOpen && (
          <RandomizerModal 
            key="randomizer-modal"
            onClose={() => setIsRandomizerOpen(false)} 
          />
        )}
      </AnimatePresence>
      <CommandPalette 
        isOpen={isCommandPaletteOpen} 
        onClose={() => setIsCommandPaletteOpen(false)} 
      />
      
      {/* Profile Gate overlay (only once mounted and actively needed) */}
      {isProfileGateActive && <ProfileGate />}

      {/* Global Portal Modals */}
      <LoginModal isOpen={isLoginOpen} onClose={() => setIsLoginOpen(false)} />
      <ProfileEditModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />

    </div>
    </MotionConfig>
  );
}
