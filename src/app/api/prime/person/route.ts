import {idParam,metadataRoute,tmdb,errorResponse,MetadataError,object} from '@/lib/catalog/metadata';
export async function GET(request:Request) {
    try{
        const id=idParam(new URL(request.url).searchParams.get('id'));
        return metadataRoute('person:'+id,async()=>{
            const data=await tmdb('/person/'+id,{append_to_response:'combined_credits'});
            if(String(data.id)!==id)throw new MetadataError(503,'Person identity mismatch');
            const {combined_credits,...bio}=data;
            return {bio,credits:object(combined_credits)?combined_credits:null};
        });
    }catch(error){return errorResponse(error,{bio:null,credits:null});}
}
