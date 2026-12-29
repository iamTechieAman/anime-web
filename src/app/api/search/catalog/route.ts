import {anilist,tmdb,anilistPage,tmdbItems,AL_LIST,cachedMetadata,staticRows,noCache,publicCache} from '@/lib/catalog/metadata';
import {deduplicateCatalogItems,type UnifiedCatalogItem} from '@/lib/catalog/unified-normalizer';
export async function GET() {
    const [anime,movie]=await Promise.allSettled([
        cachedMetadata('catalog:anilist',async()=>anilistPage(await anilist(AL_LIST,{page:1,sort:['TRENDING_DESC']})).items,1800000),
        cachedMetadata('catalog:tmdb',async()=>tmdbItems((await tmdb('/trending/all/day')).results),1800000),
    ]);
    const items:UnifiedCatalogItem[]=[];
    const providers:Record<string,string>={};
    if(anime.status==='fulfilled'){items.push(...anime.value.value);providers.anilist=anime.value.stale?'stale':'live';}
    else providers.anilist='unavailable';
    if(movie.status==='fulfilled'){items.push(...movie.value.value);providers.tmdb=movie.value.stale?'stale':'live';}
    else{
        const rows=await staticRows('trending_all');
        providers.tmdb=rows.length?'snapshot':'unavailable';
        items.push(...tmdbItems(rows));
    }
    if(Object.values(providers).every(v=>v==='unavailable'))return Response.json({results:[],count:0,error:'Metadata temporarily unavailable',providers},{status:503,headers:noCache});
    const results=deduplicateCatalogItems(items).map(item=>({...item,_searchTitle:item.title.toLowerCase().trim()}));
    return Response.json({results,count:results.length,providers},{headers:Object.values(providers).every(v=>v==='live')?publicCache:noCache});
}
