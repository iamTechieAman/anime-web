/* UI-only acceptance against local Next app. All metadata requests are fixtures.
 * Usage: TEST_BASE_URL=http://127.0.0.1:3139 CHROME_PATH=/path/chromium node tests/ui-microinteractions.cjs
 * No live streaming, external media, auth, or metadata requests are allowed.
 */
const assert = require("node:assert/strict");
const puppeteer = require("puppeteer");
const origin = process.env.TEST_BASE_URL || "http://127.0.0.1:3139";
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const fixture = {id:12345,title:"Fixture Discovery Title",name:"Fixture Discovery Title",type:"movie",media_type:"movie",overview:"Synthetic movie metadata for UI test.",vote_average:8.1,release_date:"2020-01-01",href:"/watch/movie/12345",image:null,poster_path:null};
(async () => {
  const browser = await puppeteer.launch({headless:true,executablePath:process.env.CHROME_PATH || undefined,args:["--no-sandbox","--disable-setuid-sandbox","--disable-dev-shm-usage","--disable-gpu","--no-zygote","--disable-background-networking"]});
  try {
    const page = await browser.newPage();
    await page.setBypassServiceWorker(true);
    await page.setViewport({width:1440,height:900});
    await page.evaluateOnNewDocument(() => { if (!sessionStorage.getItem("ui-fixture-seeded")) { localStorage.setItem("toonplayer_history_profile-guest", JSON.stringify([{ id:"history-1",showId:"12345",type:"movie",title:"Synthetic history record",poster:"",currentTime:10,duration:100,updatedAt:Date.now() }])); sessionStorage.setItem("ui-fixture-seeded","1"); } });
    // Headless Chromium may expose pointer:none even with CDP mouse events.
    // Simulate a fine-pointer media query for this test only, not application code.
    await page.evaluateOnNewDocument(() => { const original = window.matchMedia.bind(window); window.matchMedia = query => { const result=original(query); if(query === "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)" && !original("(prefers-reduced-motion: reduce)").matches) Object.defineProperty(result,"matches",{value:true}); return result; }; });
    await page.setRequestInterception(true);
    const prohibited = [];
    page.on("request", async req => {
      try {
        const url = new URL(req.url());
        if (url.origin !== origin) return req.abort();
        if (/\/api\/(?:stream|download|proxy|source|scrape|servers|resolve-embed)/.test(url.pathname)) { prohibited.push(url.pathname); return req.abort(); }
        if (url.pathname.startsWith("/api/")) {
          let response = {results:[],total_pages:1,total_results:0};
          if (url.pathname === "/api/prime/details") response = fixture;
          else if (url.pathname === "/api/prime/discover") {
            const type = url.searchParams.get("media_type");
            if(type==="movie") await sleep(1600);
            response={results:[{...fixture,title:type==="tv"?"Fixture TV Title":"Fixture Movie Title",name:type==="tv"?"Fixture TV Title":"Fixture Movie Title",media_type:type}],total_pages:1,total_results:1};
          } else if (["/api/search/unified","/api/prime/search","/api/discover"].includes(url.pathname)) {
            await sleep(url.pathname === "/api/discover" ? 1200 : 400);
            response = {results:[fixture],total_pages:1,total_results:1};
          } else if (url.pathname.includes("/api/user/")) response={};
          return req.respond({status:200,contentType:"application/json",body:JSON.stringify(response)});
        }
        return req.continue();
      } catch (err) { if (!req.isInterceptResolutionHandled()) await req.abort(); }
    });
    const goto = async route => {
      const target=origin+route;
      await page.goto("about:blank");
      let res=await page.goto(target,{waitUntil:"domcontentloaded",timeout:90000});
      // A client-side navigation may already be targeting this URL, returning null.
      // Reload to obtain the real document response; don't silently skip status verification.
      if (!res) { await page.waitForFunction(url=>location.href===url,{timeout:15000},target); res=await page.reload({waitUntil:"domcontentloaded",timeout:90000}); }
      assert.equal(res?.status(),200,route);
    };
    const visibleText = (text) => page.waitForFunction(t => document.body.innerText.includes(t),{timeout:20000},text);
    const clickText = async (label) => {
      const element = await page.waitForFunction(t=>Array.from(document.querySelectorAll("button,a")).find(el=>el.getClientRects().length && el.textContent.trim()===t),{timeout:15000},label);
      await element.asElement().click();
    };
    await goto("/browse?type=movie");
    await visibleText("Fixture Movie Title");
    await page.waitForSelector(".tp-pills[data-pill-ready=true]",{timeout:20000});
    await page.$eval("a[data-pill-active=true]",el=>{if(el.getAttribute("aria-current")!=="page")throw Error("active category ARIA missing")});
    console.log("PASS browse fixture and active pill");
    const search = await page.waitForSelector('button[aria-label="Open search command palette"]',{timeout:15000});
    const box = await search.boundingBox();
    await search.hover();
    await page.mouse.move(box.x+10,box.y+box.height/2);
    await page.mouse.move(box.x+box.width-8,box.y+box.height/2);
    await sleep(80);
    assert(await search.evaluate(el=> el.style.getPropertyValue("--tp-mx") !== "" && el.style.getPropertyValue("--tp-tilt") !== ""));
    await page.mouse.move(1,1);
    await sleep(80);
    assert.equal(await search.evaluate(el=>el.style.getPropertyValue("--tp-mx")),"");
    console.log("PASS magnetic and velocity tilt reset on pointer leave");
    await search.click();
    await page.waitForSelector(".tp-search-expand input");
    await page.type(".tp-search-expand input","fixture");
    await page.waitForSelector('[aria-label="Search suggestions"][aria-busy=true]');
    await page.waitForFunction(()=> document.querySelector('[aria-label="Search suggestions"]')?.textContent.includes("Fixture Discovery Title"));
    const width=await page.$eval(".tp-search-expand",el=>el.getBoundingClientRect().width);
    assert(width>480);
    await page.keyboard.press("Escape");
    console.log("PASS search expand, skeleton to actual result");
    await page.click('button[aria-label="View notifications"]');
    const menu=await page.waitForSelector("[data-tp-origin-menu]");
    assert(await menu.evaluate(el=> getComputedStyle(el).transformOrigin.includes("0px")));
    await page.click('button[aria-label="View notifications"]');
    console.log("PASS origin-aware notification menu");
    await page.click('a[href="/browse?type=tv&genre_id=16"]');
    await visibleText("Fixture TV Title");
    await page.click('a[href="/browse?type=movie"]');
    await sleep(100);
    await page.click('a[href="/browse?type=tv&genre_id=16"]');
    await visibleText("Fixture TV Title");
    await sleep(1700);
    assert(!(await page.evaluate(()=>document.body.innerText.includes("Fixture Movie Title"))));
    console.log("PASS rapid filter change rejects stale movie result");
    await goto("/settings");
    await clickText("Accessibility");
    await page.waitForSelector('[role=switch][data-tp-toggle]');
    const toggle=await page.$('[role=switch][data-tp-toggle]');
    const before=await toggle.evaluate(el=>el.getAttribute("aria-checked"));
    await toggle.click();
    assert.notEqual(await toggle.evaluate(el=>el.getAttribute("aria-checked")),before);
    await page.waitForFunction(()=>document.documentElement.dataset.tpReducedMotion==="true");
    await clickText("Appearance");
    const selector=await page.waitForSelector("select");
    await selector.select("AMOLED Black");
    await page.waitForFunction(()=>document.documentElement.dataset.tpTheme==="amoled");
    await page.reload({waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.documentElement.dataset.tpTheme==="amoled" && document.documentElement.dataset.tpReducedMotion==="true");
    console.log("PASS actual motion toggle and persistent theme");
    await goto("/discover");
    await page.waitForSelector("form input",{visible:true});
    // Wait for React hydration: placeholder rotates only after client effects run.
    await page.waitForFunction(()=>{const el=document.querySelector("form input");return el && el.placeholder !== "Describe what you'd like to watch..." && el.placeholder.length > 0;});
    await page.type("form input","fixture");
    await page.waitForSelector("[data-tp-progress]:not([disabled])");
    await Promise.all([page.waitForSelector("[data-tp-progress][aria-busy=true]"),page.click("[data-tp-progress]")]);
    await page.waitForSelector("[data-tp-progress][aria-busy=false]");
    console.log("PASS button-to-progress follows real metadata request");
    await goto("/history");
    await visibleText("Synthetic history record");
    await clickText("Clear All");
    const hold=await page.waitForSelector(".tp-hold-confirm",{visible:true});
    await sleep(400);
    const holdBox=await hold.boundingBox();
    assert(holdBox && holdBox.width > 0 && holdBox.height > 0, "hold button visible");
    await page.mouse.click(holdBox.x+holdBox.width/2,holdBox.y+holdBox.height/2);
    assert(await page.evaluate(()=>document.body.innerText.includes("Synthetic history record")));
    await hold.focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector(".tp-hold-confirm[data-armed=true]");
    await page.keyboard.press("Enter");
    await page.waitForFunction(()=>!document.body.innerText.includes("Synthetic history record"));
    console.log("PASS destructive hold short-click blocked; keyboard deliberate double confirmation");
    await goto("/watch/movie/12345");
    await visibleText("No authorized playback source configured");
    await visibleText("Fixture Discovery Title");
    await clickText("Add to My List");
    await page.waitForSelector('[data-saved=true].tp-liquid-heart');
    await clickText("Remove from My List");
    assert.equal(await page.$('[data-saved=true].tp-liquid-heart'),null);
    console.log("PASS title details fallback, liquid heart + watchlist mutation");
    for(const width of [390,768,1024,1440]) {
      await page.setViewport({width,height:844});
      await sleep(200);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1), "horizontal overflow "+width);
    }
    await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
    assert(await page.$eval(".tp-liquid-heart",el=>el.getBoundingClientRect().width > 0));
    assert.deepEqual(prohibited,[]);
    console.log("PASS responsive 4 widths; no media/source endpoint attempted");
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
