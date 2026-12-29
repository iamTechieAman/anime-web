import {choice,pageNumber,anilist,anilistPage,animeShows,AL_LIST,tmdb,tmdbItems,cachedMetadata,errorResponse,bad,noCache,publicCache} from '@/lib/catalog/metadata';
export async function GET(request:Request){
    try{
        const p=new URL(request.url).searchParams;
        const letter=(p.get('letter')||'all').toLowerCase();
        if(!/^(all|0-9|[a-z])$/.test(letter))bad('Invalid letter');
        const page=pageNumber(p.get('page'),200),tab=choice(p.get('tab'),['everything','movies','anime'] as const,'everything');
        // Neither documented API offers a true A–Z cursor; this is best-effort filtering on current search results,
        // explicitly not represented as exhaustive alphabetical inventory.
        const search=letter==='all'?undefined:letter==='0-9'?'1':letter;
        const matches=(title:unknown)=>typeof title==='string'&&(letter==='all'||(letter==='0-9'?/^\d/.test(title):title.toLowerCase().startsWith(letter)));
        const [anime,movies,tv]=await Promise.allSettled([
            tab==='movies'?Promise.resolve({value:null,stale:false}):cachedMetadata('az:al:'+letter+':'+page,async()=>anilistPage(await anilist(AL_LIST,{page,search,sort:search?['SEARCH_MATCH']:['POPULARITY_DESC']}))),
            ...(['movie','tv'] as const).map(type=>tab==='anime'?Promise.resolve({value:[],stale:false}):cachedMetadata('az:'+type+':'+letter+':'+page,async()=>tmdbItems((await tmdb(search?'/search/'+type:'/'+type+'/popular',{page,include_adult:'false',...(search?{query:search}:{})})).results,type)))
        ]) as [PromiseSettledResult<{value:ReturnType<typeof anilistPage>|null;stale:boolean}>,PromiseSettledResult<{value:ReturnType<typeof tmdbItems>;stale:boolean}>,PromiseSettledResult<{value:ReturnType<typeof tmdbItems>;stale:boolean}>];
        const animeRows=anime.status==='fulfilled'&&anime.value.value?animeShows(anime.value.value).filter(row=>matches(row.name)):[];
        const movieRows=[movies,tv].flatMap(r=>r.status==='fulfilled'?r.value.value:[]).filter(item=>matches(item.title)).map(item=>({_id:'tmdb:'+item.type+':'+item.id,name:item.title,thumbnail:item.image,availableEpisodes:{sub:0,dub:0},provider:'tmdb',__typename:item.type==='movie'?'Movie':'Show',type:item.type==='movie'?'Movie':'TV Show'}));
        const partial=[anime,movies,tv].some(r=>r.status==='rejected'||r.value.stale);
        const relevant=[...(tab==='movies'?[]:[anime]),...(tab==='anime'?[]:[movies,tv])];
        if(relevant.every(r=>r.status==='rejected'))return Response.json({shows:[],animeCount:0,movieCount:0,error:'Metadata temporarily unavailable'},{status:503,headers:noCache});
        const shows=[...animeRows,...movieRows].sort((a,b)=>String(a.name).localeCompare(String(b.name)));
        return Response.json({shows,animeCount:animeRows.length,movieCount:movieRows.length,approximate:letter!=='all',metadataStatus:partial?'partial':'live'},{headers:partial?noCache:publicCache});
    }catch(error){return errorResponse(error,{shows:[]});}
}
