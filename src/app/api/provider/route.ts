import {choice,pageNumber,tmdb,tmdbRows,cachedMetadata,publicCache,noCache,errorResponse} from '@/lib/catalog/metadata';

const providers:Record<string,{id:number,label:string}> = {
  netflix:{id:8,label:'Netflix'}, prime:{id:9,label:'Prime Video'}, disney:{id:337,label:'Disney+'},
  crunchyroll:{id:283,label:'Crunchyroll'}, hulu:{id:15,label:'Hulu'}, hbo:{id:1899,label:'HBO Max'},
  appletv:{id:350,label:'Apple TV+'}, paramount:{id:531,label:'Paramount+'}, peacock:{id:386,label:'Peacock'},
};
export async function GET(request:Request) {
  try{
    const p=new URL(request.url).searchParams,page=pageNumber(p.get('page'));
    const provider=choice(p.get('provider'),[...Object.keys(providers),'toonplayer'],'netflix');
    const region=choice(p.get('region'),['IN','US','GB','CA','AU','JP'],'IN');
    const known=providers[provider];
    if(!known)return Response.json({provider,label:'ToonPlayer',metadataStatus:'unavailable',movies:[],tv:[],topRated:[],trending:[],popular:[],error:'No verified original or provider catalogue configured'},{status:503,headers:noCache});
    const params={page,include_adult:'false',with_watch_providers:known.id,watch_region:region,sort_by:'popularity.desc'};
    const results=await Promise.allSettled((['movie','tv','movie','tv'] as const).map((type,i)=>cachedMetadata(
      'provider:'+JSON.stringify([provider,region,page,type,i>=2]),async()=>{
        const result=await tmdb('/discover/'+type,{...params,sort_by:i>=2?'vote_average.desc':'popularity.desc',...(i>=2?{'vote_count.gte':50}:{})});
        return tmdbRows(result.results,type);
      }
    )));
    if(results.every(r=>r.status==='rejected'))return Response.json({provider,label:known.label,metadataStatus:'unavailable',movies:[],tv:[],topRated:[],trending:[],popular:[],error:'Provider metadata unavailable'},{status:503,headers:noCache});
    const rows=results.map(r=>r.status==='fulfilled'?r.value.value:[]);
    const [movies,tv,topMovies,topTv]=rows;
    const metadataStatus=results.every(r=>r.status==='fulfilled'&&!r.value.stale)?'live':'partial';
    return Response.json({provider,label:known.label,region,metadataStatus,movies,tv,topRated:[...topMovies,...topTv].slice(0,20),trending:[...movies.slice(0,8),...tv.slice(0,8)],popular:[...movies.slice(0,10),...tv.slice(0,10)],isAnime:provider==='crunchyroll'},{headers:metadataStatus==='live'?publicCache:noCache});
  }catch(error){return errorResponse(error,{movies:[],tv:[]});}
}
