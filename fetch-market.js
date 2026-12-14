const fs = require('fs');

const META_SPID_URL = 'https://open.api.nexon.com/static/fconline/meta/spid.json';
const META_CLASS_URL = 'https://open.api.nexon.com/static/fconline/meta/class.json';
const PLAYER_INFO_URL = 'https://fconline.nexon.com/DataCenter/PlayerInfo';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 데이터센터 상세 페이지에서 실제 강화별 기준가(BP)와 오버롤 파싱
async function fetchPlayerDetail(spid, strong) {
  try {
    const url = `${PLAYER_INFO_URL}?spid=${spid}&n1Strong=${strong}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://fconline.nexon.com/datacenter'
      }
    });
    if (!res.ok) return null;
    const html = await res.text();

    // 기준가(BP) 추출 (예: 4,850,000,000,000 BP 또는 span/strong 내 숫자)
    const bpMatch = html.match(/기준가[\s\S]{0,160}?([0-9]{1,3}(?:,[0-9]{3}){2,})\s*BP/i)
      || html.match(/([0-9]{1,3}(?:,[0-9]{3}){3,})\s*BP/i);
    const bp = bpMatch ? Number(bpMatch[1].replace(/,/g, '')) : 0;

    // 오버롤(OVR) 추출
    const ovrMatch = html.match(/class="[^"]*ovr[^"]*"[^>]*>\s*([0-9]{2,3})\s*</i)
      || html.match(/OVR[\s\S]{0,60}?>\s*([0-9]{2,3})\s*</i);
    const ovr = ovrMatch ? Number(ovrMatch[1]) : 120;

    if (!bp || bp <= 0) return null;
    return { bp, ovr };
  } catch (e) {
    return null;
  }
}

async function buildPoolForClasses(spids, classMap, targetKeywords, strong, minOvr, limit = 25) {
  const targetSeasonIds = new Set(
    Object.entries(classMap)
      .filter(([, name]) => targetKeywords.some((kw) => name.toUpperCase().includes(kw)))
      .map(([id]) => Number(id))
  );

  // 해당 시즌의 앞쪽(최신/핵심) 선수 ID 추출 후 기준가 조회
  const candidates = spids
    .filter((p) => targetSeasonIds.has(Math.floor(Number(p.id) / 1000000)))
    .slice(0, 140);

  const results = [];
  // 5개씩 병렬 배치 호출 (총 ~30초 소요)
  for (let i = 0; i < candidates.length; i += 5) {
    const batch = candidates.slice(i, i + 5);
    const details = await Promise.all(batch.map((c) => fetchPlayerDetail(c.id, strong)));
    details.forEach((d, idx) => {
      if (d && d.ovr >= minOvr) {
        const item = batch[idx];
        const sId = Math.floor(Number(item.id) / 1000000);
        results.push({
          spid: item.id,
          season: classMap[sId] || '',
          name: item.name,
          grade: strong,
          ovr: d.ovr,
          bp: d.bp
        });
      }
    });
    await sleep(250);
  }

  // 기준가 내림차순 정렬 후 TOP 25 추출
  results.sort((a, b) => b.bp - a.bp);
  return results.slice(0, limit).map((item, idx) => ({
    rank: idx + 1,
    ...item
  }));
}

async function updateMarketPool() {
  const nowKst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const updatedAt = nowKst.toISOString().replace('T', ' ').slice(0, 16) + ' KST';

  const [spidRes, classRes] = await Promise.all([
    fetch(META_SPID_URL),
    fetch(META_CLASS_URL)
  ]);
  if (!spidRes.ok || !classRes.ok) {
    throw new Error('Failed to fetch Nexon metadata');
  }

  const spids = await spidRes.json();
  const classes = await classRes.json();
  const classMap = {};
  classes.forEach((c) => {
    const shortName = (c.className || '').split('(')[0].trim();
    classMap[Number(c.seasonId)] = shortName;
  });

  // 1) 열쇠 800개 더블 드로우 풀 (ICON TM, DR, 26UP, UC, SPT, 26FSL, PTG, WG, WS / 11강 / 120+)
  const pool800 = await buildPoolForClasses(
    spids, classMap,
    ['ICON TM', 'DR', '26UP', 'UC', 'SPT', '26FSL', 'PTG', 'WG', 'WS'],
    11, 120, 25
  );

  // 2) 황금 리본 / 10~11강 확정 패키지 풀 (DR, 26KB, 26UP, SPT / 11강 / 118+)
  const poolGold = await buildPoolForClasses(
    spids, classMap,
    ['DR', '26KB', '26UP', 'SPT'],
    11, 118, 25
  );

  // 3) 열쇠 120개 / 은빛 리본 풀 (DR, 26KB, 26UP, UC, SPT / 10강 / 116+)
  const pool120 = await buildPoolForClasses(
    spids, classMap,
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
