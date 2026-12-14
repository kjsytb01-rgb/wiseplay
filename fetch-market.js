const fs = require('fs');

const META_SPID_URL = 'https://open.api.nexon.com/static/fconline/meta/spid.json';
const META_SEASON_URL = 'https://open.api.nexon.com/static/fconline/meta/seasonid.json';
const DC_SEARCH_URL = 'https://fconline.nexon.com/DataCenter/PlayerSearch';
const DC_INFO_URL = 'https://fconline.nexon.com/DataCenter/PlayerInfo';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8',
  'Referer': 'https://fconline.nexon.com/datacenter'
};

// 데이터센터 검색 결과 HTML에서 선수별 spid, 이름, OVR, 기준가(BP) 파싱
function parseSearchHtml(html) {
  const rows = [];
  // 각 선수 행 블록 분리 (tr 또는 player_list 항목)
  const trMatches = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  for (const tr of trMatches) {
    const spidMatch = tr.match(/spid[='":\s]+([0-9]{9})/i) || tr.match(/data-spid="([0-9]{9})"/i);
    if (!spidMatch) continue;
    const spid = Number(spidMatch[1]);

    const nameMatch = tr.match(/class="[^"]*name[^"]*"[^>]*>([^<]+)</i);
    const name = nameMatch ? nameMatch[1].trim() : '';

    // BP 기준가 추출 (예: 4,850,000,000,000 또는 4조 8,500억)
    let bp = 0;
    const rawBpMatch = tr.match(/([0-9]{1,3}(?:,[0-9]{3}){3,})/);
    if (rawBpMatch) {
      bp = Number(rawBpMatch[1].replace(/,/g, ''));
    } else {
      const joMatch = tr.match(/([0-9,]+)\s*조/);
      const eokMatch = tr.match(/([0-9,]+)\s*억/);
      const manMatch = tr.match(/([0-9,]+)\s*만/);
      if (joMatch || eokMatch) {
        bp += joMatch ? Number(joMatch[1].replace(/,/g, '')) * 1000000000000 : 0;
        bp += eokMatch ? Number(eokMatch[1].replace(/,/g, '')) * 100000000 : 0;
        bp += manMatch ? Number(manMatch[1].replace(/,/g, '')) * 10000 : 0;
      }
    }

    const ovrMatch = tr.match(/class="[^"]*ovr[^"]*"[^>]*>\s*([0-9]{2,3})\s*</i);
    const ovr = ovrMatch ? Number(ovrMatch[1]) : 0;

    if (spid && bp > 0) {
      rows.push({ spid, name, ovr, bp });
    }
  }
  return rows;
}

async function fetchSeasonGradeTop(seasonId, strong, debug) {
  const body = new URLSearchParams({
    n4SeasonId: String(seasonId),
    n1Strong: String(strong),
    strOrderBy: 'BP',
    n4PageNo: '1'
  }).toString();

  const res = await fetch(DC_SEARCH_URL, {
    method: 'POST',
    headers: {
      ...HEADERS,
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest'
    },
    body
  });

  const html = await res.text();
  if (debug) {
    console.log(`[DEBUG Search] status=${res.status}, len=${html.length}, sample=${html.slice(0, 220).replace(/\s+/g, ' ')}`);
  }
  if (!res.ok) return [];
  return parseSearchHtml(html);
}

async function updateMarketPool() {
  const nowKst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const updatedAt = nowKst.toISOString().replace('T', ' ').slice(0, 16) + ' KST';

  const [spidRes, seasonRes] = await Promise.all([
    fetch(META_SPID_URL),
    fetch(META_SEASON_URL)
  ]);
  if (!spidRes.ok || !seasonRes.ok) {
    throw new Error(`Nexon metadata fetch failed: ${spidRes.status} / ${seasonRes.status}`);
  }

  const spids = await spidRes.json();
  const seasons = await seasonRes.json();

  const spidNameMap = {};
  spids.forEach((p) => { spidNameMap[Number(p.id)] = p.name; });

  const targetKeywords = ['ICON TM', 'DR', '26KB', '26UP', 'UC', 'SPT', '26FSL'];
  const targetSeasons = seasons
    .map((s) => ({
      seasonId: Number(s.seasonId),
      shortName: (s.className || '').split('(')[0].trim()
    }))
    .filter((s) => targetKeywords.some((kw) => s.shortName.toUpperCase() === kw || s.shortName.toUpperCase().includes(kw)));

  const playerMap = new Map();
  let isFirst = true;

  for (const s of targetSeasons) {
    for (const strong of [11, 10, 9, 8]) {
      const rows = await fetchSeasonGradeTop(s.seasonId, strong, isFirst);
      isFirst = false;

      for (const r of rows) {
        if (!playerMap.has(r.spid)) {
          playerMap.set(r.spid, {
            spid: r.spid,
            season: s.shortName,
            name: r.name || spidNameMap[r.spid] || String(r.spid),
            ovr: r.ovr || 115,
            prices: {}
          });
        }
        const entry = playerMap.get(r.spid);
        if (r.ovr && (!entry.ovr || r.ovr > entry.ovr)) entry.ovr = r.ovr;
        entry.prices[strong] = r.bp;
      }
      await sleep(180);
    }
  }

  const players = Array.from(playerMap.values()).sort(
    (a, b) => (b.prices[11] || b.prices[10] || 0) - (a.prices[11] || a.prices[10] || 0)
  );

  const output = {
    updatedAt,
    source: players.length > 0 ? 'nexon_datacenter_live' : 'nexon_datacenter_empty',
    players
  };

  fs.writeFileSync('pack-data.json', JSON.stringify(output, null, 2), 'utf8');
  console.log(`Saved pack-data.json (${output.source}, ${players.length} players) at ${updatedAt}`);
}

updateMarketPool();
