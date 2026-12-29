// Metadata only: no media files, embed links, or playback source extraction.
import fs from 'node:fs/promises';
import path from 'node:path';
import type { UnifiedCatalogItem } from './unified-normalizer';

type Row = Record<string, unknown>;
export const object = (value: unknown): value is Row => !!value && typeof value === 'object' && !Array.isArray(value);
export const array = (value: unknown): Row[] => Array.isArray(value) ? value.filter(object) : [];
export const str = (value: unknown): string => typeof value === 'string' ? value : '';
export const positiveId = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
export class MetadataError extends Error {
    constructor(public status: number, message: string) { super(message); this.name = 'MetadataError'; }
}
export const bad = (message: string): never => { throw new MetadataError(400, message); };
export function pageNumber(raw: string | null, max = 500): number {
    if (raw == null) return 1;
    if (!/^\d{1,3}$/.test(raw) || Number(raw) < 1 || Number(raw) > max) return bad('Invalid page');
    return Number(raw);
}
export function idParam(raw: string | null): string {
    if (!raw || !/^[1-9]\d{0,9}$/.test(raw)) return bad('Missing or invalid id');
    return raw;
}
export function queryText(raw: string | null, max = 120): string {
    const query = (raw || '').normalize('NFKC').trim().replace(/\s+/g, ' ');
    if (query.length > max || /[\u0000-\u001f\u007f]/.test(query)) return bad('Invalid search query');
    return query;
}
export function choice<T extends string>(raw: string | null, allowed: readonly T[], fallback: T): T {
    if (raw == null) return fallback;
    if (!allowed.includes(raw as T)) return bad('Invalid filter');
    return raw as T;
}
export const publicCache = { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=300' };
export const noCache = { 'Cache-Control': 'no-store' };
export function errorResponse(error: unknown, fallback: Row = {}): Response {
    const status = error instanceof MetadataError ? error.status : 503;
    return Response.json({ ...fallback, error: status >= 500 ? 'Metadata temporarily unavailable' : (error instanceof Error ? error.message : 'Invalid request') }, { status, headers: noCache });
}
const MAX_BODY = 2 * 1024 * 1024;
export async function boundedJson(url: string, init: RequestInit, timeoutMs = 5000): Promise<unknown> {
    // Call sites use fixed published API hosts. Disable redirects so credentials cannot be forwarded.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetch(url, { ...init, signal: controller.signal, redirect: 'error' });
        if (!response.ok) throw new MetadataError(response.status === 404 ? 404 : 503, 'Metadata provider request failed');
        if (!response.body) throw new MetadataError(503, 'Empty metadata response');
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let body = '', size = 0;
        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                size += value.byteLength;
                if (size > MAX_BODY) { await reader.cancel(); throw new MetadataError(503, 'Metadata response exceeds limit'); }
                body += decoder.decode(value, { stream: true });
            }
            body += decoder.decode();
            return JSON.parse(body);
        } finally { reader.releaseLock(); }
    } catch (error) {
        if (error instanceof MetadataError) throw error;
        throw new MetadataError(503, 'Metadata provider unavailable');
    } finally { clearTimeout(timer); }
}
const TMDB_BASE = 'https://api.themoviedb.org/3';
export async function tmdb(endpoint: string, params: Record<string, string | number> = {}): Promise<Row> {
    const key = process.env.TMDB_API_KEY?.trim();
    const token = process.env.TMDB_READ_ACCESS_TOKEN?.trim();
    if (!key && !token) throw new MetadataError(503, 'TMDB credentials unavailable');
    const query = new URLSearchParams({language: 'en-US', ...Object.fromEntries(Object.entries(params).map(([k,v]) => [k,String(v)]))});
    if (!token && key) query.set('api_key', key);
    const value = await boundedJson(TMDB_BASE + endpoint + '?' + query.toString(), {
        headers: { Accept: 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        // The bounded app cache below avoids cache-key churn and stampedes.
        cache: 'no-store',
    });
    if (!object(value) || value.success === false || ('status_code' in value && !('results' in value))) throw new MetadataError(503, 'Invalid TMDB response');
    return value;
}
export async function anilist(query: string, variables: Row = {}): Promise<Row> {
    const payload = await boundedJson('https://graphql.anilist.co', {
        method: 'POST', headers: {'Content-Type': 'application/json', Accept: 'application/json'},
        body: JSON.stringify({query, variables}), cache: 'no-store',
    });
    if (!object(payload) || !object(payload.data) || (Array.isArray(payload.errors) && payload.errors.length > 0)) throw new MetadataError(503, 'Invalid AniList response');
    return payload.data;
}
export const AL_FIELDS = 'id idMal title { english romaji native } coverImage { extraLarge large medium } episodes status format synonyms seasonYear averageScore isAdult genres';
export const AL_LIST = `query($page:Int,$search:String,$genre:String,$status:MediaStatus,$format:MediaFormat,$sort:[MediaSort]) { Page(page:$page,perPage:20){pageInfo{hasNextPage currentPage} media(type:ANIME,isAdult:false,search:$search,genre:$genre,status:$status,format:$format,sort:$sort){ ${AL_FIELDS} } } }`;
function httpsImage(value: unknown, host: string): string | null {
    try {
        const url = new URL(str(value));
        return url.protocol === 'https:' && url.hostname === host && !url.username && !url.password && !url.port ? url.href : null;
    } catch { return null; }
}
function tmdbImage(value: unknown, size = 'w200'): string | null {
    return /^\/[A-Za-z0-9_.-]{1,180}$/.test(str(value)) ? 'https://image.tmdb.org/t/p/' + size + str(value) : null;
}
const titles = (...values: unknown[]) => values.map(str).map(v => v.trim()).filter(Boolean);
export function animeItems(value: unknown): UnifiedCatalogItem[] {
    if (!Array.isArray(value)) throw new MetadataError(503, 'Invalid anime list');
    const valid: UnifiedCatalogItem[] = [];
    for (const row of array(value)) {
        if (!positiveId(row.id) || row.isAdult === true || !object(row.title)) continue;
        const names = titles(row.title.english, row.title.romaji, row.title.native);
        if (!names.length) continue;
        const cover = object(row.coverImage) ? row.coverImage : {};
        const image = [cover.extraLarge, cover.large, cover.medium].map(v=>httpsImage(v,'s4.anilist.co')).find(Boolean) || null;
        valid.push({ id:String(row.id), canonicalId:'anime:al:'+row.id, type:'anime', title:names[0],
            altTitles:[...new Set([...names,...titles(...(Array.isArray(row.synonyms)?row.synonyms.slice(0,20):[]))])],
            image, year:typeof row.seasonYear==='number' ? String(row.seasonYear) : null, format:str(row.format),
            href:'/watch/anime/'+row.id, rating:typeof row.averageScore==='number' && row.averageScore>=0 && row.averageScore<=100 ? (row.averageScore/10).toFixed(1) : null,
            genres:Array.isArray(row.genres)?row.genres.filter((x):x is string=>typeof x==="string"):[],
            provider:'anilist', anilist_id:row.id as number, mal_id:positiveId(row.idMal) ? row.idMal as number : null,
            // AniList catalog metadata is not a stream availability or language-track check.
            hasSub:false, hasDub:false });
    }
    if (value.length && !valid.length) throw new MetadataError(503,'Invalid anime metadata');
    return valid;
}
export type TmdbMedia = 'movie'|'tv'|'person';
export function tmdbRows(value: unknown, hint?: TmdbMedia): Row[] {
    if (!Array.isArray(value)) throw new MetadataError(503, 'Invalid TMDB results');
    const rows: Row[] = [];
    for (const row of array(value)) {
        if (!positiveId(row.id) || row.adult === true) continue;
        const type = row.media_type || hint;
        if (type !== 'movie' && type !== 'tv' && type !== 'person') continue;
        if (hint && type !== hint) continue;
        const name = type === 'movie' ? str(row.title) : str(row.name);
        if (!name.trim()) continue;
        rows.push({...row, media_type:type});
    }
    // A nonempty payload consisting solely of malformed records is a provider failure.
    if (value.length && !rows.length && !value.every(row => object(row) && positiveId(row.id) && (row.adult === true || (hint && typeof row.media_type === 'string' && row.media_type !== hint)))) throw new MetadataError(503, 'Invalid TMDB metadata');
    return rows;
}
export function tmdbItems(value: unknown, hint?: 'movie'|'tv'): UnifiedCatalogItem[] {
    return tmdbRows(value,hint).filter(r=>r.media_type !== 'person').map(row=>{
        const type = row.media_type as 'movie'|'tv';
        return {id:String(row.id),canonicalId:type+':tmdb:'+row.id,title:str(type==='movie'?row.title:row.name),
            altTitles:titles(row.original_title,row.original_name),overview:str(row.overview),image:tmdbImage(row.poster_path),
            type,year:str(type==='movie'?row.release_date:row.first_air_date).slice(0,4)||null,format:type.toUpperCase(),
            href:'/watch/'+type+'/'+row.id,rating:typeof row.vote_average==='number'&&row.vote_average>=0&&row.vote_average<=10?row.vote_average.toFixed(1):null,
            genre_ids:Array.isArray(row.genre_ids)?row.genre_ids.filter((x):x is number=>typeof x==="number"):[],
            provider:'tmdb',tmdb_id:row.id as number,hasSub:false,hasDub:false};
    });
}
export function anilistPage(data: Row) {
    if (!object(data.Page) || !Array.isArray(data.Page.media)) throw new MetadataError(503,'Invalid AniList page');
    const page = data.Page;
    const media = array(page.media);
    return {items:animeItems(page.media),media, hasNextPage:object(page.pageInfo) && page.pageInfo.hasNextPage===true};
}
export function animeShows(data: ReturnType<typeof anilistPage>): Row[] {
    const byId = new Map(data.media.map(row=>[String(row.id),row]));
    return data.items.map(item=>{
        const raw = byId.get(item.id);
        return {_id:item.id,id:item.id,showId:item.id,name:item.title,title:item.title,thumbnail:item.image,image:item.image,
            poster_path:item.image,year:item.year,vote_average:item.rating===null?undefined:Number(item.rating),type:'anime',media_type:'anime',provider:'anilist',__typename:'Show',status:raw?.status,format:raw?.format,
            episodes:typeof raw?.episodes==='number'?raw.episodes:null,synonyms:item.altTitles,
            availableEpisodes:{sub:0,dub:0}};
    });
}
const STATIC = new Set(['popular_movies','top_rated_movies','trending_movies','trending_all','trending_person','now_playing_movies','tv_popular','tv_top_rated','popular_tv','genre_action','genre_comedy','genre_romance','genre_horror','genre_animation','genre_scifi','network_213','network_2739','network_1024','network_2552','network_49','network_453','network_4330','network_3353']);
export async function staticRows(name: string, hint?: TmdbMedia): Promise<Row[]> {
    if (!STATIC.has(name)) return [];
    try {
        const raw = JSON.parse(await fs.readFile(path.join(process.cwd(),'public','data',name+'.json'),'utf8'));
        return tmdbRows(raw.results,hint);
    } catch { return []; }
}
export async function offlineSearch(query: string): Promise<Row[]> {
    const files = await Promise.all([
        staticRows('popular_movies','movie'),staticRows('top_rated_movies','movie'),staticRows('now_playing_movies','movie'),
        staticRows('tv_popular','tv'),staticRows('tv_top_rated','tv'),staticRows('trending_all'),
    ]);
    const q = query.normalize('NFKC').toLowerCase();
    const unique = new Map<string,Row>();
    for (const item of files.flat()) {
        if (item.media_type !== 'movie' && item.media_type !== 'tv') continue;
        if ([item.title,item.name,item.original_title,item.original_name].some(v=>str(v).normalize('NFKC').toLowerCase().includes(q)))
            unique.set(item.media_type+':'+item.id,item);
    }
    return [...unique.values()];
}
interface CacheEntry { value: unknown; freshUntil: number; expires: number }
const cache = new Map<string, CacheEntry>();
const pending = new Map<string,Promise<unknown>>();
const MAX_CACHE = 256, MAX_IN_FLIGHT = 64;
export async function cachedMetadata<T>(key: string, loader:()=>Promise<T>, ttlMs=300000, staleMs=3600000): Promise<{value:T;stale:boolean}> {
    const now = Date.now(), previous=cache.get(key);
    if (previous && previous.freshUntil>now) return {value:previous.value as T,stale:false};
    let current = pending.get(key);
    if (!current) {
        if (pending.size>=MAX_IN_FLIGHT) {
            if (previous && previous.expires>now) return {value:previous.value as T,stale:true};
            throw new MetadataError(503,'Metadata busy');
        }
        const load = Promise.resolve().then(loader).then(value=>{
            if (cache.size>=MAX_CACHE) cache.delete(cache.keys().next().value!);
            cache.set(key,{value,freshUntil:Date.now()+ttlMs,expires:Date.now()+staleMs});
            return value;
        });
        current = load.finally(()=>{pending.delete(key);});
        pending.set(key,current);
    }
    try { return {value:await current as T,stale:false}; }
    catch (error) { if (previous && previous.expires>Date.now() && !(error instanceof MetadataError && error.status===404)) return {value:previous.value as T,stale:true}; throw error; }
}
export const GENRES: Record<string, number> = {
    action:28, adventure:12, animation:16, comedy:35, crime:80, documentary:99, drama:18, family:10751,
    fantasy:14, history:36, horror:27, music:10402, mystery:9648, romance:10749, 'science fiction':878,
    'sci-fi':878, 'tv movie':10770, thriller:53, war:10752, western:37,
};
export function paginated(payload: Row, hint?: TmdbMedia): Row {
    const results=tmdbRows(payload.results,hint);
    return {results,page:positiveId(payload.page)?payload.page:1,total_pages:typeof payload.total_pages==='number'?payload.total_pages:0,total_results:typeof payload.total_results==='number'?payload.total_results:results.length};
}
export function snapshotPage(results: Row[]) { return {results,page:1,total_pages:1,total_results:results.length,fromFallback:true,metadataStatus:'snapshot'}; }
export async function metadataRoute(key:string, load:()=>Promise<Row>, fallback?:()=>Promise<Row>): Promise<Response> {
    try {
        const {value,stale}=await cachedMetadata(key,load);
        return Response.json({...value,metadataStatus:stale?'stale':'live'},{headers:stale?noCache:publicCache});
    } catch (error) {
        if (!(error instanceof MetadataError) || error.status>=500) {
            if (fallback) {
                try { return Response.json(await fallback(),{headers:noCache}); } catch { /* no matching snapshot */ }
            }
        }
        return errorResponse(error,{results:[],page:1,total_pages:0,total_results:0});
    }
}
export async function listRoute(request: Request, type:'movie'|'tv'): Promise<Response> {
    try {
        const p=new URL(request.url).searchParams;
        const category=choice(p.get('category'),type==='movie'?['popular','top_rated','now_playing','upcoming'] as const:['popular','top_rated','on_the_air','airing_today'] as const,'popular');
        const page=pageNumber(p.get('page'));
        const genre=p.get('genre');
        if(genre && !/^\d{1,6}$/.test(genre)) bad('Invalid genre');
        const endpoint=genre?'/discover/'+type:'/'+type+'/'+category;
        const params={page,include_adult:'false',...(genre?{with_genres:genre,sort_by:'popularity.desc'}:{})};
        const snapshot = type==='movie' ? ({popular:'popular_movies',top_rated:'top_rated_movies',now_playing:'now_playing_movies'} as Record<string,string>)[category] : category==='popular'?'tv_popular':category==='top_rated'?'tv_top_rated':undefined;
        return metadataRoute('list:'+JSON.stringify([type,category,page,genre]),async()=>paginated(await tmdb(endpoint,params),type),
            page===1&&!genre&&snapshot?async()=>{const rows=await staticRows(snapshot,type);if(!rows.length)throw Error();return snapshotPage(rows);}:undefined);
    } catch(error){return errorResponse(error,{results:[],page:1,total_pages:0,total_results:0});}
}
export const ANIME_STATUS=['FINISHED','RELEASING','NOT_YET_RELEASED','CANCELLED','HIATUS'] as const;
export const ANIME_FORMAT=['TV','TV_SHORT','MOVIE','SPECIAL','OVA','ONA','MUSIC'] as const;
export async function animeListRoute(request:Request,mode:'popular'|'trending'|'top'|'completed'|'recent'|'upcoming'|'search') {
    try {
        const p=new URL(request.url).searchParams,page=pageNumber(p.get('page'),200);
        const opts:Row={page,sort:[mode==='trending'?'TRENDING_DESC':mode==='top'?'SCORE_DESC':mode==='recent'?'UPDATED_AT_DESC':'POPULARITY_DESC']};
        if(mode==='completed')opts.status='FINISHED';
        if(mode==='recent')opts.status='RELEASING';
        if(mode==='upcoming'){opts.status='NOT_YET_RELEASED';opts.sort=['START_DATE'];}
        if(mode==='search') {
            const query=queryText(p.get('query')||p.get('q'));
            const genre=queryText(p.get('genre'),40);
            const status=p.get('status')?.toUpperCase();
            const format=p.get('format')?.toUpperCase();
            if(query){opts.search=query;opts.sort=['SEARCH_MATCH'];}
            if(genre)opts.genre=genre;
            if(status)opts.status=choice(status==='ONGOING'?'RELEASING':status==='COMPLETED'?'FINISHED':status,ANIME_STATUS,'RELEASING');
            if(format)opts.format=choice(format,ANIME_FORMAT,'TV');
            if(!query&&!genre&&!status&&!format)return Response.json({shows:[]},{headers:noCache});
        }
        const result=await cachedMetadata('anime-list:'+mode+':'+JSON.stringify(opts),async()=>anilistPage(await anilist(AL_LIST,opts)));
        return Response.json({shows:animeShows(result.value),hasNextPage:result.value.hasNextPage,metadataStatus:result.stale?'stale':'live'},{headers:result.stale?noCache:publicCache});
    }catch(error){return errorResponse(error,{shows:[]});}
}
