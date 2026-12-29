"""Read-only audit of the owner's locally running ToonPlayer HTML using Scrapling's parser.
No stealth browser, third-party scraping, playback, redirects, or credentials.
Install scrapling==0.4.4 in a separate QA virtualenv.
"""
import argparse, json, urllib.request, urllib.error
from urllib.parse import urlsplit
from scrapling import Selector

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

parser=argparse.ArgumentParser()
parser.add_argument("--port", type=int, default=3000)
args=parser.parse_args()
assert 1024 <= args.port <= 65535
base=f"http://127.0.0.1:{args.port}"
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
paths=["/","/browse","/genres","/discover","/about","/contact","/privacy","/terms","/search","/watch/movie/123","/watch/anime/123","/cartoon/123"]
output=[]
for path in paths:
    with opener.open(urllib.request.Request(base+path,headers={"User-Agent":"ToonPlayer-Local-QA/1.0"}),timeout=10) as response:
        assert response.geturl().startswith(base+"/") and response.status==200,path
        content=response.read(2_000_001)
    assert len(content)<=2_000_000,path
    page=Selector(content=content,url=base+path)
    canonicals=page.css('link[rel="canonical"]::attr(href)').getall()
    robots=page.css('meta[name="robots"]::attr(content)').getall()
    title=page.css("title::text").get()
    assert title and "ToonPlayer" in title, path
    private=path.startswith(("/search","/watch/","/cartoon/"))
    if private:
        assert any("noindex" in r for r in robots), (path,robots)
    else:
        assert len(canonicals)==1 and (canonicals[0].rstrip("/") if path=="/" else canonicals[0])==("https://www.toonplayer.in"+path).rstrip("/"),(path,canonicals)
        assert not any("noindex" in r for r in robots),(path,robots)
    output.append({"path":path,"title":title,"canonical":canonicals,"noindex":private})
print(json.dumps({"checked":len(output),"passed":len(output),"pages":output},indent=2))
