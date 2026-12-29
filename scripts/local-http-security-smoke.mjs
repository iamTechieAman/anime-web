import assert from "node:assert/strict";
import test from "node:test";
const origin=new URL(process.env.SEO_TEST_URL||"http://127.0.0.1:3000");
assert.ok(["127.0.0.1","localhost","[::1]"].includes(origin.hostname),"Local QA only");
async function request(path,method="GET",body){
  return fetch(new URL(path,origin),{method,redirect:"manual",headers:{"Content-Type":"application/json",origin:"https://example.invalid"},body:body===undefined?undefined:JSON.stringify(body)});
}
test("private APIs have no public cache or wildcard CORS",async()=>{
 const res=await request("/api/user/me");assert.equal(res.status,200);assert.deepEqual(await res.clone().json(),{user:null});assert.match(res.headers.get("cache-control")||"",/no-store/i);assert.notEqual(res.headers.get("access-control-allow-origin"),"*");
 assert.match(res.headers.get("x-robots-tag")||"",/noindex/i);
});
test("unsafe external-source endpoints fail without fetching upstream",async()=>{
 for(const path of ["/api/proxy?url=http://127.0.0.1:1","/api/stream","/api/source","/api/resolve-embed","/api/download/video","/api/scrape/kartoons","/api/cartoon/kartoons","/api/anime/servers"]){
  const r=await request(path);assert.ok([403,404,405,410,503].includes(r.status),path+" status "+r.status);
 }
 const probe=await request("/api/health","POST",{url:"http://127.0.0.1:1"});assert.ok([403,405,410].includes(probe.status));
 const img=await request("/api/proxy/image?url=http://127.0.0.1:1/private");assert.ok([400,403,410].includes(img.status));
});
test("locally retained exact snapshot or honest unavailability, no live playback",async()=>{
 const r=await request("/api/prime/movies?category=popular");
 assert.ok([200,503].includes(r.status));const j=await r.json();
 if(r.status===200){assert.equal(j.metadataStatus,"snapshot");assert.ok(Array.isArray(j.results));}
 assert.match(r.headers.get("cache-control")||"",/no-store/i);
 const sw=await request("/sw.js");assert.equal(sw.status,200);assert.match(sw.headers.get("cache-control")||"",/no-cache|no-store/i);assert.match(await sw.text(),/toonplayer-static-v2/);
});
