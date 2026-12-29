import {AL_FIELDS,anilist,anilistPage,animeShows,cachedMetadata,errorResponse,noCache,publicCache} from '@/lib/catalog/metadata';
export async function GET() {
    try {
        const result=await cachedMetadata('anime:home',async()=>{
            const data=await anilist(`query { trending: Page(page:1,perPage:20){media(sort:POPULARITY_DESC,type:ANIME,isAdult:false){${AL_FIELDS}}} latest:Page(page:1,perPage:20){media(sort:TRENDING_DESC,type:ANIME,status:RELEASING,isAdult:false){${AL_FIELDS}}}}`);
            return {trending:animeShows(anilistPage({Page:data.trending})),latest:animeShows(anilistPage({Page:data.latest})),slides:[]};
        });
        return Response.json({...result.value,metadataStatus:result.stale?'stale':'live'},{headers:result.stale?noCache:publicCache});
    }catch(error){return errorResponse(error,{trending:[],latest:[],slides:[]});}
}
