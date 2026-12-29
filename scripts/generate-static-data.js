const fs = require('fs');
const path = require('path');
const https = require('https');

const TMDB_KEY = process.env.TMDB_API_KEY?.trim();
const DATA_DIR = path.join(__dirname, '..', 'public', 'data');

if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

function fetchJson(url) {
    return new Promise((resolve, reject) => {
        const req = https.get(url, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
            signal: AbortSignal.timeout(10000),
        }, (res) => {
            let data = '', bytes = 0;
            res.on('data', chunk => {
                bytes += chunk.length;
                if (bytes > 2 * 1024 * 1024) { res.destroy(new Error('Response too large')); return; }
                data += chunk;
            });
            res.on('error', reject);
            res.on('end', () => {
                try {
                    if (res.statusCode >= 400) {
                        reject(new Error(`HTTP Error ${res.statusCode}`));
                        return;
                    }
                    if (!data.trim()) {
                        reject(new Error('Empty response'));
                        return;
                    }
                    const parsed = JSON.parse(data);
                    if (!parsed || !Array.isArray(parsed.results)) throw new Error('Invalid metadata response');
                    resolve(parsed);
                } catch (e) {
                    reject(e);
                }
            });
        });
        req.on('error', reject);
    });
}

const CATEGORIES = [
    { name: 'trending_movies.json', url: `https://api.themoviedb.org/3/trending/movie/week?api_key=${TMDB_KEY}` },
    { name: 'trending_all.json', url: `https://api.themoviedb.org/3/trending/all/week?api_key=${TMDB_KEY}` },
    { name: 'trending_person.json', url: `https://api.themoviedb.org/3/trending/person/week?api_key=${TMDB_KEY}` },
    { name: 'popular_movies.json', url: `https://api.themoviedb.org/3/movie/popular?api_key=${TMDB_KEY}&page=1` },
    { name: 'now_playing_movies.json', url: `https://api.themoviedb.org/3/movie/now_playing?api_key=${TMDB_KEY}&page=1` },
    { name: 'top_rated_movies.json', url: `https://api.themoviedb.org/3/movie/top_rated?api_key=${TMDB_KEY}&page=1` },
    { name: 'tv_popular.json', url: `https://api.themoviedb.org/3/tv/popular?api_key=${TMDB_KEY}&page=1` },
    { name: 'tv_top_rated.json', url: `https://api.themoviedb.org/3/tv/top_rated?api_key=${TMDB_KEY}&page=1` },
    
    // Genres
    { name: 'genre_action.json', url: `https://api.themoviedb.org/3/discover/movie?api_key=${TMDB_KEY}&with_genres=28&sort_by=popularity.desc&page=1` },
    { name: 'genre_comedy.json', url: `https://api.themoviedb.org/3/discover/movie?api_key=${TMDB_KEY}&with_genres=35&sort_by=popularity.desc&page=1` },
    { name: 'genre_romance.json', url: `https://api.themoviedb.org/3/discover/movie?api_key=${TMDB_KEY}&with_genres=10749&sort_by=popularity.desc&page=1` },
    { name: 'genre_horror.json', url: `https://api.themoviedb.org/3/discover/movie?api_key=${TMDB_KEY}&with_genres=27,53&sort_by=popularity.desc&page=1` },
    { name: 'genre_animation.json', url: `https://api.themoviedb.org/3/discover/movie?api_key=${TMDB_KEY}&with_genres=16&sort_by=popularity.desc&page=1` },
    { name: 'genre_scifi.json', url: `https://api.themoviedb.org/3/discover/movie?api_key=${TMDB_KEY}&with_genres=878&sort_by=popularity.desc&page=1` },
    
    // Networks
    { name: 'network_213.json', url: `https://api.themoviedb.org/3/discover/tv?api_key=${TMDB_KEY}&with_networks=213&sort_by=popularity.desc&page=1` },
    { name: 'network_1024.json', url: `https://api.themoviedb.org/3/discover/tv?api_key=${TMDB_KEY}&with_networks=1024&sort_by=popularity.desc&page=1` },
    { name: 'network_2739.json', url: `https://api.themoviedb.org/3/discover/tv?api_key=${TMDB_KEY}&with_networks=2739&sort_by=popularity.desc&page=1` },
    { name: 'network_453.json', url: `https://api.themoviedb.org/3/discover/tv?api_key=${TMDB_KEY}&with_networks=453&sort_by=popularity.desc&page=1` },
    { name: 'network_49.json', url: `https://api.themoviedb.org/3/discover/tv?api_key=${TMDB_KEY}&with_networks=49&sort_by=popularity.desc&page=1` },
    { name: 'network_2552.json', url: `https://api.themoviedb.org/3/discover/tv?api_key=${TMDB_KEY}&with_networks=2552&sort_by=popularity.desc&page=1` },
    { name: 'network_4330.json', url: `https://api.themoviedb.org/3/discover/tv?api_key=${TMDB_KEY}&with_networks=4330&sort_by=popularity.desc&page=1` },
    { name: 'network_3353.json', url: `https://api.themoviedb.org/3/discover/tv?api_key=${TMDB_KEY}&with_networks=3353&sort_by=popularity.desc&page=1` },
];

async function generateStaticData() {
    if (process.env.REFRESH_STATIC_METADATA !== 'true' || !TMDB_KEY) {
        console.log('Using the existing catalogue snapshot; live refresh is opt-in with REFRESH_STATIC_METADATA=true and a server TMDB_API_KEY.');
        return;
    }
    console.log('Refreshing public TMDB metadata with bounded concurrency.');
    for (let i = 0; i < CATEGORIES.length; i += 4) {
    await Promise.all(CATEGORIES.slice(i, i + 4).map(async (cat) => {
        try {
            console.log(`Fetching ${cat.name}...`);
            const data = await fetchJson(cat.url);
            const target = path.join(DATA_DIR, cat.name);
            const pending = target + '.tmp';
            fs.writeFileSync(pending, JSON.stringify(data, null, 2));
            fs.renameSync(pending, target);
            console.log(`Successfully saved ${cat.name}`);
        } catch (error) {
            console.error(`Failed to fetch ${cat.name}:`, error.message);
        }
    }));
    }
    console.log('Metadata refresh complete. Failed categories retain their previous snapshot.');
}

generateStaticData();
