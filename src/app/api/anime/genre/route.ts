import {queryText,pageNumber,anilist,anilistPage,animeShows,AL_LIST,GENRES,tmdb,tmdbItems,cachedMetadata,errorResponse,bad,noCache,publicCache} from '@/lib/catalog/metadata';
export async function GET(request:Request){
    try{
        const p=new URL(request.url).searchParams,genre=queryText(p.get('name'),40),page=pageNumber(p.get('page'),200);
        if(!genre)bad('Genre name is required');
        const genreId=GENRES[genre.toLowerCase()];
        const [anime,movies]=await Promise.allSettled([
            cachedMetadata('genre:al:'+genre.toLowerCase()+':'+page,async()=>anilistPage(await anilist(AL_LIST,{page,genre,sort:['POPULARITY_DESC']}))),
            genreId?cachedMetadata('genre:tmdb:'+genreId+':'+page,async()=>tmdbItems((await tmdb('/discover/movie',{with_genres:genreId,page,include_adult:'false'})).results,'movie')):Promise.resolve({value:[],stale:false}),
        ]);
        const shows:Record<string,unknown>[]=[];
        if(anime.status==='fulfilled')shows.push(...animeShows(anime.value.value));
        if(movies.status==='fulfilled')shows.push(...movies.value.value.map(item=>({_id:'tmdb:movie:'+item.id,id:item.id,name:item.title,thumbnail:item.image,availableEpisodes:{sub:0,dub:0},provider:'tmdb',__typename:'Movie',type:'Movie'})));
        if(!shows.length&&anime.status==='rejected'&&(movies.status==='rejected'||!genreId))return Response.json({shows,error:'Metadata temporarily unavailable'},{status:503,headers:noCache});
        const partial=anime.status==='rejected'||movies.status==='rejected'||anime.value.stale||movies.value.stale;
        return Response.json({shows,metadataStatus:partial?'partial':'live'},{headers:partial?noCache:publicCache});
    }catch(error){return errorResponse(error,{shows:[]});}
}
