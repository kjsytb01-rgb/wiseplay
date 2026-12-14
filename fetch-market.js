const fs = require('fs');

const META_SPID_URL = 'https://open.api.nexon.com/static/fconline/meta/spid.json';
const META_SEASON_URL = 'https://open.api.nexon.com/static/fconline/meta/seasonid.json';
const DC_BASE = 'https://fconline.nexon.com';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json,*/*;q=0.8',
  'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7',
  'Referer': 'https://fconline.nexon.com/datacenter'
};

// HTML 또는 JSON 텍스트에서 선수별 spid, 이름, OVR, 기준가(BP) 추출
function parseDatacenterResponse(text) {
  const rows = [];

  // 1) JSON 형태 응답인 경우
  const trimmed = text.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const data = JSON.parse(trimmed);
      const list = Array.isArray(data) ? data : (data.list || data.players || data.data || []);
      for (const item of list) {
        const spid = Number(item.spid || item.n4SpId || item.id || 0);
        const bp = Number(String(item.bp || item.price || item.n8Price || item.standardPrice || 0).replace(/[^0-9]/g, ''));
        const ovr = Number(item.ovr || item.n1Ovr || 0);
        const name = item.name || item.strName || '';
        if (spid && bp > 0) rows.push({ spid, name, ovr, bp });
      }
      if (rows.length > 0) return rows;
    } catch (e) {}
  }

  // 2) HTML 조각(div.tr / li / tr 등)에서 spid 위치 기준으로 인접 블록 파싱
  const spidRegex = /(?:spid|n4spid)[='":\s]+([0-9]{9})/gi;
  let match;
  const seen = new Set();

  while ((match = spidRegex.exec(text)) !== null) {
    const spid = Number(match[1]);
    if (seen.has(spid)) continue;
    seen.add(spid);

    const start = Math.max(0, match.index - 400);
    const end = Math.min(text.length, match.index + 1600);
    const chunk = text.slice(start, end);

    let bp = 0;
    const rawBpMatch = chunk.match(/([0-9]{1,3}(?:,[0-9]{3}){3,})/);
    if (rawBpMatch) {
      bp = Number(rawBpMatch[1].replace(/,/g, ''));
    } else {
      const joMatch = chunk.match(/([0-9,]+)\s*조/);
      const eokMatch = chunk.match(/([0-9,]+)\s*억/);
      const manMatch = chunk.match(/([0-9,]+)\s*만/);
      if (joMatch || eokMatch) {
        bp += joMatch ? Number(joMatch[1].replace(/,/g, '')) * 1000000000000 : 0;
        bp += eokMatch ? Number(eokMatch[1].replace(/,/g, '')) * 100000000 : 0;
        bp += manMatch ? Number(manMatch[1].replace(/,/g, '')) * 10000 : 0;
      }
    }

    const ovrMatch = chunk.match(/class="[^"]*ovr[^"]*"[^>]*>\s*([0-9]{2,3})\s*</i);
    const ovr = ovrMatch ? Number(ovrMatch[1]) : 0;

    const nameMatch = chunk.match(/class="[^"]*name[^"]*"[^>]*>([^<]+)</i);
    const name = nameMatch ? nameMatch[1].trim() : '';

    if (spid && bp > 0) {
      rows.push({ spid, name, ovr, bp });
    }
  }

  return rows;
}

// 데이터센터 메인 HTML에서 실제 선수 목록 호출 경로를 자동 탐지
async function detectDatacenterEndpoint(testSeasonId) {
  let detectedPath = '/DataCenter/PlayerList';
  try {
    const mainRes = await fetch(`${DC_BASE}/datacenter`, { headers: HEADERS });
    if (mainRes.ok) {
      const mainHtml = await mainRes.text();
      const apiMatch = mainHtml.match(/['"](\/DataCenter\/[A-Za-z0-9_]*Player[A-Za-z0-9_]*)['"]/i);
      if (apiMatch) {
        detectedPath = apiMatch[1];
        console.log(`[DEBUG Endpoint] Detected from HTML: ${detectedPath}`);
      }
    }
  } catch (e) {}

  const candidates = Array.from(new Set([
    detectedPath,
    '/DataCenter/PlayerList',
    '/DataCenter/PlayerSearchList',
    '/datacenter/getplayerlist'
  ]));

  const formBody = new URLSearchParams({
    n4SeasonId: String(testSeasonId),
    strSeasonId: String(testSeasonId),
    n1Strong: '11',
    strOrderBy: 'BP',
    n4PageNo: '1'
  }).toString();

  for (const ep of candidates) {
    try {
      const res = await fetch(`${DC_BASE}${ep}`, {
        method: 'POST',
        headers: {
          ...HEADERS,
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: formBody
      });
      const text = await res.text();
      const parsed = parseDatacenterResponse(text);
      console.log(`[DEBUG Probe] ${ep} -> status=${res.status}, len=${text.length}, parsed=${parsed.length}`);
      if (parsed.length > 0) {
        return ep;
      }
    } catch (e) {}
  }

  return null;
}

async function fetchSeasonGradeTop(endpoint, seasonId, strong) {
  const body = new URLSearchParams({
    n4SeasonId: String(seasonId),
    strSeasonId: String(seasonId),
    n1Strong: String(strong),
    strOrderBy: 'BP',
    n4PageNo: '1'
  }).toString();

  const res = await fetch(`${DC_BASE}${endpoint}`, {
    method: 'POST',
    headers: {
      ...HEADERS,
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest'
    },
    body
  });

  if (!res.ok) return [];
  const text = await res.text();
  return parseDatacenterResponse(text);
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

  const testSeasonId = targetSeasons.length > 0 ? targetSeasons[0].seasonId : 101;
  const activeEndpoint = await detectDatacenterEndpoint(testSeasonId);

  const playerMap = new Map();

  if (activeEndpoint) {
    for (const s of targetSeasons) {
      for (const strong of [11, 10, 9, 8]) {
        const rows = await fetchSeasonGradeTop(activeEndpoint, s.seasonId, strong);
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
        await sleep(160);
      }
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
