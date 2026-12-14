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
async function fetchPlayerDetail(spid, strong) {
  try {
    // 1) PlayerPriceGraph (강화 단계별 실시간 기준가 반환 엔드포인트) 우선 호출
    const priceRes = await fetch(PLAYER_PRICE_URL, {
      method: 'POST',
      headers: {
        ...COMMON_HEADERS,
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: `spid=${spid}&n1Strong=${strong}` });  let bp = 0; if (priceRes.ok) { const pText = await priceRes.text(); // 응답 내 현재 기준가(큰 숫자열 또는 BP 표기) 추출 const nums = (pText.match(/[0-9]{10,16}/g) \vert{}\vert{} []).map(Number).filter((n) => n >= 1000000000 && n < 900000000000000); if (nums.length > 0) { bp = nums[nums.length - 1]; } else { const commaMatch = pText.match(/([0-9]{1,3}(?:,[0-9]{3}){3,})/); if (commaMatch) bp = Number(commaMatch[1].replace(/,/g, '')); } }  // 2) PlayerInfo HTML에서 기준가/오버롤 보조 파싱 const infoRes = await fetch(`${PLAYER_INFO_URL}?spid=${spid}&n1Strong=${strong}`, {
      headers: COMMON_HEADERS
    });
    let ovr = 120;
    if (infoRes.ok) {
      const html = await infoRes.text();
      const ovrMatch = html.match(/class="[^"]*ovr[^"]*"[^>]*>\s*([0-9]{2,3})\s*</i)
        || html.match(/data-ovr="([0-9]{2,3})"/i);
      if (ovrMatch) ovr = Number(ovrMatch[1]);

      if (!bp) {
        const bpMatch = html.match(/([0-9]{1,3}(?:,[0-9]{3}){3,})\s*(?:BP)?/i);
        if (bpMatch) bp = Number(bpMatch[1].replace(/,/g, ''));
      }
    }

    if (!bp || bp <= 0) return null;
    return { bp, ovr };
  } catch (e) {
    return null;
  }
}

async function buildPoolForClasses(spids, seasonMap, targetKeywords, strong, minOvr, limit = 25) {
  const targetSeasonIds = new Set(
    Object.entries(seasonMap)
      .filter(([, name]) => targetKeywords.some((kw) => name.toUpperCase().includes(kw)))
      .map(([id]) => Number(id))
  );

  // 대상 시즌의 후보군 추출 (최대 120명 조회)
  const allMatched = spids.filter((p) => targetSeasonIds.has(Math.floor(Number(p.id) / 1000000)));
  const candidates = allMatched.slice(0, 120);

  const results = [];
  for (let i = 0; i < candidates.length; i += 6) {
    const batch = candidates.slice(i, i + 6);
    const details = await Promise.all(batch.map((c) => fetchPlayerDetail(c.id, strong)));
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

  // 1) 열쇠 800개 더블 드로우 풀 (ICON TM, DR, 26UP, UC, SPT, 26FSL, PTG, WG, WS / 11강 / 120+)
  const pool800 = await buildPoolForClasses(
    spids, seasonMap,
    ['ICON TM', 'DR', '26UP', 'UC', 'SPT', '26FSL', 'PTG', 'WG', 'WS'],
    11, 120, 25
  );

  // 2) 황금 리본 / 11강 확정 패키지 풀 (DR, 26KB, 26UP, SPT / 11강 / 118+)
  const poolGold = await buildPoolForClasses(
    spids, seasonMap,
    ['DR', '26KB', '26UP', 'SPT'],
    11, 118, 25
  );

  // 3) 열쇠 120개 / 은빛 리본 풀 (DR, 26KB, 26UP, UC, SPT / 10강 / 116+)
  const pool120 = await buildPoolForClasses(
    spids, seasonMap,
    ['DR', '26KB', '26UP', 'UC', 'SPT'],
    10, 116, 25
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
