// Ⅰ단원 현장 연구소 가상실험: 가짜 금화 판별 (밀도 측정 — 탐구 6단계 + 4대 유의미성 판정)
window.VirtualLab = (() => {
  const MATERIALS = [
    { name: '순금', density: 19.3, isGold: true, color: '#d97706' },
    { name: '구리(금도금)', density: 8.9, isGold: false, color: '#dc2626' },
    { name: '황동(금도금)', density: 8.5, isGold: false, color: '#2563eb' },
    { name: '알루미늄(금도금)', density: 2.7, isGold: false, color: '#16a34a' }
  ];

  const COIN_COLORS = { A: '#e11d48', B: '#2563eb', C: '#d97706', D: '#16a34a' };

  let state = null;

  function createSession() {
    // Shuffle which coin A~D is real pure gold so every student/attempt must actually experiment!
    const shuffled = [...MATERIALS].sort(() => Math.random() - 0.5);
    const coins = { A: shuffled[0], B: shuffled[1], C: shuffled[2], D: shuffled[3] };
    const goldLetter = Object.keys(coins).find(k => coins[k].isGold);
    return {
      step: 1,
      coins,
      goldLetter,
      hypothesisOk: false,
      variablesOk: false,
      selectedCoin: 'A',
      selectedQty: 1,
      tareOffset: +(0.28 + Math.random() * 0.35).toFixed(2), // Initial unzeroed scale error!
      isZeroed: false,
      usedUnzeroed: false,
      curMass: null,
      curVol: null,
      records: [],
      chosenAnswer: null
    };
  }

  function open() {
    state = createSession();
    document.getElementById('lab-modal').classList.remove('hidden');
    document.getElementById('lab-grade-result').classList.add('hidden');
    document.getElementById('conclusion-form').classList.remove('hidden');
    document.getElementById('var-feedback').classList.add('hidden');
    document.querySelectorAll('input[name="lab-hyp"]').forEach(el => (el.checked = false));
    document.getElementById('var-manip').value = '';
    document.getElementById('var-control').value = '';
    document.getElementById('var-measure').value = '';
    document.getElementById('concl-reason').value = '';
    document.querySelectorAll('#concl-coin-btns .coin-btn').forEach(b => b.classList.remove('active'));

    resetBenchUI();
    renderTable();
    goStep(1);
  }

  function close() {
    document.getElementById('lab-modal').classList.add('hidden');
  }

  function goStep(n) {
    state.step = n;
    document.querySelectorAll('.lab-step').forEach(s => s.classList.remove('active'));
    document.getElementById(`lab-step-${n}`).classList.add('active');
    document.querySelectorAll('#lab-stepper .step').forEach(el => {
      const sn = parseInt(el.dataset.step, 10);
      el.classList.toggle('active', sn === n);
      el.classList.toggle('done', sn < n);
    });
    if (n === 5) drawGraph();
  }

  function submitHypothesis() {
    const picked = document.querySelector('input[name="lab-hyp"]:checked');
    if (!picked) {
      App.toast('가설을 하나 선택해 주세요!');
      return;
    }
    if (picked.value !== 'correct') {
      App.toast('큐 박사: "질량만 재거나 가라앉는지만 보면 구리·황동도 똑같이 가라앉아! 단위 부피당 질량(밀도)을 생각해 보자."');
      return;
    }
    state.hypothesisOk = true;
    goStep(3);
  }

  function submitVariables() {
    const m = document.getElementById('var-manip').value;
    const c = document.getElementById('var-control').value;
    const d = document.getElementById('var-measure').value;
    const fb = document.getElementById('var-feedback');

    if (!m || !c || !d) {
      fb.textContent = '세 가지 변인을 모두 선택해 주세요!';
      fb.classList.remove('hidden');
      return;
    }
    if (c === 'daechung') {
      fb.textContent = '큐 박사: "어허, 대충 간부의 함정에 빠졌군! 영점을 맞추지 않으면 모든 측정값에 오차가 생겨 변인 통제가 깨져."';
      fb.classList.remove('hidden');
      return;
    }
    if (m !== 'sample' || d !== 'mass_vol') {
      fb.textContent = '큐 박사: "밀도를 구하려면 금화 종류·개수를 바꿔가며 질량(g)과 부피(cm³)를 측정해야 해!"';
      fb.classList.remove('hidden');
      return;
    }
    fb.classList.add('hidden');
    state.variablesOk = true;
    goStep(4);
  }

  function resetBenchUI() {
    state.curMass = null;
    state.curVol = null;
    const sd = document.getElementById('scale-display');
    const st = document.getElementById('scale-zero-status');
    sd.textContent = state.isZeroed ? '0.00 g' : `${state.tareOffset.toFixed(2)} g`;
    st.textContent = state.isZeroed ? '✅ 영점 정상 (0.00 g)' : '⚠️ 영점이 어긋나 있습니다! 영점을 맞추세요.';
    st.classList.toggle('ok', state.isZeroed);

    document.getElementById('water-level').style.height = '50%';
    document.getElementById('coin-drop').classList.remove('show');
    document.getElementById('cyl-after').textContent = '50.0 mL';
    document.getElementById('cyl-delta').textContent = '0.00 cm³';
    document.getElementById('btn-record-row').disabled = true;
    document.getElementById('current-measure-summary').textContent =
      `선택: 금화 ${state.selectedCoin} × ${state.selectedQty}개 — 질량과 부피를 측정하세요.`;
  }

  function bindEvents() {
    document.getElementById('btn-lab-close').addEventListener('click', close);

    document.querySelectorAll('#coin-btns .coin-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#coin-btns .coin-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.selectedCoin = btn.dataset.coin;
        resetBenchUI();
      });
    });

    document.querySelectorAll('#qty-btns .qty-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#qty-btns .qty-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.selectedQty = parseInt(btn.dataset.qty, 10);
        resetBenchUI();
      });
    });

    document.getElementById('btn-tare').addEventListener('click', () => {
      state.isZeroed = true;
      state.tareOffset = 0;
      resetBenchUI();
      App.toast('전자저울 영점을 0.00 g으로 맞췄습니다!');
    });

    document.getElementById('btn-weigh').addEventListener('click', () => {
      const mat = state.coins[state.selectedCoin];
      // Each coin has volume ~1.00 cm³ (realistic ±1.5% experimental error)
      const trueVol = state.selectedQty * 1.0;
      const noise = 1 + (Math.random() - 0.5) * 0.03;
      const rawMass = mat.density * trueVol * noise + (state.isZeroed ? 0 : state.tareOffset);
      if (!state.isZeroed) state.usedUnzeroed = true;
      state.curMass = +rawMass.toFixed(2);
      document.getElementById('scale-display').textContent = `${state.curMass.toFixed(2)} g`;
      updateMeasureSummary();
    });

    document.getElementById('btn-volume').addEventListener('click', () => {
      const noise = 1 + (Math.random() - 0.5) * 0.03;
      const dv = +(state.selectedQty * 1.0 * noise).toFixed(2);
      state.curVol = dv;
      const after = +(50.0 + dv).toFixed(2);
      document.getElementById('water-level').style.height = `${Math.min(90, 50 + dv * 9)}%`;
      document.getElementById('coin-drop').classList.add('show');
      document.getElementById('cyl-after').textContent = `${after.toFixed(2)} mL`;
      document.getElementById('cyl-delta').textContent = `${dv.toFixed(2)} cm³`;
      updateMeasureSummary();
    });

    document.getElementById('btn-record-row').addEventListener('click', () => {
      if (state.curMass == null || state.curVol == null) return;
      const density = +(state.curMass / state.curVol).toFixed(2);
      state.records.push({
        coin: state.selectedCoin,
        qty: state.selectedQty,
        mass: state.curMass,
        vol: state.curVol,
        density,
        zeroed: state.isZeroed
      });
      renderTable();
      resetBenchUI();
      App.toast(`금화 ${state.selectedCoin}(${state.selectedQty}개) 밀도 ${density} g/cm³ 기록 완료!`);
    });

    document.querySelectorAll('#concl-coin-btns .coin-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#concl-coin-btns .coin-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.chosenAnswer = btn.dataset.ans;
      });
    });

    document.getElementById('btn-grade-lab').addEventListener('click', gradeLab);
  }

  function updateMeasureSummary() {
    const el = document.getElementById('current-measure-summary');
    const btn = document.getElementById('btn-record-row');
    if (state.curMass != null && state.curVol != null) {
      const d = (state.curMass / state.curVol).toFixed(2);
      el.textContent = `금화 ${state.selectedCoin}(${state.selectedQty}개): ${state.curMass} g / ${state.curVol} cm³ → 밀도 ${d} g/cm³`;
      btn.disabled = false;
    } else if (state.curMass != null) {
      el.textContent = `질량 ${state.curMass} g 측정 완료! 이제 눈금실린더에 넣어 부피를 재세요.`;
    } else if (state.curVol != null) {
      el.textContent = `부피 ${state.curVol} cm³ 측정 완료! 이제 전자저울로 질량을 재세요.`;
    }
  }

  function renderTable() {
    const tbody = document.getElementById('lab-tbody');
    document.getElementById('record-count').textContent = state.records.length;
    if (state.records.length === 0) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="5">아직 기록된 데이터가 없습니다.</td></tr>';
      return;
    }
    tbody.innerHTML = state.records
      .map(
        r => `<tr>
          <td><b style="color:${COIN_COLORS[r.coin]}">금화 ${r.coin}</b></td>
          <td>${r.qty}개</td>
          <td>${r.mass.toFixed(2)}</td>
          <td>${r.vol.toFixed(2)}</td>
          <td><b>${r.density.toFixed(2)}</b>${r.zeroed ? '' : ' ⚠️'}</td>
        </tr>`
      )
      .join('');
  }

  function drawGraph() {
    const canvas = document.getElementById('lab-graph');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const padL = 56, padR = 24, padT = 22, padB = 42;
    const gw = W - padL - padR, gh = H - padT - padB;
    const maxV = 3.5, maxM = 65;

    // Grid
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    for (let v = 0; v <= 3.5; v += 0.5) {
      const x = padL + (v / maxV) * gw;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + gh); ctx.stroke();
    }
    for (let m = 0; m <= 60; m += 10) {
      const y = padT + gh - (m / maxM) * gh;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + gw, y); ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + gh);
    ctx.lineTo(padL + gw, padT + gh);
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('질량 (g)', 8, padT + 10);
    ctx.fillText('부피 (cm³)', padL + gw / 2 - 28, H - 10);
    for (let v = 0; v <= 3; v += 1) {
      const x = padL + (v / maxV) * gw;
      ctx.fillText(v.toFixed(1), x - 8, padT + gh + 18);
    }
    for (let m = 0; m <= 60; m += 20) {
      const y = padT + gh - (m / maxM) * gh;
      ctx.fillText(String(m), padL - 28, y + 4);
    }

    // Pure Gold reference dashed line (19.3 g/cm³)
    ctx.save();
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.35)';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padL, padT + gh);
    const refV = 3.2;
    ctx.lineTo(padL + (refV / maxV) * gw, padT + gh - ((refV * 19.3) / maxM) * gh);
    ctx.stroke();
    ctx.fillStyle = '#b45309';
    ctx.fillText('순금 기준선 (19.3)', padL + gw - 140, padT + 16);
    ctx.restore();

    // Group records by coin & plot trendline + points
    const grouped = { A: [], B: [], C: [], D: [] };
    state.records.forEach(r => grouped[r.coin].push(r));

    const summaryLines = [];
    for (const key of ['A', 'B', 'C', 'D']) {
      const arr = grouped[key];
      if (!arr.length) {
        summaryLines.push(`<div><span style="color:${COIN_COLORS[key]}">●</span> <b>금화 ${key}</b>: 미측정</div>`);
        continue;
      }
      const avgD = arr.reduce((s, r) => s + r.density, 0) / arr.length;
      summaryLines.push(
        `<div><span style="color:${COIN_COLORS[key]}">●</span> <b>금화 ${key}</b>: 평균 밀도 <b>${avgD.toFixed(2)} g/cm³</b> (${arr.length}회)</div>`
      );

      // Origin trendline
      ctx.strokeStyle = COIN_COLORS[key];
      ctx.lineWidth = 2;
      const lineEndV = Math.min(3.2, maxM / Math.max(avgD, 1));
      ctx.beginPath();
      ctx.moveTo(padL, padT + gh);
      ctx.lineTo(padL + (lineEndV / maxV) * gw, padT + gh - ((lineEndV * avgD) / maxM) * gh);
      ctx.stroke();

      // Scatter dots
      for (const r of arr) {
        const px = padL + (r.vol / maxV) * gw;
        const py = padT + gh - (r.mass / maxM) * gh;
        ctx.fillStyle = COIN_COLORS[key];
        ctx.beginPath();
        ctx.arc(px, py, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    document.getElementById('lab-graph-summary').innerHTML =
      `<h4 style="margin-bottom:8px;">시료별 평균 밀도</h4>` +
      summaryLines.join('') +
      `<hr style="margin:10px 0;border:none;border-top:1px solid #cbd5e1;" />` +
      `<div style="font-size:12px;color:#475569;">순금의 고유 밀도는 <b>약 19.3 g/cm³</b>입니다.<br>가장 가파른 기울기(약 19.3)를 가진 금화를 찾아 결론을 내리세요!</div>`;
  }

  function gradeLab() {
    const reason = document.getElementById('concl-reason').value;
    if (!state.chosenAnswer || !reason) {
      App.toast('진짜 순금과 과학적 근거를 모두 선택하세요!');
      return;
    }

    // 4-criteria scientific rubric (from design doc!)
    const countsByCoin = {};
    const qtysByCoin = {};
    state.records.forEach(r => {
      countsByCoin[r.coin] = (countsByCoin[r.coin] || 0) + 1;
      if (!qtysByCoin[r.coin]) qtysByCoin[r.coin] = new Set();
      qtysByCoin[r.coin].add(r.qty);
    });

    const maxRepeat = Math.max(0, ...Object.values(countsByCoin));
    const testedCoins = Object.keys(countsByCoin).length;
    const maxQtys = Math.max(0, ...Object.values(qtysByCoin).map(s => s.size));

    const c1 = maxRepeat >= 3; // 반복성: 같은 시료 3회 이상 반복 측정
    const c2 = !state.usedUnzeroed && state.isZeroed && state.records.length > 0; // 변인 통제: 영점 유지
    const c3 = testedCoins >= 3 || maxQtys >= 3; // 경향성: 3종 이상 시료 비교 또는 3단계 크기 변화
    const c4 = state.chosenAnswer === state.goldLetter && reason === 'slope'; // 결론 일치

    const score = [c1, c2, c3, c4].filter(Boolean).length;
    const grade = score === 4 ? 'S' : score === 3 ? 'A' : 'R';

    const items = [
      {
        name: '반복성 (3회 이상 측정)',
        pass: c1,
        msg: c1 ? '충분한 반복 측정으로 우연 오차를 줄였습니다!' : 'NPC 피드백: "한 번만 재면 우연일 수도 있어. 같은 시료를 3회 이상 재어 보자!"'
      },
      {
        name: '변인 통제 (영점 유지)',
        pass: c2,
        msg: c2 ? '저울 영점을 정확히 유지해 공정한 측정을 했습니다!' : 'NPC 피드백: "영점을 맞추지 않고 잰 값이 섞여 있어! 측정 전에 꼭 영점을 맞추자."'
      },
      {
        name: '경향성 (3단계 비교)',
        pass: c3,
        msg: c3 ? '여러 시료/개수를 비교해 밀도 경향을 확실히 입증했습니다!' : 'NPC 피드백: "시료를 3종 이상(또는 1~3개 크기별) 비교해야 경향을 말할 수 있어!"'
      },
      {
        name: '결론 일치 (그래프 근거)',
        pass: c4,
        msg: c4
          ? `정답! 금화 ${state.goldLetter}가 밀도 약 19.3 g/cm³인 진짜 순금입니다!`
          : `NPC 피드백: "그래프를 다시 봐! 진짜 순금은 금화 ${state.goldLetter}(기울기 ≈ 19.3)이고, 밀도는 크기에 관계없이 일정해."`
      }
    ];

    const resBox = document.getElementById('lab-grade-result');
    let rewardText = '';
    if (grade === 'S') {
      rewardText = '🎉 <b>S등급 달성!</b> 보상: <b>💎 화학 진화 결정 +1</b>, <b>🪙 300 코인</b>, 연구 기록 저장!';
      App.onLabComplete('S', {
        title: 'Ⅰ단원: 연금 시장 가짜 금화 판별 (밀도 측정)',
        grade: 'S',
        goldCoin: state.goldLetter,
        recordCount: state.records.length,
        date: new Date().toLocaleDateString('ko-KR')
      });
    } else if (grade === 'A') {
      rewardText = '👍 <b>A등급 달성!</b> 보상: <b>🪙 150 코인</b> (S등급을 받으면 진화 결정을 얻을 수 있어요!)';
      App.onLabComplete('A', {
        title: 'Ⅰ단원: 연금 시장 가짜 금화 판별 (밀도 측정)',
        grade: 'A',
        goldCoin: state.goldLetter,
        recordCount: state.records.length,
        date: new Date().toLocaleDateString('ko-KR')
      });
    } else {
      rewardText = '🔄 <b>재실험 필요 (2개 이하 충족)</b> — 실패 이유를 확인하고 4단계로 돌아가 보완해 보세요!';
    }

    resBox.innerHTML = `
      <div class="grade-banner ${grade}">${grade === 'R' ? '재실험 안내' : grade + ' 등급 판정!'} (${score}/4 충족)</div>
      <div class="rubric-list">
        ${items
          .map(
            it => `<div class="rubric-item ${it.pass ? 'pass' : 'fail'}">
              <b>${it.pass ? '✅' : '❌'} ${it.name}</b><br/>
              <span>${it.msg}</span>
            </div>`
          )
          .join('')}
      </div>
      <div style="margin-bottom:12px;font-size:14.5px;">${rewardText}</div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        ${grade !== 'S' ? '<button class="btn secondary" onclick="VirtualLab.goStep(4)">4단계로 돌아가 보완하기</button>' : ''}
        <button class="btn primary" onclick="VirtualLab.close()">필드로 돌아가기</button>
      </div>
    `;
    resBox.classList.remove('hidden');
  }

  return { open, close, goStep, submitHypothesis, submitVariables, bindEvents };
})();
