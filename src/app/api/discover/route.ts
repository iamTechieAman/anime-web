import {queryText,bad,errorResponse,noCache,tmdb,tmdbRows,anilist,anilistPage,AL_LIST,cachedMetadata,offlineSearch,GENRES,staticRows} from '@/lib/catalog/metadata';

// A bounded keyword-based recommendation search. It does not search playback
// providers, or claim that arbitrary genres imply an available licensed stream.
const aliases:Record<string,string>={funny:'comedy',scary:'horror',romantic:'romance',magic:'fantasy',space:'science fiction','sci-fi':'science fiction',scifi:'science fiction'};
const stop=new Set(['i','want','to','watch','a','some','the','with','and','or','but','in','on','at','good','best','like','similar','movie','movies','show','shows','anime','series','recommend','me','find','give','tv','please']);
export async function GET(request:Request){
    try{
        const p=new URL(request.url).searchParams;
        const prompt=queryText(p.get('prompt')||p.get('q')||p.get('query')||p.get('mood'),200);
        if(prompt.length<2)bad('Prompt too short');
        const lower=prompt.toLowerCase(),words:string[]=lower.match(/[\p{L}\p{N}-]+/gu)||[];
        const mode=words.includes('anime')?'anime':words.some(w=>['tv','series','show','shows'].includes(w))?'tv':'movie';
        const genre=words.map(w=>aliases[w]||w).find(w=>GENRES[w]!==undefined);
        const search=words.filter(w=>!stop.has(w)&&!GENRES[aliases[w]||w]).join(' ');
        const data=await (async()=>{
            try {
                const result=await cachedMetadata('discovery:'+lower,async()=>{
                    if(mode==='anime'){
                        const alGenre=genre==='science fiction'?'Sci-Fi':genre?genre[0].toUpperCase()+genre.slice(1):undefined;
                        const page=anilistPage(await anilist(AL_LIST,{page:1,search:search||undefined,genre:alGenre,sort:[search?'SEARCH_MATCH':'POPULARITY_DESC']}));
                        return page.items.map(i=>({id:i.id,title:i.title,name:i.title,poster_path:i.image,media_type:'anime',provider:'anilist',canonicalId:i.canonicalId}));
                    }
                    const tvGenre:Record<string,number>={action:10759,adventure:10759,fantasy:10765,'science fiction':10765,war:10768};
                    const genreId=genre?(mode==='tv'?tvGenre[genre]||GENRES[genre]:GENRES[genre]):undefined;
                    const rows=tmdbRows((await tmdb(search?'/search/'+mode:genreId?'/discover/'+mode:'/'+mode+'/popular',{
                        page:1,include_adult:'false',...(search?{query:search}:genreId?{with_genres:genreId,sort_by:'popularity.desc'}:{})
                    })).results,mode);
                    return genreId&&search?rows.filter(r=>Array.isArray(r.genre_ids)&&r.genre_ids.includes(genreId)):rows;
                });
                return {results:result.value.slice(0,10),metadataStatus:result.stale?'stale':'live'};
            }catch(error){
                if(mode==='anime')throw error;
                const fileByGenre:Record<string,string>={action:'genre_action',comedy:'genre_comedy',romance:'genre_romance',horror:'genre_horror',animation:'genre_animation','science fiction':'genre_scifi'};
                const rows=search?(await offlineSearch(search)).filter(r=>r.media_type===mode&&(!genre||Array.isArray(r.genre_ids)&&r.genre_ids.includes(GENRES[genre]))):mode==='movie'&&genre&&fileByGenre[genre]?await staticRows(fileByGenre[genre],'movie') : [];
                if(!rows.length)throw error;
                return {results:rows.slice(0,10),metadataStatus:'snapshot'};
            }
        })();
        return Response.json({...data,method:'keyword'},{headers:noCache});
    }catch(error){return errorResponse(error,{results:[]});}
}
