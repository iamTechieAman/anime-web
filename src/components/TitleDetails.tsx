"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Film, Info, Star } from "lucide-react";
import { useWatch } from "@/context/WatchContext";
import { LiquidHeart } from "@/components/MicroInteractions";
import { DetailsSkeleton } from "@/components/SkeletonLoader";

type MediaType = "movie" | "tv" | "anime";
type TitleData = {
  id: string | number;
  title?: string;
  name?: string;
  overview?: string;
  description?: string;
  poster_path?: string;
  image?: string;
  release_date?: string;
  first_air_date?: string;
  year?: string | number;
  vote_average?: number;
  rating?: string | number;
  episodes?: number;
  number_of_seasons?: number;
  genres?: {name: string}[] | string[];
  fromFallback?: boolean;
  watch_providers?: {provider_name?: string; provider_id?: number}[];
};
function posterUrl(value?: string) {
  if (!value) return "";
  if (/^\/[A-Za-z0-9_.-]+$/.test(value)) return "https://image.tmdb.org/t/p/w342" + value;
  try { const url = new URL(value); return url.protocol === "https:" && ["image.tmdb.org","s4.anilist.co"].includes(url.hostname) ? value : ""; } catch { return ""; }
}

export default function TitleDetails({ id, type }: { id: string; type: MediaType }) {
  const [data, setData] = useState<TitleData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [imageError, setImageError] = useState(false);
  const { watchlist, addToWatchlist, removeFromWatchlist } = useWatch();
  const scopedId = `${type}:${type === "anime" ? "al" : "tmdb"}:${id}`;
  const saved = watchlist.find(item => item.type === type && (item.id === scopedId || item.showId === id || item.id === id));
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setData(null);
    setImageError(false);
    setError("");
    const timer = setTimeout(() => controller.abort(), 12000);
    const query = new URLSearchParams({id, type});
    const endpoint = type === "anime" ? "/api/anime/details" : "/api/prime/details";
    if (!/^[1-9]\d{0,9}$/.test(id)) {
      setError("This legacy identifier cannot be verified. Search for the title again."); setLoading(false);
      clearTimeout(timer);
      return;
    }
    fetch(endpoint + "?" + query, {signal: controller.signal})
      .then(async response => {
        if (!response.ok) throw new Error(response.status === 404 ? "Title not found" : "Title metadata is unavailable");
        const item = await response.json() as TitleData;
        if (String(item.id) !== id || !((typeof item.title === "string" && item.title) || (typeof item.name === "string" && item.name))) throw new Error("Could not verify this title");
        if (active) setData(item);
      })
      .catch(err => { if (active) setError(controller.signal.aborted ? "Metadata request timed out" : err.message || "Title metadata is unavailable"); })
      .finally(() => { if (active) setLoading(false); clearTimeout(timer); });
    return () => { active = false; controller.abort(); clearTimeout(timer); };
  }, [id, type, retry]);

  const title = data?.title || data?.name || "";
  const poster = posterUrl(data?.poster_path || data?.image);
  const description = data?.overview || data?.description || "";
  return (
    <section className="max-w-6xl mx-auto w-full p-4 md:p-8 space-y-6">
      <Link href={`/browse?type=${type}`} className="inline-flex items-center gap-2 text-sm text-zinc-300 hover:text-white focus-visible:ring-2 focus-visible:ring-accent rounded-lg p-2"><ArrowLeft className="w-4 h-4" /> Browse titles</Link>
      <div role="status" className="flex gap-3 items-start bg-bg-card border border-border-color rounded-2xl p-4 text-sm">
        <Info className="text-accent w-5 h-5 shrink-0 mt-0.5" />
        <div><h2 className="font-bold text-white">No authorized playback source configured</h2><p className="text-zinc-400 mt-1">Title information and your personal watchlist remain available. Playback requires a verified, licensed provider.</p></div>
      </div>
      {loading ? <DetailsSkeleton /> : error ? <div className="bg-bg-card rounded-2xl p-6 text-center space-y-4" role="alert"><p>{error}</p><button data-tp-magnetic onClick={() => setRetry(n => n + 1)} className="rounded-xl bg-accent px-5 py-2 font-bold">Retry metadata</button></div> : data && (
        <div className="tp-skeleton-handoff grid md:grid-cols-[minmax(180px,260px)_1fr] gap-6">
          <div className="aspect-[2/3] max-w-[260px] mx-auto w-full rounded-2xl bg-bg-card overflow-hidden flex items-center justify-center">
            {poster && !imageError ? <img src={poster} onError={() => setImageError(true)} alt={title + " poster"} className="w-full h-full object-cover" loading="lazy" /> : <Film className="w-16 h-16 text-zinc-500" />}
          </div>
          <div className="space-y-4">
            <h1 className="text-3xl sm:text-4xl font-black text-white">{title}</h1>
            <p className="text-sm text-zinc-400 flex flex-wrap items-center gap-3">
              <span className="uppercase">{type}</span>
              {(data.release_date || data.first_air_date || data.year) && <span>{String(data.release_date || data.first_air_date || data.year).slice(0,4)}</span>}
              {typeof data.vote_average === "number" && data.vote_average > 0 && <span className="flex items-center gap-1"><Star className="w-4 h-4 text-amber-300" />{data.vote_average.toFixed(1)}/10</span>}
              {type === "anime" && typeof data.rating === "number" && Number.isFinite(data.rating) && <span>Rating: {data.rating.toFixed(1)}/10</span>}
              {!!data.episodes && <span>{data.episodes} episodes</span>}
              {!!data.number_of_seasons && <span>{data.number_of_seasons} seasons</span>}
            </p>
            {data.fromFallback && <p className="text-xs text-zinc-400">Cached catalog summary; availability may have changed.</p>}
            <p className="text-zinc-300 leading-relaxed">{description ? description.replace(/<[^>]*>/g,"") : "Description unavailable."}</p>
            <button type="button" data-tp-magnetic aria-pressed={!!saved} onClick={() => saved ? removeFromWatchlist(saved.id) : addToWatchlist({id: scopedId, showId: id, type, title, poster})} className="inline-flex items-center gap-2 bg-accent rounded-xl px-5 py-3 font-bold text-white focus-visible:ring-2 focus-visible:ring-white">
              <LiquidHeart saved={!!saved} />{saved ? "Remove from My List" : "Add to My List"}
            </button>
            {Array.isArray(data.watch_providers) && data.watch_providers.length > 0 && <div className="space-y-2"><h2 className="font-bold text-white">Catalog-reported provider availability</h2><p className="text-xs text-zinc-400">Availability varies by location and subscription. Check the provider directly.</p><ul className="flex flex-wrap gap-2">{data.watch_providers.map((provider,i) => <li key={provider.provider_id || i} className="bg-bg-card rounded-lg px-3 py-2 text-sm">{provider.provider_name}</li>)}</ul></div>}
          </div>
        </div>
      )}
    </section>
  );
}
