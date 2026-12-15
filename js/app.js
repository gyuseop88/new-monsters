// 메인 앱 상태 관리, 저장/불러오기, 퀘스트, 도감·파티·상점·오답노트·연구기록·교환소·결투장 연동
// 🔀 객관식 보기 순서를 접속할 때마다 섞기 (정답이 ①번·가장 긴 보기에 몰려 있어 '찍기'가 되는 문제 방지)
(function shuffleQuestionChoices() {
  const Q = window.GAME_DATA && window.GAME_DATA.questions;
  if (!Q) return;
  for (const list of Object.values(Q)) {
    for (const q of list || []) {
      if (q.type !== 'choice' || !Array.isArray(q.choices) || q.choices.length < 2) continue;
      const order = q.choices.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      const answerText = q.choices[q.answer];
      q.choices = order.map(i => q.choices[i]);
      q.answer = q.choices.indexOf(answerText);
    }
  }
})();

window.App = (() => {
  const SAVE_KEY = 'science_monsters_chuncheon_v2';

  let selectedHeroId = 'sihoo';
  let selectedStarterId = '051';
  let dialogQueue = [];
  let dialogAfter = null;

  const NPC_PORTRAITS = {
    dr_q: 'assets/sprites/npc_dr_q.png',
    leo: 'assets/sprites/npc_leo.png',
    mari: 'assets/sprites/npc_mari.png',
    assistant: 'assets/sprites/npc_assistant.png',
    merchant: 'assets/sprites/npc_merchant.png',
    resident: 'assets/sprites/npc_resident.png',
    zero: 'assets/sprites/npc_zero.png',
    daechung: 'assets/sprites/npc_daechung.png',
    molla: 'assets/sprites/npc_molla.png',
    geunyang: 'assets/sprites/npc_geunyang.png'
  };

  const state = {
    heroId: 'sihoo',
    playerName: '',
    zone: 'plaza',
    coins: 200,
    balls: 5,
    chemBalls: 1,
    evoStones: 0,
    cores: 0,
    duelWins: 0,
    duelLosses: 0,
    unit1LabGrade: null,
    unit1BossCleared: false,
    labGrades: {},
    clearedUnits: [],
    zeroCleared: false,
    merchantMet: false,
    party: [],
    caughtIds: [],
    wrongNotes: [],
    labRecords: []
  };

  function getHeroDef(id = state.heroId) {
    return window.GAME_DATA.heroes.find(h => h.id === id) || window.GAME_DATA.heroes[0];
  }

  function getPlayerName() {
    return (state.playerName && state.playerName.trim()) ? state.playerName.trim() : getHeroDef().name;
  }

  function getMonsterDef(id) {
    return window.GAME_DATA.monsters.find(m => m.id === id) || window.GAME_DATA.monsters[0];
  }

  function getActiveMonster() {
    return state.party[0] || null;
  }

  function createMonInstance(id, lv = 2) {
    const def = getMonsterDef(id);
    const maxHp = Math.round(def.hp + (lv - 1) * 14);
    return { id, lv, exp: 0, hp: maxHp, maxHp };
  }

  function initStartScreen() {
    const heroGrid = document.getElementById('hero-grid');
    heroGrid.innerHTML = window.GAME_DATA.heroes
      .map(
        h => `<div class="pick-card ${h.id === selectedHeroId ? 'selected' : ''}" data-hero="${h.id}">
          <div class="hero-preview-pair">
            <img src="${h.sprite}" alt="${h.name}" />
            <canvas class="dot-preview" data-dot-hero="${h.id}" width="16" height="18" title="필드 도트 모습"></canvas>
          </div>
          <div class="pick-name">${h.name}</div>
          <div class="pick-sub">${h.attrLabel}</div>
        </div>`
      )
      .join('');

    // Draw crisp live pixel-art preview for each hero on the start screen!
    heroGrid.querySelectorAll('canvas.dot-preview').forEach(cv => {
      const spr = PixelArt.getCharSprite(cv.dataset.dotHero, 'down', 0, false);
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, cv.width, cv.height);
      g.drawImage(spr, 0, 0);
    });

    // Clicking a hero ONLY changes hero appearance (does NOT force-change the starter!)
    heroGrid.querySelectorAll('.pick-card').forEach(card => {
      card.addEventListener('click', () => {
        selectedHeroId = card.dataset.hero;
        initStartScreen();
      });
    });

    const starters = window.GAME_DATA.monsters.filter(m => m.starter);
    const starterGrid = document.getElementById('starter-grid');
    starterGrid.innerHTML = starters
      .map(
        m => `<div class="pick-card ${m.id === selectedStarterId ? 'selected' : ''}" data-starter="${m.id}">
          <img src="${m.sprite}" alt="${m.name}" />
          <div class="pick-name">${m.name}</div>
          <div class="pick-sub">${Battle.ATTR_LABEL[m.attribute]} · ${m.concept}</div>
        </div>`
      )
      .join('');

    starterGrid.querySelectorAll('.pick-card').forEach(card => {
      card.addEventListener('click', () => {
        selectedStarterId = card.dataset.starter;
        initStartScreen();
      });
    });

    const savedCode = localStorage.getItem('sm_class_code');
    const codeEl = document.getElementById('class-code-input');
    if (codeEl && savedCode) codeEl.value = savedCode;
    // 공용 태블릿: 앞 학생의 출석번호·PIN을 자동으로 채우지 않음 (예전 버전이 남긴 값도 삭제)
    localStorage.removeItem('sm_last_student_no');
    localStorage.removeItem('sm_last_student_pin');
  }

  let currentAccount = { classCode: '2-3', studentNo: '', pin: '' };
  let cloudSaveTimer = null;

  function setLoginMsg(text, isErr = false) {
    const el = document.getElementById('login-status-msg');
    if (!el) return;
    el.innerHTML = text;
    el.style.color = isErr ? '#dc2626' : '#475569';
    el.style.fontWeight = isErr ? '800' : '500';
  }

  function readLoginInputs() {
    const code = (document.getElementById('class-code-input')?.value || '2-3').trim().replace(/[^0-9A-Za-z가-힣-]/g, '').slice(0, 12) || '2-3';
    const rawNo = (document.getElementById('student-no-input')?.value || '').trim();
    const studentNo = window.Realtime ? Realtime.normalizeStudentNo(rawNo) : rawNo;
    const name = (document.getElementById('hero-name-input')?.value || '').trim().replace(/[<>&"']/g, '').slice(0, 12);
    const pin = (document.getElementById('student-pin-input')?.value || '').trim();
    return { classCode: code, studentNo, name, pin };
  }

  async function startNewGame() {
    const creds = readLoginInputs();
    if (creds.studentNo && !/^\d{4}$/.test(creds.pin)) {
      setLoginMsg('⚠️ 출석번호를 입력했다면 <b>4자리 숫자 PIN</b>(예: 1234)도 함께 입력해 주세요! (다른 친구 보호용)', true);
      return;
    }

    // Protect existing account from accidental wipe!
    if (creds.studentNo && window.Realtime) {
      setLoginMsg('☁️ 계정 확인 중…');
      const existing = await Realtime.loadStudentCloud(creds.classCode, creds.studentNo, creds.pin);
      if (existing.status === 'offline' || existing.status === 'auth_error') {
        setLoginMsg('📡 서버에 연결하지 못했습니다. 와이파이를 확인하고 다시 눌러 주세요. (계속되면 선생님께 알려 주세요)', true);
        return;
      }
      if (existing.status === 'wrong_pin') {
        setLoginMsg(`🔒 <b>${creds.classCode}반 ${creds.studentNo}번</b>은 이미 다른 비밀번호로 등록되어 있습니다! 번호나 PIN을 확인해 주세요.`, true);
        return;
      }
      if (existing.status === 'ok') {
        const ok = window.confirm(`${creds.classCode}반 ${creds.studentNo}번 (${existing.record.playerName})의 기존 저장 기록이 있습니다!\n정말 기존 기록을 지우고 새로 시작할까요?\n(이어하려면 '취소' 후 [☁️ 내 번호로 이어하기]를 누르세요)`);
        if (!ok) {
          setLoginMsg('💡 기존 기록을 유지했습니다. [☁️ 내 번호로 이어하기] 버튼을 눌러 주세요!');
          return;
        }
      }
    }

    currentAccount = { classCode: creds.classCode, studentNo: creds.studentNo, pin: creds.pin };
    if (creds.studentNo) {
    }

    state.heroId = selectedHeroId;
    state.playerName = creds.name || getHeroDef(selectedHeroId).name;
    state.classCode = creds.classCode;
    state.studentNo = creds.studentNo;
    state.zone = 'plaza';
    state.coins = 200;
    state.balls = 5;
    state.chemBalls = 1;
    state.evoStones = 0;
    state.cores = 0;
    state.duelWins = 0;
    state.duelLosses = 0;
    state.unit1LabGrade = null;
    state.unit1BossCleared = false;
    state.labGrades = {};
    state.clearedUnits = [];
    state.zeroCleared = false;
    state.merchantMet = false;
    state.party = [createMonInstance(selectedStarterId, 3)];
    state.caughtIds = [selectedStarterId];
    state.wrongNotes = [];
    state.labRecords = [];
    save(true);
    enterGame(true);
  }

  async function continueGame() {
    const creds = readLoginInputs();
    // 1. Try Student Cloud Save (Class + Student No + PIN) first!
    if (creds.studentNo && window.Realtime) {
      if (!/^\d{4}$/.test(creds.pin)) {
        setLoginMsg('⚠️ 이어하려면 <b>4자리 숫자 PIN</b>을 입력해 주세요! (잊어버렸다면 선생님 대시보드에서 PIN 초기화 가능)', true);
        return;
      }
      setLoginMsg('☁️ 클라우드에서 학생 데이터를 불러오는 중…');
      const res = await Realtime.loadStudentCloud(creds.classCode, creds.studentNo, creds.pin);
      if (res.status === 'offline' || res.status === 'auth_error') {
        setLoginMsg('📡 서버에 연결하지 못했습니다. 와이파이를 확인하고 다시 눌러 주세요. (계속되면 선생님께 알려 주세요)', true);
        return;
      }
      if (res.status === 'wrong_pin') {
        setLoginMsg(`🔒 <b>${creds.classCode}반 ${creds.studentNo}번</b>의 비밀번호(PIN)가 틀렸습니다! 잊어버렸다면 선생님께 PIN 초기화를 요청하세요.`, true);
        return;
      }
      if (res.status === 'ok' && res.record && res.record.state) {
        currentAccount = { classCode: creds.classCode, studentNo: creds.studentNo, pin: creds.pin };
        Object.assign(state, res.record.state);
        state.classCode = creds.classCode;
        state.studentNo = creds.studentNo;
        enterGame(false);
        toast(
          res.pinWasReset
            ? `🔑 새 비밀번호로 설정 완료! ${creds.classCode}반 ${creds.studentNo}번 ${getPlayerName()}님 환영합니다!`
            : `☁️ ${creds.classCode}반 ${creds.studentNo}번 ${getPlayerName()}님의 기록을 불러왔습니다!`
        );
        return;
      }
      setLoginMsg(`ℹ️ <b>${creds.classCode}반 ${creds.studentNo}번</b> 저장 기록이 아직 없습니다. [✨ 새 모험 시작하기]로 캐릭터를 만들어 주세요!`, true);
      return;
    }

    // 2. Fallback: Local device save (when studentNo is blank)
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) {
        setLoginMsg('ℹ️ 이 기기에 저장된 기록이 없습니다. 출석번호·PIN을 입력하거나 [✨ 새 모험 시작하기]를 눌러 주세요!', true);
        return;
      }
      const saved = JSON.parse(raw);
      if (saved && saved.studentNo) {
        // 번호로 만든 계정은 반드시 번호 + PIN으로만 이어하기 (공용 태블릿에서 남의 기록으로 들어가는 것 방지)
        setLoginMsg('🔒 이 기기의 기록은 출석번호 계정입니다. <b>출석번호와 4자리 PIN</b>을 입력해 이어하세요!', true);
        return;
      }
      Object.assign(state, saved);
      currentAccount = { classCode: creds.classCode, studentNo: '', pin: '' };
      enterGame(false);
      toast(`💾 이 기기에서 ${getPlayerName()}님의 기록을 이어서 시작합니다!`);
    } catch {
      setLoginMsg('저장 데이터를 불러오지 못했습니다. [✨ 새 모험 시작하기]를 눌러 주세요.', true);
    }
  }

  function enterGame(showIntro) {
    const codeEl = document.getElementById('class-code-input');
    const classCode = codeEl ? codeEl.value.trim() || '2-3' : '2-3';
    if (window.Realtime) Realtime.init(classCode);

    document.getElementById('start-screen').classList.remove('active');
    document.getElementById('game-screen').classList.add('active');
    World.setZone(state.zone || 'plaza');
    World.startLoop();
    updateHUD();
    if (window.Realtime) Realtime.pushPresence();

    if (showIntro) {
      const hero = getHeroDef();
      const mon = getMonsterDef(state.party[0].id);
      const pName = getPlayerName();
      showDialog([
        { speaker: '큐 박사', npcId: 'dr_q', text: `환영하네, ${pName} 연구원! 방금 사이언스 코어가 8조각으로 부서져 춘천 전역에 망각 안개가 퍼졌어.` },
        { speaker: `${pName} (견습 연구원)`, portrait: hero.sprite, text: `준비됐어요, 박사님! 첫 파트너 '${mon.name}'와 함께 남쪽 [Ⅰ단원: 연금 시장]으로 출동할게요!` },
        { speaker: `파트너 ${mon.name}`, portrait: mon.sprite, text: `중앙 광장에는 [코어 연구소·상점·교환소·결투장] 건물이 있어! 문으로 들어가거나 B키로 자전거를 타고 탐험해 보자!` }
      ]);
    }
  }

  function save(immediateCloud = false) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
    if (currentAccount.studentNo && currentAccount.pin && window.Realtime && Realtime.saveStudentCloud) {
      if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
      if (immediateCloud) {
        Realtime.saveStudentCloud(currentAccount.classCode, currentAccount.studentNo, currentAccount.pin, state);
      } else {
        cloudSaveTimer = setTimeout(() => {
          cloudSaveTimer = null;
          Realtime.saveStudentCloud(currentAccount.classCode, currentAccount.studentNo, currentAccount.pin, state);
        }, 2500);
      }
    }
  }

  async function logout() {
    const who = currentAccount.studentNo ? `${currentAccount.classCode}반 ${currentAccount.studentNo}번` : '이 기기';
    if (!window.confirm(`${who} 기록을 저장하고 로그아웃할까요?\n(다음 학생이 이 태블릿을 써도 내 기록은 안전합니다)`)) return;
    if (cloudSaveTimer) { clearTimeout(cloudSaveTimer); cloudSaveTimer = null; }
    if (currentAccount.studentNo && window.Realtime) {
      const ok = await Realtime.saveStudentCloud(currentAccount.classCode, currentAccount.studentNo, currentAccount.pin, state);
      if (!ok && !window.confirm('⚠️ 서버 저장에 실패했습니다(와이파이 확인). 그래도 로그아웃할까요?\n로그아웃하면 마지막 저장 이후 기록이 사라질 수 있습니다.')) return;
      try { localStorage.removeItem(SAVE_KEY); } catch {}
    }
    if (window.Realtime) {
      try { Realtime.leavePresence(); } catch {}
      if (Realtime.signOutAuth) Realtime.signOutAuth();
    }
    try { sessionStorage.removeItem('sm_tab_uid'); } catch {}
    currentAccount = { classCode: '2-3', studentNo: '', pin: '' };
    setTimeout(() => location.reload(), 300);
  }

  function manualCloudSave() {
    save(true);
    if (window.SFX) SFX.play('click');
    if (currentAccount.studentNo) {
      toast(`☁️ ${currentAccount.classCode}반 ${currentAccount.studentNo}번 데이터 클라우드 저장 완료!`);
    } else {
      toast('💾 이 기기에 저장 완료! (다른 태블릿에서도 이어하려면 시작 화면에서 출석번호+PIN을 입력하세요)');
    }
  }

  function updateHUD() {
    if (window.Extras) Extras.ensureState();
    const hero = getHeroDef();
    document.getElementById('hud-hero-img').src = hero.sprite;
    document.getElementById('hud-hero-name').textContent = getPlayerName();
    const titleEl = document.getElementById('hud-title-badge');
    if (titleEl) titleEl.textContent = state.equippedTitle || '견습 연구원';
    document.getElementById('hud-zone-badge').textContent = World.ZONES[World.getZone()].name;
    document.getElementById('hud-coins').textContent = state.coins;
    document.getElementById('hud-balls').textContent = state.balls;
    document.getElementById('hud-chem-balls').textContent = state.chemBalls;
    document.getElementById('hud-evo-stone').textContent = state.evoStones;
    document.getElementById('hud-cores').textContent = state.cores;
    const duelRec = document.getElementById('hud-duel-rec');
    if (duelRec) duelRec.textContent = `${state.duelWins}승 ${state.duelLosses}패`;

    let qText = '';
    const z = World.getZone();
    const target = nextTargetUnit();
    if (target === 'done') {
      qText = '🎉 춘천의 사이언스 코어 완전 복원! 도감 200종 완성 · 결투장 · 교환소에 도전해 보세요!';
    } else if (target === 'final') {
      qText = z === 'daeryong'
        ? `⚡ 최종장: 꼭대기의 제로와 3연전! (회복 없이 연속 배틀 · 권장 Lv.${DIFFICULTY.finalRecLv} 이상 6마리)`
        : `⚡ 코어 8/8 완성! [대룡산 코어 탑]으로 — ${UNIT_ROUTE.final} (권장 Lv.${DIFFICULTY.finalRecLv} 이상 6마리)`;
    } else if (target >= 2) {
      const inZone = z === unitZoneId(target) || z === `indoor_lab_u${target}` || z === `indoor_shelter_u${target}`;
      const lab = state.labGrades && state.labGrades[target];
      if (!inZone) {
        qText = `📜 제${target}장 [${unitTitle(target)}]으로! ${UNIT_ROUTE[target]} (보스 권장 Lv.${recLv(target)} · ${DIFFICULTY.recParty(target)}마리)`;
      } else if (!lab) {
        qText = `🔬 북쪽 [현장 연구소]에서 ${UNIT_TOPICS[target]} 가상실험으로 증거를 모으자! (증거가 있으면 보스가 약해져요)`;
      } else {
        qText = `⚔️ 실험 증거 ${lab}등급 확보! 간부와 수호 몬스터를 정화하자! (권장 Lv.${recLv(target)} · ${DIFFICULTY.recParty(target)}마리)`;
      }
    } else if (state.unit1BossCleared) {
      qText = '🎉 Ⅰ단원 클리어! 중앙 광장 [교환소·결투장]을 즐기거나 화학 도감을 완성해 보세요!';
    } else if (state.unit1LabGrade) {
      qText = `가상실험 ${state.unit1LabGrade}등급 증거 확보! 연금 시장 동쪽 결투장의 [간부 대충 & 알케미온]을 정화하자!`;
    } else if (z === 'plaza' || z === 'indoor_core_lab' || z === 'indoor_shop' || z === 'indoor_trade' || z === 'indoor_arena') {
      qText = '중앙 광장 남쪽 길(▼)로 내려가 [Ⅰ단원: 연금 시장]으로 이동하자! (광장에 교환소·결투장도 있어요)';
    } else if (z === 'indoor_field_lab') {
      qText = '중앙 [🔬 밀도 실험대]에 다가가 Space를 눌러 가짜 금화 판별 가상실험을 시작하자!';
    } else {
      qText = '연금 시장 북쪽 [🔬 현장 연구소] 문으로 들어가 가짜 금화 판별 가상실험에 도전하자!';
    }
    document.getElementById('hud-quest-text').textContent = qText;
  }

  // DIALOG SYSTEM (HIGH-RES ANIME PORTRAITS FOR ALL HEROES, NPCS, VILLAINS & MONSTERS!)
  function showDialog(lines, onFinish = null) {
    dialogQueue = [...lines];
    dialogAfter = onFinish;
    document.getElementById('dialog-box').classList.remove('hidden');
    nextDialog();
  }

  function nextDialog() {
    if (dialogQueue.length === 0) {
      document.getElementById('dialog-box').classList.add('hidden');
      if (dialogAfter) {
        const cb = dialogAfter;
        dialogAfter = null;
        cb();
      }
      return;
    }
    const cur = dialogQueue.shift();
    document.getElementById('dialog-speaker').textContent = cur.speaker;
    document.getElementById('dialog-text').textContent = cur.text;

    const pImg = document.getElementById('dialog-portrait-img');
    const pAv = document.getElementById('dialog-portrait-avatar');
    const portraitSrc = cur.portrait || (cur.npcId ? NPC_PORTRAITS[cur.npcId] : null);

    if (portraitSrc) {
      pImg.src = portraitSrc;
      pImg.classList.remove('hidden');
      pAv.classList.add('hidden');
    } else if (cur.npcId && window.PixelArt) {
      pImg.classList.add('hidden');
      pAv.innerHTML = '';
      const spr = PixelArt.getCharSprite(cur.npcId, 'down', 0, false);
      const clone = document.createElement('canvas');
      clone.width = spr.width;
      clone.height = spr.height;
      const g = clone.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(spr, 0, 0);
      pAv.appendChild(clone);
      pAv.classList.remove('hidden');
    } else {
      pImg.classList.add('hidden');
      pAv.classList.add('hidden');
    }
  }


  // =====================================================================
  // 📜 이야기 진행 & 📈 난이도 곡선 (2026.12.11.)
  //  - 교과서 순서(Ⅰ→Ⅷ)대로 다음 목표를 안내하고, 단원을 깰 때마다 장면 전환
  //  - 단원이 올라갈수록 보스가 강해지고, 최종전은 코어 8개 + 3연전
  // =====================================================================
  const ROMAN = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ', 'Ⅶ', 'Ⅷ'];
  const UNIT_NAMES = { 1: '연금 시장', 2: '지층 산맥', 3: '무지개 호수', 4: '블록 섬', 5: '초록 들판', 6: '숨결 경기장', 7: '번개 댐', 8: '별빛 고원' };
  const UNIT_TOPICS = { 1: '물질의 특성', 2: '지권의 변화', 3: '빛과 파동', 4: '물질의 구성', 5: '식물과 에너지', 6: '동물과 에너지', 7: '전기와 자기', 8: '별과 우주' };
  const UNIT_ROUTE = {
    1: '중앙 광장에서 ▼ 남쪽 길로 내려가요',
    2: '중앙 광장 ▼ 남쪽 → 연금 시장에서 다시 ▼ 남쪽 길로 가요',
    3: '중앙 광장 ◀ 서쪽 다리 → 블록 섬에서 다시 ◀ 서쪽 길로 가요',
    4: '중앙 광장에서 ◀ 서쪽 다리를 건너요',
    5: '중앙 광장에서 ▲ 북쪽 길로 올라가요',
    6: '중앙 광장 ◀ 서쪽 → 블록 섬에서 ▼ 남쪽 길로 가요',
    7: '중앙 광장 ◀ 서쪽 → 블록 섬 ◀ → 무지개 호수에서 ▼ 남쪽 길로 가요',
    8: '중앙 광장에서 ▶ 동쪽 산길로 가요',
    final: '별빛 고원에서 ▼ 남쪽 길 (또는 연금 시장 ▶ 동쪽 길)로 가요'
  };
  const DIFFICULTY = {
    bossLv: u => (u === 1 ? 6 : 4 + 3 * u),        // Ⅰ 6 · Ⅱ 10 · Ⅲ 13 … Ⅷ 28
    bossHp: u => (u === 1 ? 1.5 : 1.8),
    bossAtk: u => (u === 1 ? 1.15 : 1.3),
    labBonus: 0.8,                                  // 가상실험 증거가 있으면 보스 체력 ×0.8
    recParty: u => (u === 1 ? 2 : 3),
    finalTeam: [
      { id: '006', lv: 30, label: '첫 번째' },
      { id: '106', lv: 32, label: '두 번째' },
      { id: '200', lv: 34, label: '마지막 비장의' }
    ],
    finalHp: 2.0,
    finalAtk: 1.45,
    finalRecLv: 28
  };
  const recLv = u => DIFFICULTY.bossLv(u) - 1;

  // 👑 수호 몬스터는 보스를 이겨도 주지 않고, 각 단원의 '후보 계열'을 각성 진화시켜야만 얻음
  //   조건: ① 그 단원 보스 정화(코어) ② 보스 레벨 이상 ③ 진화 결정 1개
  const GUARDIAN_AWAKEN = {
    1: { guardian: '099', line: ['070', '071'] },
    2: { guardian: '199', line: ['179', '180'] },
    3: { guardian: '049', line: ['008', '009'] },
    4: { guardian: '100', line: ['061', '062'] },
    5: { guardian: '149', line: ['102', '103'] },
    6: { guardian: '150', line: ['108', '109'] },
    7: { guardian: '050', line: ['005', '006'] },
    8: { guardian: '200', line: ['161', '162'] }
  };
  function awakenInfo(monId) {
    for (const [u, g] of Object.entries(GUARDIAN_AWAKEN)) if (g.line.includes(monId)) return { unit: Number(u), ...g };
    return null;
  }
  function awakenHint(u) {
    const g = GUARDIAN_AWAKEN[u];
    if (!g) return '';
    return `수호 몬스터 ${getMonsterDef(g.guardian).name}의 힘이 [${getMonsterDef(g.line[0]).name}] 계열에 깃들었어! 그 계열을 Lv.${DIFFICULTY.bossLv(u)} 이상 키우고 진화 결정을 쓰면 👑 수호 각성 진화를 할 수 있다네. (파티 메뉴)`;
  }
  const unitZoneId = u => (u === 1 ? 'market' : `unit${u}`);
  const unitTitle = u => `${ROMAN[u]}단원 ${UNIT_NAMES[u]}`;

  // 다음에 가야 할 단원 (교과서 순서대로 아직 못 깬 첫 단원)
  function nextTargetUnit() {
    const c = state.clearedUnits || [];
    for (let u = 1; u <= 8; u++) if (!c.includes(u)) return u;
    return state.zeroCleared ? 'done' : 'final';
  }

  // 파티 전력 요약 (상위 몬스터 평균 레벨)
  function partyReadiness(need) {
    const lvs = state.party.map(m => m.lv).sort((a, b) => b - a).slice(0, need);
    const avg = lvs.length ? Math.round(lvs.reduce((a, b) => a + b, 0) / lvs.length) : 0;
    return { count: state.party.length, avg };
  }

  function readinessWarning(u) {
    const rl = u === 'final' ? DIFFICULTY.finalRecLv : recLv(u);
    const rp = u === 'final' ? 6 : DIFFICULTY.recParty(u);
    const r = partyReadiness(rp);
    if (r.count >= rp && r.avg >= rl - 1) return null;
    return { speaker: '큐 박사 (📡 통신)', npcId: 'dr_q',
      text: `⚠️ 잠깐! 이 상대는 권장 전력이 [Lv.${rl} 이상 몬스터 ${rp}마리]야. 지금 파티는 ${r.count}마리, 평균 Lv.${r.avg}라 위험해. 풀숲에서 레벨을 올리거나 몬스터를 더 잡고 오는 걸 추천하네! (그래도 도전할 수는 있어)` };
  }

  // 단원을 깬 뒤의 이야기 (간부의 퇴장 대사 → 큐 박사 통신)
  const CHAPTER_STORY = {
    1: { villain: { speaker: '무물단 간부 대충', npcId: 'daechung', text: '흥! 금화 하나 들킨 걸로 끝난 줄 알아? 이번엔 땅속 암석이랑 광물을 대충 뒤섞어 놓을 테다!' },
         q: '대충이 남쪽 안마산 쪽으로 도망쳤어! 코어 조각 기록을 보니 [Ⅱ단원 지층 산맥]의 암석과 광물이 뒤죽박죽이 되었다는군.' },
    2: { villain: { speaker: '무물단 간부 대충', npcId: 'daechung', text: '광물을 다 구별하다니… 좋아, 이번엔 의암호의 빛을 대충 꺾어서 아무것도 안 보이게 해 주지!' },
         q: '의암호 서쪽 [Ⅲ단원 무지개 호수]의 빛길이 꺼지고 있어! 반사와 굴절의 법칙으로 빛을 되찾아 주게.' },
    3: { villain: { speaker: '무물단 간부 대충', npcId: 'daechung', text: '으앗, 대충으로는 더 못 버티겠다… 몰라 형님~! 형님이 좀 나서 주세요!' },
         q: '대충이 무너지자 두 번째 간부 [몰라]가 움직이기 시작했어. [Ⅳ단원 블록 섬]의 원소 블록이 회색으로 변해 가고 있다네!' },
    4: { villain: { speaker: '무물단 간부 몰라', npcId: 'molla', text: '원소랑 이온을 다 알아냈다고…? 그럼 식물이 왜 자라는지도 몰라도 되게 만들어 주지…' },
         q: '북쪽 우두산 [Ⅴ단원 초록 들판]의 비닐하우스가 멈췄어! 식물이 시들기 전에 광합성의 비밀을 밝혀 주게.' },
    5: { villain: { speaker: '무물단 간부 몰라', npcId: 'molla', text: '광합성까지… 하지만 사람 몸속 에너지는 몰라도 살 수 있다고…' },
         q: '[Ⅵ단원 숨결 경기장] 선수들의 에너지가 바닥났대! 소화·순환·호흡이 어떻게 이어지는지 보여 주게.' },
    6: { villain: { speaker: '무물단 간부 몰라', npcId: 'molla', text: '나도 이제 모르겠다… 그냥 형님이 알아서 하시겠지 뭐…' },
         q: '마지막 간부 [그냥]이 의암댐을 멈춰 버렸어! [Ⅶ단원 번개 댐]의 전기 회로를 되살려 주게.' },
    7: { villain: { speaker: '무물단 간부 그냥', npcId: 'geunyang', text: '전기를 다시 흐르게 했다고? 그럼 밤하늘 별빛까지 그냥 지워 버리지!' },
         q: '동쪽 구봉산 [Ⅷ단원 별빛 고원]의 별 지도가 지워지고 있어! 별의 밝기와 거리의 비밀을 밝혀 주게.' },
    8: { villain: { speaker: '무물단 간부 그냥', npcId: 'geunyang', text: '…단장님. 제로 단장님이 대룡산 코어 탑 꼭대기에서 기다리고 계신다. 너라면… 어쩌면…' },
         q: '드디어 코어 조각 8개를 모두 모았네! 이제 [대룡산 코어 탑]의 제로를 만나러 갈 차례야. 제로는 몬스터 3마리로 쉬지 않고 연속 승부를 걸어 온다네. 파티 6마리를 Lv.28 이상으로 키우고, 상성이 다른 몬스터를 골고루 데려가게!' }
  };

  function chapterGuideLine(target) {
    if (target === 'final') return `📍 가는 길: ${UNIT_ROUTE.final} · 권장: Lv.${DIFFICULTY.finalRecLv} 이상 6마리`;
    if (typeof target !== 'number') return '';
    const locked = window.Realtime && Realtime.isUnitUnlocked && !Realtime.isUnitUnlocked(target);
    return `📍 가는 길: ${UNIT_ROUTE[target]} · 보스 권장: Lv.${recLv(target)} 이상 ${DIFFICULTY.recParty(target)}마리${locked ? ' (🔒 아직 선생님이 열어 주지 않은 지역이에요)' : ''}`;
  }

  // 🎬 장면 전환 카드
  function playChapterCard(lines, onDone, ms = 2600) {
    let el = document.getElementById('chapter-card');
    if (!el) {
      el = document.createElement('div');
      el.id = 'chapter-card';
      document.body.appendChild(el);
    }
    el.innerHTML = `<div class="cc-inner">${lines.map((t, i) => `<div class="cc-line cc-l${i}">${t}</div>`).join('')}<div class="cc-skip">화면을 누르면 넘어가요</div></div>`;
    el.classList.remove('hide');
    el.classList.add('show');
    if (window.SFX) SFX.play('victory');
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      el.classList.remove('show');
      el.classList.add('hide');
      setTimeout(() => { el.classList.remove('hide'); if (onDone) onDone(); }, 450);
    };
    el.onclick = finish;
    setTimeout(finish, ms);
  }

  function storyAfterClear(u) {
    const next = nextTargetUnit();
    const nextLine = next === 'final' ? '최종장 · 대룡산 코어 탑' : typeof next === 'number' ? `제${next}장 · ${unitTitle(next)} (${UNIT_TOPICS[next]})` : '';
    playChapterCard([
      `🌫️ 제${u}장 ${unitTitle(u)} — 망각 안개 정화 완료!`,
      `💠 사이언스 코어 ${state.cores}/8`,
      nextLine ? `다음 이야기 ▶ ${nextLine}` : ''
    ], () => {
      const st = CHAPTER_STORY[u];
      const lines = [];
      if (st) {
        lines.push(st.villain);
        lines.push({ speaker: '큐 박사 (📡 통신)', npcId: 'dr_q', text: `잘했네, ${getPlayerName()} 연구원! ${st.q}` });
      }
      if (GUARDIAN_AWAKEN[u]) lines.push({ speaker: '큐 박사 (📡 통신)', npcId: 'dr_q', text: awakenHint(u) });
      const guide = chapterGuideLine(next);
      if (guide) lines.push({ speaker: '큐 박사 (📡 통신)', npcId: 'dr_q', text: guide });
      state.pendingNudge = { from: u, to: next };
      save();
      updateHUD();
      if (lines.length) showDialog(lines);
    });
  }

  // ⚡ 최종장: 제로와 3연전 (중간 회복 없음, 진 몬스터만 교체)
  function startFinalGauntlet(stage) {
    const spec = DIFFICULTY.finalTeam[stage];
    const def = getMonsterDef(spec.id);
    Battle.start(
      { id: spec.id, lv: spec.lv },
      {
        unit: 'all',
        isBoss: true,
        noHeal: stage > 0,
        hpMult: DIFFICULTY.finalHp,
        atkMult: DIFFICULTY.finalAtk,
        enemyTrainerSprite: NPC_PORTRAITS.zero,
        title: `🏔️ 최종장 ${stage + 1}/3: 제로의 ${spec.label} 몬스터 ${def.name}!`,
        introLog: stage === 0
          ? '제로가 1~8단원 전체의 질문을 던진다! 3연전 동안 회복은 없다. 🔄 교체로 상성을 노리자!'
          : `제로: "아직이다! ${spec.label} 몬스터, ${def.name}!" (체력은 회복되지 않았다!)`,
        onVictory: () => {
          if (stage + 1 < DIFFICULTY.finalTeam.length) {
            const nx = getMonsterDef(DIFFICULTY.finalTeam[stage + 1].id);
            showDialog([
              { speaker: '무물단 단장 제로', npcId: 'zero', text: stage === 0 ? `제법이군… 하지만 쉴 틈은 없다! 다음은 ${nx.name}!` : `…여기까지 온 건 네가 처음이다. 마지막이다, ${nx.name}!` }
            ], () => startFinalGauntlet(stage + 1));
          } else {
            finalVictory();
          }
        }
      }
    );
  }

  function finalVictory() {
    state.zeroCleared = true;
    state.coins += 500;
    state.party.forEach(m => (m.hp = m.maxHp));
    save();
    updateHUD();
    playChapterCard(['✨ 최종장 클리어!', '💠 사이언스 코어 완전 복원', '춘천에 다시 "왜?"가 돌아왔다'], () => {
      showDialog([
        { speaker: '무물단 단장 제로', npcId: 'zero', text: '…내가 버렸던 질문에 이렇게 진심으로 답해 주다니. 고마워. 나도 다시 연구소에서 함께 질문해 볼게.' },
        { speaker: '사이언스 코어 완전 복원!', portrait: 'assets/sprites/item_core_full.png', text: '✨ 축하합니다! 춘천의 사이언스 코어가 완전히 복원되고 망각 안개가 모두 걷혔습니다! (최종장 클리어 보상 🪙 +500)' }
      ]);
    }, 3200);
  }

  // 지역을 옮길 때: 단원을 깬 지역을 벗어나면 큐 박사가 한 번 더 안내 / 새 지역 첫 방문 시 장 제목
  function onZoneEnter(zoneId) {
    if (!state.chapterSeen) state.chapterSeen = {};
    const unitOfZone = zoneId === 'market' ? 1 : /^unit\d$/.test(zoneId) ? Number(zoneId.slice(4)) : zoneId === 'daeryong' ? 'final' : null;
    const target = nextTargetUnit();

    if (unitOfZone && !state.chapterSeen[unitOfZone]) {
      state.chapterSeen[unitOfZone] = true;
      save();
      if (unitOfZone === target) {
        const t = unitOfZone === 'final' ? '최종장 · 대룡산 코어 탑' : `제${unitOfZone}장 · ${unitTitle(unitOfZone)}`;
        const sub = unitOfZone === 'final' ? '무물단 단장 제로가 기다리고 있다…' : `주제: ${UNIT_TOPICS[unitOfZone]} · 보스 권장 Lv.${recLv(unitOfZone)}`;
        setTimeout(() => playChapterCard([t, sub], null, 1800), 400);
        if (state.pendingNudge && state.pendingNudge.to === unitOfZone) { state.pendingNudge = null; save(); }
        return;
      }
    }

    const nudge = state.pendingNudge;
    if (!nudge || zoneId.startsWith('indoor') || zoneId === unitZoneId(nudge.from)) return;
    if (unitOfZone === nudge.to) { state.pendingNudge = null; save(); return; }
    state.pendingNudge = null;
    save();
    const tgtName = nudge.to === 'final' ? '대룡산 코어 탑' : typeof nudge.to === 'number' ? unitTitle(nudge.to) : '';
    if (!tgtName) return;
    setTimeout(() => showDialog([
      { speaker: '큐 박사 (📡 통신)', npcId: 'dr_q', text: `${getPlayerName()} 연구원, 다음 목적지는 [${tgtName}]일세! 화면 위쪽 '현재 목표'에도 적어 두었네.` },
      { speaker: '큐 박사 (📡 통신)', npcId: 'dr_q', text: chapterGuideLine(nudge.to) }
    ]), 500);
  }

  const REGION_STORY = {
    2: { name: '지층 산맥', clue: '안마산·향로산에 정체불명 광물이 뒤섞였어요! 북쪽 [🔬 광물 현장 연구소]에서 조흔판·굳기·자석·염산으로 방해석을 판별해 주세요!', boss: 'daechung', bossLabel: '무물단 간부 대충', guardian: '199', gName: '테라가디언', intro: '대충: "돌멩이는 다 똑같지 뭘 염산까지 떨어뜨려! 테라가디언, 막아라!"' },
    3: { name: '무지개 호수', clue: '의암호 등불 빛길이 꺼져 버렸어요! 북쪽 [🔬 광학 현장 연구소]에서 레이저 반사·굴절 법칙을 입증해 주세요!', boss: 'daechung', bossLabel: '무물단 간부 대충', guardian: '049', gName: '크로노스피어', intro: '대충: "빛 각도? 눈대중으로 대충 맞추면 되지! 크로노스피어, 나가라!"' },
    4: { name: '블록 섬', clue: '하중도의 원소 블록이 회색으로 변했어요! 북쪽 [🔬 이온 현장 연구소]에서 전기력으로 양이온·음이온의 이동을 확인해 주세요!', boss: 'molla', bossLabel: '무물단 간부 몰라', guardian: '100', gName: '아토미아', intro: '몰라: "이온이 어느 극으로 가든 몰라도 살 수 있어… 아토미아, 상대해 줘."' },
    5: { name: '초록 들판', clue: '우두산 비닐하우스가 멈춰 식물이 시들고 있어요! 북쪽 [🔬 광합성 현장 연구소]에서 온도·CO₂를 통제하고 빛의 세기 실험을 해 주세요!', boss: 'molla', bossLabel: '무물단 간부 몰라', guardian: '149', gName: '제네시스', intro: '몰라: "가설 같은 거 없이 아무거나 눌러 보지 뭐… 제네시스, 가라!"' },
    6: { name: '숨결 경기장', clue: '송암스포츠타운 선수들의 에너지가 바닥났어요! 북쪽 [🔬 생명 에너지 연구소]에서 침의 소화 작용 실험을 진행해 주세요!', boss: 'molla', bossLabel: '무물단 간부 몰라', guardian: '150', gName: '가이아온', intro: '몰라: "소화랑 세포호흡 따위 몰라도 돼… 가이아온!"' },
    7: { name: '번개 댐', clue: '의암댐 발전기가 멈춰 수문이 잠겼어요! 북쪽 [🔬 전기 회로 연구소]에서 저항을 고정하고 전압-전류 관계(옴의 법칙)를 밝혀 주세요!', boss: 'geunyang', bossLabel: '무물단 간부 그냥', guardian: '050', gName: '코스모트론', intro: '그냥: "저항이랑 전압을 그냥 마구 섞어 버렸지! 코스모트론, 출격!"' },
    8: { name: '별빛 고원', clue: '구봉산 전망대 밤하늘 지도가 지워졌어요! 북쪽 [🔬 천문 관측 연구소]에서 거리에 따른 빛의 세기 실험을 완료해 주세요!', boss: 'geunyang', bossLabel: '무물단 간부 그냥', guardian: '200', gName: '코스모돈', intro: '그냥: "별 밝기? 그냥 눈에 크게 보이면 가까운 거 아냐? 코스모돈!"' }
  };

  // WORLD INTERACTIONS
  function interactWith(id) {
    if (id.startsWith('chest_')) {
      Extras.openChest(id);
      return;
    }
    if (id === 'gacha_machine') {
      Extras.openGacha('gacha');
      return;
    }
    if (id === 'station_train') {
      openTrainBoard();
      return;
    }
    if (id === 'station_stamps') {
      openStampRally();
      return;
    }
    if (id === 'station_quiz') {
      openStationQuiz();
      return;
    }
    if (id === 'stall_snack') {
      if (state.coins < 30) {
        toast('코인이 부족합니다! (연금 특제 간식 🪙30)');
        return;
      }
      state.coins -= 30;
      state.party.forEach(m => (m.hp = m.maxHp));
      state.combo = Math.max(state.combo || 0, 2);
      if (window.SFX) SFX.play('heal');
      save();
      updateHUD();
      showDialog([
        { speaker: '🍯 연금 가판대 아주머니', npcId: 'merchant', text: '따끈따끈한 연금 특제 간식 먹고 힘내! 파티 몬스터 체력이 100% 회복되고 다음 배틀 콤보가 +2 부스트됐단다!' }
      ]);
      return;
    }
    if (id.startsWith('spawn_guide_')) {
      const u = parseInt(id.slice(12), 10) || 1;
      openSpawnGuide(u);
      return;
    }
    // Animal Crossing Chuncheon Life interactions!
    if (id === 'melody_board') { BGM.openMelodyComposer(); return; }
    if (id.startsWith('fishing_')) { Life.openFishing(); return; }
    if (id === 'canoe_dock') { World.boardCanoe(); return; }
    if (id === 'tent_manager') { Life.openTentMenu('setup'); return; }
    if (id === 'tent_decor') { Life.openTentMenu('decor'); return; }
    if (id === 'campfire_cook') { Life.openCampfire(); return; }
    if (id.startsWith('plot_')) { Life.openPlot(id); return; }
    if (id.startsWith('bug_')) { Life.openBugCatch(); return; }
    if (id.startsWith('fossil_')) { Life.openFossilDig(); return; }
    if (id === 'museum_curator') { Life.openMuseum(); return; }
    // Dynamic handlers for Units 2~8 (NPC / Lab / Assistant / Boss)
    if (id.startsWith('npc_u')) {
      const u = parseInt(id.slice(5), 10);
      const st = REGION_STORY[u];
      showDialog([{ speaker: `${st.name} 지역 안내원`, npcId: 'resident', text: st.clue }]);
      return;
    }
    if (id.startsWith('lab_u')) {
      const u = parseInt(id.slice(5), 10);
      LabsAll.open(u);
      return;
    }
    if (id.startsWith('assist_u')) {
      const u = parseInt(id.slice(8), 10);
      const st = REGION_STORY[u];
      showDialog([
        { speaker: '현장 연구원 (조교)', npcId: 'assistant', text: `${st.name} 현장 연구소에 오신 걸 환영해요! 지금 바로 ${u}단원 교과서 핵심 가상실험을 시작해 볼까요?` }
      ], () => LabsAll.open(u));
      return;
    }
    if (id.startsWith('boss_u')) {
      const u = parseInt(id.slice(6), 10);
      const st = REGION_STORY[u];
      const hasLab = state.labGrades && state.labGrades[u];
      showDialog([
        { speaker: st.bossLabel, npcId: st.boss, text: hasLab ? `헉! ${u}단원 가상실험 ${hasLab}등급 증거를 가져왔다고?! 하지만 수호 몬스터는 못 넘겨!` : st.intro },
        { speaker: `수호 몬스터 ${st.gName}`, portrait: `assets/sprites/mon_${st.guardian}.png`, text: `망각 안개에 물든 ${st.gName}(이)가 나타났다! ${u}단원 과학 문제로 정화하자!${hasLab ? ' (실험 증거로 보스 체력 -20%!)' : ' (현장 연구소 실험 증거가 있으면 보스 체력이 20% 줄어요)'}` },
        ...[readinessWarning(u)].filter(Boolean)
      ], () => {
        Battle.start(
          { id: st.guardian, lv: DIFFICULTY.bossLv(u) },
          {
            unit: u,
            isBoss: true,
            hpMult: DIFFICULTY.bossHp(u) * (hasLab ? DIFFICULTY.labBonus : 1),
            atkMult: DIFFICULTY.bossAtk(u),
            enemyTrainerSprite: NPC_PORTRAITS[st.boss],
            title: `${u}단원 보스전: ${st.bossLabel} & ${st.gName}!`,
            introLog: st.intro,
            onVictory: () => onRegionBossVictory(u, st)
          }
        );
      });
      return;
    }
    if (id === 'boss_zero') {
      if ((state.cores || 0) < 8 && !state.zeroCleared) {
        showDialog([
          { speaker: '무물단 단장 제로', npcId: 'zero', text: `…코어 조각이 겨우 ${state.cores || 0}개? 나머지 조각을 모두 모아 오기 전엔 상대할 가치도 없다.` },
          { speaker: '큐 박사 (📡 통신)', npcId: 'dr_q', text: `제로와 싸우려면 코어 조각 8개가 모두 필요하네! 지금 목표: ${(() => { const t = nextTargetUnit(); return typeof t === 'number' ? unitTitle(t) : '대룡산 코어 탑'; })()}` }
        ]);
        return;
      }
      showDialog([
        { speaker: '무물단 단장 제로', npcId: 'zero', text: `대룡산 정상까지 올라오다니, 대단하군 ${getPlayerName()}… 하지만 질문은 사람을 다치게 할 뿐이야. 이제 모든 '왜?'를 지우겠다!` },
        { speaker: '큐 박사', npcId: 'dr_q', text: '제로야, 예전에 네 질문을 가볍게 넘겨서 정말 미안하구나! 자, 우리 함께 마지막 질문에 답해 보자!' },
        { speaker: '무물단 단장 제로', npcId: 'zero', text: '내 몬스터는 셋이다. 쉬지 않고 연속으로 상대해 주지. 회복할 틈은 없다!' },
        ...[readinessWarning('final')].filter(Boolean)
      ], () => startFinalGauntlet(0));
      return;
    }
    if (id === 'dr_q') {
      state.party.forEach(m => (m.hp = m.maxHp));
      save();
      showDialog([
        { speaker: '큐 박사', npcId: 'dr_q', text: `${getPlayerName()} 연구원, 고생이 많군! 파티 몬스터들의 체력을 모두 회복해 주었네! ✨` },
        (() => {
          const t = nextTargetUnit();
          if (t === 'done') return { speaker: '큐 박사', npcId: 'dr_q', text: '자네 덕분에 춘천이 다시 질문으로 가득해졌네! 이제 도감 200종 완성에 도전해 보게!' };
          const name = t === 'final' ? '대룡산 코어 탑' : unitTitle(t);
          return { speaker: '큐 박사', npcId: 'dr_q', text: `지금 목표는 [${name}]일세! ${chapterGuideLine(t)}` };
        })(),
        { speaker: '큐 박사', npcId: 'dr_q', text: '가상실험에서 S등급을 받으면 [진화 결정]을 얻을 수 있어. 상성이 다른 몬스터를 골고루 키워 두면 보스전에서 🔄 교체로 유리하게 싸울 수 있다네!' }
      ]);
    } else if (id === 'mari') {
      showDialog(
        [{ speaker: '상점 주인 마리', npcId: 'mari', text: `어서 와, ${getPlayerName()}! 모험에 필요한 사이언스볼과 장비를 골라 봐!` }],
        () => openShop()
      );
    } else if (id === 'leo') {
      showDialog([
        { speaker: '라이벌 레오', npcId: 'leo', text: `흥, ${getPlayerName()}! 자신 있으면 중앙 광장 남동쪽 [⚔️ 연구원 결투장]으로 들어와 봐.` },
        { speaker: '라이벌 레오', npcId: 'leo', text: '결투장에선 코인을 걸고 1:1 승부를 겨루지! 이기면 상대 코인을 빼앗고, 지면 네 코인을 빼앗기니까 상성(물리→화학→생물→지구→물리)을 꼭 기억해!' }
      ]);
    } else if (id === 'guide_trade') {
      showDialog([
        { speaker: '교환소 도우미 하늘', npcId: 'assistant', text: `${getPlayerName()}! 뒤에 있는 [🔄 몬스터 교환소]에선 반 친구와 몬스터를 1:1로 바꿀 수 있어. 받은 몬스터는 인연 보너스 EXP +35!` },
        { speaker: '교환소 도우미 하늘', npcId: 'assistant', text: '① 친구와 동시에 교환소에 들어가 → ② [교환기 동시 접속] 탭에서 보낼 몬스터를 고르고 → ③ 서로의 이름을 누르면 교환 완료! 상성이 다른 몬스터를 모으기 딱 좋아.' }
      ]);
    } else if (id === 'guide_arena') {
      showDialog([
        { speaker: '결투장 도우미 강철', npcId: 'resident', text: '뒤쪽 [⚔️ 연구원 결투장]에선 친구와 과학 문제로 1:1 승부! 이기면 건 코인을 가져가고, 지면 잃는다구!' },
        { speaker: '결투장 도우미 강철', npcId: 'resident', text: '① 결투장 안 레오에게 말 걸기 → ② 걸 코인 고르기(0코인 연습도 OK) → ③ [실시간 결투]에서 방을 만들거나 친구 방에 도전! 결투에선 선발 몬스터 1마리로 싸우니까 가장 센 몬스터를 선발로 두자.' }
      ]);
    } else if (id === 'trade_desk') {
      showDialog(
        [{ speaker: '교환소 안내원', npcId: 'resident', text: '어서 오세요! 춘천 광장 몬스터 교환소입니다. 친구와 교환 코드를 나누거나 광장 친구들과 1:1 교환을 해 보세요!' }],
        () => Social.openTrade()
      );
    } else if (id === 'arena_host') {
      showDialog(
        [{ speaker: '결투장 진행자 레오', npcId: 'leo', text: `결투장에 온 걸 환영한다, ${getPlayerName()}! 코인을 걸고 친구나 라이벌과 진짜 과학 승부를 겨뤄 보자!` }],
        () => Social.openArena()
      );
    } else if (id === 'sign_daeryong') {
      openQuickTravel();
    } else if (id === 'sign_west') {
      showDialog([{ speaker: '의암호 표지판', text: '◀ 서쪽 의암호 방향: [Ⅲ단원 무지개 호수] · [Ⅳ단원 블록 섬] · [Ⅶ단원 번개 댐] (우측 상단 🗺️ 빠른이동으로 바로 갈 수 있어요!)' }]);
    } else if (id === 'sign_east') {
      showDialog([{ speaker: '구봉산 표지판', text: '▶ 동쪽 산길로 쭉 가면 [Ⅷ단원 별빛 고원(구봉산 전망대)]으로 연결됩니다!' }]);
    } else if (id === 'sign_north') {
      showDialog([{ speaker: '우두산 표지판', text: '▲ 북쪽 길로 올라가면 [Ⅴ단원 초록 들판(우두산 아래)]으로 연결됩니다!' }]);
    } else if (id === 'sign_south_unit2') {
      showDialog([{ speaker: '남쪽 이정표', text: '▼ 남쪽 길로 내려가면 [Ⅱ단원 지층 산맥(안마산·향로산)]으로 연결됩니다!' }]);
    } else if (id === 'indoor_heal') {
      state.party.forEach(m => (m.hp = m.maxHp));
      save();
      toast('💙 회복 머신 작동! 파티 몬스터의 체력이 100% 회복되었습니다!');
    } else if (id === 'indoor_pc') {
      openDex();
    } else if (id === 'lab_assistant') {
      showDialog([
        { speaker: '현장 연구원 (조교)', npcId: 'assistant', text: '어서 오세요! 이곳이 연금 시장 현장 연구소입니다. 중앙의 밀도 실험대에 가짜 금화 시료 A~D가 준비되어 있어요.' },
        { speaker: '현장 연구원 (조교)', npcId: 'assistant', text: '전자저울 영점을 꼭 맞춘 뒤, 3회 이상 반복 측정해서 밀도 19.3 g/cm³ 순금을 찾아 S등급을 노려 보세요!' }
      ], () => VirtualLab.open());
    } else if (id === 'merchant') {
      const first = !state.merchantMet;
      state.merchantMet = true;
      if (first) state.coins += 50;
      save();
      updateHUD();
      showDialog([
        { speaker: '연금 시장 상인', npcId: 'merchant', text: '무물단 간부 "대충"이 겉보기가 똑같은 가짜 금화를 섞어 놓았어요! 크기가 달라도 "단위 부피당 질량(밀도)"은 물질마다 고유하대요.' },
        { speaker: '연금 시장 상인', npcId: 'merchant', text: `진짜 순금의 밀도는 약 19.3 g/cm³래요! 북쪽 [🔬 현장 연구소] 건물로 들어가 가짜 금화를 가려내 주세요!${first ? ' (단서 조사 보상 🪙+50)' : ''}` }
      ]);
    } else if (id === 'lab_entry') {
      VirtualLab.open();
    } else if (id === 'boss_daechung') {
      if (state.unit1BossCleared) {
        showDialog([
          { speaker: '정화된 알케미온', portrait: 'assets/sprites/mon_099.png', text: '✨ 연금 시장의 망각 안개가 걷혔다! 원한다면 수호 몬스터와 다시 연습 대결을 할 수 있다.' }
        ], () => {
          Battle.start(
            { id: '099', lv: 6 },
            { isBoss: true, title: '재도전: 수호 몬스터 알케미온!', introLog: '알케미온이 순수한 화학의 불꽃을 시험한다!' }
          );
        });
        return;
      }
      if (!state.unit1LabGrade) {
        showDialog([
          { speaker: '무물단 간부 대충', npcId: 'daechung', text: '으하하! 금화? 한 번 대충 들어보고 무거우면 금이지 뭘 세 번씩 재고 그래프를 그려!' },
          { speaker: '수호 몬스터 알케미온', portrait: 'assets/sprites/mon_099.png', text: '망각 안개에 휩싸인 알케미온이 포효한다! (북쪽 현장 연구소에서 밀도 증거를 얻으면 보스 체력이 20% 줄어요!)' },
          ...[readinessWarning(1)].filter(Boolean)
        ], () => {
          Battle.start(
            { id: '099', lv: DIFFICULTY.bossLv(1) },
            {
              isBoss: true,
              hpMult: DIFFICULTY.bossHp(1),
              atkMult: DIFFICULTY.bossAtk(1),
              enemyTrainerSprite: NPC_PORTRAITS.daechung,
              title: '보스전: 무물단 대충 & 알케미온!',
              introLog: '대충: "증거도 없이 덤비겠다고? 폭주한 알케미온을 막아봐!"',
              onVictory: onBossVictory
            }
          );
        });
      } else {
        showDialog([
          { speaker: '무물단 간부 대충', npcId: 'daechung', text: `헉!! 진짜로 3번씩 반복 측정해서 밀도 19.3 g/cm³ 순금 증거(${state.unit1LabGrade}등급)를 가져오다니!!` },
          { speaker: '수호 몬스터 알케미온', portrait: 'assets/sprites/mon_099.png', text: '대충: "하지만 순순히 코어 조각을 넘길 순 없지! 안개에 물든 수호 몬스터 알케미온, 나가라!!"' },
          ...[readinessWarning(1)].filter(Boolean)
        ], () => {
          Battle.start(
            { id: '099', lv: DIFFICULTY.bossLv(1) },
            {
              isBoss: true,
              hpMult: DIFFICULTY.bossHp(1) * DIFFICULTY.labBonus,
              atkMult: DIFFICULTY.bossAtk(1),
              enemyTrainerSprite: NPC_PORTRAITS.daechung,
              title: '1막 보스전: 수호 몬스터 알케미온 정화! (실험 증거로 보스 체력 -20%)',
              introLog: '연금 시장의 수호 몬스터 알케미온이 망각 안개에 휩싸여 폭주한다!',
              onVictory: onBossVictory
            }
          );
        });
      }
    }
  }

  function onBossVictory() {
    if (!state.clearedUnits) state.clearedUnits = [];
    if (!state.clearedUnits.includes(1)) state.clearedUnits.push(1);
    state.cores = state.clearedUnits.length;
    if (!state.unit1BossCleared) {
      state.unit1BossCleared = true;
      state.chemBalls += 3;
      save();
      updateHUD();
      showDialog([
        { speaker: '무물단 간부 대충', npcId: 'daechung', text: '으으… 대충 하면 안 되는 거였나…' },
        { speaker: '사이언스 코어 조각 Ⅰ 획득!', portrait: 'assets/sprites/item_core_frag.png', text: '[사이언스 코어 조각 Ⅰ — 물질의 특성]을 되찾았다! (보너스: 화학볼 +3)' }
      ], () => storyAfterClear(1));
    }
  }

  function onRegionBossVictory(unit, st) {
    if (!state.clearedUnits) state.clearedUnits = [];
    const first = !state.clearedUnits.includes(unit);
    if (first) state.clearedUnits.push(unit);
    state.cores = state.clearedUnits.length;
    state.balls += 2;
    save();
    updateHUD();
    showDialog([
      { speaker: st.bossLabel, npcId: st.boss, text: `으으… ${unit}단원 과학 원리 앞에 완전히 졌다!` },
      { speaker: `사이언스 코어 조각 ${unit} 획득! (${state.cores}/8)`, portrait: 'assets/sprites/item_core_frag.png', text: `[${st.name}]의 망각 안개가 걷히고 수호 몬스터 ${st.gName}(이)가 정화되었다! (현재 코어 ${state.cores}/8)` }
    ], first ? () => storyAfterClear(unit) : null);
  }

  function onUnitLabComplete(unit, grade, record) {
    if (!state.labGrades) state.labGrades = {};
    const prev = state.labGrades[unit];
    if (grade === 'S' && prev !== 'S') {
      state.evoStones += 1;
      state.coins += 300;
      if (window.Extras) Extras.unlockTitle(unit === 1 ? '🪙 가짜 금화 감별사' : `🔬 ${unit}단원 탐구 장인`);
    } else if (grade === 'A' && !prev) {
      state.coins += 150;
    }
    if (window.Extras) Extras.trackMission('lab', 1);
    state.labGrades[unit] = grade === 'S' ? 'S' : (prev || grade);
    if (unit === 1) state.unit1LabGrade = state.labGrades[1];
    state.labRecords.unshift(record);
    save();
    updateHUD();
  }

  function onLabComplete(grade, record) {
    onUnitLabComplete(1, grade, record);
  }

  // 🐾 파티는 최대 6마리. 가득 찼을 때 잡으면 누구를 보낼지 고르기 (도감 기록은 남음)
  const PARTY_MAX = 6;
  let pendingCatch = null;

  function addCaughtMonster(id, lv, isShiny = false) {
    if (!state.caughtIds.includes(id)) state.caughtIds.push(id);
    const inst = createMonInstance(id, lv);
    if (isShiny) {
      inst.isShiny = true;
      inst.maxHp = Math.round(inst.maxHp * 1.15);
      inst.hp = inst.maxHp;
    }
    if (state.party.length < PARTY_MAX) {
      state.party.push(inst);
    } else {
      pendingCatch = inst;
      // 배틀 창이 닫힌 뒤에 선택 창 띄우기
      setTimeout(openReleaseChoice, 700);
    }
    save();
    if (window.Extras && Extras.checkDexMilestones) Extras.checkDexMilestones();
  }

  function gainExp(mon, amount) {
    mon.exp += amount;
    let leveled = false;
    while (mon.exp >= mon.lv * 30) {
      mon.exp -= mon.lv * 30;
      mon.lv += 1;
      const def = getMonsterDef(mon.id);
      mon.maxHp = Math.round((def.hp + (mon.lv - 1) * 14) * (mon.isShiny ? 1.15 : 1.0));
      mon.hp = mon.maxHp;
      leveled = true;
    }
    if (leveled) {
      if (window.SFX) SFX.play('levelup');
      toast(`⬆️ ${getMonsterDef(mon.id).name} 레벨 업! (Lv.${mon.lv})`);
    }

    const def = getMonsterDef(mon.id);
    if (def.evolvesTo && mon.lv >= def.evolveLv) {
      triggerEvolution(mon);
    }
  }

  function triggerEvolution(mon, useStone = false) {
    const oldDef = getMonsterDef(mon.id);
    if (!oldDef.evolvesTo) return;
    if (useStone) {
      if (state.evoStones <= 0) {
        toast('진화 결정이 부족합니다! 현장 연구소 가상실험에서 S등급을 받으세요.');
        return;
      }
      state.evoStones -= 1;
    }
    const newDef = getMonsterDef(oldDef.evolvesTo);
    mon.id = newDef.id;
    mon.maxHp = Math.round(newDef.hp + (mon.lv - 1) * 14);
    mon.hp = mon.maxHp;
    if (!state.caughtIds.includes(newDef.id)) state.caughtIds.push(newDef.id);
    save();
    if (window.Extras && Extras.checkDexMilestones) Extras.checkDexMilestones();
    updateHUD();

    document.getElementById('evo-img-old').src = oldDef.sprite;
    document.getElementById('evo-img-new').src = newDef.sprite;
    document.getElementById('evo-title').textContent = `${oldDef.name}(이)가 ${newDef.name}(으)로 진화했다!`;
    document.getElementById('evo-concept').textContent = `심화 과학 개념 각성: ${newDef.concept}`;
    document.getElementById('evo-modal').classList.remove('hidden');
  }

  function recordWrongAnswer(q) {
    if (!state.wrongNotes.find(n => n.id === q.id)) {
      state.wrongNotes.unshift({
        id: q.id,
        subunit: q.subunit,
        prompt: q.prompt,
        answerText: q.choices[q.answer],
        explanation: q.explanation
      });
      save();
    }
  }

  // MODALS
  function openInfoModal(title, html) {
    document.getElementById('info-modal-title').textContent = title;
    document.getElementById('info-modal-body').innerHTML = html;
    document.getElementById('info-modal').classList.remove('hidden');
  }

  function monCardHtml(m, def, extra) {
    return `<div class="party-card">
      <img src="${def.sprite}" class="${m.isShiny ? 'shiny-mon' : ''}" alt="${def.name}" />
      <div style="flex:1;">
        <div><b>${m.isShiny ? '✨ ' : ''}${def.name}</b> <span class="lv-pill">Lv.${m.lv}</span></div>
        <div style="font-size:12px;color:#64748b;margin:3px 0;">${Battle.ATTR_LABEL[def.attribute]} · ${def.concept}</div>
        <div style="margin-top:6px;">${extra}</div>
      </div>
    </div>`;
  }

  function openReleaseChoice() {
    if (!pendingCatch) return;
    const nDef = getMonsterDef(pendingCatch.id);
    const html = `
      <div class="social-box" style="background:#fffbeb;border-color:#fbbf24;margin-bottom:12px;">
        <b>파티가 가득 찼어요 (${PARTY_MAX}/${PARTY_MAX})!</b><br/>
        <span style="font-size:13px;color:#475569;">새로 잡은 <b>${nDef.name}</b>을(를) 파티에 넣으려면 한 마리를 자연으로 보내 주세요. 보낸 몬스터도 <b>도감 기록은 그대로 남아요.</b></span>
      </div>
      <div style="font-weight:800;margin:4px 0 6px;">🆕 새로 잡은 몬스터</div>
      ${monCardHtml(pendingCatch, nDef, `<button class="btn sm secondary" onclick="App.skipNewCatch()">이 몬스터를 보내기 (파티 그대로)</button>`)}
      <div style="font-weight:800;margin:12px 0 6px;">🐾 지금 파티 — 보낼 몬스터를 고르세요</div>
      <div class="party-list">
        ${state.party.map((m, idx) => monCardHtml(m, getMonsterDef(m.id),
          `<button class="btn sm accent" onclick="App.releaseForNew(${idx})">이 몬스터를 보내고 교체</button>${idx === 0 ? ' <span class="zone-badge">선발</span>' : ''}`)).join('')}
      </div>`;
    openInfoModal('🐾 파티가 가득 찼어요', html);
  }

  function releaseForNew(idx) {
    if (!pendingCatch || !state.party[idx]) return;
    const gone = getMonsterDef(state.party[idx].id).name;
    const inst = pendingCatch;
    pendingCatch = null;
    state.party.splice(idx, 1);
    state.party.push(inst);
    save();
    updateHUD();
    document.getElementById('info-modal').classList.add('hidden');
    toast(`🌿 ${gone}을(를) 자연으로 보내고 ${getMonsterDef(inst.id).name}이(가) 파티에 합류했어요!`);
  }

  function skipNewCatch() {
    if (!pendingCatch) return;
    const name = getMonsterDef(pendingCatch.id).name;
    pendingCatch = null;
    document.getElementById('info-modal').classList.add('hidden');
    toast(`🌿 ${name}을(를) 자연으로 보냈어요. (도감에는 기록됨)`);
  }

  function releaseFromParty(idx) {
    if (state.party.length <= 1 || !state.party[idx]) return;
    const def = getMonsterDef(state.party[idx].id);
    if (!window.confirm(`${def.name} (Lv.${state.party[idx].lv})을(를) 자연으로 보낼까요?\n보낸 몬스터는 되돌릴 수 없어요. (도감 기록은 남아요)`)) return;
    state.party.splice(idx, 1);
    save();
    updateHUD();
    openParty();
    toast(`🌿 ${def.name}을(를) 자연으로 보냈어요.`);
  }

  function closeInfoModal() {
    // 파티 가득 참 선택 창을 그냥 닫으면 새 몬스터는 보내기 처리
    if (pendingCatch) { skipNewCatch(); return; }
    document.getElementById('info-modal').classList.add('hidden');
    if (window.Social && Social.onModalClose) Social.onModalClose();
  }

  function openParty() {
    const accTag = currentAccount.studentNo
      ? `☁️ 1년 자동저장 계정: <b>${currentAccount.classCode}반 ${currentAccount.studentNo}번</b>`
      : '💾 기기 저장 모드';
    const html = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
        <span style="color:#475569;font-size:13.5px;">연구원: <b>${getPlayerName()}</b> (${accTag}) · 진화 결정: <img src="assets/sprites/item_evo_crystal.png" style="width:18px;vertical-align:middle;" /> <b>${state.evoStones}개</b></span>
        <span style="display:flex;gap:6px;">
          <button class="btn sm success" onclick="App.manualCloudSave()">☁️ 지금 저장</button>
          <button class="btn sm secondary" onclick="App.renamePlayer()">✏️ 이름 변경</button>
        </span>
      </div>
      <div style="font-size:13px;color:#475569;margin-bottom:8px;">🐾 파티 <b>${state.party.length}/${PARTY_MAX}</b> · 맨 위 <b>선발</b> 몬스터가 먼저 싸우고, 배틀 중 <b>🔄 몬스터 교체</b>로 바꿀 수 있어요.</div>
      <div class="party-list">
        ${state.party
          .map((m, idx) => {
            const def = getMonsterDef(m.id);
            const canStoneEvo = def.evolvesTo && state.evoStones > 0;
            const aw = awakenInfo(m.id);
            let awakenBtn = '';
            if (aw) {
              const gName = getMonsterDef(aw.guardian).name;
              const cleared = (state.clearedUnits || []).includes(aw.unit);
              const needLv = DIFFICULTY.bossLv(aw.unit);
              const why = !cleared ? `${ROMAN[aw.unit]}단원 보스 정화 후` : m.lv < needLv ? `Lv.${needLv} 이상` : state.evoStones <= 0 ? '진화 결정 필요' : '';
              awakenBtn = `<button class="btn sm awaken" ${why ? 'disabled' : ''} onclick="App.awakenGuardian(${idx})">👑 수호 각성 → ${gName}${why ? ` (${why})` : ' (진화 결정 1)'}</button>`;
            }
            return `<div class="party-card ${idx === 0 ? 'active-mon' : ''}">
              <img src="${def.sprite}" class="${m.isShiny ? 'shiny-mon' : ''}" alt="${def.name}" />
              <div style="flex:1;">
                <div><b>${m.isShiny ? '✨ ' : ''}${def.name}</b> <span class="lv-pill">Lv.${m.lv}</span> ${idx === 0 ? '<span class="zone-badge">선발</span>' : ''}</div>
                <div style="font-size:12px;color:#64748b;margin:3px 0;">${Battle.ATTR_LABEL[def.attribute]} · ${def.concept}</div>
                <div style="font-size:12px;font-weight:700;">HP ${m.hp}/${m.maxHp} · EXP ${m.exp}/${m.lv * 30}</div>
                <div style="display:flex;gap:6px;margin-top:7px;flex-wrap:wrap;">
                  ${idx > 0 ? `<button class="btn sm primary" onclick="App.setLead(${idx})">선발 교체</button>` : ''}
                  ${state.party.length > 1 ? `<button class="btn sm ghost" onclick="App.releaseFromParty(${idx})">🌿 보내기</button>` : ''}
                  ${def.evolvesTo ? `<button class="btn sm accent" ${canStoneEvo ? '' : 'disabled'} onclick="App.evolveWithStone(${idx})">💎 결정 진화 (Lv.${def.evolveLv} 자동)</button>` : def.guardian ? '<span style="font-size:11.5px;color:#b45309;font-weight:800;">👑 수호 몬스터</span>' : '<span style="font-size:11.5px;color:#d97706;font-weight:700;">★ 최종 형태</span>'}
                  ${awakenBtn}
                </div>
              </div>
            </div>`;
          })
          .join('')}
      </div>`;
    openInfoModal('🐾 내 파티 & 진화', html);
  }

  function renamePlayer() {
    const next = prompt('새 연구원 이름을 입력하세요 (최대 10글자):', getPlayerName());
    if (next && next.trim()) {
      state.playerName = next.trim().slice(0, 10);
      save();
      updateHUD();
      openParty();
      toast(`이름이 '${state.playerName}'(으)로 변경되었습니다!`);
    }
  }

  function setLead(idx) {
    const [mon] = state.party.splice(idx, 1);
    state.party.unshift(mon);
    save();
    openParty();
    toast(`${getMonsterDef(mon.id).name}(을)를 선발 몬스터로 지정했습니다!`);
  }

  function awakenGuardian(idx) {
    const mon = state.party[idx];
    if (!mon) return;
    const aw = awakenInfo(mon.id);
    if (!aw) return;
    const needLv = DIFFICULTY.bossLv(aw.unit);
    if (!(state.clearedUnits || []).includes(aw.unit)) { toast(`${ROMAN[aw.unit]}단원 보스를 먼저 정화해야 각성할 수 있어요!`); return; }
    if (mon.lv < needLv) { toast(`Lv.${needLv} 이상이 되어야 각성할 수 있어요!`); return; }
    if (state.evoStones <= 0) { toast('진화 결정이 부족해요! 현장 연구소 가상실험에서 S등급을 받으세요.'); return; }
    const oldDef = getMonsterDef(mon.id);
    const newDef = getMonsterDef(aw.guardian);
    if (!window.confirm(`${oldDef.name}(Lv.${mon.lv})을(를) 진화 결정 1개로 수호 몬스터 ${newDef.name}(으)로 각성시킬까요?`)) return;
    closeInfoModal();
    state.evoStones -= 1;
    mon.id = newDef.id;
    mon.maxHp = Math.round(newDef.hp + (mon.lv - 1) * 14);
    mon.hp = mon.maxHp;
    if (!state.caughtIds.includes(newDef.id)) state.caughtIds.push(newDef.id);
    save();
    if (window.Extras && Extras.checkDexMilestones) Extras.checkDexMilestones();
    updateHUD();
    document.getElementById('evo-img-old').src = oldDef.sprite;
    document.getElementById('evo-img-new').src = newDef.sprite;
    document.getElementById('evo-title').textContent = `👑 ${oldDef.name}(이)가 수호 몬스터 ${newDef.name}(으)로 각성했다!`;
    document.getElementById('evo-concept').textContent = `수호 각성: ${newDef.concept}`;
    document.getElementById('evo-modal').classList.remove('hidden');
    if (window.SFX) SFX.play('victory');
  }

  function evolveWithStone(idx) {
    closeInfoModal();
    triggerEvolution(state.party[idx], true);
  }

  function openDex(filterAttr = 'all') {
    const allMons = window.GAME_DATA.monsters;
    const caughtSet = new Set(state.caughtIds || []);
    const pct = Math.round((caughtSet.size / allMons.length) * 100);
    const countAttr = k => allMons.filter(m => m.attribute === k && caughtSet.has(m.id)).length;
    const filtered = filterAttr === 'all' ? allMons : allMons.filter(m => m.attribute === filterAttr);

    const nextGoal =
      caughtSet.size >= allMons.length
        ? '👑 200종 올클리어 달성! [전설의 사이언스 도감 마스터]!'
        : caughtSet.size >= 100
        ? `다음 칭호: 👑 전설의 사이언스 도감 마스터 (${allMons.length - caughtSet.size}종 남음)`
        : caughtSet.size >= 30
        ? `다음 칭호: 🌟 하프 도감 마스터 (${100 - caughtSet.size}종 남음)`
        : caughtSet.size >= 10
        ? `다음 칭호: 📘 과학 도감 수집가 (${30 - caughtSet.size}종 남음)`
        : `다음 칭호: 🔍 신입 도감 탐험가 (${10 - caughtSet.size}종 남음)`;

    const html = `
      <div style="background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:12px;padding:10px 14px;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
          <div style="font-size:13.5px;color:#1e293b;">등록된 몬스터: <b>${caughtSet.size} / ${allMons.length}종 (${pct}%)</b></div>
          <div style="font-size:12px;font-weight:700;color:#b45309;">${nextGoal}</div>
        </div>
        <div style="height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden;margin-top:6px;">
          <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#3b82f6,#8b5cf6,#f59e0b);transition:width 0.3s;"></div>
        </div>
      </div>
      <div class="social-tabs" style="margin-bottom:10px;">
        <button class="btn sm ${filterAttr==='all'?'primary':'secondary'}" onclick="App.openDex('all')">전체 (${caughtSet.size}/200)</button>
        <button class="btn sm ${filterAttr==='physics'?'primary':'secondary'}" onclick="App.openDex('physics')">⚡ 물리 (${countAttr('physics')}/50)</button>
        <button class="btn sm ${filterAttr==='chemistry'?'primary':'secondary'}" onclick="App.openDex('chemistry')">🧪 화학 (${countAttr('chemistry')}/50)</button>
        <button class="btn sm ${filterAttr==='biology'?'primary':'secondary'}" onclick="App.openDex('biology')">🌿 생물 (${countAttr('biology')}/50)</button>
        <button class="btn sm ${filterAttr==='earth'?'primary':'secondary'}" onclick="App.openDex('earth')">🌌 지구 (${countAttr('earth')}/50)</button>
      </div>
      <div class="dex-grid">
        ${filtered
          .map(m => {
            const unlocked = caughtSet.has(m.id);
            const gEntry = m.guardian ? Object.values(GUARDIAN_AWAKEN).find(g => g.guardian === m.id) : null;
            const tag = gEntry ? `👑 ${getMonsterDef(gEntry.line[0]).name} 계열 수호 각성` : m.wildUnit ? `${m.wildUnit}단원` : '진화';
            return `<div class="dex-card ${unlocked ? '' : 'locked'}">
              <div class="dex-no">No.${String(m.no).padStart(3, '0')} · ${Battle.ATTR_LABEL[m.attribute]}</div>
              <img src="${m.sprite}" alt="${m.name}" loading="lazy" />
              <div class="dex-name">${unlocked ? m.name : '???'}</div>
              <div class="dex-concept">${unlocked ? m.concept : `미발견 (${tag})`}</div>
            </div>`;
          })
          .join('')}
      </div>`;
    openInfoModal('📖 사이언스 몬스터 전국 도감 (No.001 ~ No.200)', html);
  }

  function openShop() {
    const html = `
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;background:#fffbeb;padding:10px 14px;border-radius:12px;border:1.5px solid #fcd34d;">
        <img src="assets/sprites/npc_mari.png" style="width:68px;height:68px;object-fit:contain;" />
        <div style="font-size:14px;"><b>마리:</b> "어서 와, ${getPlayerName()}! 춘천을 고칠수록 더 좋은 연구 장비를 들여놓을게!"<br/>보유 코인: <b>🪙 ${state.coins}</b></div>
      </div>
      <div class="party-list">
        <div class="party-card">
          <img src="assets/sprites/item_ball_basic.png" style="width:58px;height:58px;" />
          <div style="flex:1;">
            <b>기본 사이언스볼</b><div style="font-size:12px;color:#64748b;">포획 문제 기회 1회</div>
            <button class="btn sm primary" style="margin-top:6px;" onclick="App.buyItem('ball', 40)">🪙 40 구매</button>
          </div>
        </div>
        <div class="party-card">
          <img src="assets/sprites/item_ball_chemistry.png" style="width:58px;height:58px;" />
          <div style="flex:1;">
            <b>화학 속성볼</b><div style="font-size:12px;color:#64748b;">화학 몬스터 포획 기회 2회!</div>
            <button class="btn sm primary" style="margin-top:6px;" onclick="App.buyItem('chemBall', 75)">🪙 75 구매</button>
          </div>
        </div>
        <div class="party-card">
          <div style="font-size:36px;width:58px;text-align:center;">💚</div>
          <div style="flex:1;">
            <b>파티 완전 회복</b><div style="font-size:12px;color:#64748b;">모든 파티 몬스터 HP 100%</div>
            <button class="btn sm success" style="margin-top:6px;" onclick="App.buyItem('heal', 20)">🪙 20 회복</button>
          </div>
        </div>
        <div class="party-card" style="border-color:#60a5fa;background:#eff6ff;">
          <div style="font-size:36px;width:58px;text-align:center;">🎒</div>
          <div style="flex:1;">
            <b>낚시대 · 잠자리채 업그레이드</b><div style="font-size:12px;color:#475569;">고급·황금 등급으로 최종 진화 몬스터 포획!</div>
            <button class="btn sm primary" style="margin-top:6px;" onclick="Life.openToolBag('bag')">🎒 도구 상점 열기</button>
          </div>
        </div>
      </div>`;
    openInfoModal('🛍️ 마리의 광장 상점', html);
  }

  function buyItem(kind, cost) {
    if (state.coins < cost) {
      toast('사이언 코인이 부족합니다! 배틀·결투·가상실험으로 코인을 모으세요.');
      return;
    }
    state.coins -= cost;
    if (kind === 'ball') state.balls += 1;
    if (kind === 'chemBall') state.chemBalls += 1;
    if (kind === 'heal') state.party.forEach(m => (m.hp = m.maxHp));
    save();
    updateHUD();
    openShop();
    toast('구매 완료!');
  }

  function openWrongNotes() {
    const mirrorBanner = state.wrongNotes.length > 0
      ? `<div class="social-box" style="background:#eef2ff;border-color:#818cf8;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <b>🪞 망각의 거울 — 오답 복습 배틀!</b>
            <div style="font-size:12.5px;color:#4338ca;">오답노트 문제를 배틀로 다시 맞히면 <b>EXP 1.5배 + 보너스 코인</b>을 얻고 오답이 자동 정화됩니다!</div>
          </div>
          <button class="btn primary" onclick="Extras.startMirrorBattle()">🪞 복습 배틀 도전!</button>
        </div>`
      : '';
    const html =
      state.wrongNotes.length === 0
        ? '<p style="color:#64748b;text-align:center;padding:30px;">아직 틀린 문제가 없습니다! 완벽해요 ✨</p>'
        : mirrorBanner + state.wrongNotes
            .map(
              (n, i) => `<div class="note-item">
                <div style="font-size:11.5px;color:#b91c1c;font-weight:700;">${n.subunit}</div>
                <div class="note-q">Q. ${n.prompt}</div>
                <div class="note-a">정답: ${n.answerText}</div>
                <div class="note-e">해설: ${n.explanation}</div>
                <button class="btn sm secondary" style="margin-top:6px;" onclick="App.clearNote(${i})">복습 완료 (삭제)</button>
              </div>`
            )
            .join('');
    openInfoModal(`📝 내 오답노트 (${state.wrongNotes.length}문항)`, html);
  }

  function clearNote(idx) {
    state.wrongNotes.splice(idx, 1);
    save();
    openWrongNotes();
    toast('복습 완료!');
  }

  function openResearchRecords() {
    const html =
      state.labRecords.length === 0
        ? '<p style="color:#64748b;text-align:center;padding:30px;">아직 완료한 가상실험 보고서가 없습니다.<br>연금 시장의 [🔬 현장 연구소] 건물로 들어가 가짜 금화 판별 실험에 도전해 보세요!</p>'
        : state.labRecords
            .map(
              r => `<div class="party-card" style="margin-bottom:10px;">
                <img src="assets/sprites/item_evo_crystal.png" style="width:48px;height:48px;" />
                <div>
                  <b>${r.title}</b> <span class="zone-badge">${r.grade}등급</span>
                  <div style="font-size:12.5px;color:#475569;margin-top:4px;">판별한 순금: 금화 ${r.goldCoin} · 측정 횟수: ${r.recordCount}회 · 날짜: ${r.date}</div>
                </div>
              </div>`
            )
            .join('');
    openInfoModal('🔬 도감 연구 기록', html);
  }

  function parentOutdoorZone(zoneId) {
    if (!zoneId) return 'plaza';
    if (['indoor_core_lab', 'indoor_shop', 'indoor_trade', 'indoor_arena', 'indoor_station', 'indoor_museum', 'indoor_my_tent'].includes(zoneId)) return 'plaza';
    if (zoneId === 'indoor_field_lab' || zoneId === 'indoor_pharmacy') return 'market';
    if (zoneId.startsWith('indoor_lab_u')) return `unit${zoneId.slice(12)}`;
    if (zoneId.startsWith('indoor_shelter_u')) return `unit${zoneId.slice(16)}`;
    return zoneId;
  }

  function toggleWorldMap(forceState) {
    const modal = document.getElementById('worldmap-modal');
    if (!modal) { openQuickTravel(); return; }
    const shouldOpen = forceState !== undefined ? forceState : modal.classList.contains('hidden');
    if (!shouldOpen) {
      modal.classList.add('hidden');
      return;
    }
    renderWorldMap();
    modal.classList.remove('hidden');
    if (window.SFX) SFX.play('click');
  }

  function renderWorldMap() {
    const body = document.getElementById('worldmap-body');
    if (!body) return;
    const curOutdoor = parentOutdoorZone(World.getZone());
    const cleared = state.clearedUnits || [];
    const grades = state.labGrades || {};
    const isOpen = u => (u === 'plaza' || u === 'island' ? true : window.Realtime ? Realtime.isUnitUnlocked(u) : true);

    // Count online classmates per outdoor zone
    const peerCounts = {};
    if (window.Realtime && Realtime.getOnlinePlayers) {
      for (const p of Realtime.getOnlinePlayers(false)) {
        const oz = parentOutdoorZone(p.zone);
        peerCounts[oz] = (peerCounts[oz] || 0) + 1;
      }
    }

    // Coordinates matching user's 물음표 춘천 시안 1 World Map!
    const nodes = [
      { id: 'unit5',         u: 5,          x: 47, y: 12, color: '#16a34a', title: '🌿 Ⅴ. 초록 들판',    sub: '생물 · 광합성' },
      { id: 'unit4',         u: 4,          x: 34, y: 42, color: '#ea580c', title: '🧱 Ⅳ. 블록 섬',      sub: '화학 · 물질의 구성' },
      { id: 'plaza',         u: 'plaza',    x: 56, y: 38, color: '#0f172a', title: '🏛️ 중앙 광장·춘천역', sub: '상점·교환·결투·박물관·캠핑' },
      { id: 'unit8',         u: 8,          x: 82, y: 38, color: '#7c3aed', title: '🌌 Ⅷ. 별빛 고원',    sub: '지구 · 별과 우주' },
      { id: 'unit3',         u: 3,          x: 16, y: 55, color: '#2563eb', title: '🌈 Ⅲ. 무지개 호수',  sub: '물리 · 빛과 파동' },
      { id: 'island_secret', u: 'island',   x: 22, y: 74, color: '#0284c7', title: '🏝️ 비밀 붕어섬',     sub: '🛶 카누 전용 · 레어 수생' },
      { id: 'unit6',         u: 6,          x: 39, y: 69, color: '#16a34a', title: '🏟️ Ⅵ. 숨결 경기장',  sub: '생물 · 동물과 에너지' },
      { id: 'market',        u: 1,          x: 58, y: 63, color: '#ea580c', title: '🪙 Ⅰ. 연금 시장',    sub: '화학 · 물질의 특성' },
      { id: 'unit7',         u: 7,          x: 18, y: 90, color: '#2563eb', title: '⚡ Ⅶ. 번개 댐',      sub: '물리 · 전기와 자기' },
      { id: 'unit2',         u: 2,          x: 54, y: 88, color: '#7c3aed', title: '🪨 Ⅱ. 지층 산맥',    sub: '지구 · 지권의 변화' },
      { id: 'daeryong',      u: 'daeryong', x: 84, y: 83, color: '#dc2626', title: '🏔️ 대룡산 코어 탑',  sub: '최종장 · 899m 통합' }
    ];

    const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
    const roads = [
      ['plaza', 'unit5'], ['plaza', 'market'], ['plaza', 'unit8'], ['plaza', 'unit4'],
      ['unit4', 'unit3'], ['unit4', 'unit6'], ['unit3', 'unit7'], ['unit3', 'unit5'],
      ['unit7', 'unit6'], ['unit6', 'market'], ['unit6', 'unit2'],
      ['market', 'unit2'], ['market', 'daeryong'], ['unit2', 'daeryong'], ['unit8', 'daeryong'], ['unit5', 'unit8']
    ];

    const roadSvg = roads.map(([a, b]) => {
      const na = byId[a], nb = byId[b];
      return `<line x1="${na.x}%" y1="${na.y}%" x2="${nb.x}%" y2="${nb.y}%" stroke="#92400e" stroke-width="3.5" stroke-dasharray="7 5" opacity="0.72" />`;
    }).join('');

    const canoeSvg = `<line x1="${byId.plaza.x - 12}%" y1="${byId.plaza.y + 8}%" x2="${byId.island_secret.x}%" y2="${byId.island_secret.y}%" stroke="#0369a1" stroke-width="3" stroke-dasharray="4 4" />`;

    body.innerHTML = `
      <div class="wmap-stage">
        <svg class="wmap-svg" viewBox="0 0 1000 625" preserveAspectRatio="none">
          <!-- Eastern mountain ridge -->
          <path d="M720,0 L1000,0 L1000,625 L680,625 Q760,340 720,0 Z" fill="#bbf7d0" />
          <!-- Bukhangang + Soyanggang + Uiam Lake (Matching 시안 1!) -->
          <path d="M230,0 L355,0 L410,175 L595,0 L685,0 L440,220 L385,380 L255,625 L95,625 L110,360 L195,180 Z" fill="#60a5fa" opacity="0.88" />
          <!-- Islands in Uiam Lake -->
          <ellipse cx="295" cy="290" rx="46" ry="75" fill="#bef264" opacity="0.9" />
          <ellipse cx="215" cy="465" rx="34" ry="44" fill="#bef264" opacity="0.9" />
          <!-- Chuncheon City Grid around Plaza/Market -->
          <rect x="430" y="185" width="265" height="260" rx="20" fill="#fef3c7" opacity="0.65" stroke="#d6d3d1" stroke-width="2" />
          <!-- Gyeongchun Rail Line -->
          <path d="M445,210 Q485,350 400,625" fill="none" stroke="#334155" stroke-width="5" stroke-dasharray="10 6" />
          <!-- Connected Roads & Canoe Path -->
          ${roadSvg}
          ${canoeSvg}
          <!-- River & Landmark Watermarks -->
          <text x="270" y="75" fill="#1e3a8a" font-size="16" font-weight="800">북한강</text>
          <text x="545" y="70" fill="#1e3a8a" font-size="16" font-weight="800">소양강</text>
          <text x="125" y="425" fill="#1e3a8a" font-size="18" font-weight="900">🌊 의암호</text>
        </svg>

        ${nodes.map(n => {
          const here = curOutdoor === n.id;
          const open = isOpen(n.u);
          const peers = peerCounts[n.id] || 0;
          const isUnit = typeof n.u === 'number';
          const coreDone = isUnit && cleared.includes(n.u);
          const labG = isUnit ? grades[n.u] : '';
          return `<button class="wmap-node ${here ? 'here' : ''} ${open ? '' : 'locked'}"
            style="left:${n.x}%;top:${n.y}%;border-left:5px solid ${n.color};"
            onclick="${open ? `App.mapFastTravel('${n.id}')` : ''}">
            <div class="wn-title">${n.title}</div>
            <div class="wn-sub">${n.sub}</div>
            <div class="wn-badges">
              ${here ? '<span class="wmap-here-pin">📍 내 위치</span>' : ''}
              ${!open ? '<span style="color:#dc2626;">🔒 잠금</span>' : ''}
              ${coreDone ? '<span style="color:#16a34a;">✅코어</span>' : ''}
              ${labG ? `<span style="color:#b45309;">🔬${labG}</span>` : ''}
              ${peers > 0 ? `<span style="color:#0284c7;">🟢친구 ${peers}명</span>` : ''}
            </div>
          </button>`;
        }).join('')}
      </div>
      <div class="wmap-legend">
        <div>
          <b>범례:</b>
          <span style="color:#92400e;font-weight:800;">━ ━ 도보/자전거 도로 연결</span> &nbsp;|&nbsp;
          <span style="color:#0369a1;font-weight:800;">┈ ┈ 카누 물길</span> &nbsp;|&nbsp;
          <span>📍 빨간 테두리 = 현재 내 위치</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn sm secondary" onclick="App.mapFastTravel('indoor_trade')">🔄 교환소 바로가기</button>
          <button class="btn sm secondary" onclick="App.mapFastTravel('indoor_arena')">⚔️ 결투장 바로가기</button>
          <button class="btn sm secondary" onclick="App.mapFastTravel('indoor_museum')">🏛️ 박물관 바로가기</button>
        </div>
      </div>
    `;
  }

  function mapFastTravel(zoneId) {
    toggleWorldMap(false);
    World.warpWithFade(zoneId, null, null, `${World.ZONES[zoneId].name}(으)로 이동했습니다!`);
  }

  function openQuickTravel() {
    toggleWorldMap(true);
  }

  function openTrainBoard() {
    const isOpen = u => (window.Realtime ? Realtime.isUnitUnlocked(u) : true);
    const stops = [
      { id: 'market',   u: 1, name: '🪙 남춘천·연금 시장역 (Ⅰ단원)' },
      { id: 'unit2',    u: 2, name: '🪨 지층 산맥역 (Ⅱ단원)' },
      { id: 'unit3',    u: 3, name: '🌈 무지개 호수역 (Ⅲ단원)' },
      { id: 'unit4',    u: 4, name: '🧱 블록 섬역 (Ⅳ단원)' },
      { id: 'unit5',    u: 5, name: '🌿 초록 들판역 (Ⅴ단원)' },
      { id: 'unit6',    u: 6, name: '🏟️ 숨결 경기장역 (Ⅵ단원)' },
      { id: 'unit7',    u: 7, name: '⚡ 번개 댐역 (Ⅶ단원)' },
      { id: 'unit8',    u: 8, name: '🌌 별빛 고원역 (Ⅷ단원)' },
      { id: 'daeryong', u: 'daeryong', name: '🏔️ 대룡산 코어 탑 급행 (최종장)' }
    ];
    const html = `
      <div style="display:flex;align-items:center;gap:12px;background:#eff6ff;border:1.5px solid #93c5fd;border-radius:12px;padding:10px 14px;margin-bottom:12px;">
        <img src="assets/sprites/npc_assistant.png" style="width:60px;height:60px;object-fit:contain;" />
        <div style="font-size:13.5px;"><b>경춘선 역무원:</b> "물음표 춘천 급행 열차에 어서 오세요! 1~8단원은 도로와 다리로도 전부 걸어서 이어져 있지만, 기차를 타면 원하는 역으로 무료 급행 이동할 수 있어요!"</div>
      </div>
      <div class="party-list">
        ${stops.map(s => {
          const open = isOpen(s.u);
          return `<div class="party-card" style="opacity:${open?1:0.55};">
            <div style="flex:1;">
              <b>${s.name}</b>
              <div style="margin-top:6px;">
                ${open ? `<button class="btn sm primary" onclick="App.rideTrain('${s.id}', '${s.name}')">🚂 무료 열차 탑승</button>` : '<span style="font-size:12px;color:#dc2626;font-weight:700;">🔒 선생님 해금 대기</span>'}
              </div>
            </div>
          </div>`;
        }).join('')}
      </div>`;
    openInfoModal('🚉 춘천역 — 경춘선 급행 노선표', html);
  }

  function rideTrain(zoneId, stopName) {
    closeInfoModal();
    if (window.SFX) SFX.play('door');
    World.warpWithFade(zoneId, null, null, `🚂 칙칙폭폭! ${stopName}에 도착했습니다!`);
  }

  function openStampRally() {
    const cleared = state.clearedUnits || [];
    const grades = state.labGrades || {};
    const names = ['', 'Ⅰ.연금 시장', 'Ⅱ.지층 산맥', 'Ⅲ.무지개 호수', 'Ⅳ.블록 섬', 'Ⅴ.초록 들판', 'Ⅵ.숨결 경기장', 'Ⅶ.번개 댐', 'Ⅷ.별빛 고원'];
    const html = `
      <p style="font-size:13.5px;color:#475569;margin-bottom:12px;">춘천 8개 지역을 탐험하며 <b>가상실험 + 보스 정화 스탬프</b>를 모아 보세요! (현재 정화 코어: <b>${cleared.length} / 8</b>)</p>
      <div class="party-list">
        ${[1,2,3,4,5,6,7,8].map(u => {
          const bossOk = cleared.includes(u);
          const labG = grades[u] || '';
          return `<div class="party-card ${bossOk ? 'active-mon' : ''}">
            <div style="font-size:28px;">${bossOk ? '🏅' : '⬜'}</div>
            <div style="flex:1;">
              <b>${names[u]}</b>
              <div style="font-size:12px;color:#475569;margin-top:3px;">
                가상실험: <b>${labG ? labG + '등급 ✅' : '미완료'}</b> · 코어 정화: <b>${bossOk ? '완료 ✅' : '도전 중'}</b>
              </div>
            </div>
          </div>`;
        }).join('')}
      </div>`;
    openInfoModal('🎫 물음표 춘천 8단원 스탬프 랠리', html);
  }

  let activeStationQ = null;
  function openStationQuiz() {
    const qs = window.GAME_DATA.questions;
    activeStationQ = qs[Math.floor(Math.random() * qs.length)];
    const q = activeStationQ;
    const html = `
      <div class="social-box" style="background:#fefce8;border-color:#facc15;">
        <div style="font-size:12px;font-weight:800;color:#b45309;margin-bottom:4px;">🎯 춘천역 과학 퀴즈 자판기 · ${q.subunit} (정답 시 🪙+40 코인!)</div>
        <div style="font-size:15px;font-weight:800;line-height:1.55;margin-bottom:12px;white-space:pre-line;">${q.prompt}</div>
        <div class="quiz-choices">
          ${q.choices.map((ch, idx) => `<button class="choice-btn" onclick="App.answerStationQuiz(${idx})">${idx + 1}. ${ch}</button>`).join('')}
        </div>
      </div>`;
    openInfoModal('🎯 춘천역 오늘의 과학 퀴즈 자판기', html);
  }

  function answerStationQuiz(idx) {
    if (!activeStationQ) return;
    const q = activeStationQ;
    activeStationQ = null;
    if (idx === q.answer) {
      state.coins += 40;
      if (window.SFX) SFX.play('correct');
      save();
      updateHUD();
      openInfoModal('🎉 정답! 코인 지급!', `<div class="social-box" style="background:#f0fdf4;border-color:#4ade80;"><b>정답입니다! 🪙 +40 코인을 받았습니다!</b><p style="margin-top:8px;font-size:13.5px;color:#334155;">해설: ${q.explanation}</p><button class="btn primary sm" style="margin-top:12px;" onclick="App.openStationQuiz()">🎯 한 문제 더 풀기</button></div>`);
    } else {
      if (window.SFX) SFX.play('wrong');
      recordWrongAnswer(q);
      openInfoModal('❌ 아쉽습니다!', `<div class="social-box" style="background:#fef2f2;border-color:#fca5a5;"><b>정답: ${q.choices[q.answer]}</b><p style="margin-top:8px;font-size:13.5px;color:#334155;">해설: ${q.explanation}<br/><small>(오답노트에 자동 기록되었습니다)</small></p><button class="btn secondary sm" style="margin-top:12px;" onclick="App.openStationQuiz()">🔄 다른 문제 도전</button></div>`);
    }
  }

  function openSpawnGuide(unit) {
    const tbl = World.getUnitWildTable(unit);
    const caught = new Set(state.caughtIds || []);
    const html = `
      <div class="info-strip" style="margin-top:0;margin-bottom:12px;">
        <b>📊 ${unit}단원 야생 풀숲 출현 확률 등급표</b><br/>
        🟢 <b>일반 (기본형 1단계):</b> 총 ${tbl.wCommon}% &nbsp;|&nbsp;
        🔵 <b>희귀 (진화형 2단계):</b> 총 ${tbl.wRare}% &nbsp;|&nbsp;
        ${tbl.wUltra ? `🟣 <b>초희귀 (스타터 계열):</b> 총 ${tbl.wUltra}% &nbsp;|&nbsp;` : ''}
        ✨ <b>반짝이(이로치):</b> 모든 조우 시 <b>5%</b> 독립 확률!
      </div>
      <div class="dex-grid">
        ${tbl.entries.map(e => {
          const m = e.mon;
          const ok = caught.has(m.id);
          return `<div class="dex-card">
            <div class="dex-no">${e.tierLabel} · <b>${e.rate}%</b></div>
            <img src="${m.sprite}" alt="${m.name}" loading="lazy" />
            <div class="dex-name">${m.name} ${ok ? '✅' : ''}</div>
            <div class="dex-concept">${m.concept}</div>
          </div>`;
        }).join('')}
      </div>`;
    openInfoModal(`🔍 ${unit}단원 지역 야생 몬스터 출현표 (${tbl.entries.length}종)`, html);
  }

  function joinRaidBattle() {
    if (!window.Realtime) return;
    const rd = Realtime.getRoom().raid;
    if (!rd || !rd.active || rd.hp <= 0) {
      toast('현재 진행 중인 돌발 레이드가 없습니다!');
      return;
    }
    Battle.start(
      { id: rd.bossId || '050', lv: 8 },
      {
        isBoss: true,
        raidMode: true,
        unit: rd.unit || 'all',
        enemyTrainerSprite: 'assets/sprites/npc_zero.png',
        title: `🚨 학급 협동 레이드: ${rd.bossName}`,
        introLog: `🚨 <b>선생님 돌발 레이드 발동!</b> 반 친구들과 함께 문제를 풀어 <b>${rd.bossName}</b>의 공유 HP를 깎으세요! (공격마다 🪙+20!)`
      }
    );
  }

  function jumpTo(zoneId) {
    closeInfoModal();
    World.setZone(zoneId);
    toast(`${World.ZONES[zoneId].name}(으)로 이동했습니다!`);
  }

  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function boot() {
    initStartScreen();
    World.init();
    Battle.bindEvents();
    VirtualLab.bindEvents();

    document.getElementById('btn-start-new').addEventListener('click', startNewGame);
    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) logoutBtn.addEventListener('click', logout);
    // 태블릿을 닫거나 화면을 끌 때 저장 대기 중인 기록을 바로 올림
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && cloudSaveTimer) save(true);
    });
    document.getElementById('btn-continue').addEventListener('click', continueGame);
    document.getElementById('btn-dialog-next').addEventListener('click', nextDialog);
    document.getElementById('btn-bike').addEventListener('click', World.toggleBike);
    const toolsBtn = document.getElementById('btn-tools');
    if (toolsBtn) toolsBtn.addEventListener('click', () => Life.openToolBag('bag'));
    document.getElementById('btn-party').addEventListener('click', openParty);
    document.getElementById('btn-dex').addEventListener('click', () => openDex('all'));
    document.getElementById('btn-notes').addEventListener('click', openWrongNotes);
    document.getElementById('btn-records').addEventListener('click', openResearchRecords);
    document.getElementById('btn-missions').addEventListener('click', () => Extras.openMissions());
    document.getElementById('btn-gacha').addEventListener('click', () => Extras.openGacha('gacha'));
    document.getElementById('btn-ranking').addEventListener('click', () => Extras.openRanking('rank'));
    const cardBtn = document.getElementById('btn-card');
    if (cardBtn) cardBtn.addEventListener('click', () => Life.openTrainerCard());
    document.getElementById('btn-map-jump').addEventListener('click', () => toggleWorldMap());
    const bgmBtn = document.getElementById('btn-bgm');
    if (bgmBtn) bgmBtn.addEventListener('click', () => BGM.toggleMute());
    document.getElementById('btn-sfx').addEventListener('click', () => SFX.toggleMute());
    document.getElementById('btn-info-close').addEventListener('click', closeInfoModal);
    document.getElementById('btn-evo-ok').addEventListener('click', () => {
      document.getElementById('evo-modal').classList.add('hidden');
    });
  }

  window.addEventListener('DOMContentLoaded', boot);

  return {
    state,
    getHeroDef,
    getPlayerName,
    getMonsterDef,
    getActiveMonster,
    updateHUD,
    save,
    toast,
    showDialog,
    nextDialog,
    interactWith,
    onLabComplete,
    onUnitLabComplete,
    addCaughtMonster,
    onZoneEnter,
    gainExp,
    recordWrongAnswer,
    openInfoModal,
    closeInfoModal,
    openDex,
    manualCloudSave,
    renamePlayer,
    setLead,
    releaseForNew,
    skipNewCatch,
    releaseFromParty,
    awakenGuardian,
    evolveWithStone,
    buyItem,
    clearNote,
    jumpTo,
    toggleWorldMap,
    mapFastTravel,
    rideTrain,
    openStationQuiz,
    answerStationQuiz,
    joinRaidBattle
  };
})();
