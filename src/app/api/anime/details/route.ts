import {idParam,metadataRoute,anilist,animeItems,AL_FIELDS,MetadataError,object,str,errorResponse} from '@/lib/catalog/metadata';

// Public AniList catalogue facts only. No playable-source, download or embed links.
const query='query($id:Int!){ Media(id:$id,type:ANIME,isAdult:false){'+AL_FIELDS+' description(asHtml:false) } }';
export async function GET(request:Request){
    try{
        const p=new URL(request.url).searchParams,id=idParam(p.get('id'));
        if(Number(id)>2147483647)return errorResponse(new MetadataError(400,'Invalid AniList id'));
        return metadataRoute('anime-details:'+id,async()=>{
            const data=await anilist(query,{id:Number(id)});
            if(!object(data.Media)||String(data.Media.id)!==id)throw new MetadataError(404,'Anime not found');
            const m=data.Media,item=animeItems([m])[0];
            if(!item)throw new MetadataError(404,'Anime not found');
            return {id:item.id,title:item.title,name:item.title,description:str(m.description).replace(/<[^>]*>/g,'').slice(0,16000),
                poster:item.image,image:item.image,thumbnail:item.image,episodes:typeof m.episodes==='number'&&Number.isSafeInteger(m.episodes)&&m.episodes>0?m.episodes:null,
                status:str(m.status),format:str(m.format),year:item.year,rating:item.rating===null?null:Number(item.rating),genres:Array.isArray(m.genres)?m.genres.filter(v=>typeof v==='string').slice(0,30):[],
                anilist_id:item.anilist_id,mal_id:item.mal_id,provider:'anilist'};
        });
    }catch(error){return errorResponse(error);}
}
