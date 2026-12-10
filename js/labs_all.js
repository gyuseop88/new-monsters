// 2~8단원 교과서 핵심 가상실험 7종 통합 엔진 (탐구 과정 + 인터랙티브 장치 + 자동 그래프 + 4대 유의미성 S/A 판정)
window.LabsAll = (() => {
  let curUnit = 2;
  let s = {};

  function open(unit) {
    if (unit === 1) {
      VirtualLab.open();
      return;
    }
    curUnit = unit;
    initSession(unit);
    renderLabModal();
  }

  function initSession(u) {
    if (u === 2) {
      const minerals = [
        { name: '방해석', streak: '흰색', hard: '못에 긁힘(무름)', magnet: '반응 없음', acid: '거품(CO₂) 발생!', target: true },
        { name: '석영', streak: '흰색(긁히지 않음)', hard: '못보다 단단함', magnet: '반응 없음', acid: '반응 없음', target: false },
        { name: '자철석', streak: '검은색', hard: '못보다 단단함', magnet: '자석에 강하게 붙음!', acid: '반응 없음', target: false },
        { name: '흑운모', streak: '흰색', hard: '손톱/못에 긁힘', magnet: '반응 없음', acid: '반응 없음', target: false }
      ].sort(() => Math.random() - 0.5);
      const map = { A: minerals[0], B: minerals[1], C: minerals[2], D: minerals[3] };
      const ansKey = Object.keys(map).find(k => map[k].target);
      s = { map, ansKey, sel: 'A', tested: { A: {}, B: {}, C: {}, D: {} }, totalTests: 0, chosen: null };
    } else if (u === 3) {
      s = { angle: 30, medium: 'water', records: [], chosen: null };
    } else if (u === 4) {
      s = { sample: 'cu', polarity: 1, powerOn: false, progress: 0, records: [], chosen: null };
    } else if (u === 5) {
      s = { light: 1, temp: 25, co2: '보통', fixedTemp: null, fixedCo2: null, varViolated: false, records: [], chosen: null };
    } else if (u === 6) {
      // 4 tubes: A(녹말+물 37℃), B(녹말+침 37℃), C(녹말+침 0℃), D(녹말+끓인침 37℃)
      s = {
        tubes: {
          A: { label: 'A: 녹말 + 증류수 (37℃)', iodine: '청람색 (녹말 있음)', benedict: '청색 (변화 없음)', iColor: '#1e3a8a', bColor: '#38bdf8' },
          B: { label: 'B: 녹말 + 침 (37℃)', iodine: '갈색 (녹말 분해됨!)', benedict: '황적색 (엿당 생성!)', iColor: '#b45309', bColor: '#ea580c' },
          C: { label: 'C: 녹말 + 침 (0℃ 얼음물)', iodine: '청람색 (분해 안 됨)', benedict: '청색 (변화 없음)', iColor: '#1e3a8a', bColor: '#38bdf8' },
          D: { label: 'D: 녹말 + 끓인 침 (37℃)', iodine: '청람색 (효소 변성)', benedict: '청색 (변화 없음)', iColor: '#1e3a8a', bColor: '#38bdf8' }
        },
        tested: {},
        chosen: null
      };
    } else if (u === 7) {
      s = { resistance: 10, fixedR: null, varViolated: false, voltage: 3.0, records: [], chosen: null };
    } else if (u === 8) {
      s = { dist: 1, records: [], chosen: null };
    }
  }

  function renderLabModal() {
    const titles = {
      2: 'Ⅱ단원 지층 산맥 가상실험 — 광물 특성 관찰·판별',
      3: 'Ⅲ단원 무지개 호수 가상실험 — 빛의 반사와 굴절',
      4: 'Ⅳ단원 블록 섬 가상실험 — 전기력으로 이온의 이동 관찰',
      5: 'Ⅴ단원 초록 들판 가상실험 — 환경요인과 광합성의 관계',
      6: 'Ⅵ단원 숨결 경기장 가상실험 — 침의 소화 작용 (효소·온도 대조)',
      7: 'Ⅶ단원 번개 댐 가상실험 — 저항·전류·전압의 관계 (옴의 법칙)',
      8: 'Ⅷ단원 별빛 고원 가상실험 — 거리에 따른 빛의 세기'
    };

    let html = '';
    if (curUnit === 2) html = buildUnit2();
    else if (curUnit === 3) html = buildUnit3();
    else if (curUnit === 4) html = buildUnit4();
    else if (curUnit === 5) html = buildUnit5();
    else if (curUnit === 6) html = buildUnit6();
    else if (curUnit === 7) html = buildUnit7();
    else if (curUnit === 8) html = buildUnit8();

    App.openInfoModal(`🔬 ${titles[curUnit]}`, html);
    if (curUnit === 3) drawUnit3Optics();
    if (curUnit === 4) drawUnit4Ions();
    if (curUnit === 5) drawSimpleGraph('lab5-graph', s.records, '빛의 세기(단계)', '기포 수(개/분)', 5.5, 45);
    if (curUnit === 7) drawSimpleGraph('lab7-graph', s.records, '전압 (V)', '전류 (A)', 10, 1.8);
    if (curUnit === 8) drawSimpleGraph('lab8-graph', s.records, '거리 (m)', '빛의 세기 (lx)', 4.5, 1100);
  }

  // ===== UNIT 2: MINERAL IDENTIFICATION =====
  function buildUnit2() {
    const cur = s.tested[s.sel] || {};
    return `
      <div class="info-strip" style="margin-top:0;margin-bottom:12px;">
        <b>미션:</b> 지층 산맥의 미지 광물 <b>A~D</b>에 4가지 도구를 테스트하여 <b>방해석</b>(묽은 염산에 거품 반응 + 흰색 조흔)을 찾아내세요! (S등급 조건: 3종 이상 광물 테스트 + 8회 이상 관찰 + 정답 결론)
      </div>
      <div class="coin-selector">
        <label>광물 선택:</label>
        <div class="btn-group">
          ${['A','B','C','D'].map(k => `<button class="coin-btn ${s.sel===k?'active':''}" onclick="LabsAll.u2Sel('${k}')">🪨 광물 ${k}</button>`).join('')}
        </div>
      </div>
      <div class="social-box">
        <b>현재 시료: 광물 ${s.sel}</b> — 테스트 도구를 클릭하세요:
        <div class="stake-row">
          <button class="btn sm primary" onclick="LabsAll.u2Test('streak')">✏️ 조흔판 긁기</button>
          <button class="btn sm primary" onclick="LabsAll.u2Test('hard')">🔩 쇠못 긁기(굳기)</button>
          <button class="btn sm primary" onclick="LabsAll.u2Test('magnet')">🧲 자석 대보기</button>
          <button class="btn sm accent" onclick="LabsAll.u2Test('acid')">💧 묽은 염산 반응</button>
        </div>
        <div style="font-size:13px;line-height:1.7;">
          조흔색: <b>${cur.streak || '미측정'}</b> · 굳기: <b>${cur.hard || '미측정'}</b> · 자성: <b>${cur.magnet || '미측정'}</b> · 염산: <b>${cur.acid || '미측정'}</b>
        </div>
      </div>
      <table class="lab-table" style="margin-bottom:12px;">
        <thead><tr><th>시료</th><th>조흔색</th><th>굳기</th><th>자성</th><th>염산 반응</th></tr></thead>
        <tbody>
          ${['A','B','C','D'].map(k => {
            const t = s.tested[k];
            return `<tr><td><b>광물 ${k}</b></td><td>${t.streak||'-'}</td><td>${t.hard||'-'}</td><td>${t.magnet||'-'}</td><td>${t.acid||'-'}</td></tr>`;
          }).join('')}
        </tbody>
      </table>
      <div class="social-box">
        <b>결론 제출:</b> 방해석은 어느 광물인가요?
        <div class="stake-row">
          ${['A','B','C','D'].map(k => `<button class="coin-btn ${s.chosen===k?'active':''}" onclick="LabsAll.setChosen('${k}')">광물 ${k}</button>`).join('')}
        </div>
        <button class="btn primary" onclick="LabsAll.gradeUnit2()">🔬 실험 보고서 제출 & 판정</button>
      </div>
      <div id="lab-sub-grade"></div>
    `;
  }
  function u2Sel(k) { s.sel = k; renderLabModal(); }
  function u2Test(prop) {
    s.tested[s.sel][prop] = s.map[s.sel][prop];
    s.totalTests++;
    renderLabModal();
  }
  function gradeUnit2() {
    if (!s.chosen) { App.toast('방해석 광물을 선택해 주세요!'); return; }
    const testedMinerals = ['A','B','C','D'].filter(k => Object.keys(s.tested[k]).length >= 2).length;
    finishGrade(2, 'Ⅱ단원: 지층 산맥 광물 특성 판별', [
      { name: '반복 관찰 (6회 이상)', pass: s.totalTests >= 6, msg: s.totalTests >= 6 ? '충분한 특성 관찰 완료!' : '도구를 6회 이상 사용해 충분히 관찰해 보세요.' },
      { name: '비교 분석 (3종 이상)', pass: testedMinerals >= 3, msg: testedMinerals >= 3 ? '여러 광물을 비교했습니다!' : '광물 3종 이상을 비교해야 정확히 구별할 수 있어요.' },
      { name: '염산·조흔 확인', pass: !!s.tested[s.ansKey].acid, msg: s.tested[s.ansKey].acid ? '방해석의 핵심 염산 반응을 확인했습니다!' : '염산 반응 테스트를 꼭 수행해 보세요.' },
      { name: '결론 일치', pass: s.chosen === s.ansKey, msg: s.chosen === s.ansKey ? `정답! 광물 ${s.ansKey}가 방해석입니다!` : `표를 다시 보세요! 염산에 거품이 난 광물 ${s.ansKey}가 방해석입니다.` }
    ]);
  }

  // ===== UNIT 3: LIGHT REFLECTION & REFRACTION =====
  function buildUnit3() {
    const n = s.medium === 'water' ? 1.33 : 1.50;
    const rad = s.angle * Math.PI / 180;
    const refr = +(Math.asin(Math.sin(rad) / n) * 180 / Math.PI).toFixed(1);
    return `
      <div class="info-strip" style="margin-top:0;margin-bottom:10px;">
        <b>미션:</b> 레이저 입사각을 <b>3단계 이상</b> 바꾸며 반사각과 굴절각을 기록하고, 빛의 반사·굴절 법칙을 입증하세요!
      </div>
      <div class="lab-bench-layout">
        <div>
          <canvas id="lab3-canvas" width="440" height="270" style="width:100%;border:2px solid #cbd5e1;border-radius:12px;background:#0f172a;"></canvas>
          <div class="social-box" style="margin-top:8px;">
            <label style="font-weight:800;font-size:13px;">입사각 조절: <b>${s.angle}°</b></label>
            <input type="range" min="15" max="75" step="5" value="${s.angle}" style="width:100%;" oninput="LabsAll.u3Angle(this.value)" />
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;flex-wrap:wrap;gap:6px;">
              <span style="font-size:13px;">반사각: <b>${s.angle}°</b> · 굴절각(공기→${s.medium==='water'?'물':'유리'}): <b>${refr}°</b></span>
              <button class="btn sm accent" onclick="LabsAll.u3Record()">📋 각도 기록 (${s.records.length}회)</button>
            </div>
          </div>
        </div>
        <div>
          <table class="lab-table">
            <thead><tr><th>입사각</th><th>반사각</th><th>굴절각</th></tr></thead>
            <tbody>
              ${s.records.length ? s.records.map(r => `<tr><td>${r.inc}°</td><td><b>${r.ref}°</b></td><td><b>${r.refr}°</b></td></tr>`).join('') : '<tr><td colspan="3" style="padding:18px;color:#64748b;">입사각을 바꿔 3회 이상 기록하세요.</td></tr>'}
            </tbody>
          </table>
          <div class="social-box" style="margin-top:10px;">
            <b>결론 선택:</b>
            <select id="u3-concl" style="width:100%;padding:8px;border-radius:8px;margin:6px 0;">
              <option value="">실험 결과와 일치하는 결론 선택</option>
              <option value="ok">입사각과 반사각은 항상 같고, 공기→물에서는 굴절각이 입사각보다 작다.</option>
              <option value="no1">입사각이 커질수록 반사각은 작아진다.</option>
              <option value="no2">공기에서 물로 들어갈 때 굴절각이 입사각보다 항상 크다.</option>
            </select>
            <button class="btn primary" onclick="LabsAll.gradeUnit3()">🔬 제출 및 판정</button>
          </div>
        </div>
      </div>
      <div id="lab-sub-grade"></div>
    `;
  }
  function u3Angle(v) { s.angle = parseInt(v, 10); renderLabModal(); }
  function u3Record() {
    const n = s.medium === 'water' ? 1.33 : 1.50;
    const rad = s.angle * Math.PI / 180;
    const noise = +(Math.random() * 0.8 - 0.4).toFixed(1);
    const refr = +(Math.asin(Math.sin(rad) / n) * 180 / Math.PI + noise).toFixed(1);
    s.records.push({ inc: s.angle, ref: +(s.angle + noise * 0.5).toFixed(1), refr });
    renderLabModal();
  }
  function drawUnit3Optics() {
    const cv = document.getElementById('lab3-canvas');
    if (!cv) return;
    const g = cv.getContext('2d');
    const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2;
    g.clearRect(0, 0, W, H);
    // Air top, Water bottom
    g.fillStyle = '#0f172a'; g.fillRect(0, 0, W, cy);
    g.fillStyle = '#0c4a6e'; g.fillRect(0, cy, W, cy);
    g.strokeStyle = '#38bdf8'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, cy); g.lineTo(W, cy); g.stroke();
    // Normal line
    g.strokeStyle = 'rgba(255,255,255,0.45)'; g.setLineDash([5, 4]);
    g.beginPath(); g.moveTo(cx, 12); g.lineTo(cx, H - 12); g.stroke();
    g.setLineDash([]);
    // Rays
    const rad = s.angle * Math.PI / 180;
    const n = s.medium === 'water' ? 1.33 : 1.50;
    const refrRad = Math.asin(Math.sin(rad) / n);
    const L = 120;
    // Incident ray (top-left -> center)
    g.strokeStyle = '#facc15'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx - Math.sin(rad) * L, cy - Math.cos(rad) * L); g.lineTo(cx, cy); g.stroke();
    // Reflected ray (center -> top-right)
    g.strokeStyle = '#fb923c'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(rad) * L, cy - Math.cos(rad) * L); g.stroke();
    // Refracted ray (center -> bottom-right)
    g.strokeStyle = '#4ade80'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(refrRad) * L, cy + Math.cos(refrRad) * L); g.stroke();

    g.fillStyle = '#e2e8f0'; g.font = 'bold 12px sans-serif';
    g.fillText('공기 (입사광·반사광)', 12, 22);
    g.fillText('물 (굴절광)', 12, cy + 22);
    g.fillText(`입사각 ${s.angle}°`, cx - 80, cy - 35);
    g.fillText(`굴절각 ${(refrRad*180/Math.PI).toFixed(1)}°`, cx + 14, cy + 52);
  }
  function gradeUnit3() {
    const val = document.getElementById('u3-concl').value;
    if (!val) { App.toast('결론을 선택하세요!'); return; }
    const uniq = new Set(s.records.map(r => r.inc)).size;
    finishGrade(3, 'Ⅲ단원: 빛의 반사와 굴절', [
      { name: '반복 측정 (3회 이상)', pass: s.records.length >= 3, msg: s.records.length >= 3 ? '충분한 측정 완료!' : '3회 이상 각도를 기록해 보세요.' },
      { name: '변인 조작 (3개 이상 각도)', pass: uniq >= 3, msg: uniq >= 3 ? '입사각을 3단계 이상 바꿨습니다!' : '서로 다른 입사각 3개 이상을 측정해야 경향을 알 수 있어요.' },
      { name: '반사·굴절 비교', pass: s.records.length >= 1, msg: '반사각과 굴절각을 동시 측정했습니다.' },
      { name: '결론 일치', pass: val === 'ok', msg: val === 'ok' ? '정확합니다! 입사각=반사각, 공기→물에서는 굴절각<입사각!' : '그래프와 레이저 경로를 다시 확인해 보세요!' }
    ]);
  }

  // ===== UNIT 4: ION MIGRATION =====
  function buildUnit4() {
    return `
      <div class="info-strip" style="margin-top:0;margin-bottom:10px;">
        <b>미션:</b> 파란색 <b>황산 구리(Ⅱ)</b>와 보라색 <b>과망가니즈산 칼륨</b> 수용액에 전류를 흘려 색을 띠는 이온이 어느 극으로 이동하는지 관찰하세요!
      </div>
      <canvas id="lab4-canvas" width="600" height="170" style="width:100%;border:2px solid #cbd5e1;border-radius:12px;background:#f8fafc;margin-bottom:10px;"></canvas>
      <div class="social-box">
        <div class="stake-row">
          <button class="coin-btn ${s.sample==='cu'?'active':''}" onclick="LabsAll.u4Set('sample','cu')">🔵 황산 구리(Ⅱ) (Cu²⁺)</button>
          <button class="coin-btn ${s.sample==='mn'?'active':''}" onclick="LabsAll.u4Set('sample','mn')">🟣 과망가니즈산 칼륨 (MnO₄⁻)</button>
          <button class="btn sm secondary" onclick="LabsAll.u4Flip()">🔁 전극 극성 반전 (${s.polarity===1?'좌(-) / 우(+)':'좌(+) / 우(-)'})</button>
          <button class="btn sm primary" onclick="LabsAll.u4Run()">⚡ 전원 ON (이온 이동 관찰 & 기록)</button>
        </div>
        <div style="font-size:13px;color:#334155;">기록된 관찰: <b>${s.records.length}회</b> ${s.records.map(r => `[${r.name} → ${r.dir}]`).join(' ')}</div>
      </div>
      <div class="social-box">
        <b>결론 선택:</b>
        <select id="u4-concl" style="width:100%;padding:8px;border-radius:8px;margin:6px 0;">
          <option value="">관찰 결과와 일치하는 결론 선택</option>
          <option value="ok">파란색 Cu²⁺(양이온)은 (-)극으로, 보라색 MnO₄⁻(음이온)은 (+)극으로 이동한다.</option>
          <option value="no1">파란색 Cu²⁺은 (+)극으로, 보라색 MnO₄⁻은 (-)극으로 이동한다.</option>
          <option value="no2">이온은 전하를 띠지 않아 어느 극으로도 이동하지 않는다.</option>
        </select>
        <button class="btn primary" onclick="LabsAll.gradeUnit4()">🔬 제출 및 판정</button>
      </div>
      <div id="lab-sub-grade"></div>
    `;
  }
  function u4Set(k, v) { s[k] = v; s.progress = 0; renderLabModal(); }
  function u4Flip() { s.polarity *= -1; s.progress = 0; renderLabModal(); }
  function u4Run() {
    s.progress = 1;
    const isCu = s.sample === 'cu';
    const targetPole = isCu ? '(-)극' : '(+)극';
    s.records.push({ sample: s.sample, pol: s.polarity, name: isCu ? '파란색 Cu²⁺' : '보라색 MnO₄⁻', dir: targetPole });
    renderLabModal();
  }
  function drawUnit4Ions() {
    const cv = document.getElementById('lab4-canvas');
    if (!cv) return;
    const g = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    // Filter paper
    g.fillStyle = '#fff'; g.fillRect(60, 35, W - 120, 100);
    g.strokeStyle = '#94a3b8'; g.lineWidth = 2; g.strokeRect(60, 35, W - 120, 100);
    // Electrodes
    const leftMinus = s.polarity === 1;
    g.fillStyle = leftMinus ? '#2563eb' : '#dc2626'; g.fillRect(42, 45, 22, 80);
    g.fillStyle = leftMinus ? '#dc2626' : '#2563eb'; g.fillRect(W - 64, 45, 22, 80);
    g.fillStyle = '#fff'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center';
    g.fillText(leftMinus ? '-' : '+', 53, 92);
    g.fillText(leftMinus ? '+' : '-', W - 53, 92);

    // Ion band
    const isCu = s.sample === 'cu';
    const moveDir = (isCu ? -1 : 1) * s.polarity; // -1 = left, +1 = right
    const shift = s.progress * moveDir * 140;
    const cx = W / 2 + shift;
    g.fillStyle = isCu ? 'rgba(37, 99, 235, 0.72)' : 'rgba(147, 51, 234, 0.72)';
    g.beginPath(); g.ellipse(cx, 85, 36, 42, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 13px sans-serif';
    g.fillText(isCu ? 'Cu²⁺' : 'MnO₄⁻', cx, 90);
    if (s.progress > 0) {
      g.fillStyle = '#1e293b'; g.font = 'bold 13px sans-serif';
      g.fillText(moveDir < 0 ? '◀ 왼쪽 극으로 이동!' : '오른쪽 극으로 이동! ▶', W / 2, 24);
    }
    g.textAlign = 'left';
  }
  function gradeUnit4() {
    const val = document.getElementById('u4-concl').value;
    if (!val) { App.toast('결론을 선택하세요!'); return; }
    const hasCu = s.records.some(r => r.sample === 'cu');
    const hasMn = s.records.some(r => r.sample === 'mn');
    const pols = new Set(s.records.map(r => r.pol)).size;
    finishGrade(4, 'Ⅳ단원: 전기력으로 이온의 이동 관찰', [
      { name: '반복 관찰 (3회 이상)', pass: s.records.length >= 3, msg: s.records.length >= 3 ? '충분한 반복 관찰 완료!' : '3회 이상 전원을 켜 이동을 관찰해 보세요.' },
      { name: '양이온·음이온 비교', pass: hasCu && hasMn, msg: hasCu && hasMn ? 'Cu²⁺와 MnO₄⁻를 모두 비교했습니다!' : '파란색(Cu²⁺)과 보라색(MnO₄⁻) 두 시료를 모두 실험하세요.' },
      { name: '극성 반전 검증', pass: pols >= 2, msg: pols >= 2 ? '전극 극성을 반전해도 반대 극으로 이동함을 확인!' : '전극 극성을 반전시켜 이동 방향이 바뀌는지 확인해 보세요!' },
      { name: '결론 일치', pass: val === 'ok', msg: val === 'ok' ? '정확합니다! 양이온은 (-)극, 음이온은 (+)극으로 이동!' : '색 띠가 어느 극으로 움직였는지 다시 관찰해 보세요.' }
    ]);
  }

  // ===== UNIT 5: PHOTOSYNTHESIS FACTORS =====
  function buildUnit5() {
    return `
      <div class="info-strip" style="margin-top:0;margin-bottom:10px;">
        <b>미션:</b> 온도(25℃)와 CO₂ 농도를 <b>일정하게 통제</b>한 채 <b>빛의 세기(1~5단계)</b>만 바꿔 검정말 기포 수를 측정하세요!
      </div>
      <div class="lab-bench-layout">
        <div class="social-box">
          <label style="font-weight:800;font-size:13px;">☀️ 빛의 세기 (조작 변인): <b>${s.light}단계</b></label>
          <input type="range" min="1" max="5" step="1" value="${s.light}" style="width:100%;margin-bottom:8px;" oninput="LabsAll.u5Set('light', Number(this.value))" />
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
            <div>
              <label style="font-size:12px;font-weight:700;">수조 온도 (통제 변인)</label>
              <select style="width:100%;padding:6px;border-radius:6px;" onchange="LabsAll.u5Set('temp', Number(this.value))">
                <option value="25" ${s.temp===25?'selected':''}>25℃ (권장 고정)</option>
                <option value="10" ${s.temp===10?'selected':''}>10℃</option>
                <option value="45" ${s.temp===45?'selected':''}>45℃ (고온)</option>
              </select>
            </div>
            <div>
              <label style="font-size:12px;font-weight:700;">CO₂ 농도 (통제 변인)</label>
              <select style="width:100%;padding:6px;border-radius:6px;" onchange="LabsAll.u5Set('co2', this.value)">
                <option value="보통" ${s.co2==='보통'?'selected':''}>보통 (권장 고정)</option>
                <option value="높음" ${s.co2==='높음'?'selected':''}>높음</option>
              </select>
            </div>
          </div>
          <button class="btn accent" onclick="LabsAll.u5Measure()">🫧 1분간 산소 기포 수 측정 & 기록 (${s.records.length}회)</button>
          <div style="margin-top:8px;font-size:12.5px;color:${s.varViolated?'#dc2626':'#15803d'};font-weight:700;">
            ${s.varViolated ? '⚠️ 주의: 중간에 온도나 CO₂를 바꿔 변인 통제가 깨졌습니다!' : '✅ 통제 변인(온도·CO₂) 유지 중'}
          </div>
        </div>
        <div>
          <canvas id="lab5-graph" width="380" height="200" style="width:100%;border:2px solid #cbd5e1;border-radius:10px;background:#fff;"></canvas>
          <div class="social-box" style="margin-top:8px;">
            <b>결론 선택:</b>
            <select id="u5-concl" style="width:100%;padding:8px;border-radius:8px;margin:6px 0;">
              <option value="">그래프 경향과 일치하는 결론</option>
              <option value="ok">빛의 세기가 셀수록 광합성량(기포 수)이 증가하다가 일정 세기 이상에서 일정해진다.</option>
              <option value="no1">빛의 세기가 셀수록 광합성량이 계속 줄어든다.</option>
              <option value="no2">빛의 세기는 광합성량과 전혀 관계가 없다.</option>
            </select>
            <button class="btn primary" onclick="LabsAll.gradeUnit5()">🔬 제출 및 판정</button>
          </div>
        </div>
      </div>
      <div id="lab-sub-grade"></div>
    `;
  }
  function u5Set(k, v) { s[k] = v; renderLabModal(); }
  function u5Measure() {
    if (s.fixedTemp === null) { s.fixedTemp = s.temp; s.fixedCo2 = s.co2; }
    else if (s.temp !== s.fixedTemp || s.co2 !== s.fixedCo2) s.varViolated = true;
    const base = [0, 8, 17, 26, 33, 34][s.light];
    const tFactor = s.temp === 25 ? 1 : s.temp === 10 ? 0.55 : 0.3;
    const y = Math.max(1, Math.round(base * tFactor + (Math.random() * 3 - 1.5)));
    s.records.push({ x: s.light, y });
    renderLabModal();
  }
  function gradeUnit5() {
    const val = document.getElementById('u5-concl').value;
    if (!val) { App.toast('결론을 선택하세요!'); return; }
    const uniq = new Set(s.records.map(r => r.x)).size;
    finishGrade(5, 'Ⅴ단원: 환경요인과 광합성의 관계', [
      { name: '반복 측정 (4회 이상)', pass: s.records.length >= 4, msg: s.records.length >= 4 ? '충분한 기포 측정 완료!' : '4회 이상 측정해 보세요.' },
      { name: '변인 통제 (온도·CO₂ 고정)', pass: !s.varViolated && s.records.length > 0, msg: !s.varViolated ? '조작 변인(빛) 외 조건을 완벽히 통제!' : '그냥 간부처럼 온도/CO₂를 동시에 바꿨어요!' },
      { name: '경향성 (3단계 이상 빛)', pass: uniq >= 3, msg: uniq >= 3 ? '3단계 이상 빛의 세기를 비교했습니다!' : '빛의 세기를 3단계 이상 바꿔 측정하세요.' },
      { name: '결론 일치', pass: val === 'ok', msg: val === 'ok' ? '정답! 빛이 셀수록 증가하다 일정해집니다!' : '그래프 모양을 다시 확인해 보세요.' }
    ]);
  }

  // ===== UNIT 6: SALIVA DIGESTION =====
  function buildUnit6() {
    return `
      <div class="info-strip" style="margin-top:0;margin-bottom:10px;">
        <b>미션:</b> 시험관 A~D에 <b>아이오딘 용액(녹말 검출)</b>과 <b>베네딕트 용액+가열(엿당 검출)</b>을 떨어뜨려 침의 소화 작용 조건을 밝히세요!
      </div>
      <div class="party-list" style="margin-bottom:12px;">
        ${['A','B','C','D'].map(k => {
          const tb = s.tubes[k];
          const res = s.tested[k] || {};
          return `<div class="social-box" style="margin:0;">
            <b>🧪 ${tb.label}</b>
            <div style="display:flex;gap:6px;margin:8px 0;">
              <button class="btn sm primary" onclick="LabsAll.u6Test('${k}','iodine')">아이오딘 반응</button>
              <button class="btn sm accent" onclick="LabsAll.u6Test('${k}','benedict')">베네딕트+가열</button>
            </div>
            <div style="font-size:12.5px;line-height:1.6;">
              아이오딘: <b style="color:${res.iodine?tb.iColor:'#64748b'}">${res.iodine || '미실험'}</b><br/>
              베네딕트: <b style="color:${res.benedict?tb.bColor:'#64748b'}">${res.benedict || '미실험'}</b>
            </div>
          </div>`;
        }).join('')}
      </div>
      <div class="social-box">
        <b>결론 선택:</b> 녹말이 엿당으로 완전히 분해된 시험관과 그 까닭은?
        <select id="u6-concl" style="width:100%;padding:8px;border-radius:8px;margin:6px 0;">
          <option value="">실험 결과와 일치하는 결론</option>
          <option value="ok">시험관 B — 침 속 아밀레이스가 체온(37℃)에서 녹말을 엿당으로 분해했다.</option>
          <option value="no1">시험관 D — 침을 100℃로 끓일수록 소화가 가장 잘 일어난다.</option>
          <option value="no2">시험관 A — 증류수만 넣어도 녹말이 엿당으로 분해된다.</option>
        </select>
        <button class="btn primary" onclick="LabsAll.gradeUnit6()">🔬 제출 및 판정</button>
      </div>
      <div id="lab-sub-grade"></div>
    `;
  }
  function u6Test(tube, kind) {
    if (!s.tested[tube]) s.tested[tube] = {};
    s.tested[tube][kind] = s.tubes[tube][kind];
    renderLabModal();
  }
  function gradeUnit6() {
    const val = document.getElementById('u6-concl').value;
    if (!val) { App.toast('결론을 선택하세요!'); return; }
    const count = Object.values(s.tested).reduce((acc, o) => acc + Object.keys(o).length, 0);
    const all4 = ['A','B','C','D'].every(k => s.tested[k] && Object.keys(s.tested[k]).length >= 1);
    const hasBothB = s.tested.B && s.tested.B.iodine && s.tested.B.benedict;
    finishGrade(6, 'Ⅵ단원: 침의 소화 작용 탐구', [
      { name: '대조군 포함 4개 시험관 확인', pass: all4, msg: all4 ? 'A~D 대조 실험을 모두 비교했습니다!' : 'A~D 4개 시험관을 모두 테스트해야 대조가 완성돼요.' },
      { name: '두 시약 교차 검증(B)', pass: !!hasBothB, msg: hasBothB ? '녹말 소실(아이오딘)과 엿당 생성(베네딕트)을 모두 입증!' : '시험관 B에 아이오딘과 베네딕트를 둘 다 확인해 보세요.' },
      { name: '충분한 측정 (6회 이상)', pass: count >= 6, msg: count >= 6 ? '꼼꼼한 실험 기록!' : '최소 6회 이상 시약 반응을 확인해 보세요.' },
      { name: '결론 일치', pass: val === 'ok', msg: val === 'ok' ? '정확합니다! 침 속 아밀레이스는 체온(37℃)에서 활발합니다!' : '베네딕트 반응에서 황적색이 나온 시험관을 다시 보세요!' }
    ]);
  }

  // ===== UNIT 7: OHM'S LAW (V, I, R) =====
  function buildUnit7() {
    const curI = +(s.voltage / s.resistance).toFixed(2);
    return `
      <div class="info-strip" style="margin-top:0;margin-bottom:10px;">
        <b>미션:</b> 저항(Ω)을 <b>하나로 고정</b>하고 전압(V)을 3단계 이상 높이며 전류(A)를 측정해 <b>옴의 법칙(V = IR)</b>을 입증하세요!
      </div>
      <div class="lab-bench-layout">
        <div class="social-box">
          <div style="margin-bottom:8px;">
            <label style="font-size:13px;font-weight:800;">저항 선택 (통제 변인): </label>
            <select style="padding:6px;border-radius:6px;" onchange="LabsAll.u7Set('resistance', Number(this.value))">
              <option value="5" ${s.resistance===5?'selected':''}>5 Ω</option>
              <option value="10" ${s.resistance===10?'selected':''}>10 Ω (권장)</option>
              <option value="20" ${s.resistance===20?'selected':''}>20 Ω</option>
            </select>
          </div>
          <label style="font-size:13px;font-weight:800;">⚡ 전원 전압 (조작 변인): <b>${s.voltage.toFixed(1)} V</b></label>
          <input type="range" min="1.5" max="9.0" step="1.5" value="${s.voltage}" style="width:100%;margin:6px 0;" oninput="LabsAll.u7Set('voltage', Number(this.value))" />
          <div class="scale-screen" style="font-size:20px;margin:8px 0;">전압 ${s.voltage.toFixed(1)} V → 전류 약 ${curI.toFixed(2)} A</div>
          <button class="btn accent" onclick="LabsAll.u7Measure()">⚡ 전류 측정 & 기록 (${s.records.length}회)</button>
          <div style="margin-top:6px;font-size:12px;color:${s.varViolated?'#dc2626':'#15803d'};font-weight:700;">
            ${s.varViolated ? '⚠️ 저항을 중간에 바꿔 통제가 깨졌습니다!' : '✅ 저항 고정(변인 통제) 양호'}
          </div>
        </div>
        <div>
          <canvas id="lab7-graph" width="380" height="200" style="width:100%;border:2px solid #cbd5e1;border-radius:10px;background:#fff;"></canvas>
          <div class="social-box" style="margin-top:8px;">
            <b>결론 선택:</b>
            <select id="u7-concl" style="width:100%;padding:8px;border-radius:8px;margin:6px 0;">
              <option value="">그래프와 일치하는 결론</option>
              <option value="ok">저항이 일정할 때 전류는 전압에 비례(직선 그래프)한다.</option>
              <option value="no1">저항이 일정할 때 전압이 커질수록 전류가 줄어든다.</option>
              <option value="no2">전압을 바꿔도 전류는 항상 일정하다.</option>
            </select>
            <button class="btn primary" onclick="LabsAll.gradeUnit7()">🔬 제출 및 판정</button>
          </div>
        </div>
      </div>
      <div id="lab-sub-grade"></div>
    `;
  }
  function u7Set(k, v) { s[k] = v; renderLabModal(); }
  function u7Measure() {
    if (s.fixedR === null) s.fixedR = s.resistance;
    else if (s.resistance !== s.fixedR) s.varViolated = true;
    const noise = 1 + (Math.random() - 0.5) * 0.04;
    const iVal = +((s.voltage / s.resistance) * noise).toFixed(2);
    s.records.push({ x: s.voltage, y: iVal });
    renderLabModal();
  }
  function gradeUnit7() {
    const val = document.getElementById('u7-concl').value;
    if (!val) { App.toast('결론을 선택하세요!'); return; }
    const uniq = new Set(s.records.map(r => r.x)).size;
    finishGrade(7, 'Ⅶ단원: 전압과 전류의 관계 (옴의 법칙)', [
      { name: '반복 측정 (4회 이상)', pass: s.records.length >= 4, msg: s.records.length >= 4 ? '충분한 반복 측정 완료!' : '4회 이상 측정해 보세요.' },
      { name: '변인 통제 (저항 고정)', pass: !s.varViolated && s.records.length > 0, msg: !s.varViolated ? '저항을 고정하고 전압만 조작했습니다!' : '측정 도중 저항값을 바꾸면 안 됩니다!' },
      { name: '경향성 (3단계 이상 전압)', pass: uniq >= 3, msg: uniq >= 3 ? '직선 비례 경향을 충분히 확인했습니다!' : '전압을 3단계 이상 바꿔 측정하세요.' },
      { name: '결론 일치', pass: val === 'ok', msg: val === 'ok' ? '정확합니다! 전류는 전압에 비례합니다(I = V/R)!' : '직선 그래프를 다시 살펴보세요!' }
    ]);
  }

  // ===== UNIT 8: LIGHT INTENSITY VS DISTANCE =====
  function buildUnit8() {
    const lux = Math.round(1000 / (s.dist * s.dist));
    return `
      <div class="info-strip" style="margin-top:0;margin-bottom:10px;">
        <b>미션:</b> 별(광원)과의 거리를 <b>1m, 2m, 3m, 4m</b>로 멀리하며 조도 센서로 빛의 세기를 측정해 별의 밝기와 거리 관계를 찾으세요!
      </div>
      <div class="lab-bench-layout">
        <div class="social-box">
          <label style="font-size:13px;font-weight:800;">🔭 광원까지 거리: <b>${s.dist} m</b></label>
          <div class="stake-row">
            ${[1,2,3,4].map(d => `<button class="coin-btn ${s.dist===d?'active':''}" onclick="LabsAll.u8Dist(${d})">${d} m</button>`).join('')}
          </div>
          <div class="scale-screen" style="font-size:20px;margin:8px 0;">조도 센서: 약 ${lux} lx</div>
          <button class="btn accent" onclick="LabsAll.u8Measure()">🌟 빛의 세기 측정 & 기록 (${s.records.length}회)</button>
        </div>
        <div>
          <canvas id="lab8-graph" width="380" height="200" style="width:100%;border:2px solid #cbd5e1;border-radius:10px;background:#fff;"></canvas>
          <div class="social-box" style="margin-top:8px;">
            <b>결론 선택:</b>
            <select id="u8-concl" style="width:100%;padding:8px;border-radius:8px;margin:6px 0;">
              <option value="">그래프와 일치하는 결론</option>
              <option value="ok">거리가 2배, 3배 멀어질수록 빛의 세기는 1/4배, 1/9배(거리²에 반비례)로 줄어든다.</option>
              <option value="no1">거리가 멀어질수록 빛의 세기가 2배씩 커진다.</option>
              <option value="no2">거리가 2배 멀어지면 빛의 세기는 정확히 1/2배가 된다.</option>
            </select>
            <button class="btn primary" onclick="LabsAll.gradeUnit8()">🔬 제출 및 판정</button>
          </div>
        </div>
      </div>
      <div id="lab-sub-grade"></div>
    `;
  }
  function u8Dist(d) { s.dist = d; renderLabModal(); }
  function u8Measure() {
    const noise = 1 + (Math.random() - 0.5) * 0.04;
    const y = Math.round((1000 / (s.dist * s.dist)) * noise);
    s.records.push({ x: s.dist, y });
    renderLabModal();
  }
  function gradeUnit8() {
    const val = document.getElementById('u8-concl').value;
    if (!val) { App.toast('결론을 선택하세요!'); return; }
    const uniq = new Set(s.records.map(r => r.x)).size;
    finishGrade(8, 'Ⅷ단원: 거리에 따른 빛의 세기', [
      { name: '반복 측정 (4회 이상)', pass: s.records.length >= 4, msg: s.records.length >= 4 ? '충분한 측정 완료!' : '4회 이상 측정해 보세요.' },
      { name: '광원 고정 (변인 통제)', pass: s.records.length > 0, msg: '같은 밝기의 광원으로 거리에 따른 변화만 측정했습니다!' },
      { name: '경향성 (3단계 이상 거리)', pass: uniq >= 3, msg: uniq >= 3 ? '거리에 따른 1/d² 곡선 경향을 확인했습니다!' : '1m~4m 중 3가지 이상 거리에서 측정해 보세요.' },
      { name: '결론 일치', pass: val === 'ok', msg: val === 'ok' ? '정확합니다! 별의 밝기는 거리의 제곱에 반비례합니다!' : '1m(약 1000 lx)와 2m(약 250 lx) 값을 비교해 보세요!' }
    ]);
  }

  // ===== SHARED GRAPH & GRADING HELPERS =====
  function drawSimpleGraph(canvasId, records, xLabel, yLabel, maxX, maxY) {
    const cv = document.getElementById(canvasId);
    if (!cv) return;
    const g = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    const pL = 46, pR = 16, pT = 16, pB = 34;
    const gw = W - pL - pR, gh = H - pT - pB;
    g.strokeStyle = '#334155'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(pL, pT); g.lineTo(pL, pT + gh); g.lineTo(pL + gw, pT + gh); g.stroke();
    g.fillStyle = '#334155'; g.font = 'bold 11px sans-serif';
    g.fillText(yLabel, 6, 12);
    g.fillText(xLabel, pL + gw / 2 - 28, H - 8);

    const sorted = [...records].sort((a, b) => a.x - b.x);
    if (sorted.length > 1) {
      g.strokeStyle = '#2563eb'; g.lineWidth = 2;
      g.beginPath();
      sorted.forEach((pt, idx) => {
        const px = pL + (pt.x / maxX) * gw;
        const py = pT + gh - (Math.min(maxY, pt.y) / maxY) * gh;
        if (idx === 0) g.moveTo(px, py); else g.lineTo(px, py);
      });
      g.stroke();
    }
    sorted.forEach(pt => {
      const px = pL + (pt.x / maxX) * gw;
      const py = pT + gh - (Math.min(maxY, pt.y) / maxY) * gh;
      g.fillStyle = '#d97706';
      g.beginPath(); g.arc(px, py, 5, 0, Math.PI * 2); g.fill();
    });
  }

  function finishGrade(unit, title, items) {
    const score = items.filter(i => i.pass).length;
    const grade = score === 4 ? 'S' : score === 3 ? 'A' : 'R';
    if (grade === 'S' || grade === 'A') {
      App.onUnitLabComplete(unit, grade, {
        title,
        grade,
        goldCoin: `${unit}단원 핵심 입증`,
        recordCount: score,
        date: new Date().toLocaleDateString('ko-KR')
      });
    }
    const box = document.getElementById('lab-sub-grade');
    box.innerHTML = `
      <div class="lab-grade-result">
        <div class="grade-banner ${grade}">${grade === 'R' ? '재실험 안내' : grade + ' 등급 판정!'} (${score}/4 충족)</div>
        <div class="rubric-list">
          ${items.map(it => `<div class="rubric-item ${it.pass?'pass':'fail'}"><b>${it.pass?'✅':'❌'} ${it.name}</b><br/>${it.msg}</div>`).join('')}
        </div>
        <div style="font-size:14px;font-weight:700;margin-bottom:10px;">
          ${grade === 'S' ? '🎉 S등급 달성! 보상: 💎 진화 결정 +1 · 🪙 300 코인 · 연구 기록 저장!' : grade === 'A' ? '👍 A등급 달성! 보상: 🪙 150 코인 (S등급을 받으면 진화 결정을 얻어요!)' : '🔄 부족한 기준을 보완해 다시 제출해 보세요!'}
        </div>
        <button class="btn primary" onclick="App.closeInfoModal()">필드로 돌아가기</button>
      </div>
    `;
  }

  return {
    open, setChosen: k => { s.chosen = k; renderLabModal(); },
    u2Sel, u2Test, gradeUnit2,
    u3Angle, u3Record, gradeUnit3,
    u4Set, u4Flip, u4Run, gradeUnit4,
    u5Set, u5Measure, gradeUnit5,
    u6Test, gradeUnit6,
    u7Set, u7Measure, gradeUnit7,
    u8Dist, u8Measure, gradeUnit8
  };
})();
