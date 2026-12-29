"use client";

import { PillGlide } from "@/components/MicroInteractions";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
    User, Check, Save, Play, Bell, TrendingUp, Sparkles, Bookmark, 
    Users, Brain, Palette, Accessibility as AccessIcon, Keyboard, 
    ArrowLeft, Shield, Sliders
} from "lucide-react";
import toast from "react-hot-toast";
import { useNotifications, type NotificationPreferences } from "@/context/NotificationContext";
import { useRouter } from "next/navigation";
import { useUserStore } from "@/store/userStore";

const AVATARS = [
    "/avatars/avatar-1.webp",
    "/avatars/avatar-2.webp",
    "/avatars/avatar-3.webp",
    "/avatars/avatar-4.webp",
    "/avatars/avatar-5.webp",
    "/avatars/avatar-6.webp",
    "/avatars/avatar-7.webp",
    "/avatars/avatar-8.webp",
];

const ACCENT_COLORS = [
    { name: "Orange", hex: "#F97316", glow: "rgba(249,115,22,0.4)" },
    { name: "Red", hex: "#E50914", glow: "rgba(229,9,20,0.4)" },
    { name: "Purple", hex: "#A855F7", glow: "rgba(168,85,247,0.4)" },
    { name: "Green", hex: "#10B981", glow: "rgba(16,185,129,0.4)" },
    { name: "Blue", hex: "#3B82F6", glow: "rgba(59,130,246,0.4)" }
];

const NOTIF_CATEGORIES: { key: keyof NotificationPreferences; label: string; desc: string; icon: any; color: string; toggleColor: string }[] = [
    { key: 'episodes', label: 'New Episodes', desc: 'Alert when new episodes drop for shows you follow', icon: Play, color: 'text-accent', toggleColor: 'bg-accent' },
    { key: 'trending', label: 'Trending Shows', desc: 'Discover what\'s hot on the platform right now', icon: TrendingUp, color: 'text-red-400', toggleColor: 'bg-red-500' },
    { key: 'recommendations', label: 'Recommendations', desc: 'Personalized picks curated just for your taste', icon: Sparkles, color: 'text-cyan-400', toggleColor: 'bg-accent-secondary' },
    { key: 'watchlist', label: 'Watchlist Updates', desc: 'When new seasons or episodes arrive for saved shows', icon: Bookmark, color: 'text-blue-400', toggleColor: 'bg-blue-500' },
    { key: 'community', label: 'Community Activity', desc: 'What ToonPlayer users in your region are watching', icon: Users, color: 'text-green-400', toggleColor: 'bg-green-500' },
    { key: 'aiSmartAlerts', label: 'AI Smart Alerts', desc: 'Personalized nudges based on your watch patterns', icon: Brain, color: 'text-pink-400', toggleColor: 'bg-gradient-to-r from-accent to-accent-secondary' },
];

function ToggleSwitch({ value, onChange, color = "bg-accent", label }: { value: boolean; onChange: (v: boolean) => void; color?: string; label: string }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={value}
            aria-label={label} data-tp-toggle
            onClick={() => onChange(!value)}
            className={`w-12 h-6 rounded-full p-1 transition-colors shrink-0 ${value ? color : 'bg-zinc-700'} cursor-pointer`}
        >
            <span className="tp-toggle-knob w-4 h-4 rounded-full bg-white shadow-md" data-on={value} />
        </button>
    );
}

const TABS = ['Account', 'Playback', 'Appearance', 'Notifications', 'Accessibility'] as const;
type Tab = typeof TABS[number];

const TAB_ICONS: Record<Tab, any> = {
    Account: User,
    Playback: Play,
    Appearance: Palette,
    Notifications: Bell,
    Accessibility: AccessIcon
};

export default function SettingsClient() {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<Tab>('Account');
    const [name, setName] = useState("");
    const [selectedAvatar, setSelectedAvatar] = useState("");
    const [isSaving, setIsSaving] = useState(false);

    // Playback settings
    const [autoplay, setAutoplay] = useState(true);
    const [autoSkip, setAutoSkip] = useState(true);
    const [quality, setQuality] = useState("Auto");
    const [smartSwitch, setSmartSwitch] = useState(true);
    const [multiAudio, setMultiAudio] = useState(true);
    const [dataSaver, setDataSaver] = useState(false);
    const [aggressiveSandbox, setAggressiveSandbox] = useState(true);
    const [bufferSize, setBufferSize] = useState("Standard");
    const [playbackSpeed, setPlaybackSpeed] = useState("1.0");

    // Appearance settings
    const [theme, setTheme] = useState("Midnight Purple");
    const [accentColor, setAccentColor] = useState("Red");
    const [reduceMotion, setReduceMotion] = useState(false);

    // Accessibility settings
    const [subtitleSize, setSubtitleSize] = useState("Medium");
    const [subtitleFont, setSubtitleFont] = useState("Sora");

    const { preferences, updatePreference } = useNotifications();

    useEffect(() => {
        const p = localStorage.getItem("toonplayer_profile");
        if (p) {
            try {
                const parsed = JSON.parse(p);
                setName(parsed.name || "");
                setSelectedAvatar(parsed.avatar || AVATARS[0]);
            } catch { setSelectedAvatar(AVATARS[0]); }
        } else {
            setSelectedAvatar(AVATARS[0]);
        }

        const s = localStorage.getItem("toonplayer_settings");
        if (s) {
            try {
                const parsed = JSON.parse(s);
                if (parsed.autoplay !== undefined) setAutoplay(parsed.autoplay);
                if (parsed.autoSkip !== undefined) setAutoSkip(parsed.autoSkip);
                if (parsed.quality) setQuality(parsed.quality);
                if (parsed.smartSwitch !== undefined) setSmartSwitch(parsed.smartSwitch);
                if (parsed.multiAudio !== undefined) setMultiAudio(parsed.multiAudio);
                if (parsed.dataSaver !== undefined) setDataSaver(parsed.dataSaver);
                if (parsed.aggressiveSandbox !== undefined) setAggressiveSandbox(parsed.aggressiveSandbox);
                if (parsed.bufferSize) setBufferSize(parsed.bufferSize);
                if (parsed.playbackSpeed) setPlaybackSpeed(parsed.playbackSpeed);
                if (parsed.theme) setTheme(parsed.theme);
                setReduceMotion(parsed.reduceMotion === true);
                if (parsed.accentColor) setAccentColor(parsed.accentColor);
                if (parsed.subtitleSize) setSubtitleSize(parsed.subtitleSize);
                if (parsed.subtitleFont) setSubtitleFont(parsed.subtitleFont);
            } catch {}
        }
    }, []);

    const updateSetting = (key: string, value: any) => {
        let currentSettingsObj: any = {};
        try {
            const saved = localStorage.getItem("toonplayer_settings");
            if (saved) {
                currentSettingsObj = JSON.parse(saved);
            }
        } catch {}

        // Fallback to current state if localStorage has nothing
        if (!currentSettingsObj || Object.keys(currentSettingsObj).length === 0) {
            currentSettingsObj = {
                autoplay, autoSkip, quality, smartSwitch, multiAudio, dataSaver, aggressiveSandbox,
                bufferSize, playbackSpeed, theme, accentColor, subtitleSize, subtitleFont
            };
        }

        const newSettings = { ...currentSettingsObj, [key]: value };
        localStorage.setItem("toonplayer_settings", JSON.stringify(newSettings));

        // Sync with active profile settings in Zustand if possible
        const activeProfileStr = localStorage.getItem("toonplayer_profile");
        if (activeProfileStr) {
            try {
                const parsed = JSON.parse(activeProfileStr);
                if (parsed.id) {
                    const store = useUserStore.getState();
                    store.updateSettings(parsed.id, { [key]: value });
                }
            } catch {}
        }

        // Also sync autoplay specifically to separate keys: toonplayer_autoplay & toonplayer_autonext
        if (key === 'autoplay') {
            localStorage.setItem("toonplayer_autoplay", value ? "true" : "false");
        }
        if (key === 'autoSkip') {
            localStorage.setItem("toonplayer_autonext", value ? "true" : "false");
        }

        window.dispatchEvent(new Event('profileUpdated'));

        // Handle live updates
        if (key === 'accentColor') {
            const match = ACCENT_COLORS.find(c => c.name === value);
            if (match) {
                document.documentElement.style.setProperty('--accent', match.hex);
                document.documentElement.style.setProperty('--accent-glow', match.glow);
            }
        }

        switch (key) {
            case 'autoplay': setAutoplay(value); break;
            case 'autoSkip': setAutoSkip(value); break;
            case 'quality': setQuality(value); break;
            case 'smartSwitch': setSmartSwitch(value); break;
            case 'multiAudio': setMultiAudio(value); break;
            case 'dataSaver': setDataSaver(value); break;
            case 'aggressiveSandbox': setAggressiveSandbox(value); break;
            case 'bufferSize': setBufferSize(value); break;
            case 'playbackSpeed': setPlaybackSpeed(value); break;
            case 'theme': setTheme(value); break;
            case 'reduceMotion': setReduceMotion(value); break;
            case 'accentColor': setAccentColor(value); break;
            case 'subtitleSize': setSubtitleSize(value); break;
            case 'subtitleFont': setSubtitleFont(value); break;
        }
    };

    const handleSaveProfile = () => {
        if (!name.trim()) { toast.error("Name cannot be empty"); return; }
        setIsSaving(true);
        try {
            let profileId = "";
            const activeProfileStr = localStorage.getItem("toonplayer_profile");
            if (activeProfileStr) {
                try {
                    const parsed = JSON.parse(activeProfileStr);
                    if (parsed.id) {
                        profileId = parsed.id;
                    }
                } catch {}
            }

            if (profileId) {
                const store = useUserStore.getState();
                store.syncProfile({ id: profileId, name: name.trim(), avatar: selectedAvatar });
                
                // Get the updated profile from the store to write complete fields to localStorage
                const updated = useUserStore.getState().profiles.find(p => p.id === profileId);
                if (updated) {
                    localStorage.setItem("toonplayer_profile", JSON.stringify(updated));
                }
            } else {
                localStorage.setItem("toonplayer_profile", JSON.stringify({ name: name.trim(), avatar: selectedAvatar }));
            }

            window.dispatchEvent(new Event('profileUpdated'));
            toast.success("Profile saved on this device");
        } catch { toast.error("Could not save profile on this device"); } finally { setIsSaving(false); }
    };

    return (
        <div className="w-full max-w-[1400px] mx-auto px-4 py-6 md:py-10 space-y-6 md:space-y-8 select-none">
            {/* Page Header */}
            <div className="flex items-center gap-4 border-b border-white/5 pb-5 shrink-0">
                <button 
                    onClick={() => router.push('/', { scroll: false })}
                    className="p-2 hover:bg-white/10 rounded-full transition-colors text-zinc-400 hover:text-white cursor-pointer active:scale-95"
                    aria-label="Back to home"
                >
                    <ArrowLeft className="w-5 h-5" />
                </button>
                <div>
                    <h1 className="text-xl md:text-2xl font-black text-white tracking-tight font-sora">App Configuration</h1>
                    <p className="text-xs text-zinc-500 font-semibold">Netflix + Crunchyroll Premium Parity Settings</p>
                </div>
            </div>

            {/* Main Settings Grid */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
                
                {/* Left Column Tabs (Desktop) */}
                <div className="tp-pills flex md:flex-col gap-1 overflow-x-auto md:overflow-x-visible pb-3 md:pb-0 hide-scrollbar bg-white/[0.02] md:bg-transparent p-2 md:p-0 rounded-2xl md:rounded-none border border-white/5 md:border-transparent shrink-0">
                    <PillGlide activeKey={activeTab} />
                    {TABS.map(tab => {
                        const Icon = TAB_ICONS[tab];
                        const isActive = activeTab === tab;
                        return (
                            <button
                                key={tab}
                                data-pill-active={isActive} aria-pressed={isActive}
                                onClick={() => setActiveTab(tab)}
                                className={`flex items-center gap-3 px-4 py-3 text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer whitespace-nowrap w-full text-left border ${
                                    isActive 
                                        ? 'bg-gradient-to-r from-accent to-accent-warm border-accent/20 text-white shadow-sm' 
                                        : 'border-transparent text-zinc-500 hover:text-zinc-300 hover:bg-white/5'
                                }`}
                            >
                                <Icon className={`w-4 h-4 ${isActive ? 'text-accent' : ''}`} />
                                <span>{tab}</span>
                            </button>
                        );
                    })}
                </div>

                {/* Right Column Content */}
                <div className="md:col-span-3 min-w-0 bg-[#0B0713]/50 border border-white/5 rounded-3xl p-5 md:p-8 shadow-xl">
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={activeTab}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            transition={{ duration: 0.2 }}
                            className="space-y-6"
                        >
                            {activeTab === 'Account' && (
                                <div className="space-y-6">
                                    <div className="space-y-2">
                                        <h3 className="text-base font-bold text-white flex items-center gap-2">
                                            <User className="w-5 h-5 text-accent" /> Profile Management
                                        </h3>
                                        <p className="text-xs text-zinc-500 font-semibold">Customize your streaming identity</p>
                                    </div>
                                    <div className="bg-white/[0.02] p-5 rounded-2xl border border-white/5 space-y-6">
                                        <div className="space-y-3">
                                            <label className="text-xs font-bold text-white">Select Avatar Profile</label>
                                            <div className="flex gap-3 overflow-x-auto pb-2 hide-scrollbar">
                                                {AVATARS.map((avatar) => (
                                                    <button 
                                                        key={avatar} 
                                                        type="button"
                                                        onClick={() => setSelectedAvatar(avatar)}
                                                        className={`relative aspect-square w-14 shrink-0 rounded-full overflow-hidden border-2 transition-all cursor-pointer ${
                                                            selectedAvatar === avatar 
                                                                ? "border-accent scale-110 shadow-lg" 
                                                                : "border-transparent opacity-60 hover:opacity-100"
                                                        }`}
                                                        style={{ borderRadius: '9999px', padding: 0, overflow: 'hidden' }}
                                                    >
                                                        <img 
                                                            src={avatar} 
                                                            alt="DiceBear Avatar" 
                                                            className="w-full h-full object-cover" 
                                                            decoding="async" 
                                                            style={{ borderRadius: '9999px', objectFit: 'cover', width: '100%', height: '100%' }}
                                                        />
                                                        {selectedAvatar === avatar && (
                                                            <div className="absolute inset-0 bg-accent/20 flex items-center justify-center">
                                                                <Check className="w-4 h-4 text-white" />
                                                            </div>
                                                        )}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="space-y-3">
                                            <label className="text-xs font-bold text-white">Display Name</label>
                                            <div className="relative max-w-sm">
                                                <input 
                                                    type="text" 
                                                    value={name} 
                                                    onChange={(e) => setName(e.target.value)} 
                                                    placeholder="Enter name"
                                                    className="w-full bg-black border border-white/5 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-accent/50"
                                                    maxLength={20} 
                                                />
                                            </div>
                                        </div>
                                    </div>
                                    <button 
                                        onClick={handleSaveProfile} 
                                        disabled={isSaving}
                                        className="w-full max-w-xs py-3 px-6 bg-gradient-to-r from-accent to-accent-secondary text-white font-black rounded-xl shadow-lg transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 text-xs uppercase tracking-widest border-0 cursor-pointer"
                                    >
                                        {isSaving ? (
                                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        ) : (
                                            <><Save className="w-4 h-4" />Save Profile</>
                                        )}
                                    </button>
                                </div>
                            )}

                            {activeTab === 'Playback' && (
                                <div className="space-y-3 bg-bg-card p-5 rounded-2xl border border-border-color">
                                    <h3 className="font-bold text-white">Playback unavailable</h3>
                                    <p className="text-sm text-zinc-300">No licensed playback provider is configured. Playback quality, autoplay, subtitles and server switching are not active.</p>
                                </div>
                            )}

                            {activeTab === 'Appearance' && (
                                <div className="space-y-6">
                                    <div className="space-y-2">
                                        <h3 className="text-base font-bold text-white flex items-center gap-2">
                                            <Palette className="w-5 h-5 text-pink-400" /> Theme Styling
                                        </h3>
                                        <p className="text-xs text-zinc-500 font-semibold">Tweak interface visual guidelines</p>
                                    </div>
                                    <div className="space-y-4 bg-white/[0.02] p-5 rounded-2xl border border-white/5">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <div>
                                                    <p className="text-sm font-bold text-white">Accent Highlight Color</p>
                                                    <p className="text-xs text-zinc-500">Pick highlight color details</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {ACCENT_COLORS.map(c => (
                                                    <button
                                                        key={c.name}
                                                        type="button"
                                                        onClick={() => updateSetting('accentColor', c.name)}
                                                        style={{ backgroundColor: c.hex }}
                                                        className={`w-6 h-6 rounded-full border-2 transition-all cursor-pointer ${
                                                            accentColor === c.name ? 'border-white scale-110' : 'border-transparent opacity-80 hover:opacity-100'
                                                        }`}
                                                        aria-label={c.name + " accent"} aria-pressed={accentColor === c.name} title={c.name}
                                                    />
                                                ))}
                                            </div>
                                        </div>

                                        <div className="w-full h-px bg-white/5" />

                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="text-sm font-bold text-white">Visual Interface Theme</p>
                                                <p className="text-xs text-zinc-500">Choose base dark accent layout</p>
                                            </div>
                                            <select 
                                                value={theme} 
                                                onChange={(e) => updateSetting('theme', e.target.value)}
                                                className="bg-black border border-white/10 rounded-lg px-3 py-1.5 text-xs font-bold text-white outline-none focus-visible:ring-2 focus-visible:ring-accent"
                                            >
                                                <option value="Midnight Purple">Midnight Purple (Default)</option>
                                                <option value="Cinematic Dark">Cinematic Dark</option>
                                                <option value="AMOLED Black">AMOLED Black</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'Notifications' && (
                                <div className="space-y-3 bg-bg-card p-5 rounded-2xl border border-border-color">
                                    <h3 className="font-bold text-white">Notification availability</h3>
                                    <p className="text-sm text-zinc-300">Automated episode, trending and recommendation alerts require an operational delivery service. They are not currently enabled.</p>
                                </div>
                            )}

                            {activeTab === 'Accessibility' && (
                                <div className="space-y-4 bg-bg-card p-5 rounded-2xl border border-border-color">
                                    <h3 className="font-bold text-white">Accessibility and performance</h3>
                                    <div className="flex items-center justify-between gap-4">
                                        <div><p className="font-bold text-white">Reduce animations</p><p className="text-sm text-zinc-400">Reduce motion and decorative effects throughout the site.</p></div>
                                        <ToggleSwitch label="Reduce animations" value={reduceMotion} onChange={v=>updateSetting("reduceMotion",v)} />
                                    </div>
                                    <p className="text-sm text-zinc-300">Ctrl+K or Command+K opens search. R opens Surprise Me.</p>
                                </div>
                            )}
                        </motion.div>
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
}
