import {choice,pageNumber,metadataRoute,paginated,tmdb,staticRows,snapshotPage,errorResponse} from '@/lib/catalog/metadata';
export async function GET(request:Request) {
    try {
        const p=new URL(request.url).searchParams;
        const type=choice(p.get('type'),['all','movie','tv','person'] as const,'all');
        const window=choice(p.get('window'),['day','week'] as const,'week');
        const page=pageNumber(p.get('page'));
        const snapshot = type==='all'?'trending_all':type==='movie'?'trending_movies':type==='person'?'trending_person':null;
        return metadataRoute('trending:'+JSON.stringify([type,window,page]),async()=>paginated(await tmdb('/trending/'+type+'/'+window,{page}),type==='all'?undefined:type),
            page===1&&snapshot?async()=>{const rows=await staticRows(snapshot,type==='all'?undefined:type);if(!rows.length)throw Error();return snapshotPage(rows);}:undefined);
    } catch(error){return errorResponse(error,{results:[]});}
}
