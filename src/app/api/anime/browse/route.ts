import { AL_FIELDS, anilist, anilistPage, animeShows, bad, cachedMetadata, choice, errorResponse, noCache, pageNumber, publicCache } from '@/lib/catalog/metadata';

const SORTS = {'popularity.desc':'POPULARITY_DESC','vote_average.desc':'SCORE_DESC','primary_release_date.desc':'START_DATE_DESC','primary_release_date.asc':'START_DATE','original_title.asc':'TITLE_ROMAJI'} as const;
const GENRES: Record<string,string> = {'28':'Action','12':'Adventure','35':'Comedy','18':'Drama','14':'Fantasy','27':'Horror','10402':'Music','9648':'Mystery','10749':'Romance','878':'Sci-Fi','53':'Thriller'};
const QUERY = `query($page:Int,$genre:String,$seasonYear:Int,$sort:[MediaSort]){Page(page:$page,perPage:20){pageInfo{hasNextPage currentPage} media(type:ANIME,isAdult:false,genre:$genre,seasonYear:$seasonYear,sort:$sort){${AL_FIELDS}}}}`;
export async function GET(request: Request) {
  try {
    const p = new URL(request.url).searchParams;
    const page = pageNumber(p.get('page'),200);
    const sort = choice(p.get('sort_by'),Object.keys(SORTS) as (keyof typeof SORTS)[],'popularity.desc');
    const genreId = p.get('genre_id');
    const genre = genreId ? GENRES[genreId] : undefined;
    if (genreId && !genre) bad('Unsupported anime genre');
    const year = p.get('year');
    if (year && (!/^\d{4}$/.test(year) || Number(year)<1900 || Number(year)>2100)) bad('Invalid year');
    const variables = {page, sort:[SORTS[sort]], ...(genre ? {genre}:{}), ...(year ? {seasonYear:Number(year)}:{})};
    const result = await cachedMetadata('anime:browse:'+JSON.stringify(variables), async()=>anilistPage(await anilist(QUERY,variables)));
    const rows = animeShows(result.value);
    return Response.json({results:rows,page,total_pages:page+(result.value.hasNextPage && page<200?1:0),total_results:0,metadataStatus:result.stale?'stale':'live'}, {headers:result.stale?noCache:publicCache});
  } catch(error) { return errorResponse(error,{results:[],total_pages:0,total_results:0}); }
}
