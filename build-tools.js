const fs = require('fs');
const path = require('path');

// 1. 기존 /meta 접속 시 메인 전술 DB로 자동 이동
function buildMetaRedirect() {
  const dir = path.join('meta');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="refresh" content="0; url=/#tactics">
  <title>WISEPLAY</title>
</head>
<body style="background:#0f1115;color:#fff;font-family:sans-serif;text-align:center;padding:60px;">
  <p>전술 DB로 이동 중입니다... <a href="/#tactics" style="color:#00ff88;">바로 이동</a></p>
</body>
</html>`;
  fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
}

// 2. FC 온라인 이적시장 수수료 계산기 (/calc/)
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
    .clc-input:focus { border-color: var(--accent-color); }
    .clc-unit-tag { position: absolute; right: 16px; top: 50%; transform: translateY(-50%); color: var(--accent-gold); font-weight: 900; font-size: 0.95rem; }
    .clc-kr-readout { font-size: 0.84rem; color: var(--accent-color); font-weight: 800; margin-top: 6px; min-height: 20px; }
    .clc-quick-btns { display: flex; gap: 6px; flex-wrap: wrap; }
    .clc-qbtn { background: #1e2433; border: 1px solid #313b52; color: #e2e8f0; padding: 6px 11px; border-radius: 7px; font-size: 0.78rem; font-weight: 700; cursor: pointer; }
    .clc-qbtn:hover { border-color: var(--accent-color); color: var(--accent-color); }
    .clc-toggle-card { display: flex; justify-content: space-between; align-items: center; background: #10141d; border: 1px solid #283044; border-radius: 10px; padding: 13px 16px; cursor: pointer; }
    .clc-toggle-card.active { border-color: var(--accent-color); background: rgba(0,255,136,0.06); }
    .clc-toggle-title { font-size: 0.92rem; font-weight: 800; color: #fff; }
    .clc-toggle-sub { font-size: 0.76rem; color: var(--text-muted); }
    .clc-check { width: 20px; height: 20px; accent-color: var(--accent-color); cursor: pointer; }
    .clc-coupon-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
    .clc-cp-btn { background: #10141d; border: 1px solid #2b3347; color: #cbd5e1; padding: 9px 4px; border-radius: 8px; font-size: 0.8rem; font-weight: 800; cursor: pointer; text-align: center; }
    .clc-cp-btn.active { background: var(--accent-gold); color: #0b0d11; border-color: var(--accent-gold); }
    .clc-result-hero { background: linear-gradient(135deg, rgba(0,255,136,0.12) 0%, rgba(255,187,0,0.1) 100%); border: 1px solid rgba(0,255,136,0.45); border-radius: 14px; padding: 22px; text-align: center; }
    .clc-res-label { font-size: 0.86rem; font-weight: 800; color: #cbd5e1; margin-bottom: 6px; }
    .clc-res-main { font-size: 2rem; font-weight: 900; color: var(--accent-gold); word-break: break-all; }
    .clc-res-kr { font-size: 0.95rem; font-weight: 800; color: var(--accent-color); margin-top: 4px; }
    .clc-breakdown { display: flex; flex-direction: column; gap: 10px; }
    .clc-row { display: flex; justify-content: space-between; align-items: center; background: #10141d; border: 1px solid #242c3d; border-radius: 9px; padding: 12px 14px; font-size: 0.88rem; }
    .clc-row span:first-child { color: var(--text-muted); font-weight: 700; }
    .clc-row span:last-child { color: #fff; font-weight: 800; }
    .clc-row.saved { border-color: rgba(0,255,136,0.35); }
    .clc-row.saved span:last-child { color: var(--accent-color); }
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
          <div class="clc-input-wrap">
            <input type="text" id="salePriceInput" class="clc-input" value="100,000,000,000" oninput="onPriceInput()">
            <span class="clc-unit-tag">BP</span>
          </div>
          <div class="clc-kr-readout" id="krPriceReadout">1,000억 BP</div>
        </div>
        <div class="clc-quick-btns">
          <button type="button" class="clc-qbtn" onclick="addPrice(1000000000)">+10억</button>
          <button type="button" class="clc-qbtn" onclick="addPrice(10000000000)">+100억</button>
          <button type="button" class="clc-qbtn" onclick="addPrice(100000000000)">+1,000억</button>
          <button type="button" class="clc-qbtn" onclick="addPrice(1000000000000)">+1조</button>
          <button type="button" class="clc-qbtn" style="color:var(--accent-red);" onclick="setPrice(0)">초기화</button>
        </div>
        <label class="clc-toggle-card active" id="cardTopClass">
          <div><div class="clc-toggle-title">👑 탑클래스 적용 (수수료 20% 할인)</div><div class="clc-toggle-sub">기본 수수료의 20% 감면</div></div>
          <input type="checkbox" id="chkTopClass" class="clc-check" checked onchange="calcTax()">
        </label>
        <label class="clc-toggle-card active" id="cardPcBang">
          <div><div class="clc-toggle-title">🖥️ PC방 혜택 적용 (수수료 30% 할인)</div><div class="clc-toggle-sub">PC방 접속 시 수수료 30% 추가 감면</div></div>
          <input type="checkbox" id="chkPcBang" class="clc-check" checked onchange="calcTax()">
        </label>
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
          <div class="clc-res-label">최종 실수령 금액 (Net Payout)</div>
          <div class="clc-res-main" id="netPayoutVal">92,000,000,000 BP</div>
          <div class="clc-res-kr" id="netPayoutKr">920억 BP</div>
        </div>
        <div class="clc-breakdown">
          <div class="clc-row"><span>기본 수수료 (40%)</span><span id="baseFeeVal">40,000,000,000 BP</span></div>
          <div class="clc-row"><span>총 수수료 할인율</span><span id="totalDiscRateVal" style="color:var(--accent-gold);">80% 할인 (실수수료율 8.0%)</span></div>
          <div class="clc-row"><span>최종 공제 수수료</span><span id="finalFeeVal" style="color:var(--accent-red);">-8,000,000,000 BP</span></div>
          <div class="clc-row saved"><span>💚 아낀 수수료 (혜택 이득)</span><span id="savedFeeVal">+32,000,000,000 BP</span></div>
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
      const jo = Math.floor(num / 1000000000000);
      const eok = Math.floor((num % 1000000000000) / 100000000);
      const man = Math.floor((num % 100000000) / 10000);
      const p = [];
      if (jo > 0) p.push(jo.toLocaleString() + '조');
      if (eok > 0) p.push(eok.toLocaleString() + '억');
      if (man > 0 && jo === 0) p.push(man.toLocaleString() + '만');
      return (p.length ? p.join(' ') : num.toLocaleString()) + ' BP';
    }
    function getRawPrice() { return Number(document.getElementById('salePriceInput').value.replace(/[^0-9]/g, '')) || 0; }
    function setPrice(num) { document.getElementById('salePriceInput').value = num > 0 ? num.toLocaleString() : ''; calcTax(); }
    function addPrice(delta) { setPrice(getRawPrice() + delta); }
    function onPriceInput() { const r = getRawPrice(); document.getElementById('salePriceInput').value = r > 0 ? r.toLocaleString() : ''; calcTax(); }
    function selectCoupon(rate) {
      couponRate = rate;
      document.querySelectorAll('.clc-cp-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.rate) === rate));
      calcTax();
    }
    function calcTax() {
      const price = getRawPrice();
      document.getElementById('krPriceReadout').innerText = formatKoreanUnit(price);
      const hasTop = document.getElementById('chkTopClass').checked;
      const hasPc = document.getElementById('chkPcBang').checked;
      document.getElementById('cardTopClass').classList.toggle('active', hasTop);
      document.getElementById('cardPcBang').classList.toggle('active', hasPc);
      const disc = Math.min(100, (hasTop ? 20 : 0) + (hasPc ? 30 : 0) + couponRate);
      const baseFee = Math.floor(price * 0.4);
      const finalFee = Math.floor(baseFee * (1 - disc / 100));
      const saved = baseFee - finalFee;
      const net = price - finalFee;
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

// 3. 스페셜 상점 시뮬레이터 (/pack/)
function buildPackSimPage(headerHtml, footerHtml) {
  const dir = path.join('pack');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const packStyle = `
  <style>
    .sim-wrap { max-width: 1180px; margin: 0 auto; }
    .sim-hero { background: linear-gradient(135deg, #161b29 0%, #20273b 100%); border: 1px solid var(--card-border); border-radius: 16px; padding: 24px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
    .sim-hero h1 { font-size: 1.5rem; font-weight: 900; color: #fff; margin-bottom: 6px; }
    .sim-hero p { font-size: 0.88rem; color: var(--text-muted); }
    .sim-wallet { display: flex; gap: 12px; flex-wrap: wrap; background: #10141d; border: 1px solid #2d374e; border-radius: 12px; padding: 12px 16px; }
    .sim-w-item { display: flex; flex-direction: column; min-width: 90px; }
    .sim-w-label { font-size: 0.72rem; color: var(--text-muted); font-weight: 700; }
    .sim-w-val { font-size: 1.05rem; font-weight: 900; color: var(--accent-gold); }
    .sim-w-val.green { color: var(--accent-color); }
    .sim-w-val.blue { color: var(--accent-blue); }
    .sim-tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 18px; }
    .sim-tab-btn { background: #181d28; border: 1px solid #2e374b; color: #cbd5e1; padding: 11px 18px; border-radius: 10px; font-size: 0.9rem; font-weight: 800; cursor: pointer; }
    .sim-tab-btn.active { background: var(--accent-color); color: #0b0d11; border-color: var(--accent-color); }
    .sim-panel { background: #161a23; border: 1px solid var(--card-border); border-radius: 14px; padding: 20px; margin-bottom: 18px; }
    .sim-panel h2 { font-size: 1.06rem; font-weight: 800; color: var(--accent-color); margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
    .sim-buy-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 16px; }
    .sim-buy-card { background: #10141d; border: 1px solid #293246; border-radius: 12px; padding: 14px; display: flex; flex-direction: column; gap: 6px; }
    .sim-buy-title { font-size: 0.9rem; font-weight: 800; color: #fff; }
    .sim-buy-sub { font-size: 0.76rem; color: var(--accent-blue); font-weight: 700; }
    .sim-buy-btn { margin-top: 6px; background: #222a3b; border: 1px solid #3a4661; color: var(--accent-gold); padding: 9px 12px; border-radius: 8px; font-size: 0.84rem; font-weight: 900; cursor: pointer; }
    .sim-buy-btn:hover { background: var(--accent-gold); color: #0b0d11; border-color: var(--accent-gold); }
    .sim-boost-bar { background: #10141d; border: 1px solid #2a3348; border-radius: 12px; padding: 14px 16px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
    .sim-gauge-dots { display: flex; gap: 6px; }
    .sim-gdot { width: 26px; height: 10px; border-radius: 4px; background: #232a3a; }
    .sim-gdot.on { background: var(--accent-color); box-shadow: 0 0 8px rgba(0,255,136,0.5); }
    .sim-action-row { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
    .sim-act-btn { background: var(--accent-color); color: #0b0d11; border: none; padding: 10px 16px; border-radius: 9px; font-size: 0.86rem; font-weight: 900; cursor: pointer; }
    .sim-act-btn.sec { background: #222938; color: #fff; border: 1px solid #39445e; }
    .sim-act-btn.gold { background: var(--accent-gold); color: #0b0d11; }
    .sim-ex-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; }
    .sim-ex-card { background: #10141d; border: 1px solid #293246; border-radius: 10px; padding: 12px; display: flex; flex-direction: column; justify-content: space-between; gap: 8px; }
    .rudolph-board { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; margin-top: 12px; }
    .r-cell { aspect-ratio: 1/1; background: #10141d; border: 1px solid #2a3347; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 0.72rem; font-weight: 900; color: #94a3b8; cursor: pointer; }
    .r-cell.opened.grade-SSS { background: rgba(139,92,246,0.3); border-color: var(--accent-purple); color: #fff; }
    .r-cell.opened.grade-SS { background: rgba(255,187,0,0.25); border-color: var(--accent-gold); color: var(--accent-gold); }
    .r-cell.opened.grade-S { background: rgba(0,255,136,0.2); border-color: var(--accent-color); color: var(--accent-color); }
    .r-cell.opened.grade-A { background: rgba(0,180,216,0.18); border-color: var(--accent-blue); color: var(--accent-blue); }
    .r-cell.opened.grade-B { background: #171b24; border-color: #252b38; color: #64748b; }
    .sim-log-box { background: #0e1118; border: 1px solid #242b3b; border-radius: 10px; padding: 14px; max-height: 260px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; font-size: 0.84rem; }
    .sim-log-item { padding: 6px 10px; border-radius: 6px; background: #151923; border-left: 3px solid var(--accent-color); color: #e2e8f0; }
    .sim-log-item.jackpot { border-left-color: var(--accent-purple); background: rgba(139,92,246,0.18); color: #fff; font-weight: 800; }
    @media (max-width: 820px) { .sim-buy-row { grid-template-columns: 1fr; } }
  </style>`;

  let pageHeader = headerHtml
    .replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="https://wiseplay.co.kr/pack/">')
    .replace(/<title>[\s\S]*?<\/title>/, '<title>FC 온라인 스페셜 상점 시뮬레이터 | WISEPLAY</title>')
    .replace('id="controlsBar"', 'id="controlsBar" style="display:none;"')
    .replace('class="tab-btn active" id="tabNavTactics"', 'class="tab-btn" id="tabNavTactics"')
    .replace('class="tab-btn tool-pack" id="tabNavPack"', 'class="tab-btn tool-pack active" id="tabNavPack"')
    .replace('</head>', packStyle + '\n</head>');

  const mainHtml = `
  <main class="sim-wrap">
    <section class="sim-hero">
      <div>
        <h1>🎁 FC 온라인 스페셜 상점 시뮬레이터</h1>
        <p>Derby 프리미엄 열쇠 상점, 루돌프의 비밀 상점(49칸 비복원), 고가 이벤트 패키지를 무료로 체험해 보세요.</p>
      </div>
      <div class="sim-wallet">
        <div class="sim-w-item"><span class="sim-w-label">누적 사용 FC</span><span class="sim-w-val" id="walletFc">0 FC</span></div>
        <div class="sim-w-item"><span class="sim-w-label">보유 열쇠</span><span class="sim-w-val green" id="walletKeys">0개</span></div>
        <div class="sim-w-item"><span class="sim-w-label">보유 쏠쏠코인</span><span class="sim-w-val blue" id="walletCoins">0개</span></div>
        <div class="sim-w-item" style="justify-content:center;"><button type="button" class="sim-act-btn sec" style="padding:7px 12px;font-size:0.78rem;" onclick="resetAllSim()">🔄 초기화</button></div>
      </div>
    </section>

    <div class="sim-tabs">
      <button type="button" class="sim-tab-btn active" id="simTabBtn1" onclick="switchSimTab(1)">🔑 Derby 프리미엄 열쇠 상점</button>
      <button type="button" class="sim-tab-btn" id="simTabBtn2" onclick="switchSimTab(2)">🦌 루돌프의 비밀 상점 (49칸)</button>
      <button type="button" class="sim-tab-btn" id="simTabBtn3" onclick="switchSimTab(3)">📦 고가 패키지 (9,900~14,900 FC)</button>
    </div>

    <div id="simTab1">
      <section class="sim-panel">
        <h2><span>1️⃣ DERBY 프리미엄 열쇠 상자</span><span style="font-size:0.84rem;color:var(--accent-gold);">보유 상자: <b id="derbyBoxCount">0</b>개</span></h2>
        <div class="sim-buy-row">
          <div class="sim-buy-card"><span class="sim-buy-title">열쇠 상자 1개 (특별할인 2회)</span><span class="sim-buy-sub">+쏠쏠코인 4개 (정가 1,750 FC)</span><button type="button" class="sim-buy-btn" onclick="buyDerbyBox(1)">1,590 FC 구매</button></div>
          <div class="sim-buy-card"><span class="sim-buy-title">열쇠 상자 X 4</span><span class="sim-buy-sub">+쏠쏠코인 14개</span><button type="button" class="sim-buy-btn" onclick="buyDerbyBox(4)">7,000 FC 구매</button></div>
          <div class="sim-buy-card"><span class="sim-buy-title">열쇠 상자 X 9 (상시할인)</span><span class="sim-buy-sub">+쏠쏠코인 30개</span><button type="button" class="sim-buy-btn" onclick="buyDerbyBox(9)">14,900 FC 구매</button></div>
        </div>
        <div class="sim-boost-bar">
          <div><div style="font-size:0.82rem;font-weight:800;color:#fff;margin-bottom:6px;">⚡ 스페셜 부스트 게이지 (5칸 만충 시 X2~X5 배율)</div><div class="sim-gauge-dots" id="boostGaugeDots"></div></div>
          <div id="boostStatusBadge" style="font-size:0.82rem;font-weight:900;color:#94a3b8;">일반 오픈 대기 (1배)</div>
        </div>
        <div class="sim-action-row">
          <button type="button" class="sim-act-btn" onclick="openDerbyBoxes(1)">🔓 1개 열기</button>
          <button type="button" class="sim-act-btn gold" onclick="openDerbyBoxes(10)">🔥 10개 열기 (부족 시 자동 충전)</button>
          <button type="button" class="sim-act-btn sec" onclick="openUntilBoost()">⚡ 부스트 발동까지 열기</button>
        </div>
      </section>
      <section class="sim-panel">
        <h2><span>2️⃣ 열쇠 교환소 (더블 드로우 &amp; 열쇠 복사기)</span></h2>
        <div class="sim-ex-grid">
          <div class="sim-ex-card"><div><b>🎰 열쇠 복사기 (30개)</b><div style="font-size:0.75rem;color:var(--text-muted);">30개 투입 → 33~120개 획득</div></div><button type="button" class="sim-buy-btn" onclick="copyKeys(30,33,120)">복사 실행</button></div>
          <div class="sim-ex-card"><div><b>🎰 열쇠 복사기 (200개)</b><div style="font-size:0.75rem;color:var(--text-muted);">200개 투입 → 220~800개 획득</div></div><button type="button" class="sim-buy-btn" onclick="copyKeys(200,220,800)">복사 실행</button></div>
          <div class="sim-ex-card"><div><b>🎲 더블 드로우 (120개)</b><div style="font-size:0.75rem;color:var(--text-muted);">DR 11강 Top20 / 8~10강 Top16</div></div><button type="button" class="sim-buy-btn" onclick="exchangeKeys(120,'더블 드로우 상자 (120개)')">120개 교환</button></div>
          <div class="sim-ex-card"><div><b>👑 프리미엄 더블 드로우 (800개)</b><div style="font-size:0.75rem;color:var(--text-muted);">DR 11강 Top9 / ICON TM Top30</div></div><button type="button" class="sim-buy-btn" onclick="exchangeKeys(800,'프리미엄 더블 드로우 (800개)')">800개 교환</button></div>
        </div>
      </section>
    </div>

    <div id="simTab2" style="display:none;">
      <section class="sim-panel">
        <h2>
          <span>🦌 루돌프의 비밀 상점 (49칸 비복원)</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="sim-act-btn" id="rudModeSpBtn" style="padding:6px 12px;font-size:0.8rem;" onclick="setRudolphMode('special')">스페셜 (1,900 FC)</button>
            <button type="button" class="sim-act-btn sec" id="rudModeNmBtn" style="padding:6px 12px;font-size:0.8rem;" onclick="setRudolphMode('normal')">일반 (990 FC)</button>
          </div>
        </h2>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <span style="font-size:0.84rem;color:#cbd5e1;" id="rudRemainText">잔여 칸: 49 / 49칸</span>
          <div style="display:flex;gap:8px;">
            <button type="button" class="sim-act-btn" onclick="drawRudolph(1)">🎯 1칸 뽑기</button>
            <button type="button" class="sim-act-btn gold" onclick="drawRudolph(4)">🔥 4칸 뽑기</button>
            <button type="button" class="sim-act-btn sec" onclick="resetRudolphBoard()">🔄 게임판 리셋</button>
          </div>
        </div>
        <div class="rudolph-board" id="rudolphBoardGrid"></div>
      </section>
    </div>

    <div id="simTab3" style="display:none;">
      <section class="sim-panel">
        <h2><span>📦 고가 이벤트 패키지 모의 개봉</span></h2>
        <div class="sim-buy-row">
          <div class="sim-buy-card"><span class="sim-buy-title">DR·26KB·26UP 10~11강 확정 패키지</span><span class="sim-buy-sub">14,900 FC</span><button type="button" class="sim-buy-btn" onclick="openHighPkg('10~11강 확정 패키지',14900)">1회 개봉</button></div>
          <div class="sim-buy-card"><span class="sim-buy-title">[5개묶음] 눈꽃 설탕 단지</span><span class="sim-buy-sub">9,900 FC</span><button type="button" class="sim-buy-btn" onclick="openHighPkg('눈꽃 설탕 단지 5개묶음',9900)">1회 개봉</button></div>
          <div class="sim-buy-card"><span class="sim-buy-title">[11강 20%] 11강팩 or BP 상자</span><span class="sim-buy-sub">9,900 FC</span><button type="button" class="sim-buy-btn" onclick="openHighPkg('11강팩 or BP 상자',9900)">1회 개봉</button></div>
        </div>
      </section>
    </div>

    <section class="sim-panel">
      <h2><span>📜 최근 개봉 및 획득 기록</span></h2>
      <div class="sim-log-box" id="simLogBox"><div class="sim-log-item">상자를 구매하거나 뽑기 버튼을 눌러 시뮬레이션을 시작하세요!</div></div>
    </section>
  </main>`;

  const packScript = `
  <script>
    let spentFc = 0, keys = 0, coins = 0, derbyBoxes = 0, derbyDiscLeft = 2;
    let boostGauge = 0, boostStep = 0;
    const BOOST_SEQ = [2, 3, 2, 3, 2, 3, 2, 5];
    let rudMode = 'special', rudBoard = [], rudSpDiscLeft = 10;

    function handleBrandClick(e) { e.preventDefault(); window.location.href = '/'; }
    function switchTab(tab) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function changeSort(tab, mode) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function setLang(lang) { try { localStorage.setItem('wiseplay_lang', lang); } catch(e) {} }

    function addLog(msg, jackpot) {
      const box = document.getElementById('simLogBox');
      const div = document.createElement('div');
      div.className = 'sim-log-item' + (jackpot ? ' jackpot' : '');
      div.innerText = msg;
      box.prepend(div);
      while (box.children.length > 40) box.removeChild(box.lastChild);
    }

    function updateWallet() {
      document.getElementById('walletFc').innerText = spentFc.toLocaleString() + ' FC';
      document.getElementById('walletKeys').innerText = keys.toLocaleString() + '개';
      document.getElementById('walletCoins').innerText = coins.toLocaleString() + '개';
      document.getElementById('derbyBoxCount').innerText = derbyBoxes;
      let dots = '';
      for (let i = 0; i < 5; i++) dots += '<div class="sim-gdot ' + (i < boostGauge ? 'on' : '') + '"></div>';
      document.getElementById('boostGaugeDots').innerHTML = dots;
      const mult = boostGauge >= 5 ? BOOST_SEQ[boostStep % BOOST_SEQ.length] : 1;
      const badge = document.getElementById('boostStatusBadge');
      badge.innerText = boostGauge >= 5 ? ('🔥 스페셜 부스트 발동! (X' + mult + ')') : ('일반 오픈 대기 (1배 · ' + boostGauge + '/5)');
      badge.style.color = boostGauge >= 5 ? '#00ff88' : '#94a3b8';
    }

    function switchSimTab(n) {
      [1,2,3].forEach(i => {
        document.getElementById('simTab' + i).style.display = i === n ? 'block' : 'none';
        document.getElementById('simTabBtn' + i).classList.toggle('active', i === n);
      });
    }

    function buyDerbyBox(cnt) {
      let cost = 0, c = 0;
      if (cnt === 1) { cost = derbyDiscLeft > 0 ? 1590 : 1750; if (derbyDiscLeft > 0) derbyDiscLeft--; c = 4; }
      else if (cnt === 4) { cost = 7000; c = 14; }
      else { cost = 14900; c = 30; }
      spentFc += cost; coins += c; derbyBoxes += cnt;
      addLog('🛒 DERBY 열쇠 상자 ' + cnt + '개 구매 (-' + cost.toLocaleString() + ' FC / +쏠쏠코인 ' + c + '개)');
      updateWallet();
    }

    function openOneDerby() {
      if (derbyBoxes <= 0) buyDerbyBox(9);
      derbyBoxes--;
      const isBoost = boostGauge >= 5;
      const mult = isBoost ? BOOST_SEQ[boostStep % BOOST_SEQ.length] : 1;
      const r = Math.random() * 100;
      let grade = '노멀', base = 1;
      if (r < 0.35) { grade = '스페셜'; base = 800; }
      else if (r < 7.5) { grade = '에픽'; base = 20; }
      else if (r < 38) { grade = '레어'; base = 3; }
      const gained = base * mult;
      keys += gained;
      if (isBoost) {
        boostStep++;
        boostGauge = grade === '노멀' ? 4 : (grade === '레어' ? 1 : 0);
      } else {
        boostGauge = Math.min(5, boostGauge + 1);
      }
      addLog((isBoost ? '⚡[부스트 X' + mult + '] ' : '🔓 ') + grade + ' 당첨 → 열쇠 +' + gained + '개', gained >= 40);
    }

    function openDerbyBoxes(n) { for (let i = 0; i < n; i++) openOneDerby(); updateWallet(); }
    function openUntilBoost() { let guard = 0; while (boostGauge < 5 && guard < 10) { openOneDerby(); guard++; } openOneDerby(); updateWallet(); }

    function copyKeys(cost, minK, maxK) {
      if (keys < cost) { alert('보유 열쇠가 부족합니다. (필요: ' + cost + '개)'); return; }
      keys -= cost;
      const r = Math.random();
      const got = r < 0.05 ? maxK : (r < 0.25 ? Math.round((minK + maxK) * 0.45) : Math.round(minK + Math.random() * (minK * 0.4)));
      keys += got;
      addLog('🎰 열쇠 복사기 (' + cost + '개 투입) → 열쇠 +' + got + '개 획득!', got >= maxK * 0.8);
      updateWallet();
    }

    function exchangeKeys(cost, name) {
      if (keys < cost) { alert('보유 열쇠가 부족합니다. (필요: ' + cost + '개)'); return; }
      keys -= cost;
      const jackpot = Math.random() < 0.28;
      addLog('🎁 [' + name + '] 개봉 → ' + (jackpot ? '🔥 대박! 11강 최상위 클래스 선수팩 획득!' : '상위 클래스 8~10강 선수팩 / 대량 BP 획득'), jackpot);
      updateWallet();
    }

    function resetRudolphBoard() {
      const pool = rudMode === 'special'
        ? ['SSS'].concat(Array(2).fill('SS'), Array(6).fill('S'), Array(10).fill('A'), Array(30).fill('B'))
        : Array(9).fill('SSS').concat(Array(40).fill('A'));
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      rudBoard = pool.map((g, idx) => ({ idx: idx + 1, grade: g, opened: false }));
      renderRudolph();
    }

    function setRudolphMode(m) {
      rudMode = m;
      document.getElementById('rudModeSpBtn').className = 'sim-act-btn' + (m === 'special' ? '' : ' sec');
      document.getElementById('rudModeNmBtn').className = 'sim-act-btn' + (m === 'normal' ? '' : ' sec');
      resetRudolphBoard();
    }

    function renderRudolph() {
      const rem = rudBoard.filter(c => !c.opened);
      const cnt = (g) => rem.filter(c => c.grade === g).length;
      document.getElementById('rudRemainText').innerText = '잔여 칸: ' + rem.length + ' / 49칸 (SSS ' + cnt('SSS') + (rudMode === 'special' ? ' · SS ' + cnt('SS') + ' · S ' + cnt('S') + ' · A ' + cnt('A') + ' · B ' + cnt('B') : ' · A ' + cnt('A')) + ')';
      document.getElementById('rudolphBoardGrid').innerHTML = rudBoard.map((c, i) =>
        '<div class="r-cell ' + (c.opened ? 'opened grade-' + c.grade : '') + '" onclick="clickRudCell(' + i + ')">' + (c.opened ? c.grade : c.idx) + '</div>'
      ).join('');
    }

    function clickRudCell(i) {
      if (rudBoard[i].opened) return;
      rudBoard[i].opened = true;
      const cost = rudMode === 'special' ? (rudSpDiscLeft > 0 ? (rudSpDiscLeft--, 1900) : 2100) : 990;
      const c = rudMode === 'special' ? 4 : 2;
      spentFc += cost; coins += c;
      const g = rudBoard[i].grade;
      addLog('🦌 [루돌프 ' + (rudMode === 'special' ? '스페셜' : '일반') + '] ' + (i + 1) + '번 칸 → ' + g + ' 등급 당첨! (-' + cost.toLocaleString() + ' FC)', g === 'SSS' || g === 'SS');
      renderRudolph(); updateWallet();
    }

    function drawRudolph(n) {
      for (let k = 0; k < n; k++) {
        const closed = rudBoard.map((c, i) => c.opened ? -1 : i).filter(i => i >= 0);
        if (closed.length === 0) { resetRudolphBoard(); break; }
        clickRudCell(closed[Math.floor(Math.random() * closed.length)]);
      }
    }

    function openHighPkg(name, cost) {
      spentFc += cost;
      const is11 = Math.random() < 0.22;
      addLog('📦 [' + name + '] 개봉 (-' + cost.toLocaleString() + ' FC) → ' + (is11 ? '🔥 대박! 11강 핵심 선수팩 당첨!' : '10강 선수팩 / BP 카드 획득'), is11);
      updateWallet();
    }

    function resetAllSim() {
      spentFc = 0; keys = 0; coins = 0; derbyBoxes = 0; derbyDiscLeft = 2; boostGauge = 0; boostStep = 0; rudSpDiscLeft = 10;
      document.getElementById('simLogBox').innerHTML = '<div class="sim-log-item">초기화되었습니다.</div>';
      resetRudolphBoard(); updateWallet();
    }

    window.addEventListener('DOMContentLoaded', function() { resetRudolphBoard(); updateWallet(); });
  </script>
</body></html>`;

  fs.writeFileSync(path.join(dir, 'index.html'), pageHeader + '\n' + mainHtml + '\n' + footerHtml + '\n' + packScript, 'utf8');
}

module.exports = { buildMetaRedirect, buildTaxCalcPage, buildPackSimPage };
