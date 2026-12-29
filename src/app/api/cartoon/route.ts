import {queryText,pageNumber,tmdb,tmdbItems,cachedMetadata,staticRows,publicCache,noCache,errorResponse} from '@/lib/catalog/metadata';
import {deduplicateCatalogItems} from '@/lib/catalog/unified-normalizer';

// Animated title metadata only, no scraping or playback URL.
export async function GET(request:Request) {
  try {
    const p=new URL(request.url).searchParams, q=queryText(p.get('q')), page=pageNumber(p.get('page'));
    const params:Record<string,string|number>=q?{query:q,page,include_adult:'false'}:{with_genres:16,page,sort_by:'popularity.desc',include_adult:'false'};
    const fetched=await Promise.allSettled((['movie','tv'] as const).map(type=>cachedMetadata(
      'cartoon:'+JSON.stringify([type,params]),async()=>{
        const result=await tmdb((q?'/search/':'/discover/')+type,params);
        const rows=result.results;
        if(!Array.isArray(rows))throw Error('Invalid metadata');
        return tmdbItems(q?rows.filter(item=>item&&typeof item==='object'&&Array.isArray(item.genre_ids)&&item.genre_ids.includes(16)):rows,type);
      }
    )));
    let items=fetched.flatMap(r=>r.status==='fulfilled'?r.value.value:[]);
    let source=fetched.every(r=>r.status==='fulfilled'&&!r.value.stale)?'live':'partial';
    if(!items.length&&fetched.every(r=>r.status==='rejected')&&!q&&page===1){
      const rows=await staticRows('genre_animation','movie');items=tmdbItems(rows,'movie');source=items.length?'snapshot':'unavailable';
    }else if(fetched.every(r=>r.status==='rejected'))source='unavailable';
    if(source==='unavailable')return Response.json({shows:[],metadataStatus:source,error:'Animation metadata unavailable'},{status:503,headers:noCache});
    const shows=deduplicateCatalogItems(items).map(x=>({ _id:x.id,name:x.title,thumbnail:x.image,type:x.type,provider:'tmdb',is_series:x.type==='tv',description:x.overview,rating:x.rating?Number(x.rating):null,year:x.year }));
    return Response.json({shows,metadataStatus:source},{headers:source==='live'?publicCache:noCache});
  }catch(error){return errorResponse(error,{shows:[]});}
}
