import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface Profile {
  id: string;
  name: string;
  avatar: string;
  type: 'adult' | 'teen' | 'kids' | 'guest';
  isKids: boolean;
  theme: string;
}

export interface WatchHistoryItem {
  id: string;
  showId?: string;
  type: string;
  title: string;
  poster: string;
  progress?: number;
  currentTime?: number;
  duration: number;
  episode?: number;
  episodeId?: string;
  episodeNumber?: number;
  season?: number;
  timestamp?: number;
  updatedAt?: number;
  providerId?: string;
  serverId?: string;
  audio?: string;
  subtitle?: string;
  quality?: string;
}

export interface UserSettings {
  autoplay: boolean;
  autoSkipIntro: boolean;
  highQuality: boolean;
  reduceMotion: boolean;
  subtitleLanguage: string;
}

interface UserState {
  profiles: Profile[];
  profileOwner: string | null;
  activeProfileId: string | null;
  history: Record<string, WatchHistoryItem[]>; // Keyed by profileId
  watchlist: Record<string, any[]>; // Keyed by profileId
  settings: Record<string, UserSettings>; // Keyed by profileId
  
  // Actions
  addProfile: (profile: Omit<Profile, 'id'>) => void;
  updateProfile: (id: string, updates: Partial<Profile>) => void;
  removeProfile: (id: string) => void;
  setActiveProfile: (id: string | null) => void;
  syncProfile: (profile: Partial<Profile> & { id: string; name: string; avatar: string }) => void; // Sync external profile (e.g. Clerk)
  updateSettings: (profileId: string, settings: Partial<UserSettings>) => void;
  addToHistory: (profileId: string, item: WatchHistoryItem) => void;
  addToWatchlist: (profileId: string, item: any) => void;
  removeFromWatchlist: (profileId: string, itemId: string) => void;
}

export function getAvatarUrl(name: string, theme: string = 'red'): string {
  const seed = (name || "Avatar").trim();
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  const idx = Math.abs(hash % 8) + 1; // Map to 1 of 8 local avatars
  return `/avatars/avatar-${idx}.webp`;
}

export function isDefaultAvatar(url?: string | null): boolean {
  if (!url) return true;
  const lowerUrl = url.toLowerCase();
  return (
    lowerUrl.includes("default-user-image") ||
    lowerUrl.includes("default-avatar") ||
    lowerUrl.includes("placeholder") ||
    lowerUrl.includes("gravatar.com")
  );
}

const DICEBEAR_SEEDS = ["Totoro", "Ponyo", "Luffy", "Naruto", "Nezuko", "Goku", "Pikachu", "Chihiro", "Felix", "Aneka", "Milo", "Luna", "Oliver", "Shadow", "Midnight", "Frost"];

export function getRandomBitmojiUrl(name?: string): string {
  const seed = name && name.trim() ? name.trim() : DICEBEAR_SEEDS[Math.floor(Math.random() * DICEBEAR_SEEDS.length)];
  return getAvatarUrl(seed);
}

const defaultSettings: UserSettings = {
  autoplay: true,
  autoSkipIntro: false,
  highQuality: true,
  reduceMotion: false,
  subtitleLanguage: 'en',
};

export const defaultProfiles: Profile[] = [
  { id: 'profile-adult', name: 'Main', avatar: getAvatarUrl('Main', 'red'), type: 'adult', isKids: false, theme: 'red' },
  { id: 'profile-kids', name: 'Kids', avatar: getAvatarUrl('Kids', 'green'), type: 'kids', isKids: true, theme: 'green' },
  { id: 'profile-guest', name: 'Guest', avatar: getAvatarUrl('Guest', 'purple'), type: 'guest', isKids: false, theme: 'purple' }
];

export function isKidsFriendly(item: any): boolean {
  if (!item) return false;
  
  const title = String(item.title || item.name || "").toLowerCase();
  const overview = String(item.overview || "").toLowerCase();
  
  // 1. Hard Blocks (18+, Violence, Erotic, Horror, NSFW, Thriller, Crime)
  if (item.adult) return false;
  
  const blockedKeywords = [
    "18+", "nsfw", "erotic", "violence", "horror", "gore", "bloody", "slasher", "sexy", "adult", 
    "ecchi", "hentai", "thriller", "crime", "murder", "assassin", "gangster", 
    "mafia", "suicide", "dark", "satan", "demon slayer", "chainsaw man", "jujutsu kaisen",
    "attack on titan", "death note", "tokyo ghoul", "hellsing", "berserk", "goblin slayer"
  ];
  
  if (blockedKeywords.some(keyword => title.includes(keyword) || overview.includes(keyword))) {
    return false;
  }
  
  // Block via TMDB genre IDs (27 = Horror, 53 = Thriller, 80 = Crime)
  const genreIds = Array.isArray(item.genre_ids) ? item.genre_ids : [];
  if (genreIds.some((id: any) => {
    const numId = Number(id);
    return numId === 27 || numId === 53 || numId === 80;
  })) {
    return false;
  }
  
  const genres = Array.isArray(item.genres) ? item.genres : [];
  if (genres.some((g: any) => {
    if (!g) return false;
    const name = typeof g === 'string' ? g.toLowerCase() : (g.name || "").toLowerCase();
    return name.includes('horror') || name.includes('thriller') || name.includes('crime') || name.includes('adult') || name.includes('erotic') || name.includes('violence');
  })) {
    return false;
  }
  
  // 2. Allow list checks (Cartoons, Disney, Pixar, Family, Kids Anime, Educational, Animated Movies)
  const allowedKeywords = [
    "kids", "kid", "cartoon", "pixar", "disney", "dreamworks", "ghibli", "family", "toy story",
    "shrek", "frozen", "nemo", "lion king", "mickey", "donald", "doraemon", "shin chan", "ben 10",
    "powerpuff", "tom and jerry", "adventure time", "pokemon", "naruto", "one piece", "anime",
    "animation", "cocomelon", "peppa", "barbie", "lego", "nickelodeon", "disney+", "spongebob",
    "looney tunes", "scooby", "avatar the last airbender", "phineas", "gravity falls", "educational",
    "learn", "cocomelon", "dora the explorer", "peppa pig", "sesame street"
  ];
  
  if (allowedKeywords.some(keyword => title.includes(keyword) || overview.includes(keyword))) {
    return true;
  }
  
  // TMDB Genres: 10751 = Family, 10762 = Kids, 16 = Animation
  if (genreIds.some((id: any) => {
    const numId = Number(id);
    return numId === 10751 || numId === 10762 || numId === 16;
  })) {
    return true;
  }
  
  if (genres.some((g: any) => {
    if (!g) return false;
    const name = typeof g === 'string' ? g.toLowerCase() : (g.name || "").toLowerCase();
    return name.includes('family') || name.includes('kids') || name.includes('animation') || name.includes('child') || name.includes('disney') || name.includes('pixar') || name.includes('cartoon') || name.includes('educational');
  })) {
    return true;
  }
  
  return false;
}

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      profiles: defaultProfiles,
      profileOwner: null,
      activeProfileId: 'profile-guest',
      history: {},
      watchlist: {},
      settings: {},

      addProfile: (profile) => set((state) => {
        const avatar = profile.avatar
          ? profile.avatar 
          : getRandomBitmojiUrl(profile.name);
        const newId = `profile-${state.profileOwner || "guest"}:local:${crypto.randomUUID()}`;
        const newProfile: Profile = { ...profile, avatar, id: newId };
        return {
          profiles: [...state.profiles.filter(p => p.id !== newId), newProfile]
        };
      }),

      updateProfile: (id, updates) => set((state) => {
        const updatedProfiles = state.profiles.map(p => {
          if (p.id === id) {
            const full = { ...p, ...updates };
            if (typeof window !== 'undefined') {
              if (updates.isKids !== undefined) {
                localStorage.setItem(`kids-filter-${id}`, full.isKids ? 'true' : 'false');
              }
              if (state.activeProfileId === id) {
                localStorage.setItem("toonplayer_profile", JSON.stringify(full));
                setTimeout(() => window.dispatchEvent(new Event("profileUpdated")), 0);
              }
            }
            return full;
          }
          return p;
        });
        return { profiles: updatedProfiles };
      }),

      removeProfile: (id) => set((state) => {
        const remainingProfiles = state.profiles.filter(p => p.id !== id);
        const wasActive = state.activeProfileId === id;
        const nextActiveId = wasActive ? (remainingProfiles[0]?.id || null) : state.activeProfileId;
        
        if (typeof window !== 'undefined') {
          if (wasActive) {
            if (nextActiveId) {
              const nextProfile = remainingProfiles.find(p => p.id === nextActiveId);
              if (nextProfile) {
                localStorage.setItem("toonplayer_profile", JSON.stringify(nextProfile));
                localStorage.setItem(`kids-filter-${nextActiveId}`, nextProfile.isKids ? 'true' : 'false');
                window.sessionStorage.setItem("toonplayer_active_profile_id", nextActiveId);
                document.cookie = `toonplayer_active_profile_id=${nextActiveId}; path=/; max-age=31536000; SameSite=Lax`;
              }
            } else {
              localStorage.removeItem("toonplayer_profile");
              window.sessionStorage.removeItem("toonplayer-session-active");
              window.sessionStorage.removeItem("toonplayer_active_profile_id");
              document.cookie = "toonplayer_active_profile_id=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
            }
            setTimeout(() => {
              window.dispatchEvent(new Event("profileUpdated"));
            }, 0);
          }
        }

        return {
          profiles: remainingProfiles,
          activeProfileId: nextActiveId
        };
      }),

      setActiveProfile: (id) => set((state) => {
        if (typeof window !== 'undefined') {
          if (id) {
            const profile = state.profiles.find(p => p.id === id);
            if (profile) {
              localStorage.setItem("toonplayer_profile", JSON.stringify(profile));
              localStorage.setItem(`kids-filter-${id}`, profile.isKids ? 'true' : 'false');
              window.sessionStorage.setItem("toonplayer-session-active", "true");
              window.sessionStorage.setItem("toonplayer_active_profile_id", id);
              window.sessionStorage.removeItem("toonplayer-explicit-switch");
              document.cookie = `toonplayer_active_profile_id=${id}; path=/; max-age=31536000; SameSite=Lax`;
            }
          } else {
            localStorage.removeItem("toonplayer_profile");
            window.sessionStorage.removeItem("toonplayer-session-active");
            window.sessionStorage.removeItem("toonplayer_active_profile_id");
            document.cookie = "toonplayer_active_profile_id=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
          }
          setTimeout(() => {
            window.dispatchEvent(new Event("profileUpdated"));
          }, 0);
        }
        return { activeProfileId: id };
      }),

      syncProfile: (profile) => set((state) => {
        const exists = state.profiles.find(p => p.id === profile.id);
        const fullProfile = {
          type: exists?.type || 'adult',
          isKids: exists?.isKids || false,
          theme: exists?.theme || 'red',
          ...exists,
          ...profile
        } as Profile;

        if (typeof window !== 'undefined') {
          localStorage.setItem(`kids-filter-${profile.id}`, fullProfile.isKids ? 'true' : 'false');
          if (state.activeProfileId === profile.id) {
            localStorage.setItem("toonplayer_profile", JSON.stringify(fullProfile));
            setTimeout(() => {
              window.dispatchEvent(new Event("profileUpdated"));
            }, 0);
          }
        }

        if (exists) {
            return {
                profiles: state.profiles.map(p => p.id === profile.id ? fullProfile : p)
            };
        }
        return { profiles: [fullProfile, ...state.profiles.filter(p => p.id !== profile.id)] };
      }),

      updateSettings: (profileId, newSettings) => set((state) => ({
        settings: {
          ...state.settings,
          [profileId]: { ...(state.settings[profileId] || defaultSettings), ...newSettings }
        }
      })),

      addToHistory: (profileId, item) => set((state) => {
        const userHistory = state.history[profileId] || [];
        const filtered = userHistory.filter(h => h.id !== item.id);
        return {
          history: {
            ...state.history,
            [profileId]: [item, ...filtered].slice(0, 100) // Keep last 100
          }
        };
      }),

      addToWatchlist: (profileId, item) => set((state) => {
        const userWatchlist = state.watchlist[profileId] || [];
        if (userWatchlist.find(w => w.id === item.id)) return state;
        return {
          watchlist: {
            ...state.watchlist,
            [profileId]: [item, ...userWatchlist]
          }
        };
      }),

      removeFromWatchlist: (profileId, itemId) => set((state) => {
        const userWatchlist = state.watchlist[profileId] || [];
        return {
          watchlist: {
            ...state.watchlist,
            [profileId]: userWatchlist.filter(w => w.id !== itemId)
          }
        };
      })
    }),
    {
      name: 'toonplayer-unified-store',
      version: 5,
      migrate: (persistedState: any, version: number) => {
        const state = persistedState as any;
        if (state && state.profiles) {
          const seen = new Set();
          state.profiles = (state.profiles || []).filter((p: any) => {
            if (!p || !p.id || seen.has(p.id)) return false;
            seen.add(p.id);
            return true;
          }).map((p: any) => {
            let avatar = p.avatar || "";
            if (!avatar || avatar.includes("undefined") || avatar.includes("null") || avatar.trim() === "" || avatar.includes("dicebear.com") || avatar.includes("api.dicebear.com")) {
              avatar = getAvatarUrl(p.name || 'Avatar');
            }
            return { ...p, avatar };
          });
          if (!state.profiles.some((p: any) => p.id === 'profile-adult')) {
            state.profiles.unshift({
              id: 'profile-adult',
              name: 'Main',
              avatar: getAvatarUrl('Main', 'red'),
              type: 'adult',
              isKids: false,
              theme: 'red'
            });
          }
        }
        return state;
      },
      storage: createJSONStorage(() => {
        if (typeof window !== 'undefined') {
          return window.localStorage;
        }
        return {
          getItem: () => null,
          setItem: () => {},
          removeItem: () => {},
        };
      })
    }
  )
);
