import {anilist,tmdb,anilistPage,tmdbItems,AL_LIST,cachedMetadata,offlineSearch,queryText,GENRES,bad,errorResponse,noCache,publicCache} from '@/lib/catalog/metadata';
import {deduplicateCatalogItems,normalizeSearchKey,type UnifiedCatalogItem} from '@/lib/catalog/unified-normalizer';

function score(item:UnifiedCatalogItem, query:string) {
    return Math.max(...[item.title,...(item.altTitles||[])].map(title=>{
        const label=normalizeSearchKey(title);
        return label===query?100:label.startsWith(query)?60:label.includes(query)?30:0;
    }));
}
export async function GET(request:Request) {
    try {
        const p=new URL(request.url).searchParams;
        const query=queryText(p.get('q')||p.get('query'));
        const genre=p.get('genre')?.trim().toLowerCase()||'';
        if(genre && !Object.hasOwn(GENRES,genre))bad('Unknown genre filter');
        const rawLimit=p.get('limit')||'10';
        if(!/^[1-9]\d?$/.test(rawLimit)||Number(rawLimit)>40)bad('Invalid search limit');
        const limit=Number(rawLimit);
        if(query.length<2)return Response.json({results:[]},{headers:noCache});
        const [anime,movie]=await Promise.allSettled([
            cachedMetadata('unified:anilist:'+query.toLowerCase(),async()=>anilistPage(await anilist(AL_LIST,{page:1,search:query,sort:['SEARCH_MATCH']})).items),
            cachedMetadata('unified:tmdb:'+query.toLowerCase(),async()=>tmdbItems((await tmdb('/search/multi',{query,page:1,include_adult:'false'})).results)),
        ]);
        const items:UnifiedCatalogItem[]=[];
        const providers:Record<string,string>={};
        if(anime.status==='fulfilled'){items.push(...anime.value.value);providers.anilist=anime.value.stale?'stale':'live';}
        else providers.anilist='unavailable';
        if(movie.status==='fulfilled'){items.push(...movie.value.value);providers.tmdb=movie.value.stale?'stale':'live';}
        else {
            providers.tmdb='unavailable';
            const saved=await offlineSearch(query);
            if(saved.length){items.push(...tmdbItems(saved));providers.tmdb='snapshot';}
        }
        if(Object.values(providers).every(v=>v==='unavailable'))return Response.json({results:[],providers,error:'Metadata temporarily unavailable'},{status:503,headers:noCache});
        const q=normalizeSearchKey(query);
        const results=deduplicateCatalogItems(items)
            .filter(item=>!genre||(item.type==='anime'?item.genres?.some(g=>g.toLowerCase()===genre):item.genre_ids?.includes(GENRES[genre])))
            .sort((a,b)=>score(b,q)-score(a,q)).slice(0,limit);
        return Response.json({results,providers},{headers:Object.values(providers).every(v=>v==='live')?publicCache:noCache});
    }catch(error){return errorResponse(error,{results:[]});}
}
