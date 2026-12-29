// Local-only browser acceptance. Synthetic IDs deliberately collide across namespaces.
const assert=require("node:assert/strict");
const puppeteer=require("puppeteer");
const origin=process.env.TEST_BASE_URL||"http://127.0.0.1:3148";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const item=(type)=>({id:707,title:"Fixture "+type,name:"Fixture "+type,type,media_type:type,provider:type==="anime"?"anilist":"tmdb",poster_path:null,description:"Synthetic namespace fixture",href:"/watch/"+type+"/707",episodes:type==="anime"?12:undefined});
(async()=>{
 const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,args:["--no-sandbox","--disable-setuid-sandbox","--disable-dev-shm-usage","--disable-gpu","--no-zygote","--disable-background-networking"]});
 try{
 const page=await browser.newPage(),errors=[],prohibited=[],requests=[];
 await page.setBypassServiceWorker(true);
 await page.setViewport({width:390,height:844});
 await page.setRequestInterception(true);
 page.on("pageerror",e=>errors.push(String(e)));
 page.on("request",async r=>{
   try{
    const u=new URL(r.url());
    if(u.origin!==origin)return r.abort();
    if(/^\/api\/(stream|download|proxy|sources?|scrape|servers|resolve-embed)\b/.test(u.pathname)){prohibited.push(u.pathname);return r.abort();}
    if(u.pathname.startsWith("/api/")){
      requests.push(u.pathname);
      let data={results:[],shows:[],total_pages:1,total_results:0};
      if(u.pathname==="/api/anime/browse")data={results:[item("anime")],total_pages:1,total_results:1};
      if(u.pathname==="/api/prime/discover"){let type=u.searchParams.get("media_type");data={results:[item(type),item(type==="tv"?"movie":"tv")],total_pages:1,total_results:2};}
      if(u.pathname==="/api/search/unified")data={results:["movie","tv","anime"].map(item)};
      if(u.pathname==="/api/anime/details")data=item("anime");
      if(u.pathname==="/api/prime/details")data=item(u.searchParams.get("type"));
      if(u.pathname==="/api/user/me")data={user:null};
      return r.respond({status:200,contentType:"application/json",body:JSON.stringify(data)});
    }
    return r.continue();
   }catch(e){if(!r.isInterceptResolutionHandled())await r.abort();}
 });
 const open=async path=>{
   // Verify the document server response separately: Chromium can return null
   // for a superseded or worker-restored navigation. Then assert the live DOM URL.
   const server=await fetch(origin+path,{redirect:"manual"});assert.equal(server.status,200,path);
   await page.goto("about:blank");
   const res=await page.goto(origin+path,{waitUntil:"domcontentloaded",timeout:35000});
   if(res) assert.equal(res.status(),200,path);
   await page.waitForFunction(url=>location.href===url && document.readyState!=="loading",{timeout:10000},origin+path);
   await sleep(350);
 };
 const visible=async text=>page.waitForFunction(t=>document.body.innerText.includes(t),{timeout:15000},text);
 const noOverflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1), "overflow "+page.url());
 for(const type of ["anime","movie","tv"]){
   await open("/browse?type="+type);
   await visible("Fixture "+type);
   assert(await page.$('a[href="/watch/'+type+'/707"]'));
   const others=["movie","tv","anime"].filter(x=>x!==type);
   for(const other of others)assert.equal(await page.$('a[href="/watch/'+other+'/707"]'),null,"category leaked "+other);
   await noOverflow();
   await page.click('a[href="/watch/'+type+'/707"]');
   await page.waitForFunction(t=>location.pathname==="/watch/"+t+"/707",{timeout:15000},type);
   await visible("Fixture "+type);
   await visible("No authorized playback source configured");
   await noOverflow();
   console.log("PASS scoped "+type+" browse -> matching detail, mobile layout");
 }
 await open("/search?q=fixture");
 await visible("Fixture anime");await visible("Fixture tv");await visible("Fixture movie");
 for(const type of ["anime","movie","tv"])assert(await page.$('a[href="/watch/'+type+'/707"]'));
 for(const width of [320,390,768,1024,1440]){await page.setViewport({width,height:844});await sleep(180);await noOverflow();}
 console.log("PASS search returns all three distinct namespaces at five widths");
 // Visit page shells with local fixtures and assert no uncaught runtime exceptions.
 const routes=["/","/about","/az-list/a","/contact","/discover","/genres","/genre/28","/health","/history","/login","/privacy","/randomize","/register","/settings","/terms","/watchlist","/cartoon/707"];
 for(const path of routes){await open(path);await page.waitForFunction(()=>document.body.innerText.trim().length>10,{timeout:10000});await noOverflow();console.log("PASS route "+path);}
 for(const [from,to] of [["/support","/contact"],["/dmca","/terms"],["/favorites","/watchlist?collection=Favorites"],["/upcoming","/browse?sort_by=primary_release_date.desc"],["/profile","/login?error=auth_unavailable"]]){
    const response=await fetch(origin+from,{redirect:"manual"});
    assert.ok([301,302,303,307,308].includes(response.status),from);
    assert.equal(new URL(response.headers.get("location"),origin).pathname+new URL(response.headers.get("location"),origin).search,to);
    console.log("PASS expected redirect "+from+" -> "+to);
 }
 assert.deepEqual(prohibited,[]);assert.deepEqual(errors,[]);
 assert(requests.includes("/api/anime/browse")&&requests.includes("/api/anime/details")&&requests.includes("/api/search/unified"));
 console.log("PASS no uncaught JS exceptions or prohibited source requests");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
