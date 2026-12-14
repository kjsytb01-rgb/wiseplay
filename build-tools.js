const fs = require('fs');
const path = require('path');

function buildMetaRedirect() {
  const dir = path.join('meta');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta http-equiv="refresh" content="0; url=/#tactics"><title>WISEPLAY</title></head><body style="background:#0f1115;color:#fff;text-align:center;padding:60px;"><a href="/#tactics" style="color:#00ff88;">전술 DB로 이동</a></body></html>`;
  fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
}

function buildTaxCalcPage(headerHtml, footerHtml) {
  const dir = path.join('calc');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const calcStyle = `
  <style>
    .clc-wrap { max-width: 1120px; margin: 0 auto; }
    .clc-hero { background: linear-gradient(135deg, #151a27 0%, #1d2436 100%); border: 1px solid var(--card-border); border-radius: 16px; padding: 24px; margin-bottom: 20px; }
    .clc-hero h1 { font-size: 1.55rem; font-weight: 900; color: #fff; margin-bottom: 6px; }
    .clc-hero p { font-size: 0.9rem; color: var(--text-muted); }
    .clc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 22px; }
    .clc-panel { background: #161a23; border: 1px solid var(--card-border); border-radius: 14px; padding: 22px; display: flex; flex-direction: column; gap: 16px; }
    .clc-label { font-size: 0.86rem; font-weight: 800; color: #cbd5e1; margin-bottom: 6px; display: block; }
    .clc-input-wrap { position: relative; }
    .clc-input { width: 100%; padding: 14px 54px 14px 16px; background: #0f131b; border: 1px solid #353f56; border-radius: 10px; color: #fff; font-size: 1.25rem; font-weight: 900; outline: none; }
    .clc-unit-tag { position: absolute; right: 16px; top: 50%; transform: translateY(-50%); color: var(--accent-gold); font-weight: 900; }
    .clc-kr-readout { font-size: 0.84rem; color: var(--accent-color); font-weight: 800; margin-top: 6px; min-height: 20px; }
    .clc-quick-btns { display: flex; gap: 6px; flex-wrap: wrap; }
    .clc-qbtn { background: #1e2433; border: 1px solid #313b52; color: #e2e8f0; padding: 6px 11px; border-radius: 7px; font-size: 0.78rem; font-weight: 700; cursor: pointer; }
    .clc-toggle-card { display: flex; justify-content: space-between; align-items: center; background: #10141d; border: 1px solid #283044; border-radius: 10px; padding: 13px 16px; cursor: pointer; }
    .clc-toggle-card.active { border-color: var(--accent-color); background: rgba(0,255,136,0.06); }
    .clc-toggle-title { font-size: 0.92rem; font-weight: 800; color: #fff; }
    .clc-toggle-sub { font-size: 0.76rem; color: var(--text-muted); }
    .clc-check { width: 20px; height: 20px; accent-color: var(--accent-color); }
    .clc-coupon-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
    .clc-cp-btn { background: #10141d; border: 1px solid #2b3347; color: #cbd5e1; padding: 9px 4px; border-radius: 8px; font-size: 0.8rem; font-weight: 800; cursor: pointer; }
    .clc-cp-btn.active { background: var(--accent-gold); color: #0b0d11; border-color: var(--accent-gold); }
    .clc-result-hero { background: linear-gradient(135deg, rgba(0,255,136,0.12) 0%, rgba(255,187,0,0.1) 100%); border: 1px solid rgba(0,255,136,0.45); border-radius: 14px; padding: 22px; text-align: center; }
    .clc-res-main { font-size: 2rem; font-weight: 900; color: var(--accent-gold); word-break: break-all; }
    .clc-res-kr { font-size: 0.95rem; font-weight: 800; color: var(--accent-color); margin-top: 4px; }
    .clc-breakdown { display: flex; flex-direction: column; gap: 10px; }
    .clc-row { display: flex; justify-content: space-between; align-items: center; background: #10141d; border: 1px solid #242c3d; border-radius: 9px; padding: 12px 14px; font-size: 0.88rem; }
    @media (max-width: 820px) { .clc-grid { grid-template-columns: 1fr; } .clc-coupon-grid { grid-template-columns: repeat(3, 1fr); } }
  </style>`;

  let pageHeader = headerHtml
    .replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="https://wiseplay.co.kr/calc/">')
    .replace(/<title>[\s\S]*?<\/title>/, '<title>FC 온라인 이적시장 수수료 계산기 | WISEPLAY</title>')
    .replace('id="controlsBar"', 'id="controlsBar" style="display:none;"')
    .replace('class="tab-btn active" id="tabNavTactics"', 'class="tab-btn" id="tabNavTactics"')
    .replace('class="tab-btn tool-calc" id="tabNavCalc"', 'class="tab-btn tool-calc active" id="tabNavCalc"')
    .replace('</head>', calcStyle + '\n</head>');

  const mainHtml = `
  <main class="clc-wrap">
    <section class="clc-hero">
      <h1>💰 FC 온라인 이적시장 수수료 계산기</h1>
      <p>기본 수수료 40%에서 탑클래스(20%), PC방(30%), 수수료 할인 쿠폰을 합산 적용한 최종 실수령 BP를 실시간 계산합니다.</p>
    </section>
    <div class="clc-grid">
      <section class="clc-panel">
        <div>
          <label class="clc-label" for="salePriceInput">판매 금액 입력 (BP)</label>
          <div class="clc-input-wrap"><input type="text" id="salePriceInput" class="clc-input" value="100,000,000,000" oninput="onPriceInput()"><span class="clc-unit-tag">BP</span></div>
          <div class="clc-kr-readout" id="krPriceReadout">1,000억 BP</div>
        </div>
        <div class="clc-quick-btns">
          <button type="button" class="clc-qbtn" onclick="addPrice(1000000000)">+10억</button>
          <button type="button" class="clc-qbtn" onclick="addPrice(10000000000)">+100억</button>
          <button type="button" class="clc-qbtn" onclick="addPrice(100000000000)">+1,000억</button>
          <button type="button" class="clc-qbtn" onclick="addPrice(1000000000000)">+1조</button>
          <button type="button" class="clc-qbtn" style="color:var(--accent-red);" onclick="setPrice(0)">초기화</button>
        </div>
        <label class="clc-toggle-card active" id="cardTopClass"><div><div class="clc-toggle-title">👑 탑클래스 적용 (수수료 20% 할인)</div><div class="clc-toggle-sub">기본 수수료의 20% 감면</div></div><input type="checkbox" id="chkTopClass" class="clc-check" checked onchange="calcTax()"></label>
        <label class="clc-toggle-card active" id="cardPcBang"><div><div class="clc-toggle-title">🖥️ PC방 혜택 적용 (수수료 30% 할인)</div><div class="clc-toggle-sub">PC방 접속 시 수수료 30% 추가 감면</div></div><input type="checkbox" id="chkPcBang" class="clc-check" checked onchange="calcTax()"></label>
        <div>
          <span class="clc-label">🎟️ 수수료 할인 쿠폰 선택</span>
          <div class="clc-coupon-grid">
            <button type="button" class="clc-cp-btn" data-rate="0" onclick="selectCoupon(0)">없음</button>
            <button type="button" class="clc-cp-btn" data-rate="10" onclick="selectCoupon(10)">10%</button>
            <button type="button" class="clc-cp-btn" data-rate="20" onclick="selectCoupon(20)">20%</button>
            <button type="button" class="clc-cp-btn active" data-rate="30" onclick="selectCoupon(30)">30%</button>
            <button type="button" class="clc-cp-btn" data-rate="40" onclick="selectCoupon(40)">40%</button>
            <button type="button" class="clc-cp-btn" data-rate="50" onclick="selectCoupon(50)">50%</button>
          </div>
        </div>
      </section>
      <section class="clc-panel">
        <div class="clc-result-hero">
          <div style="font-size:0.86rem;font-weight:800;color:#cbd5e1;margin-bottom:6px;">최종 실수령 금액 (Net Payout)</div>
          <div class="clc-res-main" id="netPayoutVal">92,000,000,000 BP</div>
          <div class="clc-res-kr" id="netPayoutKr">920억 BP</div>
        </div>
        <div class="clc-breakdown">
          <div class="clc-row"><span style="color:var(--text-muted);">기본 수수료 (40%)</span><span id="baseFeeVal" style="font-weight:800;">40,000,000,000 BP</span></div>
          <div class="clc-row"><span style="color:var(--text-muted);">총 수수료 할인율</span><span id="totalDiscRateVal" style="color:var(--accent-gold);font-weight:800;">80% 할인</span></div>
          <div class="clc-row"><span style="color:var(--text-muted);">최종 공제 수수료</span><span id="finalFeeVal" style="color:var(--accent-red);font-weight:800;">-8,000,000,000 BP</span></div>
          <div class="clc-row" style="border-color:rgba(0,255,136,0.35);"><span style="color:var(--text-muted);">💚 아낀 수수료</span><span id="savedFeeVal" style="color:var(--accent-color);font-weight:800;">+32,000,000,000 BP</span></div>
        </div>
      </section>
    </div>
  </main>`;

  const calcScript = `
  <script>
    let couponRate = 30;
    function handleBrandClick(e) { e.preventDefault(); window.location.href = '/'; }
    function switchTab(tab) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function changeSort(tab, mode) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function setLang(lang) { try { localStorage.setItem('wiseplay_lang', lang); } catch(e) {} }
    function formatKoreanUnit(num) {
      if (!num || num <= 0) return '0 BP';
      const jo = Math.floor(num / 1000000000000), eok = Math.floor((num % 1000000000000) / 100000000), man = Math.floor((num % 100000000) / 10000);
      const p = []; if (jo > 0) p.push(jo.toLocaleString() + '조'); if (eok > 0) p.push(eok.toLocaleString() + '억'); if (man > 0 && jo === 0) p.push(man.toLocaleString() + '만');
      return (p.length ? p.join(' ') : num.toLocaleString()) + ' BP';
    }
    function getRawPrice() { return Number(document.getElementById('salePriceInput').value.replace(/[^0-9]/g, '')) || 0; }
    function setPrice(num) { document.getElementById('salePriceInput').value = num > 0 ? num.toLocaleString() : ''; calcTax(); }
    function addPrice(delta) { setPrice(getRawPrice() + delta); }
    function onPriceInput() { const r = getRawPrice(); document.getElementById('salePriceInput').value = r > 0 ? r.toLocaleString() : ''; calcTax(); }
    function selectCoupon(rate) { couponRate = rate; document.querySelectorAll('.clc-cp-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.rate) === rate)); calcTax(); }
    function calcTax() {
      const price = getRawPrice();
      document.getElementById('krPriceReadout').innerText = formatKoreanUnit(price);
      const hasTop = document.getElementById('chkTopClass').checked, hasPc = document.getElementById('chkPcBang').checked;
      document.getElementById('cardTopClass').classList.toggle('active', hasTop); document.getElementById('cardPcBang').classList.toggle('active', hasPc);
      const disc = Math.min(100, (hasTop ? 20 : 0) + (hasPc ? 30 : 0) + couponRate);
      const baseFee = Math.floor(price * 0.4), finalFee = Math.floor(baseFee * (1 - disc / 100)), saved = baseFee - finalFee, net = price - finalFee;
      document.getElementById('netPayoutVal').innerText = net.toLocaleString() + ' BP';
      document.getElementById('netPayoutKr').innerText = formatKoreanUnit(net);
      document.getElementById('baseFeeVal').innerText = baseFee.toLocaleString() + ' BP';
      document.getElementById('totalDiscRateVal').innerText = disc + '% 할인 (실수수료율 ' + (40 * (1 - disc / 100)).toFixed(1) + '%)';
      document.getElementById('finalFeeVal').innerText = '-' + finalFee.toLocaleString() + ' BP';
      document.getElementById('savedFeeVal').innerText = '+' + saved.toLocaleString() + ' BP (' + formatKoreanUnit(saved) + ')';
    }
    window.addEventListener('DOMContentLoaded', calcTax);
  </script>
</body></html>`;

  fs.writeFileSync(path.join(dir, 'index.html'), pageHeader + '\n' + mainHtml + '\n' + footerHtml + '\n' + calcScript, 'utf8');
}

function buildPackSimPage(headerHtml, footerHtml) {
  const dir = path.join('pack');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  let marketData = { updatedAt: '', pools: { pool800: [], poolGold: [], pool120: [] } };
  if (fs.existsSync('pack-data.json')) {
    try { marketData = JSON.parse(fs.readFileSync('pack-data.json', 'utf8')); } catch (e) {}
  }

  const packStyle = `
  <style>
    .sim-wrap { max-width: 1180px; margin: 0 auto; }
    .sim-hero { background: linear-gradient(135deg, #161b29 0%, #20273b 100%); border: 1px solid var(--card-border); border-radius: 16px; padding: 24px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
    .sim-hero h1 { font-size: 1.5rem; font-weight: 900; color: #fff; margin-bottom: 6px; }
    .sim-wallet { display: flex; gap: 14px; flex-wrap: wrap; background: #10141d; border: 1px solid #2d374e; border-radius: 12px; padding: 12px 16px; }
    .sim-w-item { display: flex; flex-direction: column; min-width: 110px; }
    .sim-w-label { font-size: 0.72rem; color: var(--text-muted); font-weight: 700; }
    .sim-w-val { font-size: 1.05rem; font-weight: 900; color: var(--accent-gold); }
    .sim-w-val.green { color: var(--accent-color); }
    .sim-tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 18px; }
    .sim-tab-btn { background: #181d28; border: 1px solid #2e374b; color: #cbd5e1; padding: 11px 18px; border-radius: 10px; font-size: 0.9rem; font-weight: 800; cursor: pointer; }
    .sim-tab-btn.active { background: var(--accent-color); color: #0b0d11; border-color: var(--accent-color); }
    .sim-panel { background: #161a23; border: 1px solid var(--card-border); border-radius: 14px; padding: 20px; margin-bottom: 18px; }
    .sim-panel h2 { font-size: 1.06rem; font-weight: 800; color: var(--accent-color); margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
    .sim-box-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 12px; }
    .sim-box-card { background: #10141d; border: 1px solid #2a3348; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; }
    .sim-box-tag { display: inline-block; padding: 3px 8px; border-radius: 5px; font-size: 0.72rem; font-weight: 800; background: rgba(139,92,246,0.2); color: #c084fc; align-self: flex-start; }
    .sim-box-title { font-size: 0.96rem; font-weight: 900; color: #fff; }
    .sim-box-desc { font-size: 0.78rem; color: var(--text-muted); line-height: 1.45; }
    .sim-open-btn { background: var(--accent-color); color: #0b0d11; border: none; padding: 10px 12px; border-radius: 8px; font-size: 0.85rem; font-weight: 900; cursor: pointer; width: 100%; }
    .sim-open-btn.gold { background: var(--accent-gold); }
    .sim-result-stage { background: #0e1118; border: 1px solid #2e384f; border-radius: 14px; padding: 20px; margin-bottom: 18px; text-align: center; }
    .player-reveal-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; margin-top: 12px; }
    .player-card-box { background: linear-gradient(145deg, #1a2030 0%, #121622 100%); border: 2px solid var(--accent-gold); border-radius: 14px; padding: 18px; text-align: center; }
    .player-card-box.top-tier { border-color: var(--accent-purple); box-shadow: 0 0 20px rgba(139,92,246,0.3); }
    .p-season-badge { display: inline-block; background: var(--accent-gold); color: #0b0d11; font-weight: 900; font-size: 0.78rem; padding: 3px 10px; border-radius: 6px; margin-bottom: 8px; }
    .p-name-big { font-size: 1.35rem; font-weight: 900; color: #fff; margin-bottom: 4px; }
    .p-grade-pill { display: inline-block; background: #262e42; color: var(--accent-color); font-weight: 900; padding: 2px 9px; border-radius: 5px; font-size: 0.82rem; margin-bottom: 8px; }
    .p-bp-val { font-size: 1.05rem; font-weight: 900; color: var(--accent-gold); }
    .p-prob-sub { font-size: 0.74rem; color: var(--text-muted); margin-top: 4px; }
    .sim-log-box { background: #0e1118; border: 1px solid #242b3b; border-radius: 10px; padding: 14px; max-height: 240px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; font-size: 0.84rem; }
    .sim-log-item { padding: 7px 10px; border-radius: 6px; background: #151923; border-left: 3px solid var(--accent-color); color: #e2e8f0; }
  </style>`;

  let pageHeader = headerHtml
    .replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="https://wiseplay.co.kr/pack/">')
    .replace(/<title>[\s\S]*?<\/title>/, '<title>FC 온라인 스페셜 상점 시뮬레이터 (실측 기준가 반영) | WISEPLAY</title>')
    .replace('id="controlsBar"', 'id="controlsBar" style="display:none;"')
    .replace('class="tab-btn active" id="tabNavTactics"', 'class="tab-btn" id="tabNavTactics"')
    .replace('class="tab-btn tool-pack" id="tabNavPack"', 'class="tab-btn tool-pack active" id="tabNavPack"')
    .replace('</head>', packStyle + '\n</head>');

  const mainHtml = `
  <main class="sim-wrap">
    <section class="sim-hero">
      <div>
        <h1>🎁 FC 온라인 스페셜 상점 시뮬레이터</h1>
        <p style="font-size:0.88rem;color:var(--text-muted);">각 상자 조건(포함 클래스·강화·오버롤)에 맞춰 넥슨 데이터센터 기준가 TOP 25 및 공식 확률표를 적용했습니다.</p>
        <div style="font-size:0.76rem;color:var(--accent-blue);margin-top:6px;">🕒 데이터센터 기준가 동기화: ${marketData.updatedAt || '매일 새벽 01:05 KST 자동 갱신'}</div>
      </div>
      <div class="sim-wallet">
        <div class="sim-w-item"><span class="sim-w-label">누적 소모 재화</span><span class="sim-w-val" id="walletSpent">0 FC</span></div>
        <div class="sim-w-item"><span class="sim-w-label">누적 획득 기준가</span><span class="sim-w-val green" id="walletBp">0 BP</span></div>
        <div class="sim-w-item" style="justify-content:center;"><button type="button" class="sim-open-btn" style="background:#252c3d;color:#fff;padding:8px 12px;" onclick="resetAllSim()">🔄 초기화</button></div>
      </div>
    </section>

    <div class="sim-tabs">
      <button type="button" class="sim-tab-btn active" id="simTabBtn1" onclick="switchSimTab(1)">🔑 Derby 열쇠 교환소 상자</button>
      <button type="button" class="sim-tab-btn" id="simTabBtn2" onclick="switchSimTab(2)">🦌 루돌프 프리미엄 코인 상자</button>
      <button type="button" class="sim-tab-btn" id="simTabBtn3" onclick="switchSimTab(3)">📦 고가 패키지 (9,900~14,900 FC)</button>
    </div>

    <div class="sim-result-stage" id="revealStage">
      <div style="color:var(--text-muted);font-size:0.9rem;">아래에서 원하는 상자를 클릭하면 해당 상자 전용 선수 풀에서 실제 기준가·강화 등급이 즉시 추첨됩니다.</div>
    </div>

    <div id="simTab1">
      <section class="sim-panel">
        <h2><span>🔑 DERBY 열쇠 교환소 핵심 상자 바로 개봉</span></h2>
        <div class="sim-box-grid">
          <div class="sim-box-card">
            <div><span class="sim-box-tag">열쇠 800개 · 더블 드로우</span><div class="sim-box-title" style="margin-top:6px;">[1등급] ICON TM, DR 포함 Top Price 25 (11강, 120+)</div><div class="sim-box-desc" style="margin-top:4px;">2명의 11강 선수가 추첨되며 기준가가 더 높은 선수를 직접 선택합니다.</div></div>
            <button type="button" class="sim-open-btn gold" onclick="openDoubleDraw('열쇠 800개 프리미엄 더블 드로우', 800, '열쇠', 'pool800')">🎲 상자 개봉 (선수 2명 추첨)</button>
          </div>
          <div class="sim-box-card">
            <div><span class="sim-box-tag">열쇠 360개 · 세컨드 찬스</span><div class="sim-box-title" style="margin-top:6px;">[선수팩 70%] 프리미엄 세컨드 찬스 드로우</div><div class="sim-box-desc" style="margin-top:4px;">70% 확률로 11강 선수팩 즉시 개봉, 30% 확률로 BP 카드 배출</div></div>
            <button type="button" class="sim-open-btn" onclick="openChanceBox('열쇠 360개 프리미엄 세컨드 찬스', 360, '열쇠', 0.70, 'poolGold')">🔓 상자 바로 개봉</button>
          </div>
          <div class="sim-box-card">
            <div><span class="sim-box-tag">열쇠 120개 · 더블 드로우</span><div class="sim-box-title" style="margin-top:6px;">DR·26KB·26UP 10강 Top Price 25 더블 드로우</div><div class="sim-box-desc" style="margin-top:4px;">10강 대상 선수 2명 추첨 후 원하는 선수를 선택합니다.</div></div>
            <button type="button" class="sim-open-btn" onclick="openDoubleDraw('열쇠 120개 더블 드로우 상자', 120, '열쇠', 'pool120')">🎲 상자 개봉 (선수 2명 추첨)</button>
          </div>
        </div>
      </section>
    </div>

    <div id="simTab2" style="display:none;">
      <section class="sim-panel">
        <h2><span>🦌 루돌프 프리미엄 코인 교환 상자 바로 개봉</span></h2>
        <div class="sim-box-grid">
          <div class="sim-box-card">
            <div><span class="sim-box-tag">프리미엄 코인 160개</span><div class="sim-box-title" style="margin-top:6px;">황금 리본 상자 (11강 확정)</div><div class="sim-box-desc" style="margin-top:4px;">DR·26KB·26UP·SPT 11강 최상위 선수팩 즉시 개봉</div></div>
            <button type="button" class="sim-open-btn gold" onclick="openDirectPlayerBox('황금 리본 상자', 160, '코인', 'poolGold')">🔓 상자 바로 개봉</button>
          </div>
          <div class="sim-box-card">
            <div><span class="sim-box-tag">프리미엄 코인 75개</span><div class="sim-box-title" style="margin-top:6px;">은빛 리본 상자 (10강 확정)</div><div class="sim-box-desc" style="margin-top:4px;">DR·26KB·26UP·UC·SPT 10강 선수팩 즉시 개봉</div></div>
            <button type="button" class="sim-open-btn" onclick="openDirectPlayerBox('은빛 리본 상자', 75, '코인', 'pool120')">🔓 상자 바로 개봉</button>
          </div>
          <div class="sim-box-card">
            <div><span class="sim-box-tag">프리미엄 코인 40개</span><div class="sim-box-title" style="margin-top:6px;">[선수팩 80%] 루돌프 상자</div><div class="sim-box-desc" style="margin-top:4px;">80% 확률로 10강 선수팩 개봉, 20% 확률로 행운의 BP 카드</div></div>
            <button type="button" class="sim-open-btn" onclick="openChanceBox('[선수팩 80%] 루돌프 상자', 40, '코인', 0.80, 'pool120')">🔓 상자 바로 개봉</button>
          </div>
          <div class="sim-box-card">
            <div><span class="sim-box-tag">프리미엄 코인 20개</span><div class="sim-box-title" style="margin-top:6px;">[11강 or BP] 반반 상자</div><div class="sim-box-desc" style="margin-top:4px;">50% 확률로 11강 선수팩, 50% 확률로 BP 카드 지급</div></div>
            <button type="button" class="sim-open-btn" onclick="openChanceBox('[11강 or BP] 반반 상자', 20, '코인', 0.50, 'poolGold')">🔓 상자 바로 개봉</button>
          </div>
        </div>
      </section>
    </div>

    <div id="simTab3" style="display:none;">
      <section class="sim-panel">
        <h2><span>📦 고가 이벤트 패키지 (9,900 ~ 14,900 FC)</span></h2>
        <div class="sim-box-grid">
          <div class="sim-box-card">
            <div><span class="sim-box-tag">14,900 FC · 11강 확정</span><div class="sim-box-title" style="margin-top:6px;">[확정 에디션] DR, 26KB, 26UP 11강 확정 패키지</div><div class="sim-box-desc" style="margin-top:4px;">대상 클래스 11강 선수가 100% 즉시 등장합니다.</div></div>
            <button type="button" class="sim-open-btn gold" onclick="openDirectPlayerBox('11강 확정 패키지', 14900, 'FC', 'poolGold')">🔓 패키지 개봉</button>
          </div>
          <div class="sim-box-card">
            <div><span class="sim-box-tag">9,900 FC · 5개묶음</span><div class="sim-box-title" style="margin-top:6px;">[5개묶음] 눈꽃 설탕 단지</div><div class="sim-box-desc" style="margin-top:4px;">65% 확률로 11강 선수팩, 35% 확률로 BP 보상</div></div>
            <button type="button" class="sim-open-btn" onclick="openChanceBox('눈꽃 설탕 단지 5개묶음', 9900, 'FC', 0.65, 'poolGold')">🔓 패키지 개봉</button>
          </div>
          <div class="sim-box-card">
            <div><span class="sim-box-tag">9,900 FC · 11강 20%</span><div class="sim-box-title" style="margin-top:6px;">[11강 20%] 11강팩 or BP 상자 패키지</div><div class="sim-box-desc" style="margin-top:4px;">20% 확률로 11강 선수팩 즉시 개봉, 80% 확률로 BP 카드</div></div>
            <button type="button" class="sim-open-btn" onclick="openChanceBox('11강팩 or BP 상자 패키지', 9900, 'FC', 0.20, 'poolGold')">🔓 패키지 개봉</button>
          </div>
        </div>
      </section>
    </div>

    <section class="sim-panel">
      <h2><span>📜 최근 개봉 및 획득 선수 기록</span></h2>
      <div class="sim-log-box" id="simLogBox"><div class="sim-log-item">상자를 클릭해 실제 데이터센터 기준가 기반 선수 개봉 결과를 확인하세요!</div></div>
    </section>
  </main>`;

  const packScript = `
  <script>
    const POOLS = ${JSON.stringify(marketData.pools || { pool800: [], poolGold: [], pool120: [] })};
    const TOP25_PROBS = [
      0.00000869, 1.73761931, 2.60642897, 3.47523862, 3.47523862,
      3.47523862, 4.34404828, 4.34404828, 4.34404828, 5.21285793,
      5.21285793, 6.08166759, 6.08166759, 6.08166759, 6.08166759,
      6.08166759, 5.47350083, 5.56038179, 4.86533407, 4.17028634,
      3.47523862, 3.12771476, 2.34578607, 1.56385738, 0.78192869
    ];

    let totalBp = 0;
    const spentMap = { FC: 0, 열쇠: 0, 코인: 0 };
    let pendingDoubleChoices = null;

    function handleBrandClick(e) { e.preventDefault(); window.location.href = '/'; }
    function switchTab(tab) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function changeSort(tab, mode) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function setLang(lang) { try { localStorage.setItem('wiseplay_lang', lang); } catch(e) {} }

    function formatBp(num) {
      if (!num || num <= 0) return '0 BP';
      const jo = Math.floor(num / 1000000000000), eok = Math.floor((num % 1000000000000) / 100000000);
      const p = []; if (jo > 0) p.push(jo.toLocaleString() + '조'); if (eok > 0) p.push(eok.toLocaleString() + '억');
      return (p.length ? p.join(' ') : num.toLocaleString()) + ' BP';
    }

    function updateWallet() {
      const parts = [];
      if (spentMap.FC > 0) parts.push(spentMap.FC.toLocaleString() + ' FC');
      if (spentMap['열쇠'] > 0) parts.push('열쇠 ' + spentMap['열쇠'].toLocaleString() + '개');
      if (spentMap['코인'] > 0) parts.push('코인 ' + spentMap['코인'].toLocaleString() + '개');
      document.getElementById('walletSpent').innerText = parts.length ? parts.join(' / ') : '0 FC';
      document.getElementById('walletBp').innerText = formatBp(totalBp);
    }

    function addLog(msg) {
      const box = document.getElementById('simLogBox');
      const div = document.createElement('div');
      div.className = 'sim-log-item';
      div.innerText = msg;
      box.prepend(div);
      while (box.children.length > 40) box.removeChild(box.lastChild);
    }

    function switchSimTab(n) {
      [1,2,3].forEach(i => {
        document.getElementById('simTab' + i).style.display = i === n ? 'block' : 'none';
        document.getElementById('simTabBtn' + i).classList.toggle('active', i === n);
      });
    }

    function rollWeightedPlayer(poolKey) {
      const list = (POOLS[poolKey] && POOLS[poolKey].length) ? POOLS[poolKey] : (POOLS.pool800 || []);
      if (!list.length) return { rank: 1, season: 'DATA', name: '시세 동기화 대기 중', grade: 11, bp: 0, prob: 0 };
      const r = Math.random() * 100;
      let acc = 0, pickedIdx = list.length - 1;
      for (let i = 0; i < Math.min(list.length, TOP25_PROBS.length); i++) {
        acc += TOP25_PROBS[i];
        if (r <= acc) { pickedIdx = i; break; }
      }
      const base = list[pickedIdx] || list[0];
      return {
        rank: base.rank,
        season: base.season,
        name: base.name,
        grade: base.grade,
        bp: base.bp,
        prob: TOP25_PROBS[pickedIdx] || 1.0
      };
    }

    function renderPlayerCard(p, selectableIdx) {
      const isTop = p.rank <= 6;
      const btn = typeof selectableIdx === 'number'
        ? '<button type="button" class="sim-open-btn gold" style="margin-top:10px;" onclick="pickDoublePlayer(' + selectableIdx + ')">✅ 이 선수 선택하기</button>'
        : '';
      return '<div class="player-card-box ' + (isTop ? 'top-tier' : '') + '">' +
        '<div class="p-season-badge">' + p.season + ' · 기준가 TOP ' + p.rank + '</div>' +
        '<div class="p-name-big">' + p.name + '</div>' +
        '<div class="p-grade-pill">' + p.grade + '강</div>' +
        '<div class="p-bp-val">기준가 ' + formatBp(p.bp) + '</div>' +
        '<div class="p-prob-sub">해당 순위 배출 확률: ' + p.prob.toFixed(4) + '%</div>' + btn +
      '</div>';
    }

    function openDirectPlayerBox(boxName, cost, unit, poolKey) {
      spentMap[unit] = (spentMap[unit] || 0) + cost;
      const p = rollWeightedPlayer(poolKey);
      totalBp += p.bp;
      document.getElementById('revealStage').innerHTML =
        '<div style="font-size:0.88rem;color:var(--accent-color);font-weight:800;">🎉 [' + boxName + '] 개봉 결과</div>' +
        '<div class="player-reveal-grid">' + renderPlayerCard(p) + '</div>';
      addLog('🎁 [' + boxName + '] → [' + p.season + '] ' + p.name + ' (' + p.grade + '강 · TOP ' + p.rank + ') · ' + formatBp(p.bp));
      updateWallet();
    }

    function openChanceBox(boxName, cost, unit, winRate, poolKey) {
      spentMap[unit] = (spentMap[unit] || 0) + cost;
      if (Math.random() < winRate) {
        const p = rollWeightedPlayer(poolKey);
        totalBp += p.bp;
        document.getElementById('revealStage').innerHTML =
          '<div style="font-size:0.88rem;color:var(--accent-color);font-weight:800;">🔥 [' + boxName + '] 선수팩 당첨!</div>' +
          '<div class="player-reveal-grid">' + renderPlayerCard(p) + '</div>';
        addLog('🔥 [' + boxName + '] 성공 → [' + p.season + '] ' + p.name + ' (' + p.grade + '강) · ' + formatBp(p.bp));
      } else {
        const bpReward = 100000000000 + Math.floor(Math.random() * 20) * 10000000000;
        totalBp += bpReward;
        document.getElementById('revealStage').innerHTML =
          '<div style="font-size:0.88rem;color:#94a3b8;font-weight:800;">💰 [' + boxName + '] BP 카드 당첨</div>' +
          '<div style="font-size:1.5rem;font-weight:900;color:var(--accent-gold);margin-top:8px;">+' + formatBp(bpReward) + '</div>';
        addLog('💰 [' + boxName + '] → 행운의 BP 카드 +' + formatBp(bpReward));
      }
      updateWallet();
    }

    function openDoubleDraw(boxName, cost, unit, poolKey) {
      spentMap[unit] = (spentMap[unit] || 0) + cost;
      const p1 = rollWeightedPlayer(poolKey);
      const p2 = rollWeightedPlayer(poolKey);
      pendingDoubleChoices = { boxName, list: [p1, p2] };
      document.getElementById('revealStage').innerHTML =
        '<div style="font-size:0.92rem;color:var(--accent-gold);font-weight:900;">🎲 [' + boxName + '] 2명 추첨 완료! 원하는 선수 1명을 선택하세요</div>' +
        '<div class="player-reveal-grid">' + renderPlayerCard(p1, 0) + renderPlayerCard(p2, 1) + '</div>';
      updateWallet();
    }

    function pickDoublePlayer(idx) {
      if (!pendingDoubleChoices) return;
      const chosen = pendingDoubleChoices.list[idx];
      const boxName = pendingDoubleChoices.boxName;
      pendingDoubleChoices = null;
      totalBp += chosen.bp;
      document.getElementById('revealStage').innerHTML =
        '<div style="font-size:0.88rem;color:var(--accent-color);font-weight:800;">✅ [' + boxName + '] 최종 선택 완료</div>' +
        '<div class="player-reveal-grid">' + renderPlayerCard(chosen) + '</div>';
      addLog('🎲 [' + boxName + '] 선택 → [' + chosen.season + '] ' + chosen.name + ' (' + chosen.grade + '강 · TOP ' + chosen.rank + ') · ' + formatBp(chosen.bp));
      updateWallet();
    }

    function resetAllSim() {
      totalBp = 0; spentMap.FC = 0; spentMap['열쇠'] = 0; spentMap['코인'] = 0; pendingDoubleChoices = null;
      document.getElementById('revealStage').innerHTML = '<div style="color:var(--text-muted);font-size:0.9rem;">초기화되었습니다. 상자를 선택해 개봉해 보세요!</div>';
      document.getElementById('simLogBox').innerHTML = '<div class="sim-log-item">초기화되었습니다.</div>';
      updateWallet();
    }

    window.addEventListener('DOMContentLoaded', updateWallet);
  </script>
</body></html>`;

  fs.writeFileSync(path.join(dir, 'index.html'), pageHeader + '\n' + mainHtml + '\n' + footerHtml + '\n' + packScript, 'utf8');
}

module.exports = { buildMetaRedirect, buildTaxCalcPage, buildPackSimPage };
