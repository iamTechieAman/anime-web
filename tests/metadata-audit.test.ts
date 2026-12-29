import test from 'node:test';
import assert from 'node:assert/strict';
import {GET as unified} from '../src/app/api/search/unified/route';
import {GET as details} from '../src/app/api/prime/details/route';
import {GET as season} from '../src/app/api/prime/season/route';
import {GET as movies} from '../src/app/api/prime/movies/route';
import {GET as discover} from '../src/app/api/discover/route';
import {deduplicateCatalogItems,normalizeSearchKey} from '../src/lib/catalog/unified-normalizer';
import {tmdbItems,animeItems,cachedMetadata,boundedJson} from '../src/lib/catalog/metadata';
const req=(path:string)=>new Request('https://example.test/api/'+path);
const movie={id:21,title:'Fixture',release_date:'2024-01-01',media_type:'movie',adult:false};
const anime={id:21,idMal:34,title:{english:'Fixture',native:'映画'},format:'TV',seasonYear:2024,isAdult:false,coverImage:{large:'https://s4.anilist.co/file/example.jpg'}};
const al={data:{Page:{media:[anime],pageInfo:{hasNextPage:false}}}};
process.env.TMDB_API_KEY='fixture-only';delete process.env.TMDB_READ_ACCESS_TOKEN;
test('unified: official hosts only, namespaced IDs, valid images, no stream claim and coalesced same query',async()=>{
    const seen:string[]=[];
    global.fetch=async(input,init)=>{const u=new URL(String(input));seen.push(u.hostname);assert.equal(init?.redirect,'error');return Response.json(u.hostname==='graphql.anilist.co'?al:{results:[movie]});};
    const [a,b]=await Promise.all([unified(req('search/unified?q=Fixture')),unified(req('search/unified?q=fixture'))]);
    assert.equal(a.status,200);assert.equal(b.status,200);
    const data=await a.json();assert.equal(data.results.length,2);assert.deepEqual(data.providers,{anilist:'live',tmdb:'live'});
    assert.deepEqual([...seen].sort(),['api.themoviedb.org','graphql.anilist.co']);assert(data.results.every((r:{hasSub:boolean;hasDub:boolean})=>!r.hasSub&&!r.hasDub));
});
test('invalid filters never call remote',async()=>{global.fetch=async()=>{throw Error('unexpected')};assert.equal((await movies(req('prime/movies?page=0'))).status,400);assert.equal((await details(req('prime/details?id=../../bad'))).status,400);});
test('all-unavailable returns 503 and no-store',async()=>{global.fetch=async()=>new Response('fail',{status:429});const r=await unified(req('search/unified?q=zzznomatchfixture'));assert.equal(r.status,503);assert.equal(r.headers.get('cache-control'),'no-store');});
test('partial provider data exposes unavailable provider',async()=>{global.fetch=async(input)=>new URL(String(input)).hostname==='graphql.anilist.co'?Response.json(al):new Response(null,{status:503});const r=await unified(req('search/unified?q=zzzyesfixture'));assert.equal(r.status,200);assert.equal((await r.json()).providers.tmdb,'unavailable');assert.equal(r.headers.get('cache-control'),'no-store');});
test('details never cross movie/TV ID namespace and season never fabricates episodes',async()=>{const paths:string[]=[];global.fetch=async(input)=>{paths.push(new URL(String(input)).pathname);return new Response(null,{status:404});};assert.equal((await details(req('prime/details?type=tv&id=999999999'))).status,404);assert.deepEqual(paths,['/3/tv/999999999']);assert.equal((await season(req('prime/season?id=999999999&season=1'))).status,404);assert.equal(paths.at(-1),'/3/tv/999999999/season/1');});
test('malformed TMDB and AniList payload rejected',()=>{assert.throws(()=>tmdbItems([{id:33,media_type:'movie'}]));assert.throws(()=>tmdbItems([null]));assert.throws(()=>animeItems([{id:33,title:{}}]));});
test('distinct IDs never merge and multilingual keys retained',()=>{const items=tmdbItems([movie,{...movie,id:22}]);assert.equal(deduplicateCatalogItems(items).length,2);assert.equal(normalizeSearchKey('映画'), '映画');});
test('bounded stale fallback is not labeled live',async()=>{await cachedMetadata('stale-test',async()=>42,0,1000);const result=await cachedMetadata('stale-test',async()=>{throw Error('failed')});assert.deepEqual(result,{value:42,stale:true});});
test('response size cap rejects oversized data',async()=>{global.fetch=async()=>new Response('a'.repeat(2*1024*1024+1));await assert.rejects(boundedJson('https://example.test',{}));});
test('discover returns verified metadata identities, not fake anime type',async()=>{global.fetch=async(input)=>{assert.equal(new URL(String(input)).hostname,'api.themoviedb.org');return Response.json({results:[movie]});};const r=await discover(req('discover?prompt=watch%20fixture'));assert.equal(r.status,200);const data=await r.json();assert.equal(data.method,'keyword');assert.equal(data.results[0].media_type,'movie');});

import {GET as animeDetails} from '../src/app/api/anime/details/route';
test('AniList detail endpoint validates requested numeric identity and returns only facts',async()=>{
    global.fetch=async(input,init)=>{assert.equal(new URL(String(input)).hostname,'graphql.anilist.co');assert.deepEqual(JSON.parse(String(init?.body)).variables,{id:21});return Response.json({data:{Media:{...anime,episodes:12,description:'<i>Fixture</i>',genres:['Action']}}});};
    const r=await animeDetails(req('anime/details?id=21'));assert.equal(r.status,200);const body=await r.json();assert.equal(body.id,'21');assert.equal(body.episodes,12);assert.equal(body.description,'Fixture');assert.equal(body.provider,'anilist');assert(!('sources' in body));assert.equal((await animeDetails(req('anime/details?id=9999999999'))).status,400);
});

import {GET as cartoon} from '../src/app/api/cartoon/route';
import {GET as providerCatalog} from '../src/app/api/provider/route';
test('cartoon route returns verified animation metadata, never a scraper fallback',async()=>{
    global.fetch=async(input)=>{const u=new URL(String(input));assert.equal(u.hostname,'api.themoviedb.org');const tv=u.pathname.endsWith('/tv');return Response.json({results:[tv?{id:4001,name:'Animated TV Fixture',genre_ids:[16],media_type:'tv'}:{id:4002,title:'Animated Film Fixture',genre_ids:[16],media_type:'movie'}]});};
    const r=await cartoon(req('cartoon?q=verified-animation-qav8'));
    assert.equal(r.status,200);const data=await r.json();assert.equal(data.shows.length,2);assert(data.shows.every((x:{provider:string})=>x.provider==='tmdb'));assert(!JSON.stringify(data).includes('kartoons'));
});
test('provider metadata cannot assert fictional originals or hide total failure',async()=>{
    global.fetch=async()=>{throw Error('unexpected external request');};
    assert.equal((await providerCatalog(req('provider?provider=toonplayer'))).status,503);
    global.fetch=async(input)=>{const u=new URL(String(input));assert.equal(u.hostname,'api.themoviedb.org');assert.equal(u.searchParams.get('watch_region'),'IN');return new Response(null,{status:503});};
    const r=await providerCatalog(req('provider?provider=netflix&region=IN&page=2'));
    assert.equal(r.status,503);assert.equal((await r.json()).metadataStatus,'unavailable');
});

import {GET as animeBrowse} from '../src/app/api/anime/browse/route';
test('anime browse sends correct AniList filters and stable detail identities',async()=>{
    global.fetch=async(input,init)=>{
        assert.equal(new URL(String(input)).hostname,'graphql.anilist.co');
        assert.deepEqual(JSON.parse(String(init?.body)).variables,{page:2,sort:['SCORE_DESC'],genre:'Action',seasonYear:2024});
        return Response.json({data:{Page:{media:[{...anime,averageScore:83}],pageInfo:{hasNextPage:true}}}});
    };
    const res=await animeBrowse(req('anime/browse?page=2&year=2024&genre_id=28&sort_by=vote_average.desc'));
    assert.equal(res.status,200);const body=await res.json();
    assert.equal(body.results[0].id,'21');assert.equal(body.results[0].media_type,'anime');assert.equal(body.results[0].vote_average,8.3);assert.equal(body.total_pages,3);
    assert.equal((await animeBrowse(req('anime/browse?genre_id=16'))).status,400);
});
test('anime browse returns honest outage instead of fake TV data',async()=>{
    global.fetch=async()=>new Response('',{status:503});
    const res=await animeBrowse(req('anime/browse?page=27'));assert.equal(res.status,503);assert.equal(res.headers.get('cache-control'),'no-store');
});
test('unified search retains movie, TV and anime of the same numeric ID',async()=>{
    global.fetch=async(input)=>new URL(String(input)).hostname==='graphql.anilist.co'?Response.json(al):Response.json({results:[movie,{id:21,name:'Fixture series',media_type:'tv',adult:false}]});
    const res=await unified(req('search/unified?q=fixture-identity-test&limit=40'));assert.equal(res.status,200);
    const rows=(await res.json()).results;
    assert.deepEqual(new Set(rows.map((x:{href:string})=>x.href)),new Set(['/watch/anime/21','/watch/movie/21','/watch/tv/21']));
});
