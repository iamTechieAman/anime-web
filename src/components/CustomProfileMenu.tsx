"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { User, Bookmark, Clock, LogOut, Settings } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useUser, useClerk, useAuthConfigured } from "@/context/OptionalAuth";
import { useRouter } from "next/navigation";
import { useMobileUI } from "@/context/MobileUIContext";
import UserAvatar from "./UserAvatar";
import { useUserStore } from "@/store/userStore";

import toast from "react-hot-toast";

interface CustomProfileMenuProps {
  buttonClassName?: string;
}

export default function CustomProfileMenu({ buttonClassName = "" }: CustomProfileMenuProps) {
  const { user } = useUser();
  const { signOut, openSignIn } = useClerk();
  const authConfigured = useAuthConfigured();
  const router = useRouter();
  const { setShowProfileSettings } = useMobileUI();

  const { profiles, activeProfileId } = useUserStore();
  const activeProfile = profiles.find(p => p.id === activeProfileId) || profiles.find(p => p.id === 'profile-guest') || profiles[0];

  const [isOpen, setIsOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const initials = (activeProfile?.name?.[0] || user?.firstName?.[0] || "G").toUpperCase();

  const showFullMenu = !!activeProfile;

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (_) {}
    try {
      if (typeof signOut === 'function') {
        if (signOut) await signOut();
      }
    } catch (e) {
      console.warn('[ProfileMenu] Clerk signOut error:', e);
    }
    useUserStore.getState().setActiveProfile('profile-guest');
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem("toonplayer-session-active");
      window.sessionStorage.removeItem("toonplayer_active_profile_id");
      window.sessionStorage.setItem("toonplayer-explicit-switch", "true");
      document.cookie = "toonplayer_active_profile_id=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
      window.dispatchEvent(new Event("userLogout"));
    }
    router.push("/", { scroll: false });
  };

  const handleSignIn = () => {
    setIsOpen(false);
    if (!authConfigured) {
      toast("Account login is currently unavailable in this environment. You can continue browsing as a guest.", {
        icon: "ℹ️",
        duration: 5000,
        style: { background: "#1c1c24", color: "#fff", border: "1px solid rgba(255,255,255,0.1)" }
      });
      return;
    }
    try {
      if (openSignIn) {
        openSignIn({
          fallbackRedirectUrl: window.location.pathname || "/",
          signUpFallbackRedirectUrl: window.location.pathname || "/",
        });
      } else {
        router.push("/login", { scroll: false });
      }
    } catch {
      router.push("/login", { scroll: false });
    }
  };

  const menuItems = showFullMenu ? [
    { label: "Watchlist", icon: Bookmark, href: "/watchlist", color: "text-pink-400" },
    { label: "Watch History", icon: Clock, href: "/history", color: "text-accent" },
    { label: "Profile Settings", icon: Settings, action: () => window.dispatchEvent(new Event("openSettingsModal")), color: "text-blue-400" },
    { label: "Switch Profile", icon: User, action: () => window.dispatchEvent(new Event("openProfileGate")), color: "text-purple-400" },
    user 
      ? { label: "Sign Out", icon: LogOut, action: handleSignOut, color: "text-red-400" }
      : { label: "Login / Sign In", icon: LogOut, action: handleSignIn, color: "text-green-400" },
  ] : [
    { label: "Switch Profile", icon: User, action: () => window.dispatchEvent(new Event("openProfileGate")), color: "text-purple-400" },
    { label: "Login / Sign In", icon: LogOut, action: handleSignIn, color: "text-green-400" },
  ];

  const updateMenuPosition = useCallback(() => {
    if (isOpen && buttonRef.current && menuRef.current) {
      const buttonRect = buttonRef.current.getBoundingClientRect();
      const menuRect = menuRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const viewportWidth = window.innerWidth;

      const spaceBelow = viewportHeight - buttonRect.bottom;
      const spaceAbove = buttonRect.top;
      
      let top = buttonRect.bottom + 8;
      let isFlipped = false;

      // Auto-flip if not enough space below but enough space above
      if (spaceBelow < menuRect.height + 20 && spaceAbove > menuRect.height + 20) {
        top = buttonRect.top - menuRect.height - 8;
        isFlipped = true;
      }

      // Constrain to viewport bounds to prevent clipping
      if (top + menuRect.height > viewportHeight && !isFlipped) {
        top = viewportHeight - menuRect.height - 16;
      }

      // Align right
      let right = viewportWidth - buttonRect.right;
      if (right < 16) right = 16;

      const maxWidth = viewportWidth < 768 ? viewportWidth * 0.9 : 320;
      if (right + maxWidth > viewportWidth) {
          right = viewportWidth - maxWidth - 16;
      }

      setMenuStyle({
        position: 'fixed',
        top: `${top}px`,
        right: `${right}px`,
        zIndex: 9999,
        transformOrigin: isFlipped ? 'bottom right' : 'top right'
      });
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      // Small delay to allow the menu to render and get its size
      setTimeout(updateMenuPosition, 0);
      window.addEventListener('scroll', updateMenuPosition, true);
      window.addEventListener('resize', updateMenuPosition);
    }

    return () => {
      window.removeEventListener('scroll', updateMenuPosition, true);
      window.removeEventListener('resize', updateMenuPosition);
    };
  }, [isOpen, updateMenuPosition]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (isOpen && 
          menuRef.current && 
          !menuRef.current.contains(event.target as Node) &&
          buttonRef.current &&
          !buttonRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === "Escape") {
        setIsOpen(false);
        buttonRef.current?.focus();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusedIndex(prev => (prev < menuItems.length - 1 ? prev + 1 : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusedIndex(prev => (prev > 0 ? prev - 1 : menuItems.length - 1));
      } else if (e.key === "Enter" && focusedIndex !== -1) {
        e.preventDefault();
        const item = menuItems[focusedIndex];
        if (item.href) {
          router.push(item.href, { scroll: false });
        } else if (item.action) {
          item.action();
        }
        setIsOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, focusedIndex, menuItems, router]);

  const toggleMenu = () => {
    setIsOpen(!isOpen);
    setFocusedIndex(-1);
  };

  if (!isMounted) return null;

  return (
    <>
      <button
        ref={buttonRef}
        onClick={toggleMenu}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label="Profile and account menu"
        className={`relative rounded-full ring-2 ring-accent/40 shadow-[0_0_12px_var(--accent-glow)] overflow-hidden transition-transform active:scale-95 ${buttonClassName}`}
        style={{
          width: '40px',
          height: '40px',
          borderRadius: '9999px',
          padding: 0,
          margin: 0,
          border: 'none',
          background: 'transparent',
          boxShadow: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden'
        }}
      >
        <UserAvatar 
          src={activeProfile?.avatar || user?.imageUrl} 
          alt={activeProfile?.name || user?.fullName || "User"} 
          initials={initials} 
          size={40} 
        />
      </button>

      {isMounted && createPortal(
        <AnimatePresence>
          {isOpen && (
            <motion.div
              ref={menuRef}
              role="menu"
              aria-orientation="vertical"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              style={menuStyle}
              className="bg-[#141419]/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-[0_20px_50px_-10px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col w-[90vw] md:w-[320px]"
            >
              {/* Header */}
              <div className="p-4 border-b border-white/5 flex items-center gap-3 bg-white/5">
                <div 
                  className="shrink-0"
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '9999px',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative'
                  }}
                >
                  <UserAvatar 
                    src={activeProfile?.avatar || user?.imageUrl} 
                    alt={activeProfile?.name || user?.fullName || "User"} 
                    initials={initials} 
                    size={40} 
                  />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-bold text-white truncate">{activeProfile?.name || user?.fullName || "User"}</span>
                  <span className="text-[10px] text-zinc-400 truncate">{user ? user.primaryEmailAddress?.emailAddress : "Guest Mode"}</span>
                </div>
              </div>

              {/* Menu Items */}
              <div className="p-2 flex flex-col gap-1">
                {menuItems.map((item, index) => {
                  const isFocused = focusedIndex === index;
                  const Icon = item.icon;

                  const content = (
                    <>
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isFocused ? 'bg-white/10' : 'bg-white/5'} transition-colors`}>
                        <Icon className={`w-3.5 h-3.5 ${item.color}`} />
                      </div>
                      <span className="text-xs font-bold text-white">{item.label}</span>
                    </>
                  );

                  const className = `flex items-center gap-3 p-2 rounded-xl transition-all cursor-pointer ${
                    isFocused ? "bg-accent/10 border-accent/20" : "hover:bg-white/5 border-transparent"
                  } border w-full text-left`;

                  if (item.href) {
                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        scroll={false}
                        role="menuitem"
                        className={className}
                        onClick={() => setIsOpen(false)}
                        onMouseEnter={() => setFocusedIndex(index)}
                      >
                        {content}
                      </Link>
                    );
                  }

                  return (
                    <button
                      key={item.label}
                      role="menuitem"
                      className={className}
                      onClick={() => {
                        if (item.action) item.action();
                        setIsOpen(false);
                      }}
                      onMouseEnter={() => setFocusedIndex(index)}
                    >
                      {content}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}
