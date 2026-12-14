const fs = require('fs');

const META_SPID_URL = 'https://open.api.nexon.com/static/fconline/meta/spid.json';
const META_SEASON_URL = 'https://open.api.nexon.com/static/fconline/meta/seasonid.json';
const DC_PLAYER_LIST_URL = 'https://fconline.nexon.com/DataCenter/PlayerList';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'text/html, */*; q=0.01',
  'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7',
  'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
  'X-Requested-With': 'XMLHttpRequest',
  'Referer': 'https://fconline.nexon.com/datacenter'
};

function parseKoreanOrNumericBp(chunk) {
  // 1) 1,000,000,000 이상 콤마 숫자
  const commaNums = (chunk.match(/[0-9]{1,3}(?:,[0-9]{3}){3,}/g) || [])
    .map((s) => Number(s.replace(/,/g, '')))
    .filter((n) => n >= 100000000 && n < 900000000000000);
  if (commaNums.length > 0) {
    return Math.max(...commaNums);
  }

  // 2) 한글 단위 (예: 4조 8,500억 / 1,250억 / 8,500만)
  const joMatch = chunk.match(/([0-9,]+)\s*조/);
  const eokMatch = chunk.match(/([0-9,]+)\s*억/);
  const manMatch = chunk.match(/([0-9,]+)\s*만/);
  if (joMatch || eokMatch || manMatch) {
    let bp = 0;
    if (joMatch) bp += Number(joMatch[1].replace(/,/g, '')) * 1000000000000;
    if (eokMatch) bp += Number(eokMatch[1].replace(/,/g, '')) * 100000000;
    if (manMatch) bp += Number(manMatch[1].replace(/,/g, '')) * 10000;
    if (bp > 0) return bp;
  }

  // 3) 콤마 없는 9~15자리 숫자 (BP 속성값 등)
  const rawNums = (chunk.match(/(?:value|price|bp)[^0-9]{0,10}([0-9]{9,15})/gi) || [])
    .map((s) => Number(s.replace(/[^0-9]/g, '')))
    .filter((n) => n >= 100000000);
  if (rawNums.length > 0) return rawNums[0];

  return 0;
}

function parsePlayerListHtml(html, validSpids) {
  const rows = [];
  const seen = new Set();

  // HTML 내 모든 9자리 숫자 중 실제 spid.json에 존재하는 선수 ID 탐색
  const idRegex = /[^0-9]([0-9]{9})[^0-9]/g;
  let match;
  while ((match = idRegex.exec(html)) !== null) {
    const spid = Number(match[1]);
    if (!validSpids.has(spid) || seen.has(spid)) continue;
    seen.add(spid);

    const start = Math.max(0, match.index - 300);
    const end = Math.min(html.length, match.index + 1800);
    const chunk = html.slice(start, end);

    const bp = parseKoreanOrNumericBp(chunk);
    const ovrMatch = chunk.match(/class="[^"]*ovr[^"]*"[^>]*>\s*([0-9]{2,3})\s*</i)
      || chunk.match(/<span[^>]*>\s*(1[0-3][0-9])\s*<\/span>/);
    const ovr = ovrMatch ? Number(ovrMatch[1]) : 0;

    if (bp > 0) {
      rows.push({ spid, ovr, bp });
    }
  }

  return rows;
}

async function fetchSeasonGradeTop(seasonId, strong, validSpids, debug) {
  const body = new URLSearchParams({
    n4SeasonId: String(seasonId),
    strSeasonId: String(seasonId),
    n1Strong: String(strong),
    strOrderBy: 'BP',
    n4PageNo: '1'
  }).toString();

  const res = await fetch(DC_PLAYER_LIST_URL, {
    method: 'POST',
    headers: HEADERS,
    body
  });

  if (!res.ok) return [];
  const html = await res.text();
  const parsed = parsePlayerListHtml(html, validSpids);

  if (debug) {
    console.log(`[DEBUG PlayerList] season=${seasonId}, strong=${strong}, len=${html.length}, parsed=${parsed.length}`);
    if (parsed.length === 0) {
      console.log(`[DEBUG RawSnippet] ${html.replace(/\s+/g, ' ').slice(0, 600)}`);
    } else {
      console.log(`[DEBUG FirstItem] spid=${parsed[0].spid}, ovr=${parsed[0].ovr}, bp=${parsed[0].bp}`);
    }
  }

  return parsed;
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

  const validSpids = new Set();
  const spidNameMap = {};
  spids.forEach((p) => {
    const id = Number(p.id);
    validSpids.add(id);
    spidNameMap[id] = p.name;
  });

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
      const rows = await fetchSeasonGradeTop(s.seasonId, strong, validSpids, isFirst);
      isFirst = false;

      for (const r of rows) {
        if (!playerMap.has(r.spid)) {
          playerMap.set(r.spid, {
            spid: r.spid,
            season: s.shortName,
            name: spidNameMap[r.spid] || String(r.spid),
            ovr: r.ovr || 115,
            prices: {}
          });
        }
        const entry = playerMap.get(r.spid);
        if (r.ovr && (!entry.ovr || r.ovr > entry.ovr)) entry.ovr = r.ovr;
        entry.prices[strong] = r.bp;
      }
      await sleep(160);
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
