import {idParam,choice,metadataRoute,tmdb,errorResponse,MetadataError,array,object,str,staticRows,tmdbRows} from '@/lib/catalog/metadata';
export async function GET(request:Request) {
    try{
        const p=new URL(request.url).searchParams;
        const id=idParam(p.get('id'));
        const raw=p.get('type')?.toLowerCase();
        const type=choice(raw==='series'||raw==='show'?'tv':raw||null,['movie','tv'] as const,'movie');
        const region=choice(p.get('region'),['IN','US','GB','CA','AU','JP'] as const,'IN');
        return metadataRoute('details:'+JSON.stringify([type,id,region]),async()=>{
            // Same numeric IDs can refer to different titles in TMDB's movie and TV namespaces.
            // Never silently resolve to another type. Append official supplementary metadata in one call.
            const data=await tmdb('/'+type+'/'+id,{append_to_response:'credits,videos,similar,recommendations,keywords,watch/providers'});
            if(String(data.id)!==id||!str(type==='movie'?data.title:data.name).trim())throw new MetadataError(503,'Content identity mismatch');
            const {credits,videos,similar,recommendations,keywords,'watch/providers':availability,...details}=data;
            const credit=object(credits)?credits:{};
            const video=object(videos)?array(videos.results):[];
            const trailer=video.find(v=>v.site==='YouTube'&&v.type==='Trailer'&&/^[A-Za-z0-9_-]{11}$/.test(str(v.key)));
            const kw=object(keywords)?array(keywords.keywords||keywords.results):[];
            const providers=object(availability)&&object(availability.results)&&object(availability.results[region])?availability.results[region]:{};
            const watchProviders=[...array(providers.flatrate),...array(providers.free),...array(providers.ads)].slice(0,8);
            const rec=object(recommendations)&&Array.isArray(recommendations.results)?tmdbRows(recommendations.results,type):[];
            const sim=object(similar)&&Array.isArray(similar.results)?tmdbRows(similar.results,type):[];
            return {...details,resolvedType:type, ...(type==='tv'&&Array.isArray(details.episode_run_time)&&details.episode_run_time.length?{episode_runtime:details.episode_run_time[0]}:{}),
                cast:array(credit.cast).slice(0,30),crew:array(credit.crew).slice(0,10),trailer:trailer?{key:trailer.key,name:trailer.name,site:trailer.site}:null,
                similar:sim.slice(0,12),recommendations:rec.slice(0,12),keywords:kw,watch_providers:watchProviders,watch_provider_region:region};
        },async()=>{
            // Static catalog has summaries, not verified seasons/episodes. Return ONLY retained fields.
            const lists=await Promise.all(type==='movie'?[staticRows('popular_movies','movie'),staticRows('top_rated_movies','movie'),staticRows('trending_all')]:[staticRows('tv_popular','tv'),staticRows('tv_top_rated','tv'),staticRows('trending_all')]);
            const row=lists.flat().find(v=>v.media_type===type&&String(v.id)===id);
            if(!row)throw Error();
            return {...row,resolvedType:type,cast:[],crew:[],trailer:null,similar:[],recommendations:[],keywords:[],watch_providers:[],fromFallback:true,metadataStatus:'snapshot'};
        });
    }catch(error){return errorResponse(error);}
}
