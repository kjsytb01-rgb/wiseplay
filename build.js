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
    .replace(/&/g, '\\u0026');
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
        contactText: "비즈니스 문의", navTactics: "Tactics (전술 DB) ▾", navController: "Controller (패드 벤치마크) ▾", navMeta: "🔥 Daily Meta",
        backBtn: "목록으로 돌아가기", imgTab1: "포메이션 배치도", imgTab2: "개인 전술 세팅", imgTab3: "팀 전술 세팅", imgTab4: "훈련 코치", imgTab5: "특성",
        zoomHint: "🔍 클릭하면 원본 크기로 확대됩니다", descTitle: "📋 전술 분석 및 실전 코멘트", playerPadTitle: "🎮 선수가 사용하는 패드",
        viewSpecHint: "(벤치마크 스펙 보기 →)", reviewSecTitle: "⭐ 유저 실전 체감 평점 & 코멘트", submitBtn: "등록",
        ytBtn: "▶ 즐인권의 실전 전술 해설 유튜브 영상 보기"
      },
      en: {
        contactText: "Contact & Partnership", navTactics: "Tactics DB ▾", navController: "Controller Benchmarks ▾", navMeta: "🔥 Daily Meta",
        backBtn: "Back to List", imgTab1: "Formation Map", imgTab2: "Player Tactics", imgTab3: "Team Tactics", imgTab4: "Head Coach", imgTab5: "Traits",
        zoomHint: "🔍 Click to zoom full image", descTitle: "📋 Tactical Analysis & In-Game Notes", playerPadTitle: "🎮 Controller Used by Player",
        viewSpecHint: "(View Benchmark Specs →)", reviewSecTitle: "⭐ User Ratings & Practical Feedback", submitBtn: "Post",
        ytBtn: "▶ Watch Tactical Analysis on YouTube (즐인권 FIFA CAMPER)"
      },
      vi: {
        contactText: "Liên hệ hợp tác", navTactics: "Chiến thuật (DB) ▾", navController: "Tay cầm (Benchmark) ▾", navMeta: "🔥 Daily Meta",
        backBtn: "Quay lại danh sách", imgTab1: "Sơ đồ bố trí", imgTab2: "Chiến thuật đơn", imgTab3: "Chiến thuật đội", imgTab4: "HLV Kỹ Năng", imgTab5: "Đặc tính",
        zoomHint: "🔍 Nhấp để phóng to ảnh gốc", descTitle: "📋 Phân Tích Chiến Thuật & Lưu Ý", playerPadTitle: "🎮 Tay Cầm Tuyển Thủ Sử Dụng",
        viewSpecHint: "(Xem thông số Benchmark →)", reviewSecTitle: "⭐ Đánh Giá Thực Tế Từ Người Dùng", submitBtn: "Gửi",
        ytBtn: "▶ Xem Video Phân Tích Chiến Thuật (즐인권 FIFA CAMPER)"
      },
      th: {
        contactText: "ติดต่อธุรกิจ", navTactics: "แผนการเล่น (DB) ▾", navController: "จอยคอนโทรลเลอร์ (Benchmark) ▾", navMeta: "🔥 Daily Meta",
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
      setTxt('tabNavMeta', t.navMeta);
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
      .replace(/<meta\s+name="description"[^>]*>/i, `<meta name="description" id="metaDesc" content="${escapeHtml(p.padName)} (${escapeHtml(p.stickMech || '')}) 유선·무선 폴링레이트 및 스틱·버튼 인풋랙 실측 벤치마크 리뷰 - WISEPLAY">`)
      .replace('id="controlsBar"', 'id="controlsBar" style="display:none;"')
      .replace('class="tab-btn active" id="tabNavTactics"', 'class="tab-btn" id="tabNavTactics"')
      .replace('class="tab-btn" id="tabNavPads"', 'class="tab-btn active" id="tabNavPads"');

    const ytId = extractYoutubeId(p.ytUrl);
    const hasVideo = Boolean(ytId || (p.ytUrl && p.ytUrl.trim() !== '' && p.ytUrl.trim() !== '-'));
    const mainThumb = ytId
      ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
      : (p.imgUrl || '/logo.png');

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

    const mainHtml = `
  <main>
    <section id="detail-view-pads" class="detail-view-container" style="display:block;">
      <a href="/#controller" class="back-btn" style="text-decoration:none;">&larr; <span class="t-back-btn">목록으로 돌아가기</span></a>

      <div class="detail-view-header">
        <span class="card-badge" style="background:rgba(0,180,216,0.2); color:var(--accent-blue);">BENCHMARK &amp; USER REVIEW</span>
        <h2 id="viewPadName">${escapeHtml(p.padName)}</h2>
        <p id="viewPadSub">스틱 방식: ${escapeHtml(p.stickMech || '-')} | 키매핑: ${escapeHtml(p.keyMap || '-')} | 매크로: ${escapeHtml(p.macro || '-')}</p>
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
        contactText: "비즈니스 문의", navTactics: "Tactics (전술 DB) ▾", navController: "Controller (패드 벤치마크) ▾", navMeta: "🔥 Daily Meta",
        backBtn: "목록으로 돌아가기", dashSub1: "폴링/레이턴시 실측 종합 벤치", padIntroTitle: "📝 패드 실측 분석 및 소개",
        padUsersTitle: "🏆 이 패드를 사용하는 선수 / 프로게이머", benchTitle: "📊 3대 연결 모드 정밀 벤치마크",
        thMode: "연결 방식", thPoll: "폴링레이트 (Hz)", thSlat: "스틱 레이턴시 (ms)", thBlat: "버튼 레이턴시 (ms)",
        prosConsTitle: "⚖️ 실측 기반 핵심 장단점 (Pros & Cons)", prosLabel: "[장점]", consLabel: "[단점]",
        reviewSecTitle: "🎮 유저 실사용 평점 & 리뷰 작성", submitBtn: "등록"
      },
      en: {
        contactText: "Contact & Partnership", navTactics: "Tactics DB ▾", navController: "Controller Benchmarks ▾", navMeta: "🔥 Daily Meta",
        backBtn: "Back to List", dashSub1: "Measured Polling & Latency Composite Bench", padIntroTitle: "📝 Controller Review & Analysis",
        padUsersTitle: "🏆 Pro Players Using This Pad", benchTitle: "📊 3-Mode Latency Benchmark",
        thMode: "Connection", thPoll: "Polling (Hz)", thSlat: "Stick Latency (ms)", thBlat: "Button Latency (ms)",
        prosConsTitle: "⚖️ Benchmark Pros & Cons", prosLabel: "[Pros]", consLabel: "[Cons]",
        reviewSecTitle: "🎮 User Ratings & Practical Reviews", submitBtn: "Post"
      },
      vi: {
        contactText: "Liên hệ hợp tác", navTactics: "Chiến thuật (DB) ▾", navController: "Tay cầm (Benchmark) ▾", navMeta: "🔥 Daily Meta",
        backBtn: "Quay lại danh sách", dashSub1: "Điểm chuẩn đo đạc Polling & Độ trễ", padIntroTitle: "📝 Đánh Giá & Giới Thiệu Tay Cầm",
        padUsersTitle: "🏆 Tuyển Thủ Chuyên Nghiệp Dùng Tay Cầm Này", benchTitle: "📊 Đo Đạc 3 Chế Độ Kết Nối",
        thMode: "Kết nối", thPoll: "Polling (Hz)", thSlat: "Độ trễ cần (ms)", thBlat: "Độ trễ nút (ms)",
        prosConsTitle: "⚖️ Ưu & Nhược Điểm Thực Đo", prosLabel: "[Ưu điểm]", consLabel: "[Nhược điểm]",
        reviewSecTitle: "🎮 Đánh Giá Thực Tế Từ Người Dùng", submitBtn: "Gửi"
      },
      th: {
        contactText: "ติดต่อธุรกิจ", navTactics: "แผนการเล่น (DB) ▾", navController: "จอยคอนโทรลเลอร์ (Benchmark) ▾", navMeta: "🔥 Daily Meta",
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
      setTxt('tabNavMeta', t.navMeta);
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
// 3. 메인 페이지 카드 정적 생성
// ==========================================
function generateStaticTacticsCards(uniqueTactics) {
  return uniqueTactics.map(item => {
    const slug = cleanSlug(item.slug, item.playerName);
    const pageUrl = `/tactics/${slug}/`;
    const wScore = item.wiseScore || '85';
    const tier = getScoreTier(wScore);

    return `
      <a href="${pageUrl}" class="card">
        <div class="mc-top-cap ${tier.cls}">
          <div class="card-img-wrapper">
            <img src="${escapeHtml(item.imgFormation || '/logo.png')}" alt="${escapeHtml(item.playerName)} ${escapeHtml(item.formation)}">
          </div>
        </div>
        <div class="card-body">
          <span class="card-badge">${escapeHtml(item.formation)}</span>
          <h3 class="card-title">${escapeHtml(item.playerName)} <small style="color:#8b949e; font-size:0.8rem;">(${escapeHtml(item.country)})</small></h3>
          <div class="tactic-cta-box"><span>📋 개인·팀 전술 세팅 및 분석 보기 &rarr;</span></div>
          <div class="mc-score-row">
            <div class="mc-score-text">
              <span class="mc-score-label">WISE SCORE</span>
              <span class="mc-score-verdict">${tier.verdict}</span>
              <span class="mc-score-sub">${escapeHtml(item.versionName || '-')}</span>
            </div>
            <div class="mc-score-box ${tier.cls}">${escapeHtml(wScore)}</div>
          </div>
          <div class="mc-bar-wrap">
            <div class="${tier.barCls}" style="width:${tier.g}%"></div>
            <div class="mc-bar-y" style="width:${tier.y}%"></div>
            <div class="mc-bar-r" style="width:${tier.r}%"></div>
          </div>
        </div>
      </a>`;
  }).join('\n');
}

function generateStaticPadsCards(pads) {
  return pads.map(pad => {
    const pageUrl = `/controllers/${pad._resolvedSlug}/`;
    const score = pad.metaScore || '80';
    const tier = getScoreTier(score);
    const ytId = extractYoutubeId(pad.ytUrl);
    const cardThumb = pad.imgUrl || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : '/logo.png');

    return `
      <a href="${pageUrl}" class="card">
        <div class="mc-top-cap ${tier.cls}">
          <div class="card-img-wrapper"><img src="${escapeHtml(cardThumb)}" alt="${escapeHtml(pad.padName)}"></div>
        </div>
        <div class="card-body">
          <h3 class="card-title">${escapeHtml(pad.padName)}</h3>
          <div class="tactic-cta-box"><span>📊 정밀 벤치마크 및 상세 스펙 보기 &rarr;</span></div>
          <div class="mc-score-row">
            <div class="mc-score-text">
              <span class="mc-score-label">WISE META SCORE</span>
              <span class="mc-score-verdict">${tier.verdict}</span>
              <span class="mc-score-sub">${escapeHtml(pad.stickMech || 'HARDWARE BENCHMARK')}</span>
            </div>
            <div class="mc-score-box ${tier.cls}">${escapeHtml(score)}</div>
          </div>
          <div class="mc-bar-wrap">
            <div class="${tier.barCls}" style="width:${tier.g}%"></div>
            <div class="mc-bar-y" style="width:${tier.y}%"></div>
            <div class="mc-bar-r" style="width:${tier.r}%"></div>
          </div>
        </div>
      </a>`;
  }).join('\n');
}

function generateSitemap(uniqueTactics, pads) {
  const baseUrl = 'https://wiseplay.co.kr';
  const urls = [
    { loc: `${baseUrl}/`, priority: '1.0' },
    { loc: `${baseUrl}/meta`, priority: '0.9' },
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

  // 전술 중복 슬러그(다중 버전) 그룹화
  const tacticsBySlug = {};
  const uniqueTactics = [];
  tactics.forEach(t => {
    const slug = cleanSlug(t.slug, t.playerName);
    if (!tacticsBySlug[slug]) {
      tacticsBySlug[slug] = [];
      uniqueTactics.push(t);
    }
    tacticsBySlug[slug].push(t);
  });

  // 패드 중복 슬러그 자동 고유화 (예: Kunpeng 70 vs Kunpeng 70 6D 덮어쓰기 방지)
  const usedPadSlugs = new Set();
  const padUrlByName = {};
  const pads = rawPads.map((p, idx) => {
    let slug = cleanSlug(p.slug, p.padName);
    if (usedPadSlugs.has(slug)) {
      slug = cleanSlug('', p.padName);
    }
    if (usedPadSlugs.has(slug)) {
      slug = `${slug}-${idx + 1}`;
    }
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

  ['tactics', 'controllers'].forEach(dir => {
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  });

  buildIndividualTacticPages(headerHtml, footerHtml, uniqueTactics, tacticsBySlug, padUrlByName);
  buildIndividualPadPages(headerHtml, footerHtml, pads, uniqueTactics);

  let homeHtml = rawTemplate;
  homeHtml = homeHtml.replace(
    /<!-- SSG_TACTICS_START -->[\s\S]*?<!-- SSG_TACTICS_END -->/,
    `<!-- SSG_TACTICS_START -->\n${generateStaticTacticsCards(uniqueTactics)}\n<!-- SSG_TACTICS_END -->`
  );
  homeHtml = homeHtml.replace(
    /<!-- SSG_PADS_START -->[\s\S]*?<!-- SSG_PADS_END -->/,
    `<!-- SSG_PADS_START -->\n${generateStaticPadsCards(pads)}\n<!-- SSG_PADS_END -->`
  );

  const dStart = '/* SSG_DATA_START */', dEnd = '/* SSG_DATA_END */';
  if (homeHtml.includes(dStart) && homeHtml.includes(dEnd)) {
    homeHtml = homeHtml.substring(0, homeHtml.indexOf(dStart) + dStart.length) +
      `\n    window.__PRELOADED_TACTICS__ = ${safeJson(uniqueTactics)};\n    window.__PRELOADED_PADS__ = ${safeJson(pads)};\n    ` +
      homeHtml.substring(homeHtml.indexOf(dEnd));
  }

  fs.writeFileSync('index.html', homeHtml, 'utf8');
  generateSitemap(uniqueTactics, pads);
  console.log(`Built ${uniqueTactics.length} tactics pages and ${pads.length} controller pages.`);
}

runBuild();
