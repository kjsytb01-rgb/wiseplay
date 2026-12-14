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
  const commaNums = (chunk.match(/[0-9]{1,3}(?:,[0-9]{3}){3,}/g) || [])
    .map((s) => Number(s.replace(/,/g, '')))
    .filter((n) => n >= 100000000 && n < 900000000000000);
  if (commaNums.length > 0) return Math.max(...commaNums);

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
  return 0;
}

function parsePlayerListHtml(html, validSpids) {
  const rows = [];
  const seen = new Set();
  const idRegex = /[^0-9]([0-9]{9})[^0-9]/g;
  let match;

  while ((match = idRegex.exec(html)) !== null) {
    const spid = Number(match[1]);
    if (!validSpids.has(spid) || seen.has(spid)) continue;
    seen.add(spid);

    const chunk = html.slice(Math.max(0, match.index - 300), Math.min(html.length, match.index + 1800));
    const bp = parseKoreanOrNumericBp(chunk);
    const ovrMatch = chunk.match(/class="[^"]*ovr[^"]*"[^>]*>\s*([0-9]{2,3})\s*</i)
      || chunk.match(/<span[^>]*>\s*(1[0-3][0-9])\s*<\/span>/);
    const ovr = ovrMatch ? Number(ovrMatch[1]) : 0;

    if (bp > 0) rows.push({ spid, ovr, bp });
  }
  return rows;
}

async function fetchSeasonGradeTop(seasonId, strong, validSpids) {
  const body = new URLSearchParams({
    n4SeasonId: String(seasonId),
    strSeasonId: String(seasonId),
    n1Strong: String(strong),
    strOrderBy: 'BP',
    n4PageNo: '1'
  }).toString();

  const res = await fetch(DC_PLAYER_LIST_URL, { method: 'POST', headers: HEADERS, body });
  if (!res.ok) return { blocked: true, rows: [] };

  const html = await res.text();
  if (html.includes('<title>넥슨 - www.nexon.com</title>') || html.includes('해외 IP')) {
    return { blocked: true, rows: [] };
  }
  return { blocked: false, rows: parsePlayerListHtml(html, validSpids) };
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

  // 해외 IP 차단 여부 사전 체크
  const probe = await fetchSeasonGradeTop(targetSeasons[0]?.seasonId || 100, 11, validSpids);
  if (probe.blocked) {
    console.log('[NOTICE] Nexon DataCenter blocked non-KR runner IP. Preserving existing pack-data.json.');
    if (!fs.existsSync('pack-data.json')) {
      fs.writeFileSync('pack-data.json', JSON.stringify({ updatedAt, source: 'awaiting_kr_sync', players: [] }, null, 2), 'utf8');
    }
    return;
  }

  const playerMap = new Map();
  for (const s of targetSeasons) {
    for (const strong of [11, 10, 9, 8]) {
      const { rows } = await fetchSeasonGradeTop(s.seasonId, strong, validSpids);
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

  if (players.length > 0) {
    const output = { updatedAt, source: 'nexon_datacenter_kr_live', players };
    fs.writeFileSync('pack-data.json', JSON.stringify(output, null, 2), 'utf8');
    console.log(`Synced ${players.length} live players from Nexon DataCenter at ${updatedAt}`);
  } else {
    console.log('[WARN] Parsed 0 players; keeping previous pack-data.json');
  }
}

updateMarketPool();
