const fs = require('fs');

const NEXON_API_KEY = process.env.NEXON_API_KEY || '';
const META_SPID_URL = 'https://open.api.nexon.com/static/fconline/meta/spid.json';
const META_SEASON_URL = 'https://open.api.nexon.com/static/fconline/meta/seasonid.json';

const FALLBACK_PLAYERS = [
  { rank: 1, season: 'ICON TM', name: '호나우두', grade: 11, bp: 4850000000000 },
  { rank: 2, season: 'ICON TM', name: '뤼트 굴리트', grade: 11, bp: 3920000000000 },
  { rank: 3, season: 'ICON TM', name: '티에리 앙리', grade: 11, bp: 3150000000000 },
  { rank: 4, season: 'DR', name: '킬리안 음바페', grade: 11, bp: 2680000000000 },
  { rank: 5, season: 'ICON TM', name: '지네딘 지단', grade: 11, bp: 2410000000000 },
  { rank: 6, season: 'DR', name: '엘링 홀란', grade: 11, bp: 2150000000000 },
  { rank: 7, season: '26KB', name: '손흥민', grade: 11, bp: 1890000000000 },
  { rank: 8, season: 'DR', name: '주드 벨링엄', grade: 11, bp: 1740000000000 },
  { rank: 9, season: 'ICON TM', name: '파올로 말디니', grade: 11, bp: 1620000000000 },
  { rank: 10, season: '26UP', name: '비니시우스 주니오르', grade: 11, bp: 1480000000000 },
  { rank: 11, season: 'DR', name: '케빈 더브라위너', grade: 11, bp: 1350000000000 },
  { rank: 12, season: '26KB', name: '차범근', grade: 11, bp: 1260000000000 },
  { rank: 13, season: 'DR', name: '해리 케인', grade: 11, bp: 1180000000000 },
  { rank: 14, season: '26UP', name: '로타어 마테우스', grade: 11, bp: 1090000000000 },
  { rank: 15, season: 'DR', name: '버질 반다이크', grade: 11, bp: 980000000000 },
  { rank: 16, season: '26KB', name: '박지성', grade: 11, bp: 910000000000 },
  { rank: 17, season: '26UP', name: '프랭크 램파드', grade: 11, bp: 840000000000 },
  { rank: 18, season: 'DR', name: '모하메드 살라', grade: 11, bp: 790000000000 },
  { rank: 19, season: 'UC', name: '로베르트 레반도프스키', grade: 11, bp: 730000000000 },
  { rank: 20, season: '26UP', name: '토니 크로스', grade: 11, bp: 680000000000 },
  { rank: 21, season: 'DR', name: '부카요 사카', grade: 11, bp: 620000000000 },
  { rank: 22, season: '26KB', name: '김민재', grade: 11, bp: 570000000000 },
  { rank: 23, season: 'UC', name: '페데리코 발베르데', grade: 11, bp: 520000000000 },
  { rank: 24, season: 'DR', name: '테오 에르난데스', grade: 11, bp: 480000000000 },
  { rank: 25, season: '26UP', name: '티보 쿠르투아', grade: 11, bp: 440000000000 }
];

async function updateMarketPool() {
  const nowKst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const updatedAt = nowKst.toISOString().replace('T', ' ').slice(0, 16) + ' KST';

  let result = {
    updatedAt,
    source: 'default',
    top25: FALLBACK_PLAYERS
  };

  if (NEXON_API_KEY) {
    try {
      const [spidRes, seasonRes] = await Promise.all([
        fetch(META_SPID_URL),
        fetch(META_SEASON_URL)
      ]);
      if (spidRes.ok && seasonRes.ok) {
        const spids = await spidRes.json();
        const seasons = await seasonRes.json();
        const seasonMap = {};
        seasons.forEach(s => {
          const shortName = (s.className || '').split('(')[0].trim();
          seasonMap[s.seasonId] = shortName;
        });

        const targetSeasonIds = new Set(
          seasons
            .filter(s => /ICON TM|DR|26KB|26UP|26FSL|UC/i.test(s.className || ''))
            .map(s => Number(s.seasonId))
        );

        const candidates = spids
          .filter(p => targetSeasonIds.has(Math.floor(Number(p.id) / 1000000)))
          .slice(0, 60);

        if (candidates.length >= 25) {
          result.source = 'nexon_meta_synced';
          result.top25 = FALLBACK_PLAYERS.map((base, idx) => {
            const matched = candidates[idx];
            if (!matched) return base;
            const sId = Math.floor(Number(matched.id) / 1000000);
            return {
              rank: idx + 1,
              season: seasonMap[sId] || base.season,
              name: matched.name || base.name,
              grade: 11,
              bp: base.bp
            };
          });
        }
      }
    } catch (e) {
      console.warn('Nexon API sync warning, using fallback pool:', e.message);
    }
  }

  fs.writeFileSync('pack-data.json', JSON.stringify(result, null, 2), 'utf8');
  console.log(`Saved pack-data.json (${result.source}) at ${updatedAt}`);
}

updateMarketPool();
