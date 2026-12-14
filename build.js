const fs = require('fs');
const path = require('path');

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
      return {
        ...v,
        _matchedPadUrl: padUrlByName[pKey] || ''
      };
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
                  <div class="related-thumb">
                    <img src="${escapeHtml(rt.imgFormation || '/logo.png')}" alt="${escapeHtml(rt.playerName)} ${escapeHtml(rt.formation)}">
                  </div>
                  <div class="related-body">
                    <div class="related-top">
                      <span class="card-badge">${escapeHtml(rt.formation || 'Tactics')}</span>
                      <span class="related-score">${escapeHtml(rt.wiseScore || '85')}점</span>
                    </div>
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
        <div style="position:absolute; bottom:28px; right:14px; background:rgba(0,0,0,0.7); font-size:0.75rem; padding:4px 8px; border-radius:4px; pointer-events:none;" id="t-zoom-hint">
          🔍 클릭하면 원본 크기로 확대됩니다
        </div>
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
                <option value="5">★ 5</option>
                <option value="4">★ 4</option>
                <option value="3">★ 3</option>
                <option value="2">★ 2</option>
                <option value="1">★ 1</option>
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
      ko: {
        contactText: "비즈니스 문의", navTactics: "Tactics (전술 DB) ▾", navController: "Controller (패드 벤치마크) ▾", navCalc: "💰 수수료 계산기", navPack: "🎁 스페셜 상점 시뮬레이터", navCompare: "⚔️ 패드 1:1 비교기", navTester: "🕹️ 웹 패드 자가 테스트",
        backBtn: "목록으로 돌아가기", imgTab1: "포메이션 배치도", imgTab2: "개인 전술 세팅", imgTab3: "팀 전술 세팅", imgTab4: "훈련 코치", imgTab5: "특성",
        zoomHint: "🔍 클릭하면 원본 크기로 확대됩니다", descTitle: "📋 전술 분석 및 실전 코멘트", playerPadTitle: "🎮 선수가 사용하는 패드",
        viewSpecHint: "(벤치마크 스펙 보기 →)", reviewSecTitle: "⭐ 유저 실전 체감 평점 & 코멘트", submitBtn: "등록",
        ytBtn: "▶ 즐인권의 실전 전술 해설 유튜브 영상 보기"
      },
      en: {
        contactText: "Contact & Partnership", navTactics: "Tactics DB ▾", navController: "Controller Benchmarks ▾", navCalc: "💰 Tax Calculator", navPack: "🎁 Special Shop Simulator", navCompare: "⚔️ 1:1 Pad Compare", navTester: "🕹️ Gamepad Tester",
        backBtn: "Back to List", imgTab1: "Formation Map", imgTab2: "Player Tactics", imgTab3: "Team Tactics", imgTab4: "Head Coach", imgTab5: "Traits",
        zoomHint: "🔍 Click to zoom full image", descTitle: "📋 Tactical Analysis & In-Game Notes", playerPadTitle: "🎮 Controller Used by Player",
        viewSpecHint: "(View Benchmark Specs →)", reviewSecTitle: "⭐ User Ratings & Practical Feedback", submitBtn: "Post",
        ytBtn: "▶ Watch Tactical Analysis on YouTube (즐인권 FIFA CAMPER)"
      },
      vi: {
        contactText: "Liên hệ hợp tác", navTactics: "Chiến thuật (DB) ▾", navController: "Tay cầm (Benchmark) ▾", navCalc: "💰 Tính thuế TTCN", navPack: "🎁 Mô phỏng Shop Đặc Biệt", navCompare: "⚔️ So sánh tay cầm 1:1", navTester: "🕹️ Kiểm tra tay cầm Web",
        backBtn: "Quay lại danh sách", imgTab1: "Sơ đồ bố trí", imgTab2: "Chiến thuật đơn", imgTab3: "Chiến thuật đội", imgTab4: "HLV Kỹ Năng", imgTab5: "Đặc tính",
        zoomHint: "🔍 Nhấp để phóng to ảnh gốc", descTitle: "📋 Phân Tích Chiến Thuật & Lưu Ý", playerPadTitle: "🎮 Tay Cầm Tuyển Thủ Sử Dụng",
        viewSpecHint: "(Xem thông số Benchmark →)", reviewSecTitle: "⭐ Đánh Giá Thực Tế Từ Người Dùng", submitBtn: "Gửi",
        ytBtn: "▶ Xem Video Phân Tích Chiến Thuật (즐인권 FIFA CAMPER)"
      },
      th: {
        contactText: "ติดต่อธุรกิจ", navTactics: "แผนการเล่น (DB) ▾", navController: "จอยคอนโทรลเลอร์ (Benchmark) ▾", navCalc: "💰 คำนวณภาษีตลาด", navPack: "🎁 จำลองร้านค้าพิเศษ", navCompare: "⚔️ เปรียบเทียบจอย 1:1", navTester: "🕹️ ทดสอบจอยบนเว็บ",
        backBtn: "กลับสู่หน้ารายการ", imgTab1: "ผังตำแหน่ง", imgTab2: "แทคติกส่วนตัว", imgTab3: "แทคติกทีม", imgTab4: "โค้ชฝึกซ้อม", imgTab5: "คุณสมบัติ",
        zoomHint: "🔍 คลิกเพื่อขยายภาพขนาดเต็ม", descTitle: "📋 วิเคราะห์แทคติกและข้อแนะนำการเล่น", playerPadTitle: "🎮 จอยที่นักแข่งคนนี้เลือกใช้",
        viewSpecHint: "(ดูสเปกผลทดสอบ →)", reviewSecTitle: "⭐ ความคิดเห็นและรีวิวจากผู้ใช้จริง", submitBtn: "ส่งความคิดเห็น",
        ytBtn: "▶ รับชมคลิปวิเคราะห์แผนบน YouTube (즐인권 FIFA CAMPER)"
      }
    };

    function escapeReview(str) {
      if (!str) return '';
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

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
        const translated = data[0].map(function(item) { return item[0]; }).join('');
        translationCache[cacheKey] = translated;
        return translated;
      } catch (e) { return text; }
    }

    function applyLang() {
      const t = I18N[currentLang] || I18N.ko;
      document.querySelectorAll('.lang-btn').forEach(function(btn) {
        btn.classList.toggle('active', btn.id === 'btn-lang-' + currentLang);
      });
      const setTxt = function(id, val) { const el = document.getElementById(id); if (el) el.innerText = val; };
      const setCls = function(sel, val) { document.querySelectorAll(sel).forEach(function(el) { el.innerText = val; }); };
      setCls('.t-contact-text', t.contactText);
      setTxt('tabNavTactics', t.navTactics);
      setTxt('tabNavPads', t.navController);
      setTxt('tabNavCalc', t.navCalc);
      setTxt('tabNavPack', t.navPack);
      setTxt('tabNavCompare', t.navCompare);
      setTxt('tabNavTester', t.navTester);
      setCls('.t-back-btn', t.backBtn);
      setCls('.t-img-tab1', t.imgTab1);
      setCls('.t-img-tab2', t.imgTab2);
      setCls('.t-img-tab3', t.imgTab3);
      setCls('.t-img-tab4', t.imgTab4);
      setCls('.t-img-tab5', t.imgTab5);
      setTxt('t-zoom-hint', t.zoomHint);
      setTxt('t-desc-title', t.descTitle);
      setTxt('t-player-pad-title', t.playerPadTitle);
      setTxt('t-view-spec-hint', t.viewSpecHint);
      setTxt('t-review-sec-title', t.reviewSecTitle);
      setTxt('t-review-submit-btn1', t.submitBtn);
      setTxt('viewYtLink', t.ytBtn);

      const vrt = document.getElementById('viewReviewText');
      if (vrt && currentTactic) {
        translateDynamicText(currentTactic.reviewText || '-', currentLang).then(function(res) { vrt.innerText = res; });
      }
    }

    function setLang(lang) {
      currentLang = lang;
      try { localStorage.setItem('wiseplay_lang', lang); } catch (e) {}
      applyLang();
    }

    function showTacticsTabImg(tabType) {
      const imgDisplay = document.getElementById('viewImgDisplay');
      if (!imgDisplay || !currentTactic) return;
      document.querySelectorAll('.tactics-img-tab-btn').forEach(function(b) { b.classList.remove('active'); });
      const activate = function(id) { const el = document.getElementById(id); if (el) el.classList.add('active'); };

      if (tabType === 'formation') { activate('tabBtnFormation'); imgDisplay.src = currentTactic.imgFormation || '/logo.png'; }
      else if (tabType === 'personal') { activate('tabBtnPersonal'); imgDisplay.src = currentTactic.imgPersonal || currentTactic.imgFormation || '/logo.png'; }
      else if (tabType === 'team') { activate('tabBtnTeam'); imgDisplay.src = currentTactic.imgTeam || currentTactic.imgFormation || '/logo.png'; }
      else if (tabType === 'coach') { activate('tabBtnCoach'); imgDisplay.src = currentTactic.imgCoach || currentTactic.imgFormation || '/logo.png'; }
      else if (tabType === 'trait') { activate('tabBtnTrait'); imgDisplay.src = currentTactic.imgTrait || currentTactic.imgFormation || '/logo.png'; }
    }

    function changeTacticVersion(idx) {
      const data = TACTIC_VERSIONS[Number(idx)];
      if (!data) return;
      currentTactic = data;
      const vf = document.getElementById('viewFormation'); if (vf) vf.innerText = data.formation || 'FORMATION';
      const vsi = document.getElementById('viewSubInfo'); if (vsi) vsi.innerText = (data.country || 'GLOBAL') + ' | ' + (data.versionName || '-');
      const vps = document.getElementById('viewPadSection');
      const vpw = document.getElementById('viewPadLinkWrap');
      if (vps && vpw) {
        if (data.padName && data.padName !== '-') {
          vps.style.display = 'block';
          const t = I18N[currentLang] || I18N.ko;
          if (data._matchedPadUrl) {
            vpw.innerHTML = '<a href="' + escapeReview(data._matchedPadUrl) + '" class="cross-link-badge" style="text-decoration:none;">🎮 <span id="viewPadNameText">' + escapeReview(data.padName) + '</span> <span style="font-size:0.8rem; opacity:0.85;" id="t-view-spec-hint">' + escapeReview(t.viewSpecHint) + '</span></a>';
          } else {
            vpw.innerHTML = '<span class="cross-link-badge" style="cursor:default;">🎮 <span id="viewPadNameText">' + escapeReview(data.padName) + '</span></span>';
          }
        } else {
          vps.style.display = 'none';
        }
      }
      const vys = document.getElementById('viewYtSection');
      const ytBtn = document.getElementById('viewYtLink');
      if (vys && ytBtn) {
        if (data.ytUrl && data.ytUrl !== '-') { vys.style.display = 'block'; ytBtn.href = data.ytUrl; }
        else { vys.style.display = 'none'; }
      }
      showTacticsTabImg('formation');
      applyLang();
    }

    function openLightbox(src) {
      if (!src || src.endsWith('/logo.png')) return;
      const modal = document.getElementById('imageModal');
      const modalImg = document.getElementById('modalImg');
      if (modal && modalImg) { modalImg.src = src; modal.style.display = 'flex'; }
    }
    function closeLightbox() { const modal = document.getElementById('imageModal'); if (modal) modal.style.display = 'none'; }
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape') closeLightbox(); });

    async function fetchReviews() {
      const itemId = (currentTactic.playerName || 'default_tactic').trim();
      try {
        const res = await fetch(SUPABASE_URL + '/rest/v1/reviews?category=eq.tactics&item_id=eq.' + encodeURIComponent(itemId) + '&order=created_at.desc', {
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY }
        });
        const list = await res.json();
        const summary = document.getElementById('tacticsScoreSummary');
        const listEl = document.getElementById('tacticsCommentList');
        if (!Array.isArray(list) || list.length === 0) {
          if (summary) summary.style.display = 'none';
          if (listEl) listEl.innerHTML = '';
          return;
        }
        const total = list.reduce(function(s, i) { return s + Number(i.score || 0); }, 0);
        const avg = (total / list.length).toFixed(1);
        const starCount = Math.round(Number(avg));
        if (summary) summary.style.display = 'flex';
        document.getElementById('tacticsAvgScore').innerText = avg;
        document.getElementById('tacticsAvgStars').innerText = '★'.repeat(starCount) + '☆'.repeat(5 - starCount);
        document.getElementById('tacticsReviewCount').innerText = '(' + list.length + ')';
        if (listEl) {
          listEl.innerHTML = list.map(function(item) {
            return '<div class="comment-item"><div class="comment-top"><span class="comment-author">' + escapeReview(item.nick || 'User') + '</span><span class="comment-score">' + '★'.repeat(item.score) + '</span></div><div class="comment-body">' + escapeReview(item.text) + '</div></div>';
          }).join('');
        }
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
        const res = await fetch(SUPABASE_URL + '/rest/v1/reviews', {
          method: 'POST',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
          body: JSON.stringify({ category: 'tactics', item_id: itemId, nick: nick, score: score, text: text })
        });
        if (!res.ok) throw new Error('Insert failed');
        textEl.value = '';
        await fetchReviews();
      } catch (e) {
        alert('리뷰 등록에 실패했습니다. 잠시 후 다시 시도해 주세요.');
      } finally {
        if (btn) { btn.disabled = false; btn.innerText = (I18N[currentLang] || I18N.ko).submitBtn; }
      }
    }

    window.addEventListener('DOMContentLoaded', function() {
      if (currentLang !== 'ko') applyLang();
      fetchReviews();
    });
  </script>
</body>
</html>`;

    fs.writeFileSync(path.join(dir, 'index.html'), pageHeader + '\n' + mainHtml + '\n' + footerHtml + '\n' + detailScript, 'utf8');
  });
}

// ==========================================
// 2. 컨트롤러 상세 페이지 100% 정적 생성 (/controllers/<slug>/)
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
      { label: '스틱', val: p.gradeStick },
      { label: '버튼', val: p.gradeBtn },
      { label: 'D패드', val: p.gradeDpad },
      { label: '범퍼', val: p.gradeBumper },
      { label: '트리거', val: p.gradeTrigger },
      { label: '백버튼', val: p.gradeBack },
      { label: '내구성', val: p.gradeDurable },
      { label: '그립감', val: p.gradeGrip },
      { label: '자이로', val: p.gradeGyro },
      { label: '진동', val: p.gradeVibe },
      { label: '인풋랙', val: p.gradeInputlag },
      { label: '가격', val: p.gradePrice }
    ].filter(item => item.val && item.val.trim() !== '' && item.val.trim() !== '-');

    const tierGridHtml = tiers.length > 0 ? `
      <div class="tier-grid" id="viewTierGrid">
        ${tiers.map(item => `<div class="tier-item"><span class="tier-label">${item.label}</span><span class="tier-value ${getTierClass(item.val)}">${escapeHtml(item.val.trim().toUpperCase())}</span></div>`).join('')}
      </div>` : '';

    const specRow = (label, val) => `<div class="spec-row"><span>${label}</span><span>${escapeHtml(val && val.trim() ? val.trim() : '-')}</span></div>`;
    const specsHtml = `
      <div class="detail-section">
        <h4>📊 특성 / 스펙</h4>
        <div class="specs-tri-grid">
          <div class="spec-col">
            ${specRow('스틱', p.specStick || p.stickMech)}
            ${specRow('버튼', p.specBtn)}
            ${specRow('트리거', p.specTrigger)}
            ${specRow('D패드', p.specDpad)}
            ${specRow('범퍼', p.specBumper)}
            ${specRow('백버튼', p.specBack)}
          </div>
          <div class="spec-col">
            ${specRow('그립 진동', p.specGripVibe)}
            ${specRow('트리거 진동', p.specTriggerVibe)}
            ${specRow('추가 범퍼', p.specExtraBumper)}
            ${specRow('백버튼 수', p.specBackCount)}
            ${specRow('오디오 잭', p.specAudio)}
            ${specRow('스틱 장력 조절', p.specTension)}
          </div>
          <div class="spec-col">
            ${specRow('PC 앱', p.specApp)}
            ${specRow('충전독', p.specDock)}
            ${specRow('매크로', p.specMacro || p.macro)}
            ${specRow('스위치 호환', p.specHotSwap)}
          </div>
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
      ? modes.map(m => `
          <tr>
            <td><b>${m.label}</b></td>
            <td>${m.poll ? escapeHtml(m.poll) + ' Hz' : '-'}</td>
            <td>${m.sLat ? escapeHtml(m.sLat) + ' ms' : '-'}</td>
            <td>${m.bLat ? escapeHtml(m.bLat) + ' ms' : '-'}</td>
          </tr>`).join('')
      : `<tr><td colspan="4" style="text-align:center; color:var(--text-muted);">실측 벤치마크 데이터를 업데이트 예정입니다.</td></tr>`;

    const currentPadNameLower = (p.padName || '').toLowerCase().trim();
    const matchedPlayers = uniqueTactics.filter(t => t.padName && t.padName.toLowerCase().trim() === currentPadNameLower);
    const matchedPlayersHtml = matchedPlayers.length > 0 ? `
      <div class="detail-section" id="viewPadUsersSection">
        <h4 id="t-pad-users-title">🏆 이 패드를 사용하는 선수 / 프로게이머</h4>
        <div id="viewPadUserList" class="player-tag-list">
          ${matchedPlayers.map(t => `<a href="/tactics/${cleanSlug(t.slug, t.playerName)}/" class="player-tag" style="text-decoration:none;">⚽ <b>${escapeHtml(t.playerName)}</b> (${escapeHtml(t.formation || 'Tactics')})</a>`).join('')}
        </div>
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
                <div class="related-thumb">
                  <img src="${escapeHtml(getPadThumb(rp))}" alt="${escapeHtml(rp.padName)}">
                </div>
                <div class="related-body">
                  <div class="related-top">
                    <span class="card-badge">${escapeHtml(rp.specStick || rp.stickMech || 'PAD')}</span>
                    <span class="related-score">${escapeHtml(rp.metaScore || '80')}점</span>
                  </div>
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
          <div class="dash-box-val-row">
            <span class="dash-big-num lj" id="viewPadScoreVal">${escapeHtml(p.metaScore || '80')}</span>
            <span class="dash-max-num">/ 100</span>
          </div>
          <span class="dash-sub-text" id="t-dash-sub1">폴링/레이턴시 실측 종합 벤치</span>
        </div>

        <div class="dash-box user-box" id="userRatingBox" style="display:none;">
          <span class="dash-box-label user">USER'S RATING</span>
          <div class="dash-box-val-row">
            <span class="dash-big-num user" id="viewPadUserScoreVal"></span>
            <span class="dash-max-num">/ 5.0</span>
          </div>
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
            <thead>
              <tr>
                <th id="th-mode">연결 방식</th>
                <th id="th-poll">폴링레이트 (Hz)</th>
                <th id="th-slat">스틱 레이턴시 (ms)</th>
                <th id="th-blat">버튼 레이턴시 (ms)</th>
              </tr>
            </thead>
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
              <select id="pReviewScore" class="review-score-select">
                <option value="5">★ 5</option>
                <option value="4">★ 4</option>
                <option value="3">★ 3</option>
                <option value="2">★ 2</option>
                <option value="1">★ 1</option>
              </select>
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

    const padClientData = {
      padName: p.padName || 'default_pad',
      ytUrl: p.ytUrl || '',
      intro: effectiveIntro,
      pros: p.pros || '-',
      cons: p.cons || '-'
    };

    const detailScript = `
  <script>
    const SUPABASE_URL = ${safeJson(SUPABASE_URL)};
    const SUPABASE_KEY = ${safeJson(SUPABASE_KEY)};
    const PAD_DATA = ${safeJson(padClientData)};
    let currentLang = 'ko';
    try { currentLang = localStorage.getItem('wiseplay_lang') || 'ko'; } catch (e) {}
    const translationCache = {};

    const I18N = {
      ko: {
        contactText: "비즈니스 문의", navTactics: "Tactics (전술 DB) ▾", navController: "Controller (패드 벤치마크) ▾", navCalc: "💰 수수료 계산기", navPack: "🎁 스페셜 상점 시뮬레이터", navCompare: "⚔️ 패드 1:1 비교기", navTester: "🕹️ 웹 패드 자가 테스트",
        backBtn: "목록으로 돌아가기", dashSub1: "폴링/레이턴시 실측 종합 벤치", padIntroTitle: "📝 패드 실측 분석 및 소개",
        padUsersTitle: "🏆 이 패드를 사용하는 선수 / 프로게이머", benchTitle: "📊 3대 연결 모드 정밀 벤치마크",
        thMode: "연결 방식", thPoll: "폴링레이트 (Hz)", thSlat: "스틱 레이턴시 (ms)", thBlat: "버튼 레이턴시 (ms)",
        prosConsTitle: "⚖️ 실측 기반 핵심 장단점 (Pros & Cons)", prosLabel: "[장점]", consLabel: "[단점]",
        reviewSecTitle: "🎮 유저 실사용 평점 & 리뷰 작성", submitBtn: "등록"
      },
      en: {
        contactText: "Contact & Partnership", navTactics: "Tactics DB ▾", navController: "Controller Benchmarks ▾", navCalc: "💰 Tax Calculator", navPack: "🎁 Special Shop Simulator", navCompare: "⚔️ 1:1 Pad Compare", navTester: "🕹️ Gamepad Tester",
        backBtn: "Back to List", dashSub1: "Measured Polling & Latency Composite Bench", padIntroTitle: "📝 Controller Review & Analysis",
        padUsersTitle: "🏆 Pro Players Using This Pad", benchTitle: "📊 3-Mode Latency Benchmark",
        thMode: "Connection", thPoll: "Polling (Hz)", thSlat: "Stick Latency (ms)", thBlat: "Button Latency (ms)",
        prosConsTitle: "⚖️ Benchmark Pros & Cons", prosLabel: "[Pros]", consLabel: "[Cons]",
        reviewSecTitle: "🎮 User Ratings & Practical Reviews", submitBtn: "Post"
      },
      vi: {
        contactText: "Liên hệ hợp tác", navTactics: "Chiến thuật (DB) ▾", navController: "Tay cầm (Benchmark) ▾", navCalc: "💰 Tính thuế TTCN", navPack: "🎁 Mô phỏng Shop Đặc Biệt", navCompare: "⚔️ So sánh tay cầm 1:1", navTester: "🕹️ Kiểm tra tay cầm Web",
        backBtn: "Quay lại danh sách", dashSub1: "Điểm chuẩn đo đạc Polling & Độ trễ", padIntroTitle: "📝 Đánh Giá & Giới Thiệu Tay Cầm",
        padUsersTitle: "🏆 Tuyển Thủ Chuyên Nghiệp Dùng Tay Cầm Này", benchTitle: "📊 Đo Đạc 3 Chế Độ Kết Nối",
        thMode: "Kết nối", thPoll: "Polling (Hz)", thSlat: "Độ trễ cần (ms)", thBlat: "Độ trễ nút (ms)",
        prosConsTitle: "⚖️ Ưu & Nhược Điểm Thực Đo", prosLabel: "[Ưu điểm]", consLabel: "[Nhược điểm]",
        reviewSecTitle: "🎮 Đánh Giá Thực Tế Từ Người Dùng", submitBtn: "Gửi"
      },
      th: {
        contactText: "ติดต่อธุรกิจ", navTactics: "แผนการเล่น (DB) ▾", navController: "จอยคอนโทรลเลอร์ (Benchmark) ▾", navCalc: "💰 คำนวณภาษีตลาด", navPack: "🎁 จำลองร้านค้าพิเศษ", navCompare: "⚔️ เปรียบเทียบจอย 1:1", navTester: "🕹️ ทดสอบจอยบนเว็บ",
        backBtn: "กลับสู่หน้ารายการ", dashSub1: "คะแนนทดสอบ Polling Rate และ Latency ตัวจริง", padIntroTitle: "📝 รีวิวและวิเคราะห์จอยคอนโทรลเลอร์",
        padUsersTitle: "🏆 นักแข่งมืออาชีพที่ใช้จอยรุ่นนี้", benchTitle: "📊 ผลทดสอบความเร็ว 3 โหมดการเชื่อมต่อ",
        thMode: "การเชื่อมต่อ", thPoll: "Polling (Hz)", thSlat: "ดีเลย์แกนอนาล็อก (ms)", thBlat: "ดีเลย์ปุ่มกด (ms)",
        prosConsTitle: "⚖️ จุดเด่นและข้อเสียจากการทดสอบจริง", prosLabel: "[จุดเด่น]", consLabel: "[ข้อเสีย]",
        reviewSecTitle: "🎮 ความคิดเห็นและรีวิวจากผู้ใช้จริง", submitBtn: "ส่งความคิดเห็น"
      }
    };

    function escapeReview(str) {
      if (!str) return '';
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function handleBrandClick(e) { e.preventDefault(); window.location.href = '/'; }
    function switchTab(tab) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function changeSort(tab, mode) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }

    function openPadVideo() {
      if (PAD_DATA.ytUrl && PAD_DATA.ytUrl.trim() !== '' && PAD_DATA.ytUrl.trim() !== '-') {
        window.open(PAD_DATA.ytUrl.trim(), '_blank');
      } else {
        const img = document.getElementById('viewPadImg');
        if (img && img.src && !img.src.endsWith('/logo.png')) openLightbox(img.src);
      }
    }

    function openLightbox(src) {
      if (!src || src.endsWith('/logo.png')) return;
      const modal = document.getElementById('imageModal');
      const modalImg = document.getElementById('modalImg');
      if (modal && modalImg) { modalImg.src = src; modal.style.display = 'flex'; }
    }
    function closeLightbox() { const modal = document.getElementById('imageModal'); if (modal) modal.style.display = 'none'; }
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape') closeLightbox(); });

    async function translateDynamicText(text, targetLang) {
      if (!text || targetLang === 'ko') return text;
      const cacheKey = targetLang + '_' + text;
      if (translationCache[cacheKey]) return translationCache[cacheKey];
      try {
        const res = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=' + targetLang + '&dt=t&q=' + encodeURIComponent(text));
        const data = await res.json();
        const translated = data[0].map(function(item) { return item[0]; }).join('');
        translationCache[cacheKey] = translated;
        return translated;
      } catch (e) { return text; }
    }

    function applyLang() {
      const t = I18N[currentLang] || I18N.ko;
      document.querySelectorAll('.lang-btn').forEach(function(btn) {
        btn.classList.toggle('active', btn.id === 'btn-lang-' + currentLang);
      });
      const setTxt = function(id, val) { const el = document.getElementById(id); if (el) el.innerText = val; };
      const setCls = function(sel, val) { document.querySelectorAll(sel).forEach(function(el) { el.innerText = val; }); };
      setCls('.t-contact-text', t.contactText);
      setTxt('tabNavTactics', t.navTactics);
      setTxt('tabNavPads', t.navController);
      setTxt('tabNavCalc', t.navCalc);
      setTxt('tabNavPack', t.navPack);
      setTxt('tabNavCompare', t.navCompare);
      setTxt('tabNavTester', t.navTester);
      setCls('.t-back-btn', t.backBtn);
      setTxt('t-dash-sub1', t.dashSub1);
      setTxt('t-pad-intro-title', t.padIntroTitle);
      setTxt('t-pad-users-title', t.padUsersTitle);
      setTxt('t-bench-table-title', t.benchTitle);
      setTxt('th-mode', t.thMode);
      setTxt('th-poll', t.thPoll);
      setTxt('th-slat', t.thSlat);
      setTxt('th-blat', t.thBlat);
      setTxt('t-pros-cons-title', t.prosConsTitle);
      setTxt('t-pros-label', t.prosLabel);
      setTxt('t-cons-label', t.consLabel);
      setTxt('t-review-sec-title2', t.reviewSecTitle);
      setTxt('t-review-submit-btn2', t.submitBtn);

      translateDynamicText(PAD_DATA.intro, currentLang).then(function(v) { const el = document.getElementById('viewPadIntroText'); if (el) el.innerText = v; });
      translateDynamicText(PAD_DATA.pros, currentLang).then(function(v) { const el = document.getElementById('viewPadPros'); if (el) el.innerText = v; });
      translateDynamicText(PAD_DATA.cons, currentLang).then(function(v) { const el = document.getElementById('viewPadCons'); if (el) el.innerText = v; });
    }

    function setLang(lang) {
      currentLang = lang;
      try { localStorage.setItem('wiseplay_lang', lang); } catch (e) {}
      applyLang();
    }

    async function fetchReviews() {
      const itemId = (PAD_DATA.padName || 'default_pad').trim();
      try {
        const res = await fetch(SUPABASE_URL + '/rest/v1/reviews?category=eq.pad&item_id=eq.' + encodeURIComponent(itemId) + '&order=created_at.desc', {
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY }
        });
        const list = await res.json();
        const box = document.getElementById('userRatingBox');
        const listEl = document.getElementById('padCommentList');
        if (!Array.isArray(list) || list.length === 0) {
          if (box) box.style.display = 'none';
          if (listEl) listEl.innerHTML = '';
          return;
        }
        const total = list.reduce(function(s, i) { return s + Number(i.score || 0); }, 0);
        const avg = (total / list.length).toFixed(1);
        if (box) box.style.display = 'flex';
        document.getElementById('viewPadUserScoreVal').innerText = avg;
        document.getElementById('viewPadUserCountText').innerText = '실사용자 ' + list.length + '명 평가';
        if (listEl) {
          listEl.innerHTML = list.map(function(item) {
            return '<div class="comment-item"><div class="comment-top"><span class="comment-author">' + escapeReview(item.nick || 'User') + '</span><span class="comment-score">' + '★'.repeat(item.score) + '</span></div><div class="comment-body">' + escapeReview(item.text) + '</div></div>';
          }).join('');
        }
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
        const res = await fetch(SUPABASE_URL + '/rest/v1/reviews', {
          method: 'POST',
          headers: { 'apikey': SUPABASE_KEY, 'Authorization': 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
          body: JSON.stringify({ category: 'pad', item_id: itemId, nick: nick, score: score, text: text })
        });
        if (!res.ok) throw new Error('Insert failed');
        textEl.value = '';
        await fetchReviews();
      } catch (e) {
        alert('리뷰 등록에 실패했습니다. 잠시 후 다시 시도해 주세요.');
      } finally {
        if (btn) { btn.disabled = false; btn.innerText = (I18N[currentLang] || I18N.ko).submitBtn; }
      }
    }

    window.addEventListener('DOMContentLoaded', function() {
      if (currentLang !== 'ko') applyLang();
      fetchReviews();
    });
  </script>
</body>
</html>`;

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
    .cmp-hero {
      background: linear-gradient(135deg, #141926 0%, #1b2234 100%);
      border: 1px solid var(--card-border);
      border-radius: 16px;
      padding: 24px;
      margin-bottom: 20px;
    }
    .cmp-hero h1 { font-size: 1.55rem; font-weight: 900; color: #fff; margin-bottom: 6px; }
    .cmp-hero p { font-size: 0.9rem; color: var(--text-muted); }
    .cmp-presets { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 14px; }
    .cmp-preset-btn {
      background: #10141d;
      border: 1px solid #2d3548;
      color: #cbd5e1;
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 0.78rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s;
    }
    .cmp-preset-btn:hover { border-color: var(--accent-color); color: var(--accent-color); }

    .cmp-selector-bar {
      display: grid;
      grid-template-columns: 1fr auto 1fr auto;
      gap: 12px;
      align-items: center;
      background: #161a24;
      border: 1px solid var(--card-border);
      border-radius: 14px;
      padding: 16px;
      margin-bottom: 20px;
      position: sticky;
      top: 76px;
      z-index: 50;
      box-shadow: 0 8px 24px rgba(0,0,0,0.45);
    }
    .cmp-select {
      width: 100%;
      padding: 11px 14px;
      background: #10131b;
      border: 1px solid #353e54;
      border-radius: 9px;
      color: #fff;
      font-size: 0.95rem;
      font-weight: 800;
      outline: none;
      cursor: pointer;
    }
    .cmp-select:focus { border-color: var(--accent-color); }
    .cmp-vs-badge {
      background: var(--accent-gold);
      color: #0b0d11;
      font-weight: 900;
      font-size: 0.85rem;
      padding: 8px 12px;
      border-radius: 8px;
      cursor: pointer;
      border: none;
    }
    .cmp-share-btn {
      background: #232a3a;
      color: #fff;
      border: 1px solid #3a445d;
      padding: 10px 14px;
      border-radius: 9px;
      font-size: 0.82rem;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
    }
    .cmp-share-btn:hover { border-color: var(--accent-color); color: var(--accent-color); }

    .cmp-cards-row { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-bottom: 22px; }
    .cmp-pad-card {
      background: #181c26;
      border: 1px solid var(--card-border);
      border-radius: 14px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .cmp-pad-card.winner { border-color: rgba(0, 255, 136, 0.55); box-shadow: 0 0 18px rgba(0, 255, 136, 0.08); }
    .cmp-pad-top { display: flex; gap: 14px; align-items: center; }
    .cmp-pad-thumb {
      width: 120px;
      height: 82px;
      background: #0e1117;
      border-radius: 8px;
      overflow: hidden;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .cmp-pad-thumb img { width: 100%; height: 100%; object-fit: cover; }
    .cmp-pad-meta { flex: 1; min-width: 0; }
    .cmp-pad-name { font-size: 1.15rem; font-weight: 900; color: #fff; margin: 4px 0; }
    .cmp-pad-score-row { display: flex; justify-content: space-between; align-items: center; padding-top: 10px; border-top: 1px solid #262c3b; }
    .cmp-score-num { font-size: 1.8rem; font-weight: 900; color: var(--accent-color); }
    .cmp-detail-link { color: var(--accent-blue); font-size: 0.82rem; font-weight: 700; text-decoration: none; }
    .cmp-detail-link:hover { text-decoration: underline; }

    .cmp-panel {
      background: #161a23;
      border: 1px solid var(--card-border);
      border-radius: 14px;
      padding: 20px;
      margin-bottom: 20px;
    }
    .cmp-panel-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .cmp-panel h2 { font-size: 1.08rem; font-weight: 800; color: var(--accent-color); }
    .cmp-summary-pill {
      font-size: 0.8rem;
      background: #10141d;
      border: 1px solid #2c3448;
      padding: 5px 12px;
      border-radius: 999px;
      color: #e2e8f0;
      font-weight: 700;
    }

    .cmp-lat-group { margin-bottom: 16px; padding-bottom: 14px; border-bottom: 1px solid #242a38; }
    .cmp-lat-group:last-child { margin-bottom: 0; padding-bottom: 0; border-bottom: none; }
    .cmp-lat-title { font-size: 0.92rem; font-weight: 800; color: #fff; margin-bottom: 10px; }
    .cmp-metric-row { display: grid; grid-template-columns: 150px 1fr; gap: 12px; align-items: center; margin-bottom: 10px; }
    .cmp-metric-label { font-size: 0.82rem; color: var(--text-muted); font-weight: 700; }
    .cmp-bars-stack { display: flex; flex-direction: column; gap: 6px; }
    .cmp-bar-line { display: grid; grid-template-columns: 120px 1fr 84px; gap: 8px; align-items: center; }
    .cmp-bar-name { font-size: 0.76rem; color: #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cmp-bar-track { height: 10px; background: #0e1118; border-radius: 999px; overflow: hidden; }
    .cmp-bar-fill { height: 100%; border-radius: 999px; background: #475569; transition: width 0.25s ease; }
    .cmp-bar-fill.win { background: var(--accent-color); }
    .cmp-bar-val { font-size: 0.8rem; font-weight: 800; color: #cbd5e1; text-align: right; }
    .cmp-bar-val.win { color: var(--accent-color); }

    .cmp-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
    .cmp-table th, .cmp-table td { padding: 10px 12px; border-bottom: 1px solid #252b39; text-align: center; }
    .cmp-table th { background: #1e2432; color: var(--text-muted); font-weight: 800; }
    .cmp-table td:first-child, .cmp-table th:first-child { text-align: left; width: 24%; color: var(--text-muted); font-weight: 700; }
    .cmp-cell-win { background: rgba(0, 255, 136, 0.09); color: var(--accent-color); font-weight: 900; }
    .cmp-row-diff td:first-child { color: var(--accent-gold); }
    .cmp-filter-label { display: inline-flex; align-items: center; gap: 6px; font-size: 0.82rem; color: #cbd5e1; cursor: pointer; font-weight: 700; }

    .cmp-pros-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .cmp-pros-box { background: #11151e; border: 1px solid #252b39; border-radius: 10px; padding: 14px; }
    .cmp-pros-box h3 { font-size: 0.95rem; font-weight: 800; color: #fff; margin-bottom: 10px; }
    .cmp-pros-box p { font-size: 0.84rem; color: #cbd5e1; line-height: 1.6; white-space: pre-line; }

    @media (max-width: 820px) {
      .cmp-selector-bar { grid-template-columns: 1fr; position: static; }
      .cmp-cards-row, .cmp-pros-grid { grid-template-columns: 1fr; }
      .cmp-metric-row { grid-template-columns: 1fr; gap: 6px; }
      .cmp-bar-line { grid-template-columns: 90px 1fr 72px; }
    }
  </style>`;

  let pageHeader = headerHtml
    .replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="https://wiseplay.co.kr/compare/">')
    .replace(/<title>[\s\S]*?<\/title>/, '<title>게이밍 패드 1:1 스펙·인풋랙 정밀 비교기 | WISEPLAY</title>')
    .replace(/<meta\s+name="description"[^>]*>/i, '<meta name="description" id="metaDesc" content="50여 종 게이밍 컨트롤러의 유선·무선 인풋랙(ms), 폴링레이트(Hz), 12개 티어 등급 및 16개 하드웨어 스펙을 1:1로 정밀 비교하세요 - WISEPLAY">')
    .replace('id="controlsBar"', 'id="controlsBar" style="display:none;"')
    .replace('class="tab-btn active" id="tabNavTactics"', 'class="tab-btn" id="tabNavTactics"')
    .replace('class="tab-btn" id="tabNavPads"', 'class="tab-btn active" id="tabNavPads"')
    .replace('</head>', compareStyle + '\n</head>');

  const sortedPads = [...pads].sort((a, b) => (Number(b.metaScore) || 0) - (Number(a.metaScore) || 0));
  const compactPads = sortedPads.map(p => ({
    slug: p._resolvedSlug,
    name: p.padName || '-',
    score: Number(p.metaScore) || 80,
    thumb: getPadThumb(p),
    stickMech: p.specStick || p.stickMech || '-',
    wPoll: p.wPoll || '', wStickLat: p.wStickLat || '', wBtnLat: p.wBtnLat || '',
    dPoll: p.dPoll || '', dStickLat: p.dStickLat || '', dBtnLat: p.dBtnLat || '',
    bPoll: p.bPoll || '', bStickLat: p.bStickLat || '', bBtnLat: p.bBtnLat || '',
    grades: {
      stick: p.gradeStick || '-', btn: p.gradeBtn || '-', dpad: p.gradeDpad || '-',
      bumper: p.gradeBumper || '-', trigger: p.gradeTrigger || '-', back: p.gradeBack || '-',
      durable: p.gradeDurable || '-', grip: p.gradeGrip || '-', gyro: p.gradeGyro || '-',
      vibe: p.gradeVibe || '-', inputlag: p.gradeInputlag || '-', price: p.gradePrice || '-'
    },
    specs: {
      stick: p.specStick || p.stickMech || '-', btn: p.specBtn || '-',
      trigger: p.specTrigger || '-', dpad: p.specDpad || '-',
      bumper: p.specBumper || '-', back: p.specBack || '-',
      backCount: p.specBackCount || '-', extraBumper: p.specExtraBumper || '-',
      gripVibe: p.specGripVibe || '-', triggerVibe: p.specTriggerVibe || '-',
      tension: p.specTension || '-', audio: p.specAudio || '-',
      app: p.specApp || '-', dock: p.specDock || '-',
      macro: p.specMacro || p.macro || '-', hotSwap: p.specHotSwap || '-'
    },
    pros: p.pros || '-',
    cons: p.cons || '-'
  }));

  const slugSet = new Set(compactPads.map(p => p.slug));
  const defaultSlugA = slugSet.has('ttmax') ? 'ttmax' : compactPads[0].slug;
  const defaultSlugB = slugSet.has('g7pro8k') ? 'g7pro8k' : (compactPads[1] ? compactPads[1].slug : compactPads[0].slug);

  const buildSelectOptionsHtml = (selectedSlug) => compactPads.map(p =>
    `<option value="${escapeHtml(p.slug)}"${p.slug === selectedSlug ? ' selected' : ''}>[${p.score}] ${escapeHtml(p.name)} (${escapeHtml(p.stickMech)})</option>`
  ).join('\n');

  const candidatePresets = [
    { a: 'ttmax', b: 'g7pro8k', label: 'Gulikit TT Max vs G7 PRO 8K' },
    { a: 'apex6pro', b: 'vader5pro', label: 'Apex 6 Pro vs Vader 5 Pro' },
    { a: 'beitong-kunpeng-40e', b: 'kunpeng706d', label: 'Kunpeng 40E vs 70 6D' },
    { a: 'xenoplus', b: 't3lite', label: 'Xeno Plus vs T3 Lite' },
    { a: 'razer-wolverine-v4-pro', b: 'scuf-nemesis-pro-8k', label: 'V4 Pro vs Nemesis 8K' }
  ].filter(pr => slugSet.has(pr.a) && slugSet.has(pr.b));

  const presetsHtml = candidatePresets.map(pr =>
    `<button type="button" class="cmp-preset-btn" onclick="applyPreset('${pr.a}','${pr.b}')">⚔️ ${escapeHtml(pr.label)}</button>`
  ).join('\n');

  const mainHtml = `
  <main class="cmp-wrap">
    <section class="cmp-hero">
      <h1 id="cmpHeroTitle">⚔️ 게이밍 패드 1:1 스펙·레이턴시 정밀 비교기</h1>
      <p id="cmpHeroDesc">WISEPLAY에서 직접 계측한 ${compactPads.length}종 컨트롤러의 유·무선 인풋랙(ms), 폴링레이트(Hz), 12개 티어 등급 및 16개 하드웨어 사양을 한눈에 비교하세요.</p>
      <div class="cmp-presets">${presetsHtml}</div>
    </section>

    <div class="cmp-selector-bar">
      <select id="padSelectA" class="cmp-select" onchange="onSelectChange()">${buildSelectOptionsHtml(defaultSlugA)}</select>
      <button type="button" class="cmp-vs-badge" onclick="swapPads()" title="Swap">⇄ VS</button>
      <select id="padSelectB" class="cmp-select" onchange="onSelectChange()">${buildSelectOptionsHtml(defaultSlugB)}</select>
      <button type="button" class="cmp-share-btn" id="copyCompareBtn" onclick="copyCompareUrl()">🔗 비교 링크 복사</button>
    </div>

    <div class="cmp-cards-row" id="cmpHeroCards"></div>

    <section class="cmp-panel">
      <div class="cmp-panel-head">
        <h2 id="cmpSecLatTitle">⚡ 3대 연결 모드 레이턴시 &amp; 폴링레이트 실측 대결</h2>
        <span class="cmp-summary-pill" id="cmpSecLatHint">지연율(ms)은 낮을수록, 폴링레이트(Hz)는 높을수록 우수</span>
      </div>
      <div id="cmpLatencyBody"></div>
    </section>

    <section class="cmp-panel">
      <div class="cmp-panel-head">
        <h2 id="cmpSecTierTitle">🏆 12개 세부 항목 티어 등급 비교 (S ~ F)</h2>
        <span class="cmp-summary-pill" id="cmpTierSummary"></span>
      </div>
      <div style="overflow-x:auto;">
        <table class="cmp-table" id="cmpTierTable"></table>
      </div>
    </section>

    <section class="cmp-panel">
      <div class="cmp-panel-head">
        <h2 id="cmpSecSpecTitle">📊 16개 하드웨어 스펙 정밀 비교</h2>
        <label class="cmp-filter-label">
          <input type="checkbox" id="diffOnlyToggle" onchange="renderCompare()"> <span id="cmpDiffOnlyText">다른 스펙만 보기</span>
        </label>
      </div>
      <div style="overflow-x:auto;">
        <table class="cmp-table" id="cmpSpecTable"></table>
      </div>
    </section>

    <section class="cmp-panel">
      <div class="cmp-panel-head">
        <h2 id="cmpSecProsTitle">⚖️ 실측 기반 장단점 나란히 보기</h2>
      </div>
      <div class="cmp-pros-grid" id="cmpProsCons"></div>
    </section>
  </main>`;

  const compareScript = `
  <script>
    const COMPARE_PADS = ${safeJson(compactPads)};
    const PAD_BY_SLUG = {};
    COMPARE_PADS.forEach(function(p) { PAD_BY_SLUG[p.slug] = p; });

    const GRADE_RANK = { S: 6, A: 5, B: 4, C: 3, D: 2, F: 1 };
    const GRADE_CLASS = { S: 'tier-s', A: 'tier-a', B: 'tier-b', C: 'tier-c', F: 'tier-f' };
    let currentLang = 'ko';
    try { currentLang = localStorage.getItem('wiseplay_lang') || 'ko'; } catch (e) {}
    const translationCache = {};

    const I18N_CMP = {
      ko: {
        contactText: "비즈니스 문의", navTactics: "Tactics (전술 DB) ▾", navController: "Controller (패드 벤치마크) ▾", navCalc: "💰 수수료 계산기", navPack: "🎁 스페셜 상점 시뮬레이터", navCompare: "⚔️ 패드 1:1 비교기", navTester: "🕹️ 웹 패드 자가 테스트",
        heroTitle: "⚔️ 게이밍 패드 1:1 스펙·레이턴시 정밀 비교기",
        heroDesc: "WISEPLAY에서 직접 계측한 " + COMPARE_PADS.length + "종 컨트롤러의 유·무선 인풋랙(ms), 폴링레이트(Hz), 12개 티어 등급 및 16개 하드웨어 사양을 한눈에 비교하세요.",
        copyBtn: "🔗 비교 링크 복사", copiedBtn: "✅ 링크 복사 완료!",
        detailLink: "상세 벤치마크 리뷰 보기 →",
        secLatTitle: "⚡ 3대 연결 모드 레이턴시 & 폴링레이트 실측 대결",
        secLatHint: "지연율(ms)은 낮을수록, 폴링레이트(Hz)는 높을수록 우수",
        modeWired: "🔌 유선 (Wired)", modeDongle: "📡 2.4GHz 동글 (Dongle)", modeBt: "🔵 블루투스 (Bluetooth)",
        metricPoll: "폴링레이트", metricStickLat: "스틱 레이턴시", metricBtnLat: "버튼 레이턴시", unsupported: "미지원",
        secTierTitle: "🏆 12개 세부 항목 티어 등급 비교 (S ~ F)",
        thCategory: "평가 항목", thSpecItem: "스펙 항목",
        winLabel: "우세", tieLabel: "동률",
        secSpecTitle: "📊 16개 하드웨어 스펙 정밀 비교",
        diffOnly: "다른 스펙만 보기",
        sameAllSpecs: "두 패드의 모든 하드웨어 스펙이 동일합니다.",
        secProsTitle: "⚖️ 실측 기반 장단점 나란히 보기",
        prosLabel: "[장점]", consLabel: "[단점]",
        grades: { stick: "스틱", btn: "버튼", dpad: "D패드", bumper: "범퍼", trigger: "트리거", back: "백버튼", durable: "내구성", grip: "그립감", gyro: "자이로", vibe: "진동", inputlag: "인풋랙", price: "가격" },
        specs: { stick: "스틱 센서", btn: "액션 버튼", trigger: "트리거", dpad: "D패드", bumper: "범퍼", back: "백버튼 스위치", backCount: "백버튼 수", extraBumper: "추가 범퍼", gripVibe: "그립 진동", triggerVibe: "트리거 진동", tension: "스틱 장력 조절", audio: "오디오 잭", app: "PC 전용 앱", dock: "충전독", macro: "매크로", hotSwap: "스위치 호환" }
      },
      en: {
        contactText: "Contact & Partnership", navTactics: "Tactics DB ▾", navController: "Controller Benchmarks ▾", navCalc: "💰 Tax Calculator", navPack: "🎁 Special Shop Simulator", navCompare: "⚔️ 1:1 Pad Compare", navTester: "🕹️ Gamepad Tester",
        heroTitle: "⚔️ 1:1 Controller Spec & Latency Comparison",
        heroDesc: "Compare wired/wireless input lag (ms), polling rate (Hz), 12 tier grades, and 16 hardware specs across " + COMPARE_PADS.length + " measured controllers.",
        copyBtn: "🔗 Copy Compare Link", copiedBtn: "✅ Link Copied!",
        detailLink: "View Full Benchmark Review →",
        secLatTitle: "⚡ 3-Mode Latency & Polling Rate Showdown",
        secLatHint: "Lower latency (ms) & higher polling rate (Hz) win",
        modeWired: "🔌 Wired", modeDongle: "📡 2.4GHz Dongle", modeBt: "🔵 Bluetooth",
        metricPoll: "Polling Rate", metricStickLat: "Stick Latency", metricBtnLat: "Button Latency", unsupported: "N/A",
        secTierTitle: "🏆 12-Category Tier Grade Comparison (S ~ F)",
        thCategory: "Category", thSpecItem: "Specification",
        winLabel: "Wins", tieLabel: "Ties",
        secSpecTitle: "📊 16 Hardware Specs Comparison",
        diffOnly: "Show differences only",
        sameAllSpecs: "All hardware specs are identical between these two controllers.",
        secProsTitle: "⚖️ Measured Pros & Cons Side-by-Side",
        prosLabel: "[Pros]", consLabel: "[Cons]",
        grades: { stick: "Sticks", btn: "Buttons", dpad: "D-Pad", bumper: "Bumpers", trigger: "Triggers", back: "Back Buttons", durable: "Durability", grip: "Ergonomics", gyro: "Gyro", vibe: "Vibration", inputlag: "Input Lag", price: "Value" },
        specs: { stick: "Stick Sensor", btn: "Face Buttons", trigger: "Triggers", dpad: "D-Pad", bumper: "Bumpers", back: "Back Switch", backCount: "Back Button Count", extraBumper: "Extra Bumpers", gripVibe: "Grip Rumble", triggerVibe: "Trigger Rumble", tension: "Tension Adjustment", audio: "3.5mm Audio", app: "PC Software", dock: "Charging Dock", macro: "Macros", hotSwap: "Switch Compat." }
      },
      vi: {
        contactText: "Liên hệ hợp tác", navTactics: "Chiến thuật (DB) ▾", navController: "Tay cầm (Benchmark) ▾", navCalc: "💰 Tính thuế TTCN", navPack: "🎁 Mô phỏng Shop Đặc Biệt", navCompare: "⚔️ So sánh tay cầm 1:1", navTester: "🕹️ Kiểm tra tay cầm Web",
        heroTitle: "⚔️ So Sánh Thông Số & Độ Trễ Tay Cầm 1:1",
        heroDesc: "So sánh trực tiếp độ trễ có dây/không dây (ms), Polling Rate (Hz), 12 hạng mục đánh giá và 16 thông số phần cứng của " + COMPARE_PADS.length + " mẫu tay cầm.",
        copyBtn: "🔗 Sao chép link so sánh", copiedBtn: "✅ Đã sao chép!",
        detailLink: "Xem chi tiết bài đánh giá →",
        secLatTitle: "⚡ Đối Đầu Độ Trễ & Polling Rate 3 Chế Độ",
        secLatHint: "Độ trễ (ms) càng thấp, Polling Rate (Hz) càng cao càng tốt",
        modeWired: "🔌 Có dây (Wired)", modeDongle: "📡 Đầu thu 2.4GHz (Dongle)", modeBt: "🔵 Bluetooth",
        metricPoll: "Polling Rate", metricStickLat: "Độ trễ cần analog", metricBtnLat: "Độ trễ nút bấm", unsupported: "Không hỗ trợ",
        secTierTitle: "🏆 So Sánh Hạng Mục Đánh Giá (S ~ F)",
        thCategory: "Hạng mục", thSpecItem: "Thông số",
        winLabel: "Thắng", tieLabel: "Hòa",
        secSpecTitle: "📊 So Sánh 16 Thông Số Phần Cứng",
        diffOnly: "Chỉ hiện điểm khác biệt",
        sameAllSpecs: "Hai tay cầm có thông số phần cứng giống hệt nhau.",
        secProsTitle: "⚖️ Ưu & Nhược Điểm Thực Đo",
        prosLabel: "[Ưu điểm]", consLabel: "[Nhược điểm]",
        grades: { stick: "Cần Analog", btn: "Nút bấm", dpad: "Phím D-Pad", bumper: "Nút RB/LB", trigger: "Cò Trigger", back: "Nút lưng", durable: "Độ bền", grip: "Cảm giác cầm", gyro: "Con quay Gyro", vibe: "Độ rung", inputlag: "Độ trễ", price: "Giá trị/Giá" },
        specs: { stick: "Cảm biến cần", btn: "Nút hành động", trigger: "Cò Trigger", dpad: "D-Pad", bumper: "Bumper", back: "Loại nút lưng", backCount: "Số nút lưng", extraBumper: "Nút vai phụ", gripVibe: "Rung tay cầm", triggerVibe: "Rung cò", tension: "Chỉnh lực cần", audio: "Cổng tai nghe", app: "Phần mềm PC", dock: "Đế sạc", macro: "Macro", hotSwap: "Tương thích Switch" }
      },
      th: {
        contactText: "ติดต่อธุรกิจ", navTactics: "แผนการเล่น (DB) ▾", navController: "จอยคอนโทรลเลอร์ (Benchmark) ▾", navCalc: "💰 คำนวณภาษีตลาด", navPack: "🎁 จำลองร้านค้าพิเศษ", navCompare: "⚔️ เปรียบเทียบจอย 1:1", navTester: "🕹️ ทดสอบจอยบนเว็บ",
        heroTitle: "⚔️ เปรียบเทียบสเปกและค่าดีเลย์จอยเกม 1:1",
        heroDesc: "เปรียบเทียบค่า Input Lag (ms), Polling Rate (Hz), ระดับคะแนน 12 ด้าน และสเปกฮาร์ดแวร์ 16 รายการจากจอยที่ทดสอบจริง " + COMPARE_PADS.length + " รุ่น",
        copyBtn: "🔗 คัดลอกลิงก์เปรียบเทียบ", copiedBtn: "✅ คัดลอกแล้ว!",
        detailLink: "ดูผลทดสอบฉบับเต็ม →",
        secLatTitle: "⚡ วัดความเร็ว Latency และ Polling Rate 3 โหมด",
        secLatHint: "ค่าดีเลย์ (ms) ยิ่งต่ำยิ่งดี · Polling Rate (Hz) ยิ่งสูงยิ่งดี",
        modeWired: "🔌 เสียบสาย (Wired)", modeDongle: "📡 ดองเกิล 2.4GHz (Dongle)", modeBt: "🔵 บลูทูธ (Bluetooth)",
        metricPoll: "Polling Rate", metricStickLat: "ดีเลย์แกนอนาล็อก", metricBtnLat: "ดีเลย์ปุ่มกด", unsupported: "ไม่รองรับ",
        secTierTitle: "🏆 เปรียบเทียบระดับคะแนน 12 ด้าน (S ~ F)",
        thCategory: "หมวดประเมิน", thSpecItem: "รายการสเปก",
        winLabel: "ชนะ", tieLabel: "เสมอ",
        secSpecTitle: "📊 เปรียบเทียบสเปกฮาร์ดแวร์ 16 รายการ",
        diffOnly: "แสดงเฉพาะจุดที่ต่างกัน",
        sameAllSpecs: "จอยทั้งสองรุ่นมีสเปกฮาร์ดแวร์เหมือนกันทุกประการ",
        secProsTitle: "⚖️ เทียบจุดเด่นและข้อเสียจากการทดสอบจริง",
        prosLabel: "[จุดเด่น]", consLabel: "[ข้อเสีย]",
        grades: { stick: "อนาล็อก", btn: "ปุ่มกด", dpad: "ปุ่มทิศทาง", bumper: "ปุ่ม LB/RB", trigger: "ไกปืน Trigger", back: "ปุ่มหลัง", durable: "ความทนทาน", grip: "การจับถือ", gyro: "ไจโรสโคป", vibe: "ระบบสั่น", inputlag: "ความไวตอบสนอง", price: "ความคุ้มค่า" },
        specs: { stick: "เซ็นเซอร์สติ๊ก", btn: "ปุ่มหลัก", trigger: "ไกปืน", dpad: "D-Pad", bumper: "Bumper", back: "สวิตช์ปุ่มหลัง", backCount: "จำนวนปุ่มหลัง", extraBumper: "ปุ่มบนเสริม", gripVibe: "สั่นด้ามจับ", triggerVibe: "สั่นไกปืน", tension: "ปรับความหนืด", audio: "ช่องหูฟัง", app: "แอป PC", dock: "แท่นชาร์จ", macro: "มาโคร", hotSwap: "รองรับ Switch" }
      }
    };

    function esc(str) {
      if (!str) return '';
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function handleBrandClick(e) { e.preventDefault(); window.location.href = '/'; }
    function switchTab(tab) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function changeSort(tab, mode) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }

    async function translateDynamicText(text, targetLang) {
      if (!text || text === '-' || targetLang === 'ko') return text;
      const cacheKey = targetLang + '_' + text;
      if (translationCache[cacheKey]) return translationCache[cacheKey];
      try {
        const res = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=' + targetLang + '&dt=t&q=' + encodeURIComponent(text));
        const data = await res.json();
        const translated = data[0].map(function(item) { return item[0]; }).join('');
        translationCache[cacheKey] = translated;
        return translated;
      } catch (e) { return text; }
    }

    function applyLangUi() {
      const t = I18N_CMP[currentLang] || I18N_CMP.ko;
      document.querySelectorAll('.lang-btn').forEach(function(btn) {
        btn.classList.toggle('active', btn.id === 'btn-lang-' + currentLang);
      });
      const setTxt = function(id, val) { const el = document.getElementById(id); if (el) el.innerText = val; };
      document.querySelectorAll('.t-contact-text').forEach(function(el) { el.innerText = t.contactText; });
      setTxt('tabNavTactics', t.navTactics);
      setTxt('tabNavPads', t.navController);
      setTxt('tabNavCalc', t.navCalc);
      setTxt('tabNavPack', t.navPack);
      setTxt('tabNavCompare', t.navCompare);
      setTxt('tabNavTester', t.navTester);
      setTxt('cmpHeroTitle', t.heroTitle);
      setTxt('cmpHeroDesc', t.heroDesc);
      setTxt('copyCompareBtn', t.copyBtn);
      setTxt('cmpSecLatTitle', t.secLatTitle);
      setTxt('cmpSecLatHint', t.secLatHint);
      setTxt('cmpSecTierTitle', t.secTierTitle);
      setTxt('cmpSecSpecTitle', t.secSpecTitle);
      setTxt('cmpDiffOnlyText', t.diffOnly);
      setTxt('cmpSecProsTitle', t.secProsTitle);
    }

    function setLang(lang) {
      currentLang = lang;
      try { localStorage.setItem('wiseplay_lang', lang); } catch (e) {}
      applyLangUi();
      renderCompare();
    }

    function initSelectors() {
      const selA = document.getElementById('padSelectA');
      const selB = document.getElementById('padSelectB');
      const params = new URLSearchParams(window.location.search);
      const qA = params.get('a');
      const qB = params.get('b');
      if (qA && PAD_BY_SLUG[qA]) selA.value = qA;
      if (qB && PAD_BY_SLUG[qB]) selB.value = qB;
      if (selA.value === selB.value && COMPARE_PADS.length > 1) {
        selB.value = COMPARE_PADS.find(function(p) { return p.slug !== selA.value; }).slug;
      }
      renderCompare();
    }

    function onSelectChange() {
      const a = document.getElementById('padSelectA').value;
      const b = document.getElementById
