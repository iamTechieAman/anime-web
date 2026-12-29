import {anilist,anilistPage,AL_LIST,queryText,errorResponse,cachedMetadata,bad,noCache,publicCache} from '@/lib/catalog/metadata';
export async function GET(request:Request) {
    try {
        const p=new URL(request.url).searchParams, query=queryText(p.get('q')), requested=p.get('limit')||'30';
        if(!query)bad('Query parameter q is required');
        if(!/^\d{1,2}$/.test(requested)||Number(requested)<1||Number(requested)>60)bad('Invalid limit');
        const provider=p.get('providers');
        if(provider&&provider!=='anilist')bad('Only authorized anime metadata provider supported: anilist');
        const {value,stale}=await cachedMetadata('anime-search:'+query.toLowerCase(),async()=>{
            const d=anilistPage(await anilist(AL_LIST,{page:1,search:query,sort:['SEARCH_MATCH']}));
            return d.items;
        });
        const results=value.slice(0,Number(requested));
        return Response.json({results,total:value.length,query,providers:['anilist'],metadataStatus:stale?'stale':'live'},{headers:stale?noCache:publicCache});
    }catch(error){return errorResponse(error,{results:[]});}
}
