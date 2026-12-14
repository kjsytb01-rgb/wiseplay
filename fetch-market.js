const fs = require('fs');

const META_SPID_URL = 'https://open.api.nexon.com/static/fconline/meta/spid.json';
const META_SEASON_URL = 'https://open.api.nexon.com/static/fconline/meta/seasonid.json';
const PLAYER_INFO_URL = 'https://fconline.nexon.com/DataCenter/PlayerInfo';
const PLAYER_PRICE_URL = 'https://fconline.nexon.com/DataCenter/PlayerPriceGraph';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const COMMON_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7',
  'Referer': 'https://fconline.nexon.com/datacenter'
};

// 데이터센터 실제 기준가 및 오버롤 조회
async function fetchPlayerDetail(spid, strong, debugLog) {
  try {
    let bp = 0;

    // 1) PlayerPriceGraph (강화 단계별 실시간 기준가 반환 엔드포인트) 호출
    const priceRes = await fetch(PLAYER_PRICE_URL, {
      method: 'POST',
      headers: {
        ...COMMON_HEADERS,
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: `spid=${spid}&n1Strong=${strong}`
    });

    if (priceRes.ok) {
      const pText = await priceRes.text();
      if (debugLog) {
        console.log(`[DEBUG PriceGraph] status=${priceRes.status}, len=${pText.length}, sample=${pText.slice(0, 120).replace(/\s+/g, ' ')}`);
      }
      const nums = (pText.match(/[0-9]{10,16}/g) || [])
        .map(Number)
        .filter((n) => n >= 1000000000 && n < 900000000000000);
      if (nums.length > 0) {
        bp = nums[nums.length - 1];
      } else {
        const commaMatch = pText.match(/([0-9]{1,3}(?:,[0-9]{3}){3,})/);
        if (commaMatch) bp = Number(commaMatch[1].replace(/,/g, ''));
      }
    } else if (debugLog) {
      console.log(`[DEBUG PriceGraph] failed status=${priceRes.status}`);
    }

    // 2) PlayerInfo HTML에서 오버롤 및 기준가 보조 파싱
    const infoRes = await fetch(`${PLAYER_INFO_URL}?spid=${spid}&n1Strong=${strong}`, {
      headers: COMMON_HEADERS
    });

    let ovr = 120;
    if (infoRes.ok) {
      const html = await infoRes.text();
      if (debugLog) {
        console.log(`[DEBUG PlayerInfo] status=${infoRes.status}, len=${html.length}`);
      }
      const ovrMatch = html.match(/class="[^"]*ovr[^"]*"[^>]*>\s*([0-9]{2,3})\s*</i)
        || html.match(/data-ovr="([0-9]{2,3})"/i);
      if (ovrMatch) ovr = Number(ovrMatch[1]);

      if (!bp) {
        const bpMatch = html.match(/([0-9]{1,3}(?:,[0-9]{3}){3,})\s*(?:BP)?/i);
        if (bpMatch) bp = Number(bpMatch[1].replace(/,/g, ''));
      }
    } else if (debugLog) {
      console.log(`[DEBUG PlayerInfo] failed status=${infoRes.status}`);
    }

    if (!bp || bp <= 0) return null;
    return { bp, ovr };
  } catch (e) {
    if (debugLog) console.log(`[DEBUG Error] ${e.message}`);
    return null;
  }
}

async function buildPoolForClasses(spids, seasonMap, targetKeywords, strong, minOvr, limit = 25, isFirst = false) {
  const targetSeasonIds = new Set(
    Object.entries(seasonMap)
      .filter(([, name]) => targetKeywords.some((kw) => name.toUpperCase().includes(kw)))
      .map(([id]) => Number(id))
  );

  const allMatched = spids.filter((p) => targetSeasonIds.has(Math.floor(Number(p.id) / 1000000)));
  const candidates = allMatched.slice(0, 120);

  if (isFirst && candidates.length > 0) {
    await fetchPlayerDetail(candidates[0].id, strong, true);
  }

  const results = [];
  for (let i = 0; i < candidates.length; i += 6) {
    const batch = candidates.slice(i, i + 6);
    const details = await Promise.all(batch.map((c) => fetchPlayerDetail(c.id, strong, false)));
    details.forEach((d, idx) => {
      if (d && d.ovr >= minOvr) {
        const item = batch[idx];
        const sId = Math.floor(Number(item.id) / 1000000);
        results.push({
          spid: item.id,
          season: seasonMap[sId] || '',
          name: item.name,
          grade: strong,
          ovr: d.ovr,
          bp: d.bp
        });
      }
    });
    await sleep(200);
  }

  results.sort((a, b) => b.bp - a.bp);
  return results.slice(0, limit).map((item, idx) => ({
    rank: idx + 1,
    ...item
  }));
}

async function updateMarketPool() {
  const nowKst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const updatedAt = nowKst.toISOString().replace('T', ' ').slice(0, 16) + ' KST';

  const [spidRes, seasonRes] = await Promise.all([
    fetch(META_SPID_URL),
    fetch(META_SEASON_URL)
  ]);
  if (!spidRes.ok || !seasonRes.ok) {
    throw new Error('Failed to fetch Nexon metadata');
  }

  const spids = await spidRes.json();
  const seasons = await seasonRes.json();
  const seasonMap = {};
  seasons.forEach((s) => {
    const shortName = (s.className || '').split('(')[0].trim();
    seasonMap[Number(s.seasonId)] = shortName;
  });

  const pool800 = await buildPoolForClasses(
    spids, seasonMap,
    ['ICON TM', 'DR', '26UP', 'UC', 'SPT', '26FSL', 'PTG', 'WG', 'WS'],
    11, 120, 25, true
  );

  const poolGold = await buildPoolForClasses(
    spids, seasonMap,
    ['DR', '26KB', '26UP', 'SPT'],
    11, 118, 25, false
  );

  const pool120 = await buildPoolForClasses(
    spids, seasonMap,
    ['DR', '26KB', '26UP', 'UC', 'SPT'],
    10, 116, 25, false
  );

  const output = {
    updatedAt,
    source: 'nexon_datacenter_live',
    pools: {
      pool800,
      poolGold,
      pool120
    }
  };

  fs.writeFileSync('pack-data.json', JSON.stringify(output, null, 2), 'utf8');
  console.log(`Synced live datacenter pools at ${updatedAt}: 800(${pool800.length}), gold(${poolGold.length}), 120(${pool120.length})`);
}

updateMarketPool();
