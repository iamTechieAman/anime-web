import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function harness(){
 const handlers={}, store=new Map(), deletes=[], puts=[], notifications=[];
 const cache={match:async()=>undefined,put:async(key)=>{puts.push(typeof key==="string"?key:key.url)},keys:async()=>[],delete:async()=>true};
 const self={location:{origin:"https://www.toonplayer.in"},addEventListener:(event,fn)=>handlers[event]=fn,skipWaiting:async()=>{},clients:{claim:async()=>{},openWindow:async()=>{}},registration:{showNotification:async(...args)=>notifications.push(args)}};
 const caches={open:async()=>cache,keys:async()=>["apis","pages-rsc","next-data","unrelated-project-cache","toonplayer-static-v1","toonplayer-static-v2"],delete:async(n)=>{deletes.push(n);return true},match:async()=>undefined};
 vm.runInNewContext(readFileSync("public/sw.js","utf8"),{self,caches,fetch:async()=>new Response("ok"),URL,Set,Promise,Response,console});
 const trigger=async(event,arg)=>{let response,wait;handlers[event]({...arg,waitUntil:x=>wait=x,respondWith:x=>response=x});if(wait)await wait;if(response)await response;return response!==undefined;};
 return {trigger,deletes,puts,notifications,store};
}
test("activation removes only previous relevant runtime/precache stores",async()=>{const h=harness();await h.trigger("activate",{});assert.deepEqual(h.deletes.sort(),["apis","next-data","pages-rsc","toonplayer-static-v1"]);});
test("private API, playback/media, RSC, cross-origin and post never intercepted or cached",async()=>{
 const h=harness();
 for(const [pathname,method,destination,headers] of [["/api/user/history","GET","",{}],["/api/auth/login","POST","",{}],["/watch/movie/1","GET","",{"RSC":"1"}],["/video.mp4","GET","video",{}],["https://example.test/a.js","GET","script",{}],["/_next/static/chunks/a.js?private=1","GET","script",{}]]){
   const url=new URL(pathname,"https://www.toonplayer.in").href;
   assert.equal(await h.trigger("fetch",{request:{url,method,destination,mode:"cors",headers:new Headers(headers)}}),false,pathname);
 }
 assert.equal(h.puts.length,0);
});
test("push refuses external or API navigation targets and bounds content",async()=>{
 const h=harness();await h.trigger("push",{data:{json:()=>({title:"x".repeat(150),body:"b".repeat(400),url:"https://evil.example/redirect"})}});
 assert.equal(h.notifications[0][0].length,100);
 assert.equal(h.notifications[0][1].body.length,240);
 assert.equal(h.notifications[0][1].data.url,"/");
});
