import {choice,pageNumber,metadataRoute,paginated,tmdb,errorResponse,bad,staticRows,snapshotPage} from '@/lib/catalog/metadata';
const SORTS=['popularity.desc','popularity.asc','vote_average.desc','vote_average.asc','vote_count.desc','primary_release_date.desc','primary_release_date.asc','first_air_date.desc','first_air_date.asc','revenue.desc','revenue.asc','original_title.asc','original_title.desc','title.asc','title.desc','name.asc','name.desc'] as const;
export async function GET(request:Request) {
    try {
        const p=new URL(request.url).searchParams;
        const type=choice(p.get('media_type'),['movie','tv'] as const,'movie');
        const sort=choice(p.get('sort_by'),SORTS,'popularity.desc');
        const page=pageNumber(p.get('page'));
        const network=p.get('network_id'), genre=p.get('genre_id'), year=p.get('year'), vote=p.get('vote_average_gte'), provider=p.get('watch_provider_id'), language=p.get('with_original_language'), region=p.get('watch_region')||'US';
        for(const id of [network,genre,provider]) if(id && !/^\d{1,6}(?:[,|]\d{1,6}){0,9}$/.test(id)) bad('Invalid provider or genre filter');
        if(year&&(!/^\d{4}$/.test(year)||Number(year)<1888||Number(year)>2100))bad('Invalid year');
        if(vote&&(!/^\d(?:\.\d{1,2})?$|^10(?:\.0{1,2})?$/.test(vote)||Number(vote)>10))bad('Invalid vote');
        if(language&&!/^[a-z]{2}$/.test(language))bad('Invalid language');
        if(!/^[A-Z]{2}$/.test(region))bad('Invalid region');
        const networkMap:Record<string,string>={'213':'8','2739':'337','1024':'9','2552':'350','49':'384','453':'15','4330':'531'};
        const watchProvider=provider||(type==='movie'&&network?networkMap[network]:undefined);
        if(type==='movie'&&network&&!watchProvider)bad('Unknown movie network');
        const params:Record<string,string|number>={page,sort_by:sort,'vote_count.gte':50,include_adult:'false'};
        if(network&&type==='tv')params.with_networks=network;
        if(watchProvider){params.with_watch_providers=watchProvider;params.watch_region=region;}
        if(genre)params.with_genres=genre;
        if(year)params[type==='movie'?'primary_release_year':'first_air_date_year']=year;
        if(vote)params['vote_average.gte']=vote;
        if(language)params.with_original_language=language;
        // Only same query snapshots, never generic action for an arbitrary filter.
        const genreFile:Record<string,string>={'28':'genre_action','35':'genre_comedy','10749':'genre_romance','27':'genre_horror','16':'genre_animation','878':'genre_scifi'};
        let snapshot:string|undefined;
        if(page===1&&sort==='popularity.desc'&&!year&&!vote&&!language&&!provider){
            if(type==='tv'&&network&&!genre)snapshot='network_'+network;
            else if(type==='movie'&&!network&&genre)snapshot=genreFile[genre];
            else if(!network&&!genre)snapshot=type==='movie'?'popular_movies':'tv_popular';
        }
        return metadataRoute('discover:'+JSON.stringify([type,params]),async()=>paginated(await tmdb('/discover/'+type,params),type),
            snapshot?async()=>{const rows=await staticRows(snapshot!,type);if(!rows.length)throw Error();return snapshotPage(rows);}:undefined);
    }catch(error){return errorResponse(error,{results:[]});}
}
