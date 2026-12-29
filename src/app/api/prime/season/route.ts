import {idParam,metadataRoute,tmdb,errorResponse,bad,MetadataError,array,positiveId} from '@/lib/catalog/metadata';
export async function GET(request:Request) {
    try{
        const p=new URL(request.url).searchParams,id=idParam(p.get('id')),season=p.get('season')||'1';
        if(!/^\d{1,3}$/.test(season))bad('Invalid season');
        return metadataRoute('season:'+id+':'+Number(season),async()=>{
            const data=await tmdb('/tv/'+id+'/season/'+Number(season));
            if(data.season_number!==Number(season)||!Array.isArray(data.episodes))throw new MetadataError(503,'Invalid season metadata');
            return {...data,episodes:array(data.episodes).filter(e=>positiveId(e.id)&&typeof e.episode_number==='number'&&e.episode_number>0)};
        });
    }catch(error){return errorResponse(error,{episodes:[]});}
}
