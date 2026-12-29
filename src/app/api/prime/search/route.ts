import {queryText,pageNumber,metadataRoute,paginated,tmdb,offlineSearch,snapshotPage,errorResponse,bad,GENRES,noCache} from '@/lib/catalog/metadata';
export async function GET(request:Request) {
    try {
        const p=new URL(request.url).searchParams;
        const query=queryText(p.get('q')||p.get('query'));
        const genre=p.get('genre')?.toLowerCase()||'';
        const status=p.get('status');
        const page=pageNumber(p.get('page'));
        if (genre && !GENRES[genre]) bad('Unknown genre filter');
        // Legacy navigation links use Completed/Ongoing for rated/new releases.
        // Prefer explicit labels rather than pretend to filter title production status.
        if(status&&!['Completed','Ongoing','Top Rated','New Releases'].includes(status))bad('Invalid list filter');
        const collection=status==='Completed'||status==='Top Rated'?'top_rated':status?'now_playing':null;
        if(!query && !genre && !collection) return Response.json({results:[],page:1,total_pages:0,total_results:0},{headers:noCache});
        const search = query ? '/search/multi' : genre ? '/discover/movie' : '/movie/'+collection;
        const params = {page,include_adult:'false',...(query?{query}:genre?{with_genres:GENRES[genre],sort_by:collection==='top_rated'?'vote_average.desc':'popularity.desc'}:{})};
        const filter=(row:Record<string,unknown>)=>row.media_type!=='person'&&(!genre||Array.isArray(row.genre_ids)&&row.genre_ids.includes(GENRES[genre]));
        return metadataRoute('prime-search:'+JSON.stringify([query.toLowerCase(),genre,page,collection]),async()=>{
            const result=paginated(await tmdb(search,params),query?undefined:'movie');
            result.results=(result.results as Record<string,unknown>[]).filter(filter);
            if(genre&&query){result.total_results=null;result.filteredPage=true;}
            if(collection)result.collection=collection;
            return result;
        },query&&page===1?async()=>{const rows=(await offlineSearch(query)).filter(filter);if(!rows.length)throw Error();return snapshotPage(rows.slice(0,20));}:undefined);
    }catch(error){return errorResponse(error,{results:[]});}
}
