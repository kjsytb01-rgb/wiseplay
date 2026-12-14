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

  let marketData = { updatedAt: '', players: [] };
  if (fs.existsSync('pack-data.json')) {
    try { marketData = JSON.parse(fs.readFileSync('pack-data.json', 'utf8')); } catch (e) {}
  }

  const packStyle = `
  <style>
    .sim-wrap { max-width: 1180px; margin: 0 auto; }
    .sim-hero { background: linear-gradient(135deg, #161b29 0%, #20273b 100%); border: 1px solid var(--card-border); border-radius: 16px; padding: 24px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
    .sim-hero h1 { font-size: 1.5rem; font-weight: 900; color: #fff; margin-bottom: 6px; }
    .sim-wallet { display: flex; gap: 14px; flex-wrap: wrap; background: #10141d; border: 1px solid #2d374e; border-radius: 12px; padding: 12px 16px; }
    .sim-w-item { display: flex; flex-direction: column; min-width: 115px; }
    .sim-w-label { font-size: 0.72rem; color: var(--text-muted); font-weight: 700; }
    .sim-w-val { font-size: 1.05rem; font-weight: 900; color: var(--accent-gold); }
    .sim-w-val.green { color: var(--accent-color); }
    .sim-tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 18px; }
    .sim-tab-btn { background: #181d28; border: 1px solid #2e374b; color: #cbd5e1; padding: 11px 18px; border-radius: 10px; font-size: 0.9rem; font-weight: 800; cursor: pointer; }
    .sim-tab-btn.active { background: var(--accent-color); color: #0b0d11; border-color: var(--accent-color); }
    .sim-panel { background: #161a23; border: 1px solid var(--card-border); border-radius: 14px; padding: 20px; margin-bottom: 18px; }
    .sim-panel h2 { font-size: 1.06rem; font-weight: 800; color: var(--accent-color); margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
    .sim-box-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; }
    .sim-box-card { background: #10141d; border: 1px solid #2a3348; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; }
    .sim-box-tag { display: inline-block; padding: 3px 8px; border-radius: 5px; font-size: 0.72rem; font-weight: 800; background: rgba(139,92,246,0.2); color: #c084fc; align-self: flex-start; }
    .sim-box-title { font-size: 0.96rem; font-weight: 900; color: #fff; }
    .sim-box-desc { font-size: 0.78rem; color: var(--text-muted); line-height: 1.45; }
    .sim-open-btn { background: var(--accent-color); color: #0b0d11; border: none; padding: 10px 12px; border-radius: 8px; font-size: 0.85rem; font-weight: 900; cursor: pointer; width: 100%; }
    .sim-open-btn.gold { background: var(--accent-gold); }
    .sim-open-btn.sub { background: #263047; color: #e2e8f0; border: 1px solid #3b4a6b; font-size: 0.78rem; padding: 7px 10px; }
    .sim-result-stage { background: #0e1118; border: 2px solid #2e384f; border-radius: 14px; padding: 22px; margin-bottom: 18px; text-align: center; }
    .step-badge { display: inline-block; background: rgba(0,255,136,0.15); color: var(--accent-color); border: 1px solid rgba(0,255,136,0.4); font-size: 0.76rem; font-weight: 900; padding: 4px 12px; border-radius: 999px; margin-bottom: 10px; }
    .stage-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 14px; margin-top: 14px; }
    .reward-pack-card { background: linear-gradient(145deg, #1b2234 0%, #121724 100%); border: 2px solid #3c4a6e; border-radius: 14px; padding: 18px; text-align: center; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; }
    .reward-pack-card.rare { border-color: var(--accent-gold); box-shadow: 0 0 18px rgba(255,187,0,0.22); }
    .player-card-box { background: linear-gradient(145deg, #1a2030 0%, #121622 100%); border: 2px solid var(--accent-gold); border-radius: 14px; padding: 18px; text-align: center; }
    .player-card-box.top-tier { border-color: var(--accent-purple); box-shadow: 0 0 20px rgba(139,92,246,0.35); }
    .p-season-badge { display: inline-block; background: var(--accent-gold); color: #0b0d11; font-weight: 900; font-size: 0.78rem; padding: 3px 10px; border-radius: 6px; margin-bottom: 8px; }
    .p-name-big { font-size: 1.35rem; font-weight: 900; color: #fff; margin-bottom: 4px; }
    .p-grade-pill { display: inline-block; background: #262e42; color: var(--accent-color); font-weight: 900; padding: 2px 9px; border-radius: 5px; font-size: 0.82rem; margin-bottom: 8px; }
    .p-bp-val { font-size: 1.05rem; font-weight: 900; color: var(--accent-gold); }
    .sim-prob-table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 0.78rem; text-align: left; }
    .sim-prob-table th, .sim-prob-table td { padding: 7px 10px; border-bottom: 1px solid #232b3d; }
    .sim-prob-table th { color: var(--accent-gold); background: #121621; }
    .sim-log-box { background: #0e1118; border: 1px solid #242b3b; border-radius: 10px; padding: 14px; max-height: 240px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; font-size: 0.84rem; }
    .sim-log-item { padding: 7px 10px; border-radius: 6px; background: #151923; border-left: 3px solid var(--accent-color); color: #e2e8f0; }
  </style>`;

  let pageHeader = headerHtml
    .replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="https://wiseplay.co.kr/pack/">')
    .replace(/<title>[\s\S]*?<\/title>/, '<title>FC 온라인 스페셜 상점 시뮬레이터 (공식 확률표 반영) | WISEPLAY</title>')
    .replace('id="controlsBar"', 'id="controlsBar" style="display:none;"')
    .replace('class="tab-btn active" id="tabNavTactics"', 'class="tab-btn" id="tabNavTactics"')
    .replace('class="tab-btn tool-pack" id="tabNavPack"', 'class="tab-btn tool-pack active" id="tabNavPack"')
    .replace('</head>', packStyle + '\n</head>');

  const mainHtml = `
  <main class="sim-wrap">
    <section class="sim-hero">
      <div>
        <h1>🎁 FC 온라인 스페셜 상점 시뮬레이터</h1>
        <p style="font-size:0.88rem;color:var(--text-muted);">넥슨 공식 확률표 그대로 <strong>1단계 상자 개봉 → 2단계 보상 선택·하위 상자 오픈 → 3단계 최종 선수팩 개봉</strong> 순서로 진행됩니다.</p>
        <div style="font-size:0.76rem;color:var(--accent-blue);margin-top:6px;">🕒 기준가 풀 동기화: ${marketData.updatedAt || '매일 새벽 01:05 KST 자동 갱신'}</div>
      </div>
      <div class="sim-wallet">
        <div class="sim-w-item"><span class="sim-w-label">누적 소모 재화</span><span class="sim-w-val" id="walletSpent">0</span></div>
        <div class="sim-w-item"><span class="sim-w-label">누적 획득 가치</span><span class="sim-w-val green" id="walletBp">0 BP</span></div>
        <div class="sim-w-item" style="justify-content:center;"><button type="button" class="sim-open-btn" style="background:#252c3d;color:#fff;padding:8px 12px;" onclick="resetAllSim()">🔄 초기화</button></div>
      </div>
    </section>

    <div class="sim-tabs">
      <button type="button" class="sim-tab-btn active" id="simTabBtn1" onclick="switchSimTab(1)">🔑 Derby 열쇠 교환소 (5종)</button>
      <button type="button" class="sim-tab-btn" id="simTabBtn2" onclick="switchSimTab(2)">🦌 루돌프 프리미엄 코인 상점 (4종)</button>
    </div>

    <div class="sim-result-stage" id="revealStage">
      <div style="color:var(--text-muted);font-size:0.92rem;">아래에서 상자를 선택해 개봉하면, 실제 웹상점과 동일한 단계별로 보상 팩과 최종 선수를 확인할 수 있습니다.</div>
    </div>

    <div id="simTab1">
      <section class="sim-panel">
        <h2><span>🔑 DERBY 프리미엄 열쇠 상점</span></h2>
        <div class="sim-box-grid">
          <div class="sim-box-card">
            <div><span class="sim-box-tag">열쇠 800개 · 더블 드로우</span><div class="sim-box-title" style="margin-top:6px;">[열쇠 800개] 프리미엄 더블드로우 상자</div><div class="sim-box-desc" style="margin-top:4px;">1단계에서 보상 팩 2개가 추첨되며, 원하는 1개를 선택해 최종 선수팩을 개봉합니다.</div></div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              <button type="button" class="sim-open-btn gold" onclick="startBoxOpen('key800')">🎲 상자 열기 (열쇠 800개)</button>
              <button type="button" class="sim-open-btn sub" onclick="toggleProbModal('key800')">📊 공식 확률표 보기</button>
            </div>
          </div>
          <div class="sim-box-card">
            <div><span class="sim-box-tag">열쇠 360개 · 세컨드 찬스</span><div class="sim-box-title" style="margin-top:6px;">[열쇠 360개][선수팩 70%] 프리미엄 세컨드 찬스</div><div class="sim-box-desc" style="margin-top:4px;">3% 대박 2중팩 / 67% [열쇠 450개] 프리미엄 선수팩 상자 / 30% BP 카드</div></div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              <button type="button" class="sim-open-btn" onclick="startBoxOpen('key360')">🔓 상자 열기 (열쇠 360개)</button>
              <button type="button" class="sim-open-btn sub" onclick="toggleProbModal('key360')">📊 공식 확률표 보기</button>
            </div>
          </div>
          <div class="sim-box-card">
            <div><span class="sim-box-tag">열쇠 120개 · 더블 드로우</span><div class="sim-box-title" style="margin-top:6px;">[열쇠 120개] 더블드로우 상자</div><div class="sim-box-desc" style="margin-top:4px;">1단계에서 보상 팩 2개가 추첨되며, 원하는 1개를 선택해 개봉합니다.</div></div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              <button type="button" class="sim-open-btn gold" onclick="startBoxOpen('key120')">🎲 상자 열기 (열쇠 120개)</button>
              <button type="button" class="sim-open-btn sub" onclick="toggleProbModal('key120')">📊 공식 확률표 보기</button>
            </div>
          </div>
          <div class="sim-box-card">
            <div><span class="sim-box-tag">열쇠 60개 · 세컨드 찬스</span><div class="sim-box-title" style="margin-top:6px;">[열쇠 60개][선수팩 70%] 세컨드 찬스 드로우</div><div class="sim-box-desc" style="margin-top:4px;">3% 26KB TP35 / 67% [열쇠 75개] 선수팩 상자 / 30% BP 카드(12~24억)</div></div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              <button type="button" class="sim-open-btn" onclick="startBoxOpen('key60')">🔓 상자 열기 (열쇠 60개)</button>
              <button type="button" class="sim-open-btn sub" onclick="toggleProbModal('key60')">📊 공식 확률표 보기</button>
            </div>
          </div>
          <div class="sim-box-card">
            <div><span class="sim-box-tag">열쇠 20개 · 베이직 세컨드 찬스</span><div class="sim-box-title" style="margin-top:6px;">[열쇠 20개][선수팩 70%] 베이직 세컨드 찬스</div><div class="sim-box-desc" style="margin-top:4px;">3% UC TP65 / 67% [열쇠 25개] 베이직 선수팩 상자 / 30% BP(3.5~7억)</div></div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              <button type="button" class="sim-open-btn" onclick="startBoxOpen('key20')">🔓 상자 열기 (열쇠 20개)</button>
              <button type="button" class="sim-open-btn sub" onclick="toggleProbModal('key20')">📊 공식 확률표 보기</button>
            </div>
          </div>
        </div>
      </section>
    </div>

    <div id="simTab2" style="display:none;">
      <section class="sim-panel">
        <h2><span>🦌 루돌프 프리미엄 코인 교환소</span></h2>
        <div class="sim-box-grid">
          <div class="sim-box-card">
            <div><span class="sim-box-tag">프리미엄 코인 160개</span><div class="sim-box-title" style="margin-top:6px;">황금 리본 상자</div><div class="sim-box-desc" style="margin-top:4px;">ICON TM·26UP·DR TP110(1%), ICON TM TP75(5.5%), [황금] DR 10~11강+SPT 11강(16.5%) 등</div></div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              <button type="button" class="sim-open-btn gold" onclick="startBoxOpen('rudolph160')">🔓 교환 및 상자 열기 (160코인)</button>
              <button type="button" class="sim-open-btn sub" onclick="toggleProbModal('rudolph160')">📊 공식 확률표 보기</button>
            </div>
          </div>
          <div class="sim-box-card">
            <div><span class="sim-box-tag">프리미엄 코인 75개</span><div class="sim-box-title" style="margin-top:6px;">은빛 리본 상자</div><div class="sim-box-desc" style="margin-top:4px;">[은빛] DR 10~11강+SPT 11강(4.5%), 26UP·UC TP80(25.5%), 26UP TP110(13%) 등</div></div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              <button type="button" class="sim-open-btn" onclick="startBoxOpen('rudolph75')">🔓 교환 및 상자 열기 (75코인)</button>
              <button type="button" class="sim-open-btn sub" onclick="toggleProbModal('rudolph75')">📊 공식 확률표 보기</button>
            </div>
          </div>
          <div class="sim-box-card">
            <div><span class="sim-box-tag">프리미엄 코인 45개</span><div class="sim-box-title" style="margin-top:6px;">[선수팩 80%] 루돌프 상자</div><div class="sim-box-desc" style="margin-top:4px;">80% [루돌프] 선수팩 상자(2차 개봉) / 20% BP 카드 20억</div></div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              <button type="button" class="sim-open-btn" onclick="startBoxOpen('rudolph45')">🔓 교환 및 상자 열기 (45코인)</button>
              <button type="button" class="sim-open-btn sub" onclick="toggleProbModal('rudolph45')">📊 공식 확률표 보기</button>
            </div>
          </div>
          <div class="sim-box-card">
            <div><span class="sim-box-tag">프리미엄 코인 20개</span><div class="sim-box-title" style="margin-top:6px;">[11강 or BP] 반반 상자</div><div class="sim-box-desc" style="margin-top:4px;">50% 26UP·DR·UC·26KB TP160 (11강, 118+) / 50% BP 카드 10억</div></div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              <button type="button" class="sim-open-btn" onclick="startBoxOpen('rudolph20')">🔓 교환 및 상자 열기 (20코인)</button>
              <button type="button" class="sim-open-btn sub" onclick="toggleProbModal('rudolph20')">📊 공식 확률표 보기</button>
            </div>
          </div>
        </div>
      </section>
    </div>

    <section class="sim-panel" id="probTablePanel" style="display:none;">
      <h2><span id="probTableTitle">📊 공식 확률표</span><button type="button" class="sim-open-btn sub" style="width:auto;" onclick="document.getElementById('probTablePanel').style.display='none'">닫기 ✕</button></h2>
      <div id="probTableContent"></div>
    </section>

    <section class="sim-panel">
      <h2><span>📜 최근 개봉 및 획득 기록</span></h2>
      <div class="sim-log-box" id="simLogBox"><div class="sim-log-item">상자를 열어 1단계 보상 추첨과 최종 선수팩 개봉을 진행해 보세요!</div></div>
    </section>
  </main>`;

  const packScript = `
  <script>
    const PLAYER_DB = ${JSON.stringify(marketData.players || [])};

    // 넥슨 공식 확률표 데이터베이스
    const BOX_TABLES = {
      key800: {
        title: '[열쇠 800개] 프리미엄 더블드로우 상자',
        cost: 800, unit: '열쇠', mode: 'double',
        items: [
          { name: '[열쇠 800개][1등급] ICON TM, DR 포함 Top Price 25 (11강, 120+)', prob: 3.0000, rare: true, type: 'pack',
            packs: [{ label: 'ICON TM, DR 포함 Top Price 25 (11강, 120+)', seasons: ['ICON TM','DR','26KB','26UP','UC','SPT'], grades: [11], topN: 25, minOvr: 120 }] },
          { name: "[열쇠 800개] 'DR 11강 Top 9' + '26UP 포함 8~11강팩'", prob: 21.2588, rare: true, type: 'pack',
            packs: [
              { label: 'DR 11강 Top 9', seasons: ['DR'], grades: [11], topN: 9, minOvr: 118 },
              { label: '26UP 포함 8~11강팩', seasons: ['26UP','DR','26KB','UC'], grades: [8,9,10,11], topN: 120, minOvr: 116 }
            ] },
          { name: '[열쇠 800개] ICON TM Top Price 30 (11강, 122+)', prob: 20.0011, rare: true, type: 'pack',
            packs: [{ label: 'ICON TM Top Price 30 (11강, 122+)', seasons: ['ICON TM'], grades: [11], topN: 30, minOvr: 122 }] },
          { name: "[열쇠 800개] '26UP 포함 11강 Top 23' + '26KB 11강 Top 10'", prob: 55.7401, rare: false, type: 'pack',
            packs: [
              { label: '26UP 포함 11강 Top 23', seasons: ['26UP','DR','26KB','SPT'], grades: [11], topN: 23, minOvr: 119 },
              { label: '26KB 11강 Top 10', seasons: ['26KB'], grades: [11], topN: 10, minOvr: 118 }
            ] }
        ]
      },
      key360: {
        title: '[열쇠 360개][선수팩 70%] 프리미엄 세컨드 찬스 드로우 상자',
        cost: 360, unit: '열쇠', mode: 'single',
        items: [
          { name: "[열쇠 800개] '26UP 포함 11강 Top 23' + '26KB 11강 Top 10'", prob: 3.0000, rare: true, type: 'pack',
            packs: [
              { label: '26UP 포함 11강 Top 23', seasons: ['26UP','DR','26KB','SPT'], grades: [11], topN: 23, minOvr: 119 },
              { label: '26KB 11강 Top 10', seasons: ['26KB'], grades: [11], topN: 10, minOvr: 118 }
            ] },
          { name: '[열쇠 450개] 프리미엄 선수팩 상자', prob: 67.0000, rare: false, type: 'subbox', subKey: 'key450' },
          { name: '[열쇠 360개] 행운의 BP 카드 (75억~150억)', prob: 30.0000, rare: false, type: 'bp', minBp: 7500000000, maxBp: 15000000000 }
        ]
      },
      key450: {
        title: '[열쇠 450개] 프리미엄 선수팩 상자',
        cost: 0, unit: '열쇠', mode: 'single',
        items: [
          { name: "[열쇠 450개] 'DR, 26KB 11강팩' + '멀티클래스 8~11강팩'", prob: 15.7783, rare: true, type: 'pack',
            packs: [
              { label: 'DR, 26KB 11강팩', seasons: ['DR','26KB'], grades: [11], topN: 40, minOvr: 118 },
              { label: '멀티클래스 8~11강팩', seasons: ['DR','26KB','26UP','UC','SPT'], grades: [8,9,10,11], topN: 150, minOvr: 115 }
            ] },
          { name: "[열쇠 450개] 'DR, 26KB 8~10강팩' + '멀티클래스 8~11강팩'", prob: 34.7882, rare: false, type: 'pack',
            packs: [
              { label: 'DR, 26KB 8~10강팩', seasons: ['DR','26KB'], grades: [8,9,10], topN: 50, minOvr: 118 },
              { label: '멀티클래스 8~11강팩', seasons: ['DR','26KB','26UP','UC','SPT'], grades: [8,9,10,11], topN: 150, minOvr: 115 }
            ] },
          { name: '[열쇠 450개] ICON TM Top Price 60 (11강, 119+)', prob: 13.4335, rare: true, type: 'pack',
            packs: [{ label: 'ICON TM Top Price 60 (11강, 119+)', seasons: ['ICON TM'], grades: [11], topN: 60, minOvr: 119 }] },
          { name: '[열쇠 450개] 26KB, 26UP, UC 포함 Top Price 60 (8~11강, 119+)', prob: 36.0000, rare: false, type: 'pack',
            packs: [{ label: '26KB, 26UP, UC 포함 Top Price 60 (8~11강, 119+)', seasons: ['26KB','26UP','UC','DR'], grades: [8,9,10,11], topN: 60, minOvr: 119 }] }
        ]
      },
      key120: {
        title: '[열쇠 120개] 더블드로우 상자',
        cost: 120, unit: '열쇠', mode: 'double',
        items: [
          { name: '[열쇠 120개][1등급] ICON TM, DR 포함 Top Price 220 (11강, 114+)', prob: 3.0000, rare: true, type: 'pack',
            packs: [{ label: 'ICON TM, DR 포함 Top Price 220 (11강, 114+)', seasons: ['ICON TM','DR','26KB','26UP','UC'], grades: [11], topN: 220, minOvr: 114 }] },
          { name: "[열쇠 120개] 'DR 11강 Top 20' + '멀티클래스 8~11강팩'", prob: 3.1888, rare: true, type: 'pack',
            packs: [
              { label: 'DR 11강 Top 20', seasons: ['DR'], grades: [11], topN: 20, minOvr: 118 },
              { label: '멀티클래스 8~11강팩', seasons: ['DR','26KB','26UP','UC'], grades: [8,9,10,11], topN: 150, minOvr: 115 }
            ] },
          { name: "[열쇠 120개] 'DR 8~10강 Top 16' + '멀티클래스 8~11강팩'", prob: 37.2965, rare: false, type: 'pack',
            packs: [
              { label: 'DR 8~10강 Top 16', seasons: ['DR'], grades: [8,9,10], topN: 16, minOvr: 118 },
              { label: '멀티클래스 8~11강팩', seasons: ['DR','26KB','26UP','UC'], grades: [8,9,10,11], topN: 150, minOvr: 115 }
            ] },
          { name: '[열쇠 120개] 26KB 포함 Top Price 35 (8~10강, 119+)', prob: 56.5147, rare: false, type: 'pack',
            packs: [{ label: '26KB 포함 Top Price 35 (8~10강, 119+)', seasons: ['26KB','DR','26UP'], grades: [8,9,10], topN: 35, minOvr: 119 }] }
        ]
      },
      key60: {
        title: '[열쇠 60개][선수팩 70%] 세컨드 찬스 드로우 상자',
        cost: 60, unit: '열쇠', mode: 'single',
        items: [
          { name: '[열쇠 120개] 26KB 포함 Top Price 35 (8~10강, 119+)', prob: 3.0000, rare: true, type: 'pack',
            packs: [{ label: '26KB 포함 Top Price 35 (8~10강, 119+)', seasons: ['26KB','DR','26UP'], grades: [8,9,10], topN: 35, minOvr: 119 }] },
          { name: '[열쇠 75개] 선수팩 상자', prob: 67.0000, rare: false, type: 'subbox', subKey: 'key75' },
          { name: '[열쇠 60개] 행운의 BP 카드 (12억~24억)', prob: 30.0000, rare: false, type: 'bp', minBp: 1200000000, maxBp: 2400000000 }
        ]
      },
      key75: {
        title: '[열쇠 75개] 선수팩 상자',
        cost: 0, unit: '열쇠', mode: 'single',
        items: [
          { name: "[열쇠 75개] 'DR 11강팩' + '멀티클래스 8~11강팩'", prob: 2.3797, rare: true, type: 'pack',
            packs: [
              { label: 'DR 11강팩', seasons: ['DR'], grades: [11], topN: 30, minOvr: 118 },
              { label: '멀티클래스 8~11강팩', seasons: ['DR','26KB','26UP','UC'], grades: [8,9,10,11], topN: 150, minOvr: 115 }
            ] },
          { name: "[열쇠 75개] 'DR 8~10강팩' + '26UP 포함 8~11강팩'", prob: 29.7588, rare: false, type: 'pack',
            packs: [
              { label: 'DR 8~10강팩', seasons: ['DR'], grades: [8,9,10], topN: 30, minOvr: 118 },
              { label: '26UP 포함 8~11강팩', seasons: ['26UP','26KB','UC'], grades: [8,9,10,11], topN: 150, minOvr: 115 }
            ] },
          { name: "[열쇠 75개] '26KB 8~11강 동일확률팩' + '26UP 포함 8~11강팩'", prob: 26.0078, rare: false, type: 'pack',
            packs: [
              { label: '26KB 8~11강 동일확률팩', seasons: ['26KB'], grades: [8,9,10,11], topN: 30, minOvr: 118 },
              { label: '26UP 포함 8~11강팩', seasons: ['26UP','26KB','UC'], grades: [8,9,10,11], topN: 150, minOvr: 115 }
            ] },
          { name: '[열쇠 75개] ICON TM, UC 포함 Top Price 400 (11강, 112+)', prob: 21.9502, rare: false, type: 'pack',
            packs: [{ label: 'ICON TM, UC 포함 Top Price 400 (11강, 112+)', seasons: ['ICON TM','UC','26UP','26KB'], grades: [11], topN: 400, minOvr: 112 }] },
          { name: '[열쇠 75개] UC 포함 Top Price 65 (8~10강, 117+)', prob: 19.9035, rare: false, type: 'pack',
            packs: [{ label: 'UC 포함 Top Price 65 (8~10강, 117+)', seasons: ['UC','26UP','26KB'], grades: [8,9,10], topN: 65, minOvr: 117 }] }
        ]
      },
      key20: {
        title: '[열쇠 20개][선수팩 70%] 베이직 세컨드 찬스 드로우 상자',
        cost: 20, unit: '열쇠', mode: 'single',
        items: [
          { name: '[열쇠 75개] UC 포함 Top Price 65 (8~10강, 117+)', prob: 3.0000, rare: true, type: 'pack',
            packs: [{ label: 'UC 포함 Top Price 65 (8~10강, 117+)', seasons: ['UC','26UP','26KB'], grades: [8,9,10], topN: 65, minOvr: 117 }] },
          { name: '[열쇠 25개] 베이직 선수팩 상자', prob: 67.0000, rare: false, type: 'subbox', subKey: 'key25' },
          { name: '[열쇠 20개] 행운의 BP 카드 (3.5억~7억)', prob: 30.0000, rare: false, type: 'bp', minBp: 350000000, maxBp: 700000000 }
        ]
      },
      key25: {
        title: '[열쇠 25개] 베이직 선수팩 상자',
        cost: 0, unit: '열쇠', mode: 'single',
        items: [
          { name: '[열쇠 25개] DR, UC Top Price 135 (11강, 117+)', prob: 1.7776, rare: true, type: 'pack',
            packs: [{ label: 'DR, UC Top Price 135 (11강, 117+)', seasons: ['DR','UC'], grades: [11], topN: 135, minOvr: 117 }] },
          { name: '[열쇠 25개] 26KB, 26UP 포함 Top Price 620 (11강, 104+)', prob: 15.7302, rare: false, type: 'pack',
            packs: [{ label: '26KB, 26UP 포함 Top Price 620 (11강, 104+)', seasons: ['26KB','26UP','UC'], grades: [11], topN: 620, minOvr: 104 }] },
          { name: '[열쇠 25개] 26KB, 26UP, UC 포함 Top Price 200 (10강, 114+)', prob: 31.0962, rare: false, type: 'pack',
            packs: [{ label: '26KB, 26UP, UC 포함 Top Price 200 (10강, 114+)', seasons: ['26KB','26UP','UC'], grades: [10], topN: 200, minOvr: 114 }] },
          { name: '[열쇠 25개] 26KB, 26UP, UC 포함 Top Price 140 (8~9강, 117+)', prob: 51.3960, rare: false, type: 'pack',
            packs: [{ label: '26KB, 26UP, UC 포함 Top Price 140 (8~9강, 117+)', seasons: ['26KB','26UP','UC'], grades: [8,9], topN: 140, minOvr: 117 }] }
        ]
      },
      rudolph160: {
        title: '황금 리본 상자 (프리미엄 코인 160개)',
        cost: 160, unit: '코인', mode: 'single',
        items: [
          { name: '★ ICON TM, 26UP, DR 포함 Top Price 110 선수팩 (11강, 120+)', prob: 1.0000, rare: true, type: 'pack',
            packs: [{ label: 'ICON TM, 26UP, DR 포함 Top Price 110 (11강, 120+)', seasons: ['ICON TM','26UP','DR','26KB','SPT'], grades: [11], topN: 110, minOvr: 120 }] },
          { name: 'ICON TM Top Price 75 선수팩 (11강, 120+)', prob: 5.5000, rare: true, type: 'pack',
            packs: [{ label: 'ICON TM Top Price 75 (11강, 120+)', seasons: ['ICON TM'], grades: [11], topN: 75, minOvr: 120 }] },
          { name: '[황금] DR 10~11강 + SPT 포함 11강', prob: 16.5000, rare: true, type: 'pack',
            packs: [
              { label: 'DR 10~11강 선수팩', seasons: ['DR'], grades: [10,11], topN: 30, minOvr: 118 },
              { label: 'SPT 포함 11강 선수팩', seasons: ['SPT','DR','26KB','26UP'], grades: [11], topN: 60, minOvr: 118 }
            ] },
          { name: '26UP, UC Top Price 43 선수팩 (10~11강, 120+)', prob: 30.0000, rare: false, type: 'pack',
            packs: [{ label: '26UP, UC Top Price 43 (10~11강, 120+)', seasons: ['26UP','UC'], grades: [10,11], topN: 43, minOvr: 120 }] },
          { name: '26UP 포함 Top Price 40 선수팩 (11강, 120+)', prob: 47.0000, rare: false, type: 'pack',
            packs: [{ label: '26UP 포함 Top Price 40 (11강, 120+)', seasons: ['26UP','DR','26KB','SPT'], grades: [11], topN: 40, minOvr: 120 }] }
        ]
      },
      rudolph75: {
        title: '은빛 리본 상자 (프리미엄 코인 75개)',
        cost: 75, unit: '코인', mode: 'single',
        items: [
          { name: '[은빛] DR 10~11강 + SPT 포함 11강', prob: 4.5000, rare: true, type: 'pack',
            packs: [
              { label: 'DR 10~11강 선수팩', seasons: ['DR'], grades: [10,11], topN: 30, minOvr: 118 },
              { label: 'SPT 포함 11강 선수팩', seasons: ['SPT','DR','26KB','26UP'], grades: [11], topN: 60, minOvr: 118 }
            ] },
          { name: '26UP, UC Top Price 80 선수팩 (10~11강, 120+)', prob: 25.5000, rare: false, type: 'pack',
            packs: [{ label: '26UP, UC Top Price 80 (10~11강, 120+)', seasons: ['26UP','UC'], grades: [10,11], topN: 80, minOvr: 120 }] },
          { name: '26UP 포함 Top Price 110 선수팩 (10~11강, 119+)', prob: 13.0000, rare: false, type: 'pack',
            packs: [{ label: '26UP 포함 Top Price 110 (10~11강, 119+)', seasons: ['26UP','DR','26KB'], grades: [10,11], topN: 110, minOvr: 119 }] },
          { name: '[은빛] DR 8~10강 + SPT 포함 11강', prob: 25.0000, rare: false, type: 'pack',
            packs: [
              { label: 'DR 8~10강 선수팩', seasons: ['DR'], grades: [8,9,10], topN: 30, minOvr: 118 },
              { label: 'SPT 포함 11강 선수팩', seasons: ['SPT','DR','26KB','26UP'], grades: [11], topN: 60, minOvr: 118 }
            ] },
          { name: '26UP, UC 포함 Top Price 160 선수팩 (11강, 118+)', prob: 32.0000, rare: false, type: 'pack',
            packs: [{ label: '26UP, UC 포함 Top Price 160 (11강, 118+)', seasons: ['26UP','UC','26KB'], grades: [11], topN: 160, minOvr: 118 }] }
        ]
      },
      rudolph45: {
        title: '[선수팩 80%] 루돌프 상자 (프리미엄 코인 45개)',
        cost: 45, unit: '코인', mode: 'single',
        items: [
          { name: '[루돌프] 선수팩 상자', prob: 80.0000, rare: true, type: 'subbox', subKey: 'rudolphSub' },
          { name: 'BP 카드 20억', prob: 20.0000, rare: false, type: 'bp', minBp: 2000000000, maxBp: 2000000000 }
        ]
      },
      rudolphSub: {
        title: '[루돌프] 선수팩 상자',
        cost: 0, unit: '코인', mode: 'single',
        items: [
          { name: 'DR, 26KB 8~11강 + 30억 BP', prob: 5.5000, rare: true, type: 'pack_bp', bonusBp: 3000000000,
            packs: [{ label: 'DR, 26KB 8~11강 선수팩', seasons: ['DR','26KB'], grades: [8,9,10,11], topN: 40, minOvr: 118 }] },
          { name: '26UP, UC 포함 Top Price 180 선수팩 (11강, 116+)', prob: 94.5000, rare: false, type: 'pack',
            packs: [{ label: '26UP, UC 포함 Top Price 180 (11강, 116+)', seasons: ['26UP','UC','26KB'], grades: [11], topN: 180, minOvr: 116 }] }
        ]
      },
      rudolph20: {
        title: '[11강 or BP] 반반 상자 (프리미엄 코인 20개)',
        cost: 20, unit: '코인', mode: 'single',
        items: [
          { name: '26UP, DR, UC, 26KB Top Price 160 선수팩 (11강, 118+)', prob: 50.0000, rare: true, type: 'pack',
            packs: [{ label: '26UP, DR, UC, 26KB Top Price 160 (11강, 118+)', seasons: ['26UP','DR','UC','26KB'], grades: [11], topN: 160, minOvr: 118 }] },
          { name: 'BP 카드 10억', prob: 50.0000, rare: false, type: 'bp', minBp: 1000000000, maxBp: 1000000000 }
        ]
      }
    };

    const GRADE_MULT = { 11: 1.0, 10: 0.42, 9: 0.18, 8: 0.08 };
    let totalBp = 0;
    const spentMap = { '열쇠': 0, '코인': 0 };
    let stageState = null;

    function handleBrandClick(e) { e.preventDefault(); window.location.href = '/'; }
    function switchTab(tab) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function changeSort(tab, mode) { window.location.href = tab === 'pads' ? '/#controller' : '/#tactics'; }
    function setLang(lang) { try { localStorage.setItem('wiseplay_lang', lang); } catch(e) {} }

    function formatBp(num) {
      if (!num || num <= 0) return '0 BP';
      const jo = Math.floor(num / 1000000000000), eok = Math.floor((num % 1000000000000) / 100000000), man = Math.floor((num % 100000000) / 10000);
      const p = [];
      if (jo > 0) p.push(jo.toLocaleString() + '조');
      if (eok > 0) p.push(eok.toLocaleString() + '억');
      if (man > 0 && jo === 0 && eok === 0) p.push(man.toLocaleString() + '만');
      return (p.length ? p.join(' ') : num.toLocaleString()) + ' BP';
    }

    function updateWallet() {
      const parts = [];
      if (spentMap['열쇠'] > 0) parts.push('열쇠 ' + spentMap['열쇠'].toLocaleString() + '개');
      if (spentMap['코인'] > 0) parts.push('코인 ' + spentMap['코인'].toLocaleString() + '개');
      document.getElementById('walletSpent').innerText = parts.length ? parts.join(' / ') : '0';
      document.getElementById('walletBp').innerText = formatBp(totalBp);
    }

    function addLog(msg) {
      const box = document.getElementById('simLogBox');
      const div = document.createElement('div');
      div.className = 'sim-log-item';
      div.innerText = msg;
      box.prepend(div);
      while (box.children.length > 50) box.removeChild(box.lastChild);
    }

    function switchSimTab(n) {
      [1, 2].forEach(i => {
        document.getElementById('simTab' + i).style.display = i === n ? 'block' : 'none';
        document.getElementById('simTabBtn' + i).classList.toggle('active', i === n);
      });
    }

    function toggleProbModal(boxKey) {
      const box = BOX_TABLES[boxKey];
      if (!box) return;
      const panel = document.getElementById('probTablePanel');
      document.getElementById('probTableTitle').innerText = '📊 ' + box.title + ' 공식 확률표';
      let rows = box.items.map(it =>
        '<tr><td>' + it.name + '</td><td style="text-align:right;font-weight:800;color:var(--accent-gold);">' + it.prob.toFixed(4) + '%</td></tr>'
      ).join('');
      document.getElementById('probTableContent').innerHTML =
        '<table class="sim-prob-table"><thead><tr><th>획득 가능 보상</th><th style="text-align:right;">확률</th></tr></thead><tbody>' + rows + '</tbody></table>';
      panel.style.display = 'block';
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function rollFromTable(items) {
      const r = Math.random() * 100;
      let acc = 0;
      for (let i = 0; i < items.length; i++) {
        acc += items[i].prob;
        if (r <= acc) return items[i];
      }
      return items[items.length - 1];
    }

  // build-tools.js의 rollSinglePack 내부를 아래처럼 교체
    function rollSinglePack(packSpec) {
      if (!PLAYER_DB.length) {
        return { packLabel: packSpec.label, season: '미동기화', name: '시세 수집 필요', grade: 11, rank: 0, poolSize: 0, bp: 0 };
      }
      let pool = PLAYER_DB.filter(p => packSpec.seasons.includes(p.season) && p.ovr >= (packSpec.minOvr || 100));
      if (!pool.length) pool = PLAYER_DB.filter(p => packSpec.seasons.includes(p.season));
      if (!pool.length) pool = PLAYER_DB.slice();

      const baseGrade = packSpec.grades[packSpec.grades.length - 1] || 11;
      pool.sort((a, b) => ((b.prices && b.prices[baseGrade]) || 0) - ((a.prices && a.prices[baseGrade]) || 0));
      pool = pool.slice(0, Math.max(1, packSpec.topN || pool.length));

      const weights = pool.map((_, idx) => Math.pow(idx + 1, 1.35));
      const wSum = weights.reduce((s, v) => s + v, 0);
      let r = Math.random() * wSum, picked = pool[pool.length - 1], rank = pool.length;
      for (let i = 0; i < pool.length; i++) {
        r -= weights[i];
        if (r <= 0) { picked = pool[i]; rank = i + 1; break; }
      }

      const grades = packSpec.grades || [11];
      const gWeights = grades.map((_, idx) => Math.pow(grades.length - idx, 1.6));
      const gSum = gWeights.reduce((s, v) => s + v, 0);
      let gr = Math.random() * gSum, grade = grades[0];
      for (let i = 0; i < grades.length; i++) {
        gr -= gWeights[i];
        if (gr <= 0) { grade = grades[i]; break; }
      }

      const bp = (picked.prices && (picked.prices[grade] || picked.prices[11] || picked.prices[10])) || 0;
      return {
        packLabel: packSpec.label,
        season: picked.season,
        name: picked.name,
        grade,
        rank,
        poolSize: pool.length,
        bp
      };
    }

      const bp = Math.round(picked.bp11 * (GRADE_MULT[grade] || 1.0));
      return {
        packLabel: packSpec.label,
        season: picked.season,
        name: picked.name,
        grade,
        rank,
        poolSize: pool.length,
        bp
      };
    }

    function startBoxOpen(boxKey) {
      const box = BOX_TABLES[boxKey];
      if (!box) return;
      if (box.cost > 0) {
        spentMap[box.unit] = (spentMap[box.unit] || 0) + box.cost;
        updateWallet();
      }

      if (box.mode === 'double') {
        const c1 = rollFromTable(box.items);
        let c2 = rollFromTable(box.items);
        let guard = 0;
        while (c2.name === c1.name && box.items.length > 1 && guard++ < 15) {
          c2 = rollFromTable(box.items);
        }
        stageState = { step: 'choose_double', boxTitle: box.title, choices: [c1, c2] };
        document.getElementById('revealStage').innerHTML =
          '<span class="step-badge">STEP 1 · 더블 드로우 추첨 완료 (2중 1택)</span>' +
          '<div style="font-size:1.05rem;font-weight:900;color:#fff;">[' + box.title + ']에서 아래 2개 보상이 나왔습니다. 원하는 1개를 선택하세요!</div>' +
          '<div class="stage-grid">' +
            renderRewardChoiceCard(c1, 0) +
            renderRewardChoiceCard(c2, 1) +
          '</div>';
      } else {
        const won = rollFromTable(box.items);
        handleWonItem(box.title, won);
      }
    }

    function renderRewardChoiceCard(item, idx) {
      return '<div class="reward-pack-card ' + (item.rare ? 'rare' : '') + '">' +
        '<div>' +
          '<div style="font-size:0.76rem;color:var(--accent-gold);font-weight:800;margin-bottom:6px;">보상 ' + (idx + 1) + ' · 등장 확률 ' + item.prob.toFixed(4) + '%</div>' +
          '<div style="font-size:1rem;font-weight:900;color:#fff;line-height:1.45;">' + item.name + '</div>' +
        '</div>' +
        '<button type="button" class="sim-open-btn gold" onclick="chooseDoubleReward(' + idx + ')">✅ 이 보상 선택 후 개봉하기</button>' +
      '</div>';
    }

    function chooseDoubleReward(idx) {
      if (!stageState || stageState.step !== 'choose_double') return;
      const chosen = stageState.choices[idx];
      const boxTitle = stageState.boxTitle;
      handleWonItem(boxTitle, chosen);
    }

    function handleWonItem(sourceTitle, item) {
      if (item.type === 'bp') {
        const bp = item.minBp === item.maxBp
          ? item.minBp
          : Math.round((item.minBp + Math.random() * (item.maxBp - item.minBp)) / 10000000) * 10000000;
        totalBp += bp;
        updateWallet();
        document.getElementById('revealStage').innerHTML =
          '<span class="step-badge">FINAL · BP 카드 획득 완료</span>' +
          '<div style="font-size:0.9rem;color:#cbd5e1;">[' + sourceTitle + '] 결과</div>' +
          '<div style="font-size:1.15rem;font-weight:900;color:#fff;margin-top:6px;">' + item.name + '</div>' +
          '<div style="font-size:1.6rem;font-weight:900;color:var(--accent-gold);margin-top:8px;">+' + formatBp(bp) + '</div>';
        addLog('💰 [' + sourceTitle + '] → ' + item.name + ' (+' + formatBp(bp) + ')');
        return;
      }

      if (item.type === 'subbox') {
        stageState = { step: 'open_subbox', subKey: item.subKey };
        document.getElementById('revealStage').innerHTML =
          '<span class="step-badge">STEP 2 · 하위 상자 획득!</span>' +
          '<div style="font-size:0.9rem;color:#cbd5e1;">[' + sourceTitle + ']에서 아래 상자를 획득했습니다.</div>' +
          '<div class="stage-grid" style="max-width:440px;margin:14px auto 0;">' +
            '<div class="reward-pack-card rare">' +
              '<div style="font-size:1.05rem;font-weight:900;color:#fff;">📦 ' + item.name + '</div>' +
              '<button type="button" class="sim-open-btn gold" onclick="startBoxOpen(\'' + item.subKey + '\')">🔓 획득한 상자 열기</button>' +
            '</div>' +
          '</div>';
        addLog('📦 [' + sourceTitle + '] → ' + item.name + ' 획득');
        return;
      }

      // pack 또는 pack_bp
      stageState = { step: 'open_final_pack', sourceTitle, item };
      document.getElementById('revealStage').innerHTML =
        '<span class="step-badge">STEP 2 · 최종 선수팩 획득!</span>' +
        '<div style="font-size:0.9rem;color:#cbd5e1;">[' + sourceTitle + ']에서 아래 보상을 획득했습니다.</div>' +
        '<div class="stage-grid" style="max-width:480px;margin:14px auto 0;">' +
          '<div class="reward-pack-card ' + (item.rare ? 'rare' : '') + '">' +
            '<div style="font-size:1.05rem;font-weight:900;color:#fff;">🎴 ' + item.name + '</div>' +
            '<button type="button" class="sim-open-btn gold" onclick="openFinalPlayerPacks()">✨ 선수팩 개봉하여 선수 확인하기</button>' +
          '</div>' +
        '</div>';
    }

    function openFinalPlayerPacks() {
      if (!stageState || stageState.step !== 'open_final_pack') return;
      const { sourceTitle, item } = stageState;
      stageState = null;

      const revealed = (item.packs || []).map(pSpec => rollSinglePack(pSpec));
      let gainedBp = revealed.reduce((s, p) => s + p.bp, 0);
      if (item.bonusBp) gainedBp += item.bonusBp;
      totalBp += gainedBp;
      updateWallet();

      const cardsHtml = revealed.map(p =>
        '<div class="player-card-box ' + (p.grade === 11 && p.rank <= 5 ? 'top-tier' : '') + '">' +
          '<div style="font-size:0.72rem;color:#94a3b8;margin-bottom:6px;">' + p.packLabel + '</div>' +
          '<div class="p-season-badge">' + p.season + ' · 풀 내 ' + p.rank + '위/' + p.poolSize + '명</div>' +
          '<div class="p-name-big">' + p.name + '</div>' +
          '<div class="p-grade-pill">' + p.grade + '강</div>' +
          '<div class="p-bp-val">약 ' + formatBp(p.bp) + '</div>' +
        '</div>'
      ).join('');

      const bonusHtml = item.bonusBp
        ? '<div style="margin-top:10px;font-size:0.95rem;font-weight:900;color:var(--accent-color);">+ 보너스 BP 카드 ' + formatBp(item.bonusBp) + '</div>'
        : '';

      document.getElementById('revealStage').innerHTML =
        '<span class="step-badge">FINAL · 선수팩 개봉 결과</span>' +
        '<div style="font-size:0.88rem;color:#cbd5e1;">' + item.name + '</div>' +
        '<div class="stage-grid">' + cardsHtml + '</div>' + bonusHtml;

      const summary = revealed.map(p => '[' + p.season + '] ' + p.name + ' ' + p.grade + '강').join(' + ');
      addLog('🎉 [' + sourceTitle + '] → ' + summary + ' (총 ' + formatBp(gainedBp) + ')');
    }

    function resetAllSim() {
      totalBp = 0; spentMap['열쇠'] = 0; spentMap['코인'] = 0; stageState = null;
      document.getElementById('revealStage').innerHTML = '<div style="color:var(--text-muted);font-size:0.9rem;">초기화되었습니다. 상자를 선택해 단계별로 개봉해 보세요!</div>';
      document.getElementById('simLogBox').innerHTML = '<div class="sim-log-item">초기화되었습니다.</div>';
      updateWallet();
    }

    window.addEventListener('DOMContentLoaded', updateWallet);
  </script>
</body></html>`;

  fs.writeFileSync(path.join(dir, 'index.html'), pageHeader + '\n' + mainHtml + '\n' + footerHtml + '\n' + packScript, 'utf8');
}

module.exports = { buildMetaRedirect, buildTaxCalcPage, buildPackSimPage };
