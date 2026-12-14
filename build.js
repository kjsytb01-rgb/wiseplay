const fs = require('fs');
const path = require('path');
const { buildMetaRedirect, buildTaxCalcPage, buildPackSimPage } = require('./build-tools');

const SHEET_ID = '1LbMwTdfLRB45dqH1pLbk2vrTXPf6vu7DvqAWCgLMeDM';
const TACTICS_CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Tactics`;
const PADS_CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=Pads`;
const SUPABASE_URL = 'https://trmehqsfopordjohslul.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRybWVocXNmb3BvcmRqb2hzbHVsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA1NjE0NjIsImV4cCI6MjEwNjEzNzQ2Mn0.Bu6o8I2OvgOSit2BJcOpPj14SX4EiTH9AJnCToXKvOU';

function parseCSV(text) {
  if (!text || !text.trim()) return [];
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];
    if (c === '"') {
      if (inQuotes && next === '"') { cell += '"'; i++; } else { inQuotes = !inQuotes; }
    } else if (c === ',' && !inQuotes) {
      row.push(cell.trim()); cell = '';
    } else if ((c === '\r' || c === '\n') && !inQuotes) {
      if (c === '\r' && next === '\n') i++;
      row.push(cell.trim());
      if (row.length > 0 && row.some(v => v !== '')) rows.push(row);
      row = []; cell = '';
    } else { cell += c; }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell.trim());
    if (row.some(v => v !== '')) rows.push(row);
  }
  if (rows.length <= 1) return [];

  const headers = rows[0].map(h => h.replace(/^\uFEFF/, '').replace(/^"|"$/g, '').trim());
  const data = [];
  for (let r = 1; r < rows.length; r++) {
    const rowData = rows[r];
    if (!rowData || !rowData.some(v => v !== '')) continue;
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = (rowData[idx] || '').replace(/^"|"$/g, '').trim(); });
    if (obj.playerName || obj.padName) data.push(obj);
  }
  return data;
}

function cleanSlug(val, fallback) {
  if (val && val.trim()) {
    const s = val.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (s) return s;
  }
  return (fallback || 'item').trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'item';
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJson(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function getScoreTier(scoreVal) {
  const n = Number(scoreVal) || 85;
  if (n >= 90) return { cls: 'tier-purple', barCls: 'mc-bar-p', verdict: '강력 추천', g: 94, y: 5, r: 1 };
  if (n >= 80) return { cls: 'tier-green', barCls: 'mc-bar-g', verdict: '보편적 찬사', g: 88, y: 10, r: 2 };
  if (n >= 55) return { cls: 'tier-yellow', barCls: 'mc-bar-g', verdict: '전반적으로 긍정적', g: 55, y: 35, r: 10 };
  return { cls: 'tier-red', barCls: 'mc-bar-g', verdict: '혼합 또는 평균', g: 25, y: 45, r: 30 };
}

function getTierClass(grade) {
  const v = (grade || '').trim().toUpperCase();
  if (v === 'S') return 'tier-s';
  if (v === 'A') return 'tier-a';
  if (v === 'B') return 'tier-b';
  if (v === 'C') return 'tier-c';
  if (v === 'F') return 'tier-f';
  return '';
}

function extractYoutubeId(url) {
  if (!url || url === '-') return null;
  const regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i;
  const match = url.match(regExp);
  return match ? match[1] : null;
}

function getPadThumb(p) {
  const ytId = extractYoutubeId(p.ytUrl);
  return p.imgUrl || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : '/logo.png');
}

function buildPadFallbackIntro(p) {
  const parts = [];
  const mech = p.specStick || p.stickMech || '표준 아날로그';
  const score = p.metaScore || '80';
  parts.push(`${p.padName}은(는) ${mech} 방식의 스틱을 채택한 게이밍 컨트롤러로, WISEPLAY 실측 벤치마크 종합 ${score}점을 기록했습니다.`);

  const latDetails = [];
  if (p.wPoll || p.wStickLat || p.wBtnLat) {
    latDetails.push(`유선 연결 기준${p.wPoll ? ` 폴링레이트 ${p.wPoll}Hz` : ''}${p.wStickLat ? `, 스틱 지연율 ${p.wStickLat}ms` : ''}${p.wBtnLat ? `, 버튼 지연율 ${p.wBtnLat}ms` : ''}`);
  }
  if (p.dPoll || p.dStickLat || p.dBtnLat) {
    latDetails.push(`동글 무선 기준${p.dPoll ? ` 폴링레이트 ${p.dPoll}Hz` : ''}${p.dStickLat ? `, 스틱 지연율 ${p.dStickLat}ms` : ''}${p.dBtnLat ? `, 버튼 지연율 ${p.dBtnLat}ms` : ''}`);
  }
  if (p.bPoll || p.bStickLat || p.bBtnLat) {
    latDetails.push(`블루투스 기준${p.bPoll ? ` 폴링레이트 ${p.bPoll}Hz` : ''}${p.bStickLat ? `, 스틱 지연율 ${p.bStickLat}ms` : ''}${p.bBtnLat ? `, 버튼 지연율 ${p.bBtnLat}ms` : ''}`);
  }
  if (latDetails.length > 0) {
    parts.push(`실측 입력 지연 결과는 ${latDetails.join(' / ')}로 계측되었습니다.`);
  }

  const hwSpecs = [];
  if (p.specBtn) hwSpecs.push(`액션 버튼 ${p.specBtn}`);
  if (p.specDpad) hwSpecs.push(`D패드 ${p.specDpad}`);
  if (p.specTrigger) hwSpecs.push(`트리거 ${p.specTrigger}`);
  if (p.specBackCount && p.specBackCount !== '없음') hwSpecs.push(`백버튼 ${p.specBackCount}`);
  if (hwSpecs.length > 0) {
    parts.push(`주요 하드웨어 구성은 ${hwSpecs.join(', ')} 사양이며, FC 온라인을 비롯한 경쟁형 게임에서의 조작감과 응답성을 중심으로 세부 항목을 평가했습니다.`);
  }
  return parts.join('\n\n');
}

function getEffectivePadIntro(p) {
  const raw = (p.padIntro || p.PadIntro || p.intro || p['패드소개'] || p['패드 소개글'] || p['패드소개글'] || '').trim();
  if (raw && raw !== '-') return raw;
  return buildPadFallbackIntro(p);
}

// ==========================================
// 1. 전술 상세 페이지 정적 생성 (/tactics/<slug>/)
// ==========================================
function buildIndividualTacticPages(headerHtml, footerHtml, uniqueTactics, tacticsBySlug, padUrlByName) {
  uniqueTactics.forEach(t => {
    const slug = cleanSlug(t.slug, t.playerName);
    const versions = tacticsBySlug[slug].map(v => {
      const pKey = (v.padName || '').toLowerCase().trim();
      return { ...v, _matchedPadUrl: padUrlByName[pKey] || '' };
    });
    const first = versions[0];
    const dir = path.join('tactics', slug);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    let pageHeader = headerHtml
      .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="https://wiseplay.co.kr/tactics/${slug}/">`)
      .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(first.playerName)} ${escapeHtml(first.formation)} 전술 분석 및 세팅 가이드 | WISEPLAY</title>`)
      .replace(/<meta\s+name="description"[^>]*>/i, `<meta name="description" id="metaDesc" content="${escapeHtml(first.playerName)} 선수의 ${escapeHtml(first.formation)} 포메이션 배치도, 개인 전술, 팀 전술, 훈련 코치 및 인게임 운영 심층 분석 - WISEPLAY">`)
      .replace('id="controlsBar"', 'id="controlsBar" style="display:none;"');

    let dropdownHtml = '';
    if (versions.length > 1) {
      dropdownHtml = `
        <div id="versionDropdownContainer" style="margin: 14px 0 6px;">
          <label for="tacticVersionSelect" style="color:#8b949e; font-size:0.9rem; margin-right:8px;">🎯 버전 선택:</label>
          <select id="tacticVersionSelect" onchange="changeTacticVersion(this.value)" style="padding:8px 12px; border-radius:6px; background:#222632; color:#fff; border:1px solid #3a4154; outline:none; cursor:pointer; font-weight:700;">
            ${versions.map((v, i) => `<option value="${i}">${escapeHtml(v.versionName)} (${escapeHtml(v.formation)})</option>`).join('')}
          </select>
        </div>`;
    }

    const hasPad = first.padName && first.padName.trim() !== '' && first.padName.trim() !== '-';
    const matchedPadUrl = first._matchedPadUrl;
    const padSectionHtml = hasPad ? `
      <div class="detail-section" id="viewPadSection">
        <h4 id="t-player-pad-title">🎮 선수가 사용하는 패드</h4>
        <div style="margin-top:6px;" id="viewPadLinkWrap">
          ${matchedPadUrl
            ? `<a href="${matchedPadUrl}" class="cross-link-badge" style="text-decoration:none;">🎮 <span id="viewPadNameText">${escapeHtml(first.padName)}</span> <span style="font-size:0.8rem; opacity:0.85;" id="t-view-spec-hint">(벤치마크 스펙 보기 &rarr;)</span></a>`
            : `<span class="cross-link-badge" style="cursor:default;">🎮 <span id="viewPadNameText">${escapeHtml(first.padName)}</span></span>`
          }
        </div>
      </div>` : `<div class="detail-section" id="viewPadSection" style="display:none;"><h4 id="t-player-pad-title">🎮 선수가 사용하는 패드</h4><div style="margin-top:6px;" id="viewPadLinkWrap"></div></div>`;

    const hasYt = first.ytUrl && first.ytUrl.trim() !== '' && first.ytUrl.trim() !== '-';
    const ytSectionHtml = `
      <div id="viewYtSection" style="${hasYt ? '' : 'display:none;'}">
        <a id="viewYtLink" href="${hasYt ? escapeHtml(first.ytUrl) : '#'}" target="_blank" rel="noopener" class="detail-footer-btn" style="background:#ff0000;">
          ▶ 즐인권의 실전 전술 해설 유튜브 영상 보기
        </a>
      </div>`;

    const relatedTactics = uniqueTactics
      .filter(other => cleanSlug(other.slug, other.playerName) !== slug)
      .map(other => {
        const sameForm = (other.formation || '').trim() === (first.formation || '').trim() ? 100 : 0;
        const scoreDiff = Math.abs((Number(other.wiseScore) || 85) - (Number(first.wiseScore) || 85));
        return { item: other, rank: sameForm - scoreDiff };
      })
      .sort((a, b) => b.rank - a.rank)
      .slice(0, 3)
      .map(x => x.item);

    const relatedTacticsHtml = relatedTactics.length > 0 ? `
      <div class="related-section">
        <h4>⚽ 함께 보면 좋은 실전 프로 전술</h4>
        <div class="related-grid">
          ${relatedTactics.map(rt => {
            const rSlug = cleanSlug(rt.slug, rt.playerName);
            return `
              <div class="related-card">
                <a href="/tactics/${rSlug}/" class="related-card-link">
                  <div class="related-thumb"><img src="${escapeHtml(rt.imgFormation || '/logo.png')}" alt="${escapeHtml(rt.playerName)} ${escapeHtml(rt.formation)}"></div>
                  <div class="related-body">
                    <div class="related-top"><span class="card-badge">${escapeHtml(rt.formation || 'Tactics')}</span><span class="related-score">${escapeHtml(rt.wiseScore || '85')}점</span></div>
                    <div class="related-title">${escapeHtml(rt.playerName)} (${escapeHtml(rt.country || 'GLOBAL')})</div>
                    <div class="related-sub">${escapeHtml(rt.versionName || '-')}</div>
                  </div>
                </a>
              </div>`;
          }).join('')}
        </div>
      </div>` : '';

    const mainHtml = `
  <main>
    <section id="detail-view-tactics" class="detail-view-container" style="display:block;">
      <a href="/#tactics" class="back-btn" style="text-decoration:none;">&larr; <span class="t-back-btn">목록으로 돌아가기</span></a>
      <div class="detail-view-header">
        <span class="card-badge" id="viewFormation">${escapeHtml(first.formation)}</span>
        <h2 id="viewPlayerName">${escapeHtml(first.playerName)}</h2>
        ${dropdownHtml}
        <p id="viewSubInfo">${escapeHtml(first.country || 'GLOBAL')} | ${escapeHtml(first.versionName || '-')}</p>
      </div>
      <div class="tactics-img-tabs">
        <button type="button" class="tactics-img-tab-btn active" id="tabBtnFormation" onclick="showTacticsTabImg('formation')">1. <span class="t-img-tab1">포메이션 배치도</span></button>
        <button type="button" class="tactics-img-tab-btn" id="tabBtnPersonal" onclick="showTacticsTabImg('personal')">2. <span class="t-img-tab2">개인 전술 세팅</span></button>
        <button type="button" class="tactics-img-tab-btn" id="tabBtnTeam" onclick="showTacticsTabImg('team')">3. <span class="t-img-tab3">팀 전술 세팅</span></button>
        <button type="button" class="tactics-img-tab-btn" id="tabBtnCoach" onclick="showTacticsTabImg('coach')">4. <span class="t-img-tab4">훈련 코치</span></button>
        <button type="button" class="tactics-img-tab-btn" id="tabBtnTrait" onclick="showTacticsTabImg('trait')">5. <span class="t-img-tab5">특성</span></button>
      </div>
      <div style="position:relative;">
        <img id="viewImgDisplay" class="view-display-img" src="${escapeHtml(first.imgFormation || '/logo.png')}" alt="${escapeHtml(first.playerName)} ${escapeHtml(first.formation)} 전술 이미지" onclick="openLightbox(this.src)">
        <div style="position:absolute; bottom:28px; right:14px; background:rgba(0,0,0,0.7); font-size:0.75rem; padding:4px 8px; border-radius:4px; pointer-events:none;" id="t-zoom-hint">🔍 클릭하면 원본 크기로 확대됩니다</div>
      </div>
      <div class="detail-section">
        <h4 id="t-desc-title">📋 전술 분석 및 실전 코멘트</h4>
        <p id="viewReviewText" style="white-space:pre-line;">${escapeHtml(first.reviewText)}</p>
      </div>
      ${padSectionHtml}
      <div class="detail-section">
        <h4 id="t-review-sec-title">⭐ 유저 실전 체감 평점 &amp; 코멘트</h4>
        <div class="user-review-box">
          <div id="tacticsScoreSummary" style="display:none; align-items:center; gap:8px; margin-bottom:12px;">
            <span style="font-size:1.4rem; font-weight:900; color:var(--accent-gold);" id="tacticsAvgScore"></span>
            <span style="color:var(--accent-gold); font-size:1.1rem;" id="tacticsAvgStars"></span>
            <span style="font-size:0.8rem; color:#888;" id="tacticsReviewCount"></span>
          </div>
          <div class="review-form">
            <div class="review-input-row">
              <input type="text" id="tReviewNick" class="review-nick-input" placeholder="닉네임">
              <select id="tReviewScore" class="review-score-select">
                <option value="5">★ 5</option><option value="4">★ 4</option><option value="3">★ 3</option><option value="2">★ 2</option><option value="1">★ 1</option>
              </select>
            </div>
            <div style="display:flex; gap:8px;">
              <input type="text" id="tReviewText" class="review-text-input" placeholder="실전 체감 한줄평 후기를 남겨주세요...">
              <button type="button" class="review-submit-btn" onclick="submitReview()" id="t-review-submit-btn1">등록</button>
            </div>
          </div>
          <div class="comment-list" id="tacticsCommentList"></div>
        </div>
      </div>
      ${ytSectionHtml}
      ${relatedTacticsHtml}
    </section>
  </main>`;

    const detailScript = `
  <script>
    const SUPABASE_URL = ${safeJson(SUPABASE_URL)};
    const SUPABASE_KEY = ${safeJson(SUPABASE_KEY)};
    const TACTIC_VERSIONS = ${safeJson(versions)};
    let currentTactic = TACTIC_VERSIONS[0];
    let currentLang = 'ko';
    try { currentLang = localStorage.getItem('wiseplay_lang') || 'ko'; } catch (e) {}
    const translationCache = {};
    const I18N = {
      ko: { contactText: "비즈니스 문의", navTactics: "Tactics (전술 DB) ▾", navController: "Controller (패드 벤치마크) ▾", navCalc: "💰 수수료 계산기", navPack: "🎁 스페셜 상점", navCompare: "⚔️ 패드 1:1 비교기", navTester: "🕹️ 웹 패드 자가 테스트", backBtn: "목록으로 돌아가기", imgTab1: "포메이션 배치도", imgTab2: "개인 전술 세팅", imgTab3: "팀 전술 세팅", imgTab4: "훈련 코치", imgTab5: "특성", zoomHint: "🔍 클릭하면 원본 크기로 확대됩니다", descTitle: "📋 전술 분석 및 실전 코멘트", playerPadTitle: "🎮 선수가 사용하는 패드", viewSpecHint: "(벤치마크 스펙 보기 →)", reviewSecTitle: "⭐ 유저 실전 체감 평점 & 코멘트", submitBtn: "등록", ytBtn: "▶ 즐인권의 실전 전술 해설 유튜브 영상 보기" },
      en: { contactText: "Contact", navTactics: "Tactics DB ▾", navController: "Controller Benchmarks ▾", navCalc: "💰 Tax Calc", navPack: "🎁 Special Shop", navCompare: "⚔️ 1:1 Pad Compare", navTester: "🕹️ Gamepad Tester", backBtn: "Back to List", imgTab1: "Formation Map", imgTab2: "Player Tactics", imgTab3: "Team Tactics", imgTab4: "Head Coach", imgTab5: "Traits", zoomHint: "🔍 Click to zoom full image", descTitle: "📋 Tactical Analysis & In-Game Notes", playerPadTitle: "🎮 Controller Used by Player", viewSpecHint: "(View Benchmark Specs →)", reviewSecTitle: "⭐ User Ratings & Practical Feedback", submitBtn: "Post", ytBtn: "▶ Watch Tactical Analysis on YouTube" },
      vi: { contactText: "Liên hệ", navTactics: "Chiến thuật (DB) ▾", navController: "Tay cầm ▾", navCalc: "💰 Tính thuế", navPack: "🎁 Shop Đặc Biệt", navCompare: "⚔️ So sánh tay cầm 1:1", navTester: "🕹️ Kiểm tra tay cầm", backBtn: "Quay lại", imgTab1: "Sơ đồ", imgTab2: "Chiến thuật đơn", imgTab3: "Chiến thuật đội", imgTab4: "HLV", imgTab5: "Đặc tính", zoomHint: "🔍 Nhấp để phóng to", descTitle: "📋 Phân Tích Chiến Thuật", playerPadTitle: "🎮 Tay Cầm Sử Dụng", viewSpecHint: "(Xem thông số →)", reviewSecTitle: "⭐ Đánh Giá Người Dùng", submitBtn: "Gửi", ytBtn: "▶ Xem Video Phân Tích" },
      th: { contactText: "ติดต่อธุรกิจ", navTactics: "แผนการเล่น ▾", navController: "จอยเกม ▾", navCalc: "💰 คำนวณภาษี", navPack: "🎁 ร้านค้าพิเศษ", navCompare: "⚔️ เปรียบเทียบจอย 1:1", navTester: "🕹️ ทดสอบจอย", backBtn: "กลับ", imgTab1: "ผังตำแหน่ง", imgTab2: "แทคติกส่วนตัว", imgTab3: "แทคติกทีม", imgTab4: "โค้ช", imgTab5: "คุณสมบัติ", zoomHint: "🔍 คลิกเพื่อขยาย", descTitle: "📋 วิเคราะห์แทคติก", playerPadTitle: "🎮 จอยที่ใช้", viewSpecHint: "(ดูสเปก →)", reviewSecTitle: "⭐ รีวิวจากผู้ใช้", submitBtn: "ส่ง", ytBtn: "▶ รับชมคลิปวิเคราะห์แผน" }
    };
    function escapeReview(str) { return str ? String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;') : ''; }
    function handleBrandClick(e) { e.preventDefault(); window.location.href = '/'; }
    function switchTab(tab) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function changeSort(tab, mode) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    async function translateDynamicText(text, targetLang) {
      if (!text || targetLang === 'ko') return text;
      const cacheKey = targetLang + '_' + text;
      if (translationCache[cacheKey]) return translationCache[cacheKey];
      try {
        const res = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=' + targetLang + '&dt=t&q=' + encodeURIComponent(text));
        const data = await res.json();
        const translated = data[0].map(item => item[0]).join('');
        translationCache[cacheKey] = translated;
        return translated;
      } catch (e) { return text; }
    }
    function applyLang() {
      const t = I18N[currentLang] || I18N.ko;
      document.querySelectorAll('.lang-btn').forEach(btn => btn.classList.toggle('active', btn.id === 'btn-lang-' + currentLang));
      const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
      const setCls = (sel, val) => { document.querySelectorAll(sel).forEach(el => { el.innerText = val; }); };
      setCls('.t-contact-text', t.contactText); setTxt('tabNavTactics', t.navTactics); setTxt('tabNavPads', t.navController); setTxt('tabNavCalc', t.navCalc); setTxt('tabNavPack', t.navPack); setTxt('tabNavCompare', t.navCompare); setTxt('tabNavTester', t.navTester);
      setCls('.t-back-btn', t.backBtn); setCls('.t-img-tab1', t.imgTab1); setCls('.t-img-tab2', t.imgTab2); setCls('.t-img-tab3', t.imgTab3); setCls('.t-img-tab4', t.imgTab4); setCls('.t-img-tab5', t.imgTab5);
      setTxt('t-zoom-hint', t.zoomHint); setTxt('t-desc-title', t.descTitle); setTxt('t-player-pad-title', t.playerPadTitle); setTxt('t-view-spec-hint', t.viewSpecHint); setTxt('t-review-sec-title', t.reviewSecTitle); setTxt('t-review-submit-btn1', t.submitBtn); setTxt('viewYtLink', t.ytBtn);
      const vrt = document.getElementById('viewReviewText');
      if (vrt && currentTactic) translateDynamicText(currentTactic.reviewText || '-', currentLang).then(res => { vrt.innerText = res; });
    }
    function setLang(lang) { currentLang = lang; try { localStorage.setItem('wiseplay_lang', lang); } catch (e) {} applyLang(); }
    function showTacticsTabImg(tabType) {
      const imgDisplay = document.getElementById('viewImgDisplay');
      if (!imgDisplay || !currentTactic) return;
      document.querySelectorAll('.tactics-img-tab-btn').forEach(b => b.classList.remove('active'));
      const act = id => { const el = document.getElementById(id); if (el) el.classList.add('active'); };
      if (tabType === 'formation') { act('tabBtnFormation'); imgDisplay.src = currentTactic.imgFormation || '/logo.png'; }
      else if (tabType === 'personal') { act('tabBtnPersonal'); imgDisplay.src = currentTactic.imgPersonal || currentTactic.imgFormation || '/logo.png'; }
      else if (tabType === 'team') { act('tabBtnTeam'); imgDisplay.src = currentTactic.imgTeam || currentTactic.imgFormation || '/logo.png'; }
      else if (tabType === 'coach') { act('tabBtnCoach'); imgDisplay.src = currentTactic.imgCoach || currentTactic.imgFormation || '/logo.png'; }
      else if (tabType === 'trait') { act('tabBtnTrait'); imgDisplay.src = currentTactic.imgTrait || currentTactic.imgFormation || '/logo.png'; }
    }
    function changeTacticVersion(idx) {
      const data = TACTIC_VERSIONS[Number(idx)];
      if (!data) return;
      currentTactic = data;
      const vf = document.getElementById('viewFormation'); if (vf) vf.innerText = data.formation || 'FORMATION';
      const vsi = document.getElementById('viewSubInfo'); if (vsi) vsi.innerText = (data.country || 'GLOBAL') + ' | ' + (data.versionName || '-');
      showTacticsTabImg('formation');
      applyLang();
    }
    function openLightbox(src) { if (!src || src.endsWith('/logo.png')) return; const m = document.getElementById('imageModal'); const mi = document.getElementById('modalImg'); if (m && mi) { mi.src = src; m.style.display = 'flex'; } }
    function closeLightbox() { const m = document.getElementById('imageModal'); if (m) m.style.display = 'none'; }
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLightbox(); });
    async function fetchReviews() {
      const itemId = (currentTactic.playerName || 'default_tactic').trim();
      try {
        const res = await fetch(SUPABASE_URL + '/rest/v1/reviews?category=eq.tactics&item_id=eq.' + encodeURIComponent(itemId) + '&order=created_at.desc', { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY } });
        const list = await res.json();
        const summary = document.getElementById('tacticsScoreSummary');
        const listEl = document.getElementById('tacticsCommentList');
        if (!Array.isArray(list) || list.length === 0) { if (summary) summary.style.display = 'none'; if (listEl) listEl.innerHTML = ''; return; }
        const total = list.reduce((s, i) => s + Number(i.score || 0), 0);
        const avg = (total / list.length).toFixed(1);
        const starCount = Math.round(Number(avg));
        if (summary) summary.style.display = 'flex';
        document.getElementById('tacticsAvgScore').innerText = avg;
        document.getElementById('tacticsAvgStars').innerText = '★'.repeat(starCount) + '☆'.repeat(5 - starCount);
        document.getElementById('tacticsReviewCount').innerText = '(' + list.length + ')';
        if (listEl) listEl.innerHTML = list.map(item => '<div class="comment-item"><div class="comment-top"><span class="comment-author">' + escapeReview(item.nick || 'User') + '</span><span class="comment-score">' + '★'.repeat(item.score) + '</span></div><div class="comment-body">' + escapeReview(item.text) + '</div></div>').join('');
      } catch (e) {}
    }
    async function submitReview() {
      const itemId = (currentTactic.playerName || 'default_tactic').trim();
      const nick = (document.getElementById('tReviewNick').value || '').trim() || 'User';
      const score = Number(document.getElementById('tReviewScore').value || 5);
      const textEl = document.getElementById('tReviewText');
      const text = (textEl.value || '').trim();
      if (!text) { alert('내용을 입력해 주세요.'); return; }
      const btn = document.getElementById('t-review-submit-btn1');
      if (btn) { btn.disabled = true; btn.innerText = '등록 중...'; }
      try {
        const res = await fetch(SUPABASE_URL + '/rest/v1/reviews', { method: 'POST', headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' }, body: JSON.stringify({ category: 'tactics', item_id: itemId, nick: nick, score: score, text: text }) });
        if (!res.ok) throw new Error('Insert failed');
        textEl.value = '';
        await fetchReviews();
      } catch (e) { alert('리뷰 등록에 실패했습니다.'); }
      finally { if (btn) { btn.disabled = false; btn.innerText = (I18N[currentLang] || I18N.ko).submitBtn; } }
    }
    window.addEventListener('DOMContentLoaded', () => { if (currentLang !== 'ko') applyLang(); fetchReviews(); });
  </script>
</body></html>`;

    fs.writeFileSync(path.join(dir, 'index.html'), pageHeader + '\n' + mainHtml + '\n' + footerHtml + '\n' + detailScript, 'utf8');
  });
}

// ==========================================
// 2. 컨트롤러 상세 페이지 정적 생성 (/controllers/<slug>/)
// ==========================================
function buildIndividualPadPages(headerHtml, footerHtml, pads, uniqueTactics) {
  pads.forEach(p => {
    const slug = p._resolvedSlug;
    const dir = path.join('controllers', slug);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    let pageHeader = headerHtml
      .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="https://wiseplay.co.kr/controllers/${slug}/">`)
      .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(p.padName)} 레이턴시·폴링레이트 실측 벤치마크 | WISEPLAY</title>`)
      .replace(/<meta\s+name="description"[^>]*>/i, `<meta name="description" id="metaDesc" content="${escapeHtml(p.padName)} (${escapeHtml(p.stickMech || p.specStick || '')}) 유선·무선 폴링레이트 및 스틱·버튼 인풋랙 실측 벤치마크 리뷰 - WISEPLAY">`)
      .replace('id="controlsBar"', 'id="controlsBar" style="display:none;"')
      .replace('class="tab-btn active" id="tabNavTactics"', 'class="tab-btn" id="tabNavTactics"')
      .replace('class="tab-btn" id="tabNavPads"', 'class="tab-btn active" id="tabNavPads"');

    const ytId = extractYoutubeId(p.ytUrl);
    const hasVideo = Boolean(ytId || (p.ytUrl && p.ytUrl.trim() !== '' && p.ytUrl.trim() !== '-'));
    const mainThumb = getPadThumb(p);

    const tiers = [
      { label: '스틱', val: p.gradeStick }, { label: '버튼', val: p.gradeBtn }, { label: 'D패드', val: p.gradeDpad },
      { label: '범퍼', val: p.gradeBumper }, { label: '트리거', val: p.gradeTrigger }, { label: '백버튼', val: p.gradeBack },
      { label: '내구성', val: p.gradeDurable }, { label: '그립감', val: p.gradeGrip }, { label: '자이로', val: p.gradeGyro },
      { label: '진동', val: p.gradeVibe }, { label: '인풋랙', val: p.gradeInputlag }, { label: '가격', val: p.gradePrice }
    ].filter(item => item.val && item.val.trim() !== '' && item.val.trim() !== '-');

    const tierGridHtml = tiers.length > 0 ? `<div class="tier-grid" id="viewTierGrid">${tiers.map(item => `<div class="tier-item"><span class="tier-label">${item.label}</span><span class="tier-value ${getTierClass(item.val)}">${escapeHtml(item.val.trim().toUpperCase())}</span></div>`).join('')}</div>` : '';

    const specRow = (label, val) => `<div class="spec-row"><span>${label}</span><span>${escapeHtml(val && val.trim() ? val.trim() : '-')}</span></div>`;
    const specsHtml = `
      <div class="detail-section">
        <h4>📊 특성 / 스펙</h4>
        <div class="specs-tri-grid">
          <div class="spec-col">${specRow('스틱', p.specStick || p.stickMech)}${specRow('버튼', p.specBtn)}${specRow('트리거', p.specTrigger)}${specRow('D패드', p.specDpad)}${specRow('범퍼', p.specBumper)}${specRow('백버튼', p.specBack)}</div>
          <div class="spec-col">${specRow('그립 진동', p.specGripVibe)}${specRow('트리거 진동', p.specTriggerVibe)}${specRow('추가 범퍼', p.specExtraBumper)}${specRow('백버튼 수', p.specBackCount)}${specRow('오디오 잭', p.specAudio)}${specRow('스틱 장력 조절', p.specTension)}</div>
          <div class="spec-col">${specRow('PC 앱', p.specApp)}${specRow('충전독', p.specDock)}${specRow('매크로', p.specMacro || p.macro)}${specRow('스위치 호환', p.specHotSwap)}</div>
        </div>
      </div>`;

    const effectiveIntro = getEffectivePadIntro(p);
    const benchImgHtml = (p.imgBench1 || p.imgBench2) ? `
      <div class="detail-section" id="viewBenchImgSection">
        <h4>📈 스틱 서큘러티 및 리니어리티 실측 그래프</h4>
        <div class="bench-img-grid">
          ${p.imgBench1 ? `<div class="bench-img-item" onclick="openLightbox('${escapeHtml(p.imgBench1)}')"><span class="bench-img-label">스틱 서큘러티 에러율 실측</span><img id="benchImg1" src="${escapeHtml(p.imgBench1)}" alt="${escapeHtml(p.padName)} Stick Circularity"></div>` : ''}
          ${p.imgBench2 ? `<div class="bench-img-item" onclick="openLightbox('${escapeHtml(p.imgBench2)}')"><span class="bench-img-label">스틱 해상도 / 리니어리티 그래프</span><img id="benchImg2" src="${escapeHtml(p.imgBench2)}" alt="${escapeHtml(p.padName)} Stick Linearity"></div>` : ''}
        </div>
      </div>` : '';

    const modes = [
      { label: '유선 (Wired)', poll: p.wPoll, sLat: p.wStickLat, bLat: p.wBtnLat },
      { label: '동글 (Dongle)', poll: p.dPoll, sLat: p.dStickLat, bLat: p.dBtnLat },
      { label: '블루투스 (BT)', poll: p.bPoll, sLat: p.bStickLat, bLat: p.bBtnLat }
    ].filter(m => m.poll || m.sLat || m.bLat);

    const benchRowsHtml = modes.length > 0
      ? modes.map(m => `<tr><td><b>${m.label}</b></td><td>${m.poll ? escapeHtml(m.poll) + ' Hz' : '-'}</td><td>${m.sLat ? escapeHtml(m.sLat) + ' ms' : '-'}</td><td>${m.bLat ? escapeHtml(m.bLat) + ' ms' : '-'}</td></tr>`).join('')
      : `<tr><td colspan="4" style="text-align:center; color:var(--text-muted);">실측 벤치마크 데이터를 업데이트 예정입니다.</td></tr>`;

    const currentPadNameLower = (p.padName || '').toLowerCase().trim();
    const matchedPlayers = uniqueTactics.filter(t => t.padName && t.padName.toLowerCase().trim() === currentPadNameLower);
    const matchedPlayersHtml = matchedPlayers.length > 0 ? `
      <div class="detail-section" id="viewPadUsersSection">
        <h4 id="t-pad-users-title">🏆 이 패드를 사용하는 선수 / 프로게이머</h4>
        <div id="viewPadUserList" class="player-tag-list">${matchedPlayers.map(t => `<a href="/tactics/${cleanSlug(t.slug, t.playerName)}/" class="player-tag" style="text-decoration:none;">⚽ <b>${escapeHtml(t.playerName)}</b> (${escapeHtml(t.formation || 'Tactics')})</a>`).join('')}</div>
      </div>` : '';

    const myMech = (p.specStick || p.stickMech || '').toUpperCase().trim();
    const myScore = Number(p.metaScore) || 80;
    const relatedPads = pads
      .filter(other => other._resolvedSlug !== slug)
      .map(other => {
        const oMech = (other.specStick || other.stickMech || '').toUpperCase().trim();
        const sameMech = myMech && oMech === myMech ? 30 : 0;
        const scoreDiff = Math.abs((Number(other.metaScore) || 80) - myScore);
        return { item: other, rank: sameMech - scoreDiff * 2 };
      })
      .sort((a, b) => b.rank - a.rank)
      .slice(0, 3)
      .map(x => x.item);

    const relatedPadsHtml = relatedPads.length > 0 ? `
      <div class="related-section">
        <h4>🎮 함께 비교해 볼 만한 동급 컨트롤러</h4>
        <div class="related-grid">
          ${relatedPads.map(rp => `
            <div class="related-card">
              <a href="/controllers/${rp._resolvedSlug}/" class="related-card-link">
                <div class="related-thumb"><img src="${escapeHtml(getPadThumb(rp))}" alt="${escapeHtml(rp.padName)}"></div>
                <div class="related-body">
                  <div class="related-top"><span class="card-badge">${escapeHtml(rp.specStick || rp.stickMech || 'PAD')}</span><span class="related-score">${escapeHtml(rp.metaScore || '80')}점</span></div>
                  <div class="related-title">${escapeHtml(rp.padName)}</div>
                  <div class="related-sub">${rp.wStickLat ? `유선 스틱 ${escapeHtml(rp.wStickLat)}ms` : '상세 벤치마크 보기'}</div>
                </div>
              </a>
              <a href="/compare/?a=${slug}&amp;b=${rp._resolvedSlug}" class="related-vs-btn">⚔️ ${escapeHtml(p.padName)} vs 바로 비교</a>
            </div>`).join('')}
        </div>
      </div>` : '';

    const mainHtml = `
  <main>
    <section id="detail-view-pads" class="detail-view-container" style="display:block;">
      <a href="/#controller" class="back-btn" style="text-decoration:none;">&larr; <span class="t-back-btn">목록으로 돌아가기</span></a>
      <div class="detail-view-header">
        <span class="card-badge" style="background:rgba(0,180,216,0.2); color:var(--accent-blue);">BENCHMARK &amp; USER REVIEW</span>
        <h2 id="viewPadName">${escapeHtml(p.padName)}</h2>
        <p id="viewPadSub">스틱 방식: ${escapeHtml(p.specStick || p.stickMech || '-')} | 키매핑: ${escapeHtml(p.keyMap || '-')} | 매크로: ${escapeHtml(p.macro || '-')}</p>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <a href="/compare/?a=${slug}" class="compare-jump-btn">⚔️ 다른 패드와 1:1 스펙·인풋랙 비교하기 &rarr;</a>
          <a href="/tester/" class="compare-jump-btn" style="border-color:rgba(0,180,216,0.45); color:var(--accent-blue); background:rgba(0,180,216,0.12);">🕹️ 내 패드 스틱·버튼 자가 테스트 &rarr;</a>
        </div>
      </div>
      <div class="dual-dashboard" style="grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));">
        <div class="dash-box">
          <span class="dash-box-label lj">🟥 META SCORE</span>
          <div class="dash-box-val-row"><span class="dash-big-num lj" id="viewPadScoreVal">${escapeHtml(p.metaScore || '80')}</span><span class="dash-max-num">/ 100</span></div>
          <span class="dash-sub-text" id="t-dash-sub1">폴링/레이턴시 실측 종합 벤치</span>
        </div>
        <div class="dash-box user-box" id="userRatingBox" style="display:none;">
          <span class="dash-box-label user">USER'S RATING</span>
          <div class="dash-box-val-row"><span class="dash-big-num user" id="viewPadUserScoreVal"></span><span class="dash-max-num">/ 5.0</span></div>
          <span class="dash-sub-text" id="viewPadUserCountText"></span>
        </div>
      </div>
      <div class="yt-thumb-wrap ${hasVideo ? '' : 'no-video'}" id="viewPadYtWrap" onclick="openPadVideo()">
        <img id="viewPadImg" class="yt-thumb-img" src="${escapeHtml(mainThumb)}" alt="${escapeHtml(p.padName)} 벤치마크 이미지" onerror="this.src='/logo.png'">
        ${hasVideo ? '<div class="yt-play-btn" id="viewPadPlayBtn"></div>' : (p.imgUrl ? '<div class="pad-photo-badge" id="viewPadPhotoBadge">🔍 클릭하면 제품 이미지를 확대합니다</div>' : '')}
      </div>
      ${tierGridHtml}
      ${specsHtml}
      <div class="detail-section" id="viewPadIntroSection">
        <h4 id="t-pad-intro-title">📝 패드 실측 분석 및 소개</h4>
        <p id="viewPadIntroText" style="white-space:pre-line;">${escapeHtml(effectiveIntro)}</p>
      </div>
      ${benchImgHtml}
      <div class="detail-section">
        <h4 id="t-bench-table-title">📊 3대 연결 모드 정밀 벤치마크</h4>
        <div style="overflow-x:auto;">
          <table class="bench-table">
            <thead><tr><th id="th-mode">연결 방식</th><th id="th-poll">폴링레이트 (Hz)</th><th id="th-slat">스틱 레이턴시 (ms)</th><th id="th-blat">버튼 레이턴시 (ms)</th></tr></thead>
            <tbody id="benchTableBody">${benchRowsHtml}</tbody>
          </table>
        </div>
      </div>
      ${matchedPlayersHtml}
      <div class="detail-section">
        <h4 id="t-pros-cons-title">⚖️ 실측 기반 핵심 장단점 (Pros &amp; Cons)</h4>
        <p style="white-space:pre-line;"><b style="color:var(--accent-color);" id="t-pros-label">[장점]</b> <span id="viewPadPros">${escapeHtml(p.pros || '-')}</span></p>
        <p style="margin-top:10px; white-space:pre-line;"><b style="color:#ff6b6b;" id="t-cons-label">[단점]</b> <span id="viewPadCons">${escapeHtml(p.cons || '-')}</span></p>
      </div>
      <div class="detail-section" style="margin-bottom:0;">
        <h4 id="t-review-sec-title2">🎮 유저 실사용 평점 &amp; 리뷰 작성</h4>
        <div class="user-review-box">
          <div class="review-form">
            <div class="review-input-row">
              <input type="text" id="pReviewNick" class="review-nick-input" placeholder="닉네임">
              <select id="pReviewScore" class="review-score-select"><option value="5">★ 5</option><option value="4">★ 4</option><option value="3">★ 3</option><option value="2">★ 2</option><option value="1">★ 1</option></select>
            </div>
            <div style="display:flex; gap:8px;">
              <input type="text" id="pReviewText" class="review-text-input" placeholder="그립감, 십자키, 스틱 텐션 실사용 후기...">
              <button type="button" class="review-submit-btn" onclick="submitReview()" id="t-review-submit-btn2">등록</button>
            </div>
          </div>
          <div class="comment-list" id="padCommentList"></div>
        </div>
      </div>
      ${relatedPadsHtml}
    </section>
  </main>`;

    const padClientData = { padName: p.padName || 'default_pad', ytUrl: p.ytUrl || '', intro: effectiveIntro, pros: p.pros || '-', cons: p.cons || '-' };

    const detailScript = `
  <script>
    const SUPABASE_URL = ${safeJson(SUPABASE_URL)};
    const SUPABASE_KEY = ${safeJson(SUPABASE_KEY)};
    const PAD_DATA = ${safeJson(padClientData)};
    let currentLang = 'ko';
    try { currentLang = localStorage.getItem('wiseplay_lang') || 'ko'; } catch (e) {}
    const translationCache = {};
    function escapeReview(str) { return str ? String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;') : ''; }
    function handleBrandClick(e) { e.preventDefault(); window.location.href = '/'; }
    function switchTab(tab) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function changeSort(tab, mode) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function openPadVideo() {
      if (PAD_DATA.ytUrl && PAD_DATA.ytUrl.trim() !== '' && PAD_DATA.ytUrl.trim() !== '-') window.open(PAD_DATA.ytUrl.trim(), '_blank');
      else { const img = document.getElementById('viewPadImg'); if (img && img.src && !img.src.endsWith('/logo.png')) openLightbox(img.src); }
    }
    function openLightbox(src) { if (!src || src.endsWith('/logo.png')) return; const m = document.getElementById('imageModal'); const mi = document.getElementById('modalImg'); if (m && mi) { mi.src = src; m.style.display = 'flex'; } }
    function closeLightbox() { const m = document.getElementById('imageModal'); if (m) m.style.display = 'none'; }
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLightbox(); });
    async function translateDynamicText(text, targetLang) {
      if (!text || targetLang === 'ko') return text;
      const cacheKey = targetLang + '_' + text;
      if (translationCache[cacheKey]) return translationCache[cacheKey];
      try {
        const res = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=' + targetLang + '&dt=t&q=' + encodeURIComponent(text));
        const data = await res.json();
        const translated = data[0].map(item => item[0]).join('');
        translationCache[cacheKey] = translated;
        return translated;
      } catch (e) { return text; }
    }
    function setLang(lang) {
      currentLang = lang;
      try { localStorage.setItem('wiseplay_lang', lang); } catch (e) {}
      document.querySelectorAll('.lang-btn').forEach(btn => btn.classList.toggle('active', btn.id === 'btn-lang-' + lang));
      translateDynamicText(PAD_DATA.intro, lang).then(v => { const el = document.getElementById('viewPadIntroText'); if (el) el.innerText = v; });
      translateDynamicText(PAD_DATA.pros, lang).then(v => { const el = document.getElementById('viewPadPros'); if (el) el.innerText = v; });
      translateDynamicText(PAD_DATA.cons, lang).then(v => { const el = document.getElementById('viewPadCons'); if (el) el.innerText = v; });
    }
    async function fetchReviews() {
      const itemId = (PAD_DATA.padName || 'default_pad').trim();
      try {
        const res = await fetch(SUPABASE_URL + '/rest/v1/reviews?category=eq.pad&item_id=eq.' + encodeURIComponent(itemId) + '&order=created_at.desc', { headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY } });
        const list = await res.json();
        const box = document.getElementById('userRatingBox');
        const listEl = document.getElementById('padCommentList');
        if (!Array.isArray(list) || list.length === 0) { if (box) box.style.display = 'none'; if (listEl) listEl.innerHTML = ''; return; }
        const total = list.reduce((s, i) => s + Number(i.score || 0), 0);
        const avg = (total / list.length).toFixed(1);
        if (box) box.style.display = 'flex';
        document.getElementById('viewPadUserScoreVal').innerText = avg;
        document.getElementById('viewPadUserCountText').innerText = '실사용자 ' + list.length + '명 평가';
        if (listEl) listEl.innerHTML = list.map(item => '<div class="comment-item"><div class="comment-top"><span class="comment-author">' + escapeReview(item.nick || 'User') + '</span><span class="comment-score">' + '★'.repeat(item.score) + '</span></div><div class="comment-body">' + escapeReview(item.text) + '</div></div>').join('');
      } catch (e) {}
    }
    async function submitReview() {
      const itemId = (PAD_DATA.padName || 'default_pad').trim();
      const nick = (document.getElementById('pReviewNick').value || '').trim() || 'User';
      const score = Number(document.getElementById('pReviewScore').value || 5);
      const textEl = document.getElementById('pReviewText');
      const text = (textEl.value || '').trim();
      if (!text) { alert('내용을 입력해 주세요.'); return; }
      const btn = document.getElementById('t-review-submit-btn2');
      if (btn) { btn.disabled = true; btn.innerText = '등록 중...'; }
      try {
        const res = await fetch(SUPABASE_URL + '/rest/v1/reviews', { method: 'POST', headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' }, body: JSON.stringify({ category: 'pad', item_id: itemId, nick: nick, score: score, text: text }) });
        if (!res.ok) throw new Error('Insert failed');
        textEl.value = '';
        await fetchReviews();
      } catch (e) { alert('리뷰 등록에 실패했습니다.'); }
      finally { if (btn) { btn.disabled = false; btn.innerText = '등록'; } }
    }
    window.addEventListener('DOMContentLoaded', () => { if (currentLang !== 'ko') setLang(currentLang); fetchReviews(); });
  </script>
</body></html>`;

    fs.writeFileSync(path.join(dir, 'index.html'), pageHeader + '\n' + mainHtml + '\n' + footerHtml + '\n' + detailScript, 'utf8');
  });
}

// ==========================================
// 3. 패드 1:1 스펙·레이턴시 비교기 생성 (/compare/)
// ==========================================
function buildComparePage(headerHtml, footerHtml, pads) {
  const dir = path.join('compare');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const compareStyle = `
  <style>
    .cmp-wrap { max-width: 1180px; margin: 0 auto; }
    .cmp-hero { background: linear-gradient(135deg, #141926 0%, #1b2234 100%); border: 1px solid var(--card-border); border-radius: 16px; padding: 24px; margin-bottom: 20px; }
    .cmp-hero h1 { font-size: 1.55rem; font-weight: 900; color: #fff; margin-bottom: 6px; }
    .cmp-hero p { font-size: 0.9rem; color: var(--text-muted); }
    .cmp-presets { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 14px; }
    .cmp-preset-btn { background: #10141d; border: 1px solid #2d3548; color: #cbd5e1; padding: 6px 12px; border-radius: 999px; font-size: 0.78rem; font-weight: 700; cursor: pointer; }
    .cmp-preset-btn:hover { border-color: var(--accent-color); color: var(--accent-color); }
    .cmp-selector-bar { display: grid; grid-template-columns: 1fr auto 1fr auto; gap: 12px; align-items: center; background: #161a24; border: 1px solid var(--card-border); border-radius: 14px; padding: 16px; margin-bottom: 20px; position: sticky; top: 76px; z-index: 50; }
    .cmp-select { width: 100%; padding: 11px 14px; background: #10131b; border: 1px solid #353e54; border-radius: 9px; color: #fff; font-size: 0.95rem; font-weight: 800; outline: none; cursor: pointer; }
    .cmp-vs-badge { background: var(--accent-gold); color: #0b0d11; font-weight: 900; font-size: 0.85rem; padding: 8px 12px; border-radius: 8px; cursor: pointer; border: none; }
    .cmp-share-btn { background: #232a3a; color: #fff; border: 1px solid #3a445d; padding: 10px 14px; border-radius: 9px; font-size: 0.82rem; font-weight: 700; cursor: pointer; white-space: nowrap; }
    .cmp-cards-row { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-bottom: 22px; }
    .cmp-pad-card { background: #181c26; border: 1px solid var(--card-border); border-radius: 14px; padding: 18px; display: flex; flex-direction: column; gap: 12px; }
    .cmp-pad-card.winner { border-color: rgba(0, 255, 136, 0.55); }
    .cmp-pad-top { display: flex; gap: 14px; align-items: center; }
    .cmp-pad-thumb { width: 120px; height: 82px; background: #0e1117; border-radius: 8px; overflow: hidden; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
    .cmp-pad-thumb img { width: 100%; height: 100%; object-fit: cover; }
    .cmp-pad-meta { flex: 1; min-width: 0; }
    .cmp-pad-name { font-size: 1.15rem; font-weight: 900; color: #fff; margin: 4px 0; }
    .cmp-pad-score-row { display: flex; justify-content: space-between; align-items: center; padding-top: 10px; border-top: 1px solid #262c3b; }
    .cmp-score-num { font-size: 1.8rem; font-weight: 900; color: var(--accent-color); }
    .cmp-detail-link { color: var(--accent-blue); font-size: 0.82rem; font-weight: 700; text-decoration: none; }
    .cmp-panel { background: #161a23; border: 1px solid var(--card-border); border-radius: 14px; padding: 20px; margin-bottom: 20px; }
    .cmp-panel-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 16px; }
    .cmp-panel h2 { font-size: 1.08rem; font-weight: 800; color: var(--accent-color); }
    .cmp-summary-pill { font-size: 0.8rem; background: #10141d; border: 1px solid #2c3448; padding: 5px 12px; border-radius: 999px; color: #e2e8f0; font-weight: 700; }
    .cmp-lat-group { margin-bottom: 16px; padding-bottom: 14px; border-bottom: 1px solid #242a38; }
    .cmp-lat-title { font-size: 0.92rem; font-weight: 800; color: #fff; margin-bottom: 10px; }
    .cmp-metric-row { display: grid; grid-template-columns: 150px 1fr; gap: 12px; align-items: center; margin-bottom: 10px; }
    .cmp-metric-label { font-size: 0.82rem; color: var(--text-muted); font-weight: 700; }
    .cmp-bars-stack { display: flex; flex-direction: column; gap: 6px; }
    .cmp-bar-line { display: grid; grid-template-columns: 120px 1fr 84px; gap: 8px; align-items: center; }
    .cmp-bar-name { font-size: 0.76rem; color: #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cmp-bar-track { height: 10px; background: #0e1118; border-radius: 999px; overflow: hidden; }
    .cmp-bar-fill { height: 100%; border-radius: 999px; background: #475569; }
    .cmp-bar-fill.win { background: var(--accent-color); }
    .cmp-bar-val { font-size: 0.8rem; font-weight: 800; color: #cbd5e1; text-align: right; }
    .cmp-bar-val.win { color: var(--accent-color); }
    .cmp-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
    .cmp-table th, .cmp-table td { padding: 10px 12px; border-bottom: 1px solid #252b39; text-align: center; }
    .cmp-table th { background: #1e2432; color: var(--text-muted); font-weight: 800; }
    .cmp-table td:first-child, .cmp-table th:first-child { text-align: left; width: 24%; color: var(--text-muted); font-weight: 700; }
    .cmp-cell-win { background: rgba(0, 255, 136, 0.09); color: var(--accent-color); font-weight: 900; }
    .cmp-row-diff td:first-child { color: var(--accent-gold); }
    .cmp-pros-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .cmp-pros-box { background: #11151e; border: 1px solid #252b39; border-radius: 10px; padding: 14px; }
    .cmp-pros-box h3 { font-size: 0.95rem; font-weight: 800; color: #fff; margin-bottom: 10px; }
    .cmp-pros-box p { font-size: 0.84rem; color: #cbd5e1; line-height: 1.6; white-space: pre-line; }
    @media (max-width: 820px) { .cmp-selector-bar, .cmp-cards-row, .cmp-pros-grid, .cmp-metric-row { grid-template-columns: 1fr; position: static; } }
  </style>`;

  let pageHeader = headerHtml
    .replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="https://wiseplay.co.kr/compare/">')
    .replace(/<title>[\s\S]*?<\/title>/, '<title>게이밍 패드 1:1 스펙·인풋랙 정밀 비교기 | WISEPLAY</title>')
    .replace('id="controlsBar"', 'id="controlsBar" style="display:none;"')
    .replace('class="tab-btn active" id="tabNavTactics"', 'class="tab-btn" id="tabNavTactics"')
    .replace('class="tab-btn" id="tabNavPads"', 'class="tab-btn active" id="tabNavPads"')
    .replace('</head>', compareStyle + '\n</head>');

  const sortedPads = [...pads].sort((a, b) => (Number(b.metaScore) || 0) - (Number(a.metaScore) || 0));
  const compactPads = sortedPads.map(p => ({
    slug: p._resolvedSlug, name: p.padName || '-', score: Number(p.metaScore) || 80, thumb: getPadThumb(p), stickMech: p.specStick || p.stickMech || '-',
    wPoll: p.wPoll || '', wStickLat: p.wStickLat || '', wBtnLat: p.wBtnLat || '',
    dPoll: p.dPoll || '', dStickLat: p.dStickLat || '', dBtnLat: p.dBtnLat || '',
    bPoll: p.bPoll || '', bStickLat: p.bStickLat || '', bBtnLat: p.bBtnLat || '',
    grades: { stick: p.gradeStick || '-', btn: p.gradeBtn || '-', dpad: p.gradeDpad || '-', bumper: p.gradeBumper || '-', trigger: p.gradeTrigger || '-', back: p.gradeBack || '-', durable: p.gradeDurable || '-', grip: p.gradeGrip || '-', gyro: p.gradeGyro || '-', vibe: p.gradeVibe || '-', inputlag: p.gradeInputlag || '-', price: p.gradePrice || '-' },
    specs: { stick: p.specStick || p.stickMech || '-', btn: p.specBtn || '-', trigger: p.specTrigger || '-', dpad: p.specDpad || '-', bumper: p.specBumper || '-', back: p.specBack || '-', backCount: p.specBackCount || '-', extraBumper: p.specExtraBumper || '-', gripVibe: p.specGripVibe || '-', triggerVibe: p.specTriggerVibe || '-', tension: p.specTension || '-', audio: p.specAudio || '-', app: p.specApp || '-', dock: p.specDock || '-', macro: p.specMacro || p.macro || '-', hotSwap: p.specHotSwap || '-' },
    pros: p.pros || '-', cons: p.cons || '-'
  }));

  const slugSet = new Set(compactPads.map(p => p.slug));
  const defaultSlugA = slugSet.has('ttmax') ? 'ttmax' : compactPads[0].slug;
  const defaultSlugB = slugSet.has('g7pro8k') ? 'g7pro8k' : (compactPads[1] ? compactPads[1].slug : compactPads[0].slug);
  const buildSelectOptionsHtml = (sel) => compactPads.map(p => `<option value="${escapeHtml(p.slug)}"${p.slug === sel ? ' selected' : ''}>[${p.score}] ${escapeHtml(p.name)} (${escapeHtml(p.stickMech)})</option>`).join('\n');

  const candidatePresets = [
    { a: 'ttmax', b: 'g7pro8k', label: 'Gulikit TT Max vs G7 PRO 8K' },
    { a: 'apex6pro', b: 'vader5pro', label: 'Apex 6 Pro vs Vader 5 Pro' },
    { a: 'beitong-kunpeng-40e', b: 'kunpeng706d', label: 'Kunpeng 40E vs 70 6D' },
    { a: 'xenoplus', b: 't3lite', label: 'Xeno Plus vs T3 Lite' },
    { a: 'razer-wolverine-v4-pro', b: 'scuf-nemesis-pro-8k', label: 'V4 Pro vs Nemesis 8K' }
  ].filter(pr => slugSet.has(pr.a) && slugSet.has(pr.b));

  const mainHtml = `
  <main class="cmp-wrap">
    <section class="cmp-hero">
      <h1>⚔️ 게이밍 패드 1:1 스펙·레이턴시 정밀 비교기</h1>
      <p>WISEPLAY에서 직접 계측한 ${compactPads.length}종 컨트롤러의 유·무선 인풋랙(ms), 폴링레이트(Hz), 12개 티어 등급 및 16개 하드웨어 사양을 비교하세요.</p>
      <div class="cmp-presets">${candidatePresets.map(pr => `<button type="button" class="cmp-preset-btn" onclick="applyPreset('${pr.a}','${pr.b}')">⚔️ ${escapeHtml(pr.label)}</button>`).join('')}</div>
    </section>
    <div class="cmp-selector-bar">
      <select id="padSelectA" class="cmp-select" onchange="onSelectChange()">${buildSelectOptionsHtml(defaultSlugA)}</select>
      <button type="button" class="cmp-vs-badge" onclick="swapPads()">⇄ VS</button>
      <select id="padSelectB" class="cmp-select" onchange="onSelectChange()">${buildSelectOptionsHtml(defaultSlugB)}</select>
      <button type="button" class="cmp-share-btn" id="copyCompareBtn" onclick="copyCompareUrl()">🔗 비교 링크 복사</button>
    </div>
    <div class="cmp-cards-row" id="cmpHeroCards"></div>
    <section class="cmp-panel"><div class="cmp-panel-head"><h2>⚡ 3대 연결 모드 레이턴시 &amp; 폴링레이트 실측 대결</h2><span class="cmp-summary-pill">지연율(ms)은 낮을수록, 폴링레이트(Hz)는 높을수록 우수</span></div><div id="cmpLatencyBody"></div></section>
    <section class="cmp-panel"><div class="cmp-panel-head"><h2>🏆 12개 세부 항목 티어 등급 비교 (S ~ F)</h2><span class="cmp-summary-pill" id="cmpTierSummary"></span></div><div style="overflow-x:auto;"><table class="cmp-table" id="cmpTierTable"></table></div></section>
    <section class="cmp-panel"><div class="cmp-panel-head"><h2>📊 16개 하드웨어 스펙 정밀 비교</h2><label><input type="checkbox" id="diffOnlyToggle" onchange="renderCompare()"> 다른 스펙만 보기</label></div><div style="overflow-x:auto;"><table class="cmp-table" id="cmpSpecTable"></table></div></section>
    <section class="cmp-panel"><div class="cmp-panel-head"><h2>⚖️ 실측 기반 장단점 나란히 보기</h2></div><div class="cmp-pros-grid" id="cmpProsCons"></div></section>
  </main>`;

  const compareScript = `
  <script>
    const COMPARE_PADS = ${safeJson(compactPads)};
    const PAD_BY_SLUG = {};
    COMPARE_PADS.forEach(p => { PAD_BY_SLUG[p.slug] = p; });
    const GRADE_RANK = { S: 6, A: 5, B: 4, C: 3, D: 2, F: 1 };
    const GRADE_CLASS = { S: 'tier-s', A: 'tier-a', B: 'tier-b', C: 'tier-c', F: 'tier-f' };
    const GRADE_LABELS = { stick: '스틱', btn: '버튼', dpad: 'D패드', bumper: '범퍼', trigger: '트리거', back: '백버튼', durable: '내구성', grip: '그립감', gyro: '자이로', vibe: '진동', inputlag: '인풋랙', price: '가격' };
    const SPEC_LABELS = { stick: '스틱 센서', btn: '액션 버튼', trigger: '트리거', dpad: 'D패드', bumper: '범퍼', back: '백버튼 스위치', backCount: '백버튼 수', extraBumper: '추가 범퍼', gripVibe: '그립 진동', triggerVibe: '트리거 진동', tension: '스틱 장력 조절', audio: '오디오 잭', app: 'PC 전용 앱', dock: '충전독', macro: '매크로', hotSwap: '스위치 호환' };
    function esc(str) { return str ? String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;') : ''; }
    function handleBrandClick(e) { e.preventDefault(); window.location.href = '/'; }
    function switchTab(tab) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function changeSort(tab, mode) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function setLang(lang) { try { localStorage.setItem('wiseplay_lang', lang); } catch(e) {} }
    function initSelectors() {
      const selA = document.getElementById('padSelectA'), selB = document.getElementById('padSelectB');
      const params = new URLSearchParams(window.location.search);
      if (params.get('a') && PAD_BY_SLUG[params.get('a')]) selA.value = params.get('a');
      if (params.get('b') && PAD_BY_SLUG[params.get('b')]) selB.value = params.get('b');
      if (selA.value === selB.value && COMPARE_PADS.length > 1) selB.value = COMPARE_PADS.find(p => p.slug !== selA.value).slug;
      renderCompare();
    }
    function onSelectChange() {
      const a = document.getElementById('padSelectA').value, b = document.getElementById('padSelectB').value;
      try { history.replaceState(null, '', '/compare/?a=' + encodeURIComponent(a) + '&b=' + encodeURIComponent(b)); } catch(e) {}
      renderCompare();
    }
    function applyPreset(a, b) { document.getElementById('padSelectA').value = a; document.getElementById('padSelectB').value = b; onSelectChange(); }
    function swapPads() { const a = document.getElementById('padSelectA'), b = document.getElementById('padSelectB'), t = a.value; a.value = b.value; b.value = t; onSelectChange(); }
    function copyCompareUrl() {
      const btn = document.getElementById('copyCompareBtn');
      if (navigator.clipboard) navigator.clipboard.writeText(window.location.href).then(() => { btn.innerText = '✅ 복사 완료!'; setTimeout(() => { btn.innerText = '🔗 비교 링크 복사'; }, 1800); });
    }
    function renderBarMetric(label, valA, valB, nameA, nameB, unit, lowerIsBetter) {
      const numA = parseFloat(valA), numB = parseFloat(valB), hasA = !isNaN(numA), hasB = !isNaN(numB);
      if (!hasA && !hasB) return '';
      let winA = false, winB = false;
      if (hasA && hasB && numA !== numB) { if (lowerIsBetter) { winA = numA < numB; winB = numB < numA; } else { winA = numA > numB; winB = numB > numA; } }
      else if (hasA && !hasB) winA = true; else if (!hasA && hasB) winB = true;
      const maxRef = Math.max(hasA ? numA : 0, hasB ? numB : 0, lowerIsBetter ? 10 : 1000);
      const pctA = hasA ? Math.min(100, Math.max(6, (numA / maxRef) * 100)) : 0;
      const pctB = hasB ? Math.min(100, Math.max(6, (numB / maxRef) * 100)) : 0;
      return '<div class="cmp-metric-row"><div class="cmp-metric-label">' + label + '</div><div class="cmp-bars-stack">' +
        '<div class="cmp-bar-line"><span class="cmp-bar-name">' + esc(nameA) + '</span><div class="cmp-bar-track"><div class="cmp-bar-fill ' + (winA ? 'win' : '') + '" style="width:' + pctA + '%"></div></div><span class="cmp-bar-val ' + (winA ? 'win' : '') + '">' + (hasA ? numA + ' ' + unit : '미지원') + '</span></div>' +
        '<div class="cmp-bar-line"><span class="cmp-bar-name">' + esc(nameB) + '</span><div class="cmp-bar-track"><div class="cmp-bar-fill ' + (winB ? 'win' : '') + '" style="width:' + pctB + '%"></div></div><span class="cmp-bar-val ' + (winB ? 'win' : '') + '">' + (hasB ? numB + ' ' + unit : '미지원') + '</span></div>' +
      '</div></div>';
    }
    function renderCompare() {
      const a = PAD_BY_SLUG[document.getElementById('padSelectA').value], b = PAD_BY_SLUG[document.getElementById('padSelectB').value];
      if (!a || !b) return;
      document.getElementById('cmpHeroCards').innerHTML = [{ p: a, win: a.score > b.score }, { p: b, win: b.score > a.score }].map(o =>
        '<div class="cmp-pad-card ' + (o.win ? 'winner' : '') + '"><div class="cmp-pad-top"><div class="cmp-pad-thumb"><img src="' + esc(o.p.thumb) + '" alt="' + esc(o.p.name) + '"></div><div class="cmp-pad-meta"><span class="card-badge">' + esc(o.p.stickMech) + '</span><div class="cmp-pad-name">' + esc(o.p.name) + '</div><a href="/controllers/' + esc(o.p.slug) + '/" class="cmp-detail-link">상세 벤치마크 리뷰 보기 &rarr;</a></div></div><div class="cmp-pad-score-row"><span style="font-size:0.8rem;color:var(--text-muted);font-weight:700;">WISE META SCORE ' + (o.win ? '👑' : '') + '</span><span class="cmp-score-num">' + o.p.score + ' <small style="font-size:0.85rem;color:#717b88;">/ 100</small></span></div></div>'
      ).join('');
      const modes = [{ title: '🔌 유선 (Wired)', p: ['wPoll','wStickLat','wBtnLat'] }, { title: '📡 2.4GHz 동글 (Dongle)', p: ['dPoll','dStickLat','dBtnLat'] }, { title: '🔵 블루투스 (Bluetooth)', p: ['bPoll','bStickLat','bBtnLat'] }];
      document.getElementById('cmpLatencyBody').innerHTML = modes.map(m => {
        const r1 = renderBarMetric('폴링레이트', a[m.p[0]], b[m.p[0]], a.name, b.name, 'Hz', false);
        const r2 = renderBarMetric('스틱 레이턴시', a[m.p[1]], b[m.p[1]], a.name, b.name, 'ms', true);
        const r3 = renderBarMetric('버튼 레이턴시', a[m.p[2]], b[m.p[2]], a.name, b.name, 'ms', true);
        return (!r1 && !r2 && !r3) ? '' : '<div class="cmp-lat-group"><div class="cmp-lat-title">' + m.title + '</div>' + r1 + r2 + r3 + '</div>';
      }).join('');
      let winsA = 0, winsB = 0, ties = 0;
      const tierRows = Object.keys(a.grades).map(k => {
        const gA = (a.grades[k] || '-').trim().toUpperCase(), gB = (b.grades[k] || '-').trim().toUpperCase();
        const rA = GRADE_RANK[gA] || 0, rB = GRADE_RANK[gB] || 0;
        let clsA = '', clsB = '';
        if (rA > 0 && rB > 0) { if (rA > rB) { winsA++; clsA = 'cmp-cell-win'; } else if (rB > rA) { winsB++; clsB = 'cmp-cell-win'; } else ties++; }
        return '<tr><td>' + (GRADE_LABELS[k] || k) + '</td><td class="' + clsA + '"><span class="' + (GRADE_CLASS[gA] || '') + '" style="font-size:1.05rem;font-weight:900;">' + esc(gA) + '</span></td><td class="' + clsB + '"><span class="' + (GRADE_CLASS[gB] || '') + '" style="font-size:1.05rem;font-weight:900;">' + esc(gB) + '</span></td></tr>';
      }).join('');
      document.getElementById('cmpTierSummary').innerText = a.name + ' 우세 ' + winsA + ' · 동률 ' + ties + ' · ' + b.name + ' 우세 ' + winsB;
      document.getElementById('cmpTierTable').innerHTML = '<thead><tr><th>평가 항목</th><th>' + esc(a.name) + '</th><th>' + esc(b.name) + '</th></tr></thead><tbody>' + tierRows + '</tbody>';
      const diffOnly = document.getElementById('diffOnlyToggle').checked;
      const specRows = Object.keys(a.specs).map(k => {
        const vA = (a.specs[k] || '-').trim(), vB = (b.specs[k] || '-').trim(), isDiff = vA !== vB;
        if (diffOnly && !isDiff) return '';
        return '<tr class="' + (isDiff ? 'cmp-row-diff' : '') + '"><td>' + (SPEC_LABELS[k] || k) + (isDiff ? ' •' : '') + '</td><td>' + esc(vA) + '</td><td>' + esc(vB) + '</td></tr>';
      }).join('');
      document.getElementById('cmpSpecTable').innerHTML = '<thead><tr><th>스펙 항목</th><th>' + esc(a.name) + '</th><th>' + esc(b.name) + '</th></tr></thead><tbody>' + (specRows || '<tr><td colspan="3">모든 스펙 동일</td></tr>') + '</tbody>';
      document.getElementById('cmpProsCons').innerHTML = [a, b].map(p => '<div class="cmp-pros-box"><h3>🎮 ' + esc(p.name) + '</h3><p><b style="color:var(--accent-color);">[장점]</b><br>' + esc(p.pros) + '</p><p style="margin-top:12px;"><b style="color:#ff6b6b;">[단점]</b><br>' + esc(p.cons) + '</p></div>').join('');
    }
    window.addEventListener('DOMContentLoaded', initSelectors);
  </script>
</body></html>`;

  fs.writeFileSync(path.join(dir, 'index.html'), pageHeader + '\n' + mainHtml + '\n' + footerHtml + '\n' + compareScript, 'utf8');
}

// ==========================================
// 4. 웹 게임패드 자가 테스트기 생성 (/tester/)
// ==========================================
function buildTesterPage(headerHtml, footerHtml, pads) {
  const dir = path.join('tester');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const testerStyle = `
  <style>
    .tst-wrap { max-width: 1180px; margin: 0 auto; }
    .tst-hero { background: linear-gradient(135deg, #131926 0%, #1a2336 100%); border: 1px solid var(--card-border); border-radius: 16px; padding: 24px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
    .tst-hero h1 { font-size: 1.5rem; font-weight: 900; color: #fff; margin-bottom: 6px; }
    .tst-status-pill { display: inline-flex; align-items: center; gap: 8px; padding: 10px 16px; border-radius: 999px; background: #10141d; border: 1px solid #2e374d; font-size: 0.85rem; font-weight: 800; color: var(--accent-yellow); }
    .tst-status-pill.connected { border-color: rgba(0,255,136,0.45); color: var(--accent-color); }
    .tst-dot { width: 9px; height: 9px; border-radius: 50%; background: currentColor; }
    .tst-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; background: #161a24; border: 1px solid var(--card-border); border-radius: 12px; padding: 12px 16px; margin-bottom: 20px; }
    .tst-pad-select { padding: 8px 12px; background: #10131b; border: 1px solid #353e54; border-radius: 8px; color: #fff; font-weight: 700; font-size: 0.86rem; }
    .tst-btn-group { display: flex; gap: 8px; flex-wrap: wrap; }
    .tst-btn { background: #222838; border: 1px solid #37415a; color: #fff; padding: 8px 14px; border-radius: 8px; font-size: 0.82rem; font-weight: 700; cursor: pointer; }
    .tst-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-bottom: 20px; }
    .tst-panel { background: #161a23; border: 1px solid var(--card-border); border-radius: 14px; padding: 20px; }
    .tst-panel h2 { font-size: 1.05rem; font-weight: 800; color: var(--accent-color); margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; }
    .tst-stick-box { display: flex; flex-direction: column; align-items: center; gap: 14px; }
    .tst-canvas { background: #0d1017; border: 1px solid #262e40; border-radius: 50%; width: 240px; height: 240px; }
    .tst-readouts { width: 100%; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .tst-stat { background: #10141d; border: 1px solid #242b3b; border-radius: 8px; padding: 10px; text-align: center; }
    .tst-stat-label { font-size: 0.72rem; color: var(--text-muted); display: block; margin-bottom: 3px; }
    .tst-stat-val { font-size: 0.98rem; font-weight: 900; color: #fff; }
    .tst-stat-val.good { color: var(--accent-color); }
    .tst-stat-val.warn { color: var(--accent-yellow); }
    .tst-stat-val.bad { color: var(--accent-red); }
    .tst-triggers { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 16px; }
    .tst-trig-card { background: #10141d; border: 1px solid #242b3b; border-radius: 10px; padding: 12px; }
    .tst-trig-top { display: flex; justify-content: space-between; font-size: 0.82rem; font-weight: 800; margin-bottom: 6px; }
    .tst-trig-bar { height: 10px; background: #1c2230; border-radius: 999px; overflow: hidden; }
    .tst-trig-fill { height: 100%; width: 0%; background: var(--accent-blue); }
    .tst-buttons-grid { display: grid; grid-template-columns: repeat(8, 1fr); gap: 8px; }
    .tst-key { background: #10141d; border: 1px solid #262e40; border-radius: 8px; padding: 10px 4px; text-align: center; font-size: 0.78rem; font-weight: 800; color: var(--text-muted); }
    .tst-key.pressed { background: var(--accent-color); color: #0b0d11; border-color: var(--accent-color); }
    @media (max-width: 820px) { .tst-grid { grid-template-columns: 1fr; } .tst-buttons-grid { grid-template-columns: repeat(4, 1fr); } }
  </style>`;

  let pageHeader = headerHtml
    .replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="https://wiseplay.co.kr/tester/">')
    .replace(/<title>[\s\S]*?<\/title>/, '<title>웹 게임패드 자가 테스트기 | WISEPLAY</title>')
    .replace('id="controlsBar"', 'id="controlsBar" style="display:none;"')
    .replace('class="tab-btn active" id="tabNavTactics"', 'class="tab-btn" id="tabNavTactics"')
    .replace('class="tab-btn" id="tabNavPads"', 'class="tab-btn active" id="tabNavPads"')
    .replace('</head>', testerStyle + '\n</head>');

  const mainHtml = `
  <main class="tst-wrap">
    <section class="tst-hero">
      <div><h1>🕹️ 웹 게임패드 자가 테스트기</h1><p style="font-size:0.9rem;color:var(--text-muted);">컨트롤러 연결 후 아무 버튼이나 누르면 스틱 서큘러티, 쏠림, 버튼·트리거 및 진동을 점검할 수 있습니다.</p></div>
      <div class="tst-status-pill" id="padConnStatus"><span class="tst-dot"></span><span id="padConnText">컨트롤러 연결 대기 중</span></div>
    </section>
    <div class="tst-toolbar">
      <div style="display:flex;align-items:center;gap:8px;"><span style="font-size:0.82rem;color:var(--text-muted);font-weight:700;">연결 기기:</span><select id="connectedPadSelect" class="tst-pad-select"><option value="-1">인식된 패드 없음</option></select></div>
      <div class="tst-btn-group">
        <button type="button" class="tst-btn" onclick="resetStickTest()">🔄 스틱 궤적·오차 초기화</button>
        <button type="button" class="tst-btn" onclick="testVibration(0.4,0.4,400)">📳 약한 진동</button>
        <button type="button" class="tst-btn" onclick="testVibration(1.0,1.0,600)">💥 강한 진동</button>
      </div>
    </div>
    <div class="tst-grid">
      <section class="tst-panel"><h2><span>왼쪽 스틱 (Left Stick)</span><span style="font-size:0.78rem;color:var(--text-muted);">외곽 2~3바퀴 회전</span></h2><div class="tst-stick-box"><canvas id="canvasL" class="tst-canvas" width="240" height="240"></canvas><div class="tst-readouts"><div class="tst-stat"><span class="tst-stat-label">좌표 (X / Y)</span><span class="tst-stat-val" id="lAxisVal">0.000 / 0.000</span></div><div class="tst-stat"><span class="tst-stat-label">원형성 평균 오차</span><span class="tst-stat-val" id="lErrVal">-</span></div><div class="tst-stat"><span class="tst-stat-label">중앙 복귀 오차</span><span class="tst-stat-val" id="lCenterVal">0.000</span></div></div></div></section>
      <section class="tst-panel"><h2><span>오른쪽 스틱 (Right Stick)</span><span style="font-size:0.78rem;color:var(--text-muted);">외곽 2~3바퀴 회전</span></h2><div class="tst-stick-box"><canvas id="canvasR" class="tst-canvas" width="240" height="240"></canvas><div class="tst-readouts"><div class="tst-stat"><span class="tst-stat-label">좌표 (X / Y)</span><span class="tst-stat-val" id="rAxisVal">0.000 / 0.000</span></div><div class="tst-stat"><span class="tst-stat-label">원형성 평균 오차</span><span class="tst-stat-val" id="rErrVal">-</span></div><div class="tst-stat"><span class="tst-stat-label">중앙 복귀 오차</span><span class="tst-stat-val" id="rCenterVal">0.000</span></div></div></div></section>
    </div>
    <section class="tst-panel"><h2><span>🎮 트리거 &amp; 버튼 입력 테스트</span></h2><div class="tst-triggers"><div class="tst-trig-card"><div class="tst-trig-top"><span>LT / L2</span><span id="ltPct">0%</span></div><div class="tst-trig-bar"><div class="tst-trig-fill" id="ltFill"></div></div></div><div class="tst-trig-card"><div class="tst-trig-top"><span>RT / R2</span><span id="rtPct">0%</span></div><div class="tst-trig-bar"><div class="tst-trig-fill" id="rtFill"></div></div></div></div><div class="tst-buttons-grid" id="btnGrid"></div></section>
  </main>`;

  const testerScript = `
  <script>
    const BTN_LABELS = ['A / ×','B / ○','X / □','Y / △','LB / L1','RB / R1','LT / L2','RT / R2','Back','Start','L3','R3','십자 ↑','십자 ↓','십자 ←','십자 →'];
    const SECTORS = 36;
    let maxRadiusL = new Array(SECTORS).fill(0), maxRadiusR = new Array(SECTORS).fill(0), trailL = [], trailR = [];
    function handleBrandClick(e) { e.preventDefault(); window.location.href = '/'; }
    function switchTab(tab) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function changeSort(tab, mode) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function setLang(lang) { try { localStorage.setItem('wiseplay_lang', lang); } catch(e) {} }
    function resetStickTest() { maxRadiusL = new Array(SECTORS).fill(0); maxRadiusR = new Array(SECTORS).fill(0); trailL = []; trailR = []; document.getElementById('lErrVal').innerText = '-'; document.getElementById('rErrVal').innerText = '-'; }
    function getActiveGamepad() {
      const list = navigator.getGamepads ? navigator.getGamepads() : [], sel = document.getElementById('connectedPadSelect'), conn = [];
      for (let i = 0; i < list.length; i++) if (list[i]) conn.push(list[i]);
      const pill = document.getElementById('padConnStatus'), txt = document.getElementById('padConnText');
      if (conn.length === 0) { pill.classList.remove('connected'); txt.innerText = '컨트롤러 연결 대기 중'; return null; }
      pill.classList.add('connected'); txt.innerText = '연결됨: ' + conn[0].id.slice(0, 32);
      const opts = conn.map(g => '<option value="' + g.index + '">[' + g.index + '] ' + g.id + '</option>').join('');
      if (sel.innerHTML !== opts) sel.innerHTML = opts;
      return conn.find(g => g.index === Number(sel.value)) || conn[0];
    }
    function testVibration(w, s, d) { const gp = getActiveGamepad(); if (gp && gp.vibrationActuator) gp.vibrationActuator.playEffect('dual-rumble', { startDelay: 0, duration: d, weakMagnitude: w, strongMagnitude: s }); }
    function updateStickMetrics(x, y, maxArr, trailArr, aId, eId, cId) {
      const mag = Math.hypot(x, y);
      document.getElementById(aId).innerText = x.toFixed(3) + ' / ' + y.toFixed(3);
      if (mag < 0.25) document.getElementById(cId).innerText = mag.toFixed(3);
      if (mag > 0.72) {
        let ang = Math.atan2(y, x); if (ang < 0) ang += Math.PI * 2;
        const sec = Math.min(SECTORS - 1, Math.floor((ang / (Math.PI * 2)) * SECTORS));
        if (mag > maxArr[sec]) maxArr[sec] = mag;
        trailArr.push({ x, y }); if (trailArr.length > 260) trailArr.shift();
      }
      const act = maxArr.filter(v => v > 0.72);
      if (act.length >= 12) document.getElementById(eId).innerText = ((act.reduce((s, r) => s + Math.abs(r - 1), 0) / act.length) * 100).toFixed(1) + '%';
    }
    function drawStickCanvas(id, x, y, maxArr, trailArr) {
      const c = document.getElementById(id), ctx = c.getContext('2d'), cx = 120, cy = 120, r = 96;
      ctx.clearRect(0, 0, 240, 240); ctx.strokeStyle = '#263044'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#00ff88'; ctx.beginPath(); ctx.arc(cx + x * r, cy + y * r, 6, 0, Math.PI * 2); ctx.fill();
    }
    function loop() {
      const gp = getActiveGamepad(); let lx = 0, ly = 0, rx = 0, ry = 0;
      if (gp) {
        lx = gp.axes[0] || 0; ly = gp.axes[1] || 0; rx = gp.axes[2] || 0; ry = gp.axes[3] || 0;
        updateStickMetrics(lx, ly, maxRadiusL, trailL, 'lAxisVal', 'lErrVal', 'lCenterVal');
        updateStickMetrics(rx, ry, maxRadiusR, trailR, 'rAxisVal', 'rErrVal', 'rCenterVal');
        for (let i = 0; i < BTN_LABELS.length; i++) { const el = document.getElementById('padBtn_' + i); if (el) el.classList.toggle('pressed', Boolean(gp.buttons[i] && gp.buttons[i].pressed)); }
        const lt = gp.buttons[6] ? Math.round(gp.buttons[6].value * 100) : 0, rt = gp.buttons[7] ? Math.round(gp.buttons[7].value * 100) : 0;
        document.getElementById('ltPct').innerText = lt + '%'; document.getElementById('ltFill').style.width = lt + '%';
        document.getElementById('rtPct').innerText = rt + '%'; document.getElementById('rtFill').style.width = rt + '%';
      }
      drawStickCanvas('canvasL', lx, ly, maxRadiusL, trailL); drawStickCanvas('canvasR', rx, ry, maxRadiusR, trailR);
      requestAnimationFrame(loop);
    }
    window.addEventListener('DOMContentLoaded', () => {
      document.getElementById('btnGrid').innerHTML = BTN_LABELS.map((l, i) => '<div class="tst-key" id="padBtn_' + i + '">' + l + '</div>').join('');
      requestAnimationFrame(loop);
    });
  </script>
</body></html>`;

  fs.writeFileSync(path.join(dir, 'index.html'), pageHeader + '\n' + mainHtml + '\n' + footerHtml + '\n' + testerScript, 'utf8');
}

// ==========================================
// 5. 메인 페이지 카드 및 사이트맵 생성
// ==========================================
function generateStaticTacticsCards(uniqueTactics) {
  return uniqueTactics.map(item => {
    const slug = cleanSlug(item.slug, item.playerName);
    const wScore = item.wiseScore || '85';
    const tier = getScoreTier(wScore);
    return `
      <a href="/tactics/${slug}/" class="card">
        <div class="mc-top-cap ${tier.cls}"><div class="card-img-wrapper"><img src="${escapeHtml(item.imgFormation || '/logo.png')}" alt="${escapeHtml(item.playerName)} ${escapeHtml(item.formation)}"></div></div>
        <div class="card-body">
          <span class="card-badge">${escapeHtml(item.formation)}</span>
          <h3 class="card-title">${escapeHtml(item.playerName)} <small style="color:#8b949e; font-size:0.8rem;">(${escapeHtml(item.country)})</small></h3>
          <div class="tactic-cta-box"><span>📋 개인·팀 전술 세팅 및 분석 보기 &rarr;</span></div>
          <div class="mc-score-row">
            <div class="mc-score-text"><span class="mc-score-label">WISE SCORE</span><span class="mc-score-verdict">${tier.verdict}</span><span class="mc-score-sub">${escapeHtml(item.versionName || '-')}</span></div>
            <div class="mc-score-box ${tier.cls}">${escapeHtml(wScore)}</div>
          </div>
          <div class="mc-bar-wrap"><div class="${tier.barCls}" style="width:${tier.g}%"></div><div class="mc-bar-y" style="width:${tier.y}%"></div><div class="mc-bar-r" style="width:${tier.r}%"></div></div>
        </div>
      </a>`;
  }).join('\n');
}

function generateStaticPadsCards(pads) {
  return pads.map(pad => {
    const score = pad.metaScore || '80';
    const tier = getScoreTier(score);
    return `
      <a href="/controllers/${pad._resolvedSlug}/" class="card">
        <div class="mc-top-cap ${tier.cls}"><div class="card-img-wrapper"><img src="${escapeHtml(getPadThumb(pad))}" alt="${escapeHtml(pad.padName)}"></div></div>
        <div class="card-body">
          <h3 class="card-title">${escapeHtml(pad.padName)}</h3>
          <div class="tactic-cta-box"><span>📊 정밀 벤치마크 및 상세 스펙 보기 &rarr;</span></div>
          <div class="mc-score-row">
            <div class="mc-score-text"><span class="mc-score-label">WISE META SCORE</span><span class="mc-score-verdict">${tier.verdict}</span><span class="mc-score-sub">${escapeHtml(pad.specStick || pad.stickMech || 'HARDWARE BENCHMARK')}</span></div>
            <div class="mc-score-box ${tier.cls}">${escapeHtml(score)}</div>
          </div>
          <div class="mc-bar-wrap"><div class="${tier.barCls}" style="width:${tier.g}%"></div><div class="mc-bar-y" style="width:${tier.y}%"></div><div class="mc-bar-r" style="width:${tier.r}%"></div></div>
        </div>
      </a>`;
  }).join('\n');
}

function generateSitemap(uniqueTactics, pads) {
  const baseUrl = 'https://wiseplay.co.kr';
  const urls = [
    { loc: `${baseUrl}/`, priority: '1.0' },
    { loc: `${baseUrl}/compare/`, priority: '0.9' },
    { loc: `${baseUrl}/tester/`, priority: '0.9' },
    { loc: `${baseUrl}/calc/`, priority: '0.9' },
    { loc: `${baseUrl}/pack/`, priority: '0.9' },
    { loc: `${baseUrl}/about.html`, priority: '0.5' },
    { loc: `${baseUrl}/privacy.html`, priority: '0.5' }
  ];
  uniqueTactics.forEach(t => urls.push({ loc: `${baseUrl}/tactics/${cleanSlug(t.slug, t.playerName)}/`, priority: '0.9' }));
  pads.forEach(p => urls.push({ loc: `${baseUrl}/controllers/${p._resolvedSlug}/`, priority: '0.9' }));
  const xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    .concat(urls.map(u => `  <url><loc>${u.loc}</loc><priority>${u.priority}</priority></url>`))
    .concat(['</urlset>']).join('\n');
  fs.writeFileSync('sitemap.xml', xml, 'utf8');
}

async function runBuild() {
  const [tacticsRes, padsRes] = await Promise.all([fetch(TACTICS_CSV_URL), fetch(PADS_CSV_URL)]);
  const tactics = parseCSV(await tacticsRes.text());
  const rawPads = parseCSV(await padsRes.text());

  const tacticsBySlug = {};
  const uniqueTactics = [];
  tactics.forEach(t => {
    const slug = cleanSlug(t.slug, t.playerName);
    if (!tacticsBySlug[slug]) { tacticsBySlug[slug] = []; uniqueTactics.push(t); }
    tacticsBySlug[slug].push(t);
  });

  const usedPadSlugs = new Set();
  const padUrlByName = {};
  const pads = rawPads.map((p, idx) => {
    let slug = cleanSlug(p.slug, p.padName);
    if (usedPadSlugs.has(slug)) slug = cleanSlug('', p.padName);
    if (usedPadSlugs.has(slug)) slug = `${slug}-${idx + 1}`;
    usedPadSlugs.add(slug);
    const enriched = { ...p, _resolvedSlug: slug };
    if (p.padName) padUrlByName[p.padName.toLowerCase().trim()] = `/controllers/${slug}/`;
    return enriched;
  });

  const rawTemplate = fs.readFileSync('index.html', 'utf8');
  const mainStartIdx = rawTemplate.indexOf('<main>');
  const footerStartIdx = rawTemplate.indexOf('<footer');
  const scriptStartIdx = rawTemplate.lastIndexOf('<script>');
  if (mainStartIdx === -1 || footerStartIdx === -1 || scriptStartIdx === -1) {
    throw new Error('index.html layout markers not found');
  }

  const headerHtml = rawTemplate.substring(0, mainStartIdx).trimEnd();
  const footerHtml = rawTemplate.substring(footerStartIdx, scriptStartIdx).trim();

  ['tactics', 'controllers', 'compare', 'tester', 'calc', 'pack', 'meta'].forEach(dir => {
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  });

  buildIndividualTacticPages(headerHtml, footerHtml, uniqueTactics, tacticsBySlug, padUrlByName);
  buildIndividualPadPages(headerHtml, footerHtml, pads, uniqueTactics);
  buildComparePage(headerHtml, footerHtml, pads);
  buildTesterPage(headerHtml, footerHtml, pads);
  buildTaxCalcPage(headerHtml, footerHtml);
  buildPackSimPage(headerHtml, footerHtml);
  buildMetaRedirect();

  let homeHtml = rawTemplate;
  homeHtml = homeHtml.replace(/<!-- SSG_TACTICS_START -->[\s\S]*?<!-- SSG_TACTICS_END -->/, `<!-- SSG_TACTICS_START -->\n${generateStaticTacticsCards(uniqueTactics)}\n<!-- SSG_TACTICS_END -->`);
  homeHtml = homeHtml.replace(/<!-- SSG_PADS_START -->[\s\S]*?<!-- SSG_PADS_END -->/, `<!-- SSG_PADS_START -->\n${generateStaticPadsCards(pads)}\n<!-- SSG_PADS_END -->`);

  const dStart = '/* SSG_DATA_START */', dEnd = '/* SSG_DATA_END */';
  if (homeHtml.includes(dStart) && homeHtml.includes(dEnd)) {
    homeHtml = homeHtml.substring(0, homeHtml.indexOf(dStart) + dStart.length) +
      `\n    window.__PRELOADED_TACTICS__ = ${safeJson(uniqueTactics)};\n    window.__PRELOADED_PADS__ = ${safeJson(pads)};\n    ` +
      homeHtml.substring(homeHtml.indexOf(dEnd));
  }

  fs.writeFileSync('index.html', homeHtml, 'utf8');
  generateSitemap(uniqueTactics, pads);
  console.log(`Built ${uniqueTactics.length} tactics, ${pads.length} controllers, /compare/, /tester/, /calc/, and /pack/.`);
}

runBuild();
