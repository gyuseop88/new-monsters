// 게임성 확장 모듈: 캡슐 뽑기(자전거 스킨·칭호·퀀텀볼) · 일일 미션 · 업적/칭호 · 4부문 랭킹 · 오답 복습 배틀 · 보물상자
window.Extras = (() => {
  const BIKE_SKINS = {
    default: { name: '기본 자전거', speedMult: 1.0, badge: '🚲 기본' },
    gold:    { name: '🌟 황금 자전거', speedMult: 1.16, badge: '🌟 황금' },
    neon:    { name: '⚡ 네온 사이버 자전거', speedMult: 1.16, badge: '⚡ 네온' },
    racing:  { name: '🔥 레이싱 레드 자전거', speedMult: 1.14, badge: '🔥 레이싱' }
  };

  const CHEST_LOOT = {
    chest_plaza_1: { label: '의암호 숨겨진 상자', coins: 120, balls: 2, chemBalls: 1 },
    chest_plaza_2: { label: '소나무 숲 비밀 상자', coins: 80, quantumBalls: 1 },
    chest_u1:      { label: '연금 시장 황금 상자', coins: 150, chemBalls: 2 },
    chest_u2:      { label: '지층 산맥 광석 상자', coins: 120, balls: 3 },
    chest_u3:      { label: '무지개 호수 프리즘 상자', coins: 120, quantumBalls: 1 },
    chest_u4:      { label: '블록 섬 원소 상자', coins: 140, chemBalls: 2 },
    chest_u5:      { label: '초록 들판 엽록체 상자', coins: 120, balls: 3 },
    chest_u6:      { label: '숨결 경기장 우승 상자', coins: 150, quantumBalls: 1 },
    chest_u7:      { label: '번개 댐 고압 상자', coins: 160, evoStones: 1 },
    chest_u8:      { label: '별빛 고원 유성 상자', coins: 200, quantumBalls: 1 },
    chest_island_secret: { label: '🏝️ 의암호 붕어섬 카누 비밀 상자', coins: 250, quantumBalls: 2, evoStones: 1 }
  };

  const DAILY_POOL = [
    { key: 'win',      title: '야생 몬스터 배틀 2회 승리', target: 2, rewardCoins: 90, rewardBalls: 2 },
    { key: 'catch',    title: '야생 몬스터 1마리 포획하기', target: 1, rewardCoins: 80, rewardBalls: 2 },
    { key: 'hard_hit', title: '필살기(난이도 상) 1회 적중', target: 1, rewardCoins: 100, rewardBalls: 1 },
    { key: 'review',   title: '망각의 거울로 오답 1개 정화', target: 1, rewardCoins: 100, rewardBalls: 1 },
    { key: 'lab',      title: '현장 연구소 가상실험 1회 완료', target: 1, rewardCoins: 120, rewardBalls: 2 }
  ];

  function ensureState() {
    const st = App.state;
    if (!st.bikeSkins) st.bikeSkins = ['default'];
    if (!st.equippedBike) st.equippedBike = 'default';
    if (!st.titles) st.titles = ['견습 연구원'];
    if (!st.equippedTitle) st.equippedTitle = '견습 연구원';
    if (!st.openedChests) st.openedChests = [];
    if (st.quantumBalls == null) st.quantumBalls = 0;
    if (st.combo == null) st.combo = 0;
    if (st.maxCombo == null) st.maxCombo = 0;
    if (st.reviewedCount == null) st.reviewedCount = 0;
    if (!st.missions || st.missions.length === 0) {
      st.missions = [
        { ...DAILY_POOL[0], prog: 0, claimed: false },
        { ...DAILY_POOL[1], prog: 0, claimed: false },
        { ...DAILY_POOL[2], prog: 0, claimed: false }
      ];
    }
  }

  function unlockTitle(t) {
    ensureState();
    if (!App.state.titles.includes(t)) {
      App.state.titles.push(t);
      App.save();
      App.toast(`🏆 새 칭호 획득: [${t}]!`);
      return true;
    }
    return false;
  }

  function checkDexMilestones() {
    ensureState();
    const mons = (window.GAME_DATA && window.GAME_DATA.monsters) || [];
    if (!mons.length) return;
    const caught = new Set(App.state.caughtIds || []);
    const total = mons.length;
    const count = caught.size;

    if (count >= 10) unlockTitle('🔍 신입 도감 탐험가');
    if (count >= 30) unlockTitle('📘 과학 도감 수집가');
    if (count >= Math.ceil(total * 0.5)) unlockTitle('🌟 하프 도감 마스터');

    // Attribute-specific 100% completion titles
    const attrMeta = [
      { key: 'physics',   title: '⚡ 물리학 그랜드마스터' },
      { key: 'chemistry', title: '🧪 화학 그랜드마스터' },
      { key: 'biology',   title: '🌿 생물학 그랜드마스터' },
      { key: 'earth',     title: '🌌 지구과학 그랜드마스터' }
    ];
    for (const am of attrMeta) {
      const group = mons.filter(m => m.attribute === am.key);
      if (group.length > 0 && group.every(m => caught.has(m.id))) {
        if (unlockTitle(am.title)) {
          App.state.coins += 150;
          App.state.quantumBalls = (App.state.quantumBalls || 0) + 1;
          if (window.SFX) SFX.play('chest');
          if (window.Realtime) Realtime.announce(`🏆 ${App.getPlayerName()}님이 [${am.title}] 칭호를 달성했습니다!`);
        }
      }
    }

    // Full 200/200 Pokédex 100% completion title!
    if (count >= total) {
      const masterTitle = '👑 전설의 사이언스 도감 마스터';
      if (unlockTitle(masterTitle)) {
        App.state.equippedTitle = masterTitle;
        App.state.coins += 500;
        App.state.quantumBalls = (App.state.quantumBalls || 0) + 3;
        if (window.SFX) SFX.play('victory');
        if (window.Realtime) Realtime.announce(`👑 대단해요! ${App.getPlayerName()}님이 200종 과학 도감을 100% 완성해 [전설의 사이언스 도감 마스터]가 되었습니다!`);
        App.save();
        App.updateHUD();
        setTimeout(() => {
          App.showDialog([
            {
              speaker: '큐 박사',
              npcId: 'dr_q',
              text: `믿을 수 없군, ${App.getPlayerName()}! 무려 ${total}종 사이언스 몬스터 도감을 100% 완성하다니! 전설의 칭호 [${masterTitle}]와 🪙500 코인, 🌌퀀텀볼 3개를 수여하네!`
            }
          ]);
        }, 400);
      }
    }
    App.save();
  }

  function equipTitle(t) {
    ensureState();
    App.state.equippedTitle = t;
    App.save();
    App.updateHUD();
    SFX.play('click');
    App.toast(`칭호 [${t}] 장착 완료!`);
    openRanking('titles');
  }

  function equipBike(skinId) {
    ensureState();
    if (!App.state.bikeSkins.includes(skinId)) return;
    App.state.equippedBike = skinId;
    App.save();
    SFX.play('bike');
    App.toast(`${BIKE_SKINS[skinId].name} 장착 완료!`);
    openGacha('garage');
  }

  function getBikeSpeedMult() {
    ensureState();
    const sk = BIKE_SKINS[App.state.equippedBike] || BIKE_SKINS.default;
    return sk.speedMult;
  }

  // ===== 1. TREASURE CHESTS =====
  function openChest(chestId) {
    ensureState();
    if (App.state.openedChests.includes(chestId)) {
      App.toast('이미 열어 본 보물상자입니다!');
      return;
    }
    const loot = CHEST_LOOT[chestId] || { label: '숨겨진 보물상자', coins: 100, balls: 2 };
    App.state.openedChests.push(chestId);
    const parts = [];
    if (loot.coins) { App.state.coins += loot.coins; parts.push(`🪙 +${loot.coins} 코인`); }
    if (loot.balls) { App.state.balls += loot.balls; parts.push(`⚪ 기본볼 +${loot.balls}`); }
    if (loot.chemBalls) { App.state.chemBalls += loot.chemBalls; parts.push(`🧪 화학볼 +${loot.chemBalls}`); }
    if (loot.quantumBalls) { App.state.quantumBalls += loot.quantumBalls; parts.push(`🌌 퀀텀볼 +${loot.quantumBalls}`); }
    if (loot.evoStones) { App.state.evoStones += loot.evoStones; parts.push(`💎 진화 결정 +${loot.evoStones}`); }

    if (App.state.openedChests.length >= 3) unlockTitle('🗺️ 춘천 보물 사냥꾼');
    SFX.play('chest');
    App.save();
    App.updateHUD();
    App.showDialog([
      {
        speaker: `🎁 ${loot.label} 발견!`,
        portrait: loot.evoStones ? 'assets/sprites/item_evo_crystal.png' : loot.quantumBalls ? 'assets/sprites/item_ball_quantum.png' : 'assets/sprites/item_ball_chemistry.png',
        text: `숨겨진 보물상자를 열었다! 획득: ${parts.join(' · ')}`
      }
    ]);
  }

  // ===== 2. CAPSULE GACHA & BIKE GARAGE =====
  let lastPullHtml = '';
  function openGacha(tab = 'gacha') {
    ensureState();
    const st = App.state;
    let body = `
      <div class="social-tabs">
        <button class="btn sm ${tab==='gacha'?'primary':'secondary'}" onclick="Extras.openGacha('gacha')">🎰 사이언스 캡슐 뽑기 (🪙80)</button>
        <button class="btn sm ${tab==='garage'?'primary':'secondary'}" onclick="Extras.openGacha('garage')">🚲 내 자전거 차고 (${st.bikeSkins.length}/4)</button>
      </div>
    `;

    if (tab === 'gacha') {
      body += `
        <div class="gacha-stage">
          <div style="font-size:13px;font-weight:800;color:#b45309;">보유 코인: 🪙 ${st.coins} · 퀀텀볼: 🌌 ${st.quantumBalls}</div>
          <h3 style="margin:6px 0;">🎰 사이언스 캡슐 머신 (1회 🪙 80)</h3>
          <p style="font-size:13px;color:#475569;margin-bottom:12px;">
            <b>SSR (18%):</b> 🌟황금·⚡네온·🔥레이싱 자전거(+속도!) · 🌌퀀텀볼 · 💎진화 결정<br/>
            <b>SR (35%):</b> 희귀 칭호 · 🧪화학볼×2 &nbsp;|&nbsp; <b>R (47%):</b> ⚪기본볼×3 · 🪙보너스 코인
          </p>
          <button class="btn accent lg" ${st.coins < 80 ? 'disabled' : ''} onclick="Extras.pullGacha()">🎰 캡슐 뽑기! (-🪙 80)</button>
          ${lastPullHtml ? `<div style="margin-top:14px;">${lastPullHtml}</div>` : ''}
        </div>
      `;
    } else {
      body += `<div class="party-list">
        ${Object.entries(BIKE_SKINS).map(([id, sk]) => {
          const owned = st.bikeSkins.includes(id);
          const eq = st.equippedBike === id;
          return `<div class="party-card ${eq?'active-mon':''}" style="opacity:${owned?1:0.5};">
            <div style="font-size:32px;">🚲</div>
            <div style="flex:1;">
              <b>${sk.name}</b> ${eq?'<span class="zone-badge">장착 중</span>':''}
              <div style="font-size:12px;color:#64748b;">이동 속도 배율: ×${sk.speedMult.toFixed(2)}</div>
              ${owned ? (eq ? '' : `<button class="btn sm primary" style="margin-top:6px;" onclick="Extras.equipBike('${id}')">장착하기</button>`) : '<div style="font-size:11.5px;color:#94a3b8;margin-top:4px;">🔒 캡슐 뽑기로 획득</div>'}
            </div>
          </div>`;
        }).join('')}
      </div>`;
    }
    App.openInfoModal('🎰 광장 사이언스 캡슐 뽑기 & 자전거 차고', body);
  }

  function pullGacha() {
    ensureState();
    if (App.state.coins < 80) { App.toast('코인이 부족합니다! (80코인 필요)'); return; }
    App.state.coins -= 80;
    SFX.play('gacha');

    const r = Math.random();
    let tier = 'R', msg = '', icon = 'assets/sprites/item_ball_basic.png';
    if (r < 0.18) {
      tier = 'SSR';
      const ssr = [
        () => {
          const unowned = ['gold', 'neon', 'racing'].filter(id => !App.state.bikeSkins.includes(id));
          if (unowned.length) {
            const pick = unowned[Math.floor(Math.random() * unowned.length)];
            App.state.bikeSkins.push(pick);
            App.state.equippedBike = pick;
            icon = 'assets/sprites/item_core_full.png';
            return `${BIKE_SKINS[pick].name} 획득 & 자동 장착! (속도 UP!)`;
          }
          App.state.quantumBalls += 1;
          icon = 'assets/sprites/item_ball_quantum.png';
          return '🌌 최상위 퀀텀볼 ×1 획득!';
        },
        () => {
          App.state.quantumBalls += 1;
          icon = 'assets/sprites/item_ball_quantum.png';
          return '🌌 최상위 퀀텀볼 ×1 (포획 기회 3회!) 획득!';
        },
        () => {
          App.state.evoStones += 1;
          icon = 'assets/sprites/item_evo_crystal.png';
          return '💎 진화 결정 ×1 획득!';
        }
      ];
      msg = ssr[Math.floor(Math.random() * ssr.length)]();
    } else if (r < 0.53) {
      tier = 'SR';
      const rareTitles = ['👑 춘천 과학 마스터', '🧪 연금술의 달인', '⚡ 번개 질주자', '🌌 별빛 관측가'].filter(t => !App.state.titles.includes(t));
      if (rareTitles.length && Math.random() < 0.55) {
        const t = rareTitles[Math.floor(Math.random() * rareTitles.length)];
        App.state.titles.push(t);
        icon = 'assets/sprites/item_core_frag.png';
        msg = `🏆 희귀 칭호 [${t}] 획득!`;
      } else {
        App.state.chemBalls += 2;
        icon = 'assets/sprites/item_ball_chemistry.png';
        msg = '🧪 화학 속성볼 ×2 획득!';
      }
    } else {
      tier = 'R';
      if (Math.random() < 0.55) {
        App.state.balls += 3;
        icon = 'assets/sprites/item_ball_basic.png';
        msg = '⚪ 기본 사이언스볼 ×3 획득!';
      } else {
        App.state.coins += 100;
        icon = 'assets/sprites/item_core_frag.png';
        msg = '🪙 잭팟 보너스 +100 코인 획득!';
      }
    }

    lastPullHtml = `
      <div style="display:inline-flex;align-items:center;gap:12px;background:#fff;padding:10px 16px;border-radius:12px;border:2px solid ${tier==='SSR'?'#eab308':tier==='SR'?'#8b5cf6':'#38bdf8'};">
        <img src="${icon}" style="width:48px;height:48px;object-fit:contain;" />
        <div style="text-align:left;">
          <span class="title-pill">${tier} 등급!</span>
          <div style="font-weight:800;font-size:14px;margin-top:3px;">${msg}</div>
        </div>
      </div>`;
    App.save();
    App.updateHUD();
    openGacha('gacha');
  }

  // ===== 3. DAILY MISSIONS (5-MIN CLASS WARMUP) =====
  function trackMission(key, delta = 1) {
    ensureState();
    let newlyDone = false;
    for (const m of App.state.missions) {
      if (m.key === key && !m.claimed && m.prog < m.target) {
        m.prog = Math.min(m.target, m.prog + delta);
        if (m.prog >= m.target) newlyDone = true;
      }
    }
    if (newlyDone) App.toast('📋 일일 미션 달성! [📋 미션]에서 보상을 받으세요!');
    App.save();
  }

  function claimMission(idx) {
    ensureState();
    const m = App.state.missions[idx];
    if (!m || m.claimed || m.prog < m.target) return;
    m.claimed = true;
    App.state.coins += m.rewardCoins;
    App.state.balls += m.rewardBalls;
    SFX.play('chest');
    App.save();
    App.updateHUD();
    App.toast(`🎁 미션 보상 획득! 🪙+${m.rewardCoins}, ⚪+${m.rewardBalls}`);
    openMissions();
  }

  function refreshMissions() {
    ensureState();
    const shuffled = [...DAILY_POOL].sort(() => Math.random() - 0.5).slice(0, 3);
    App.state.missions = shuffled.map(m => ({ ...m, prog: 0, claimed: false }));
    App.save();
    SFX.play('click');
    openMissions();
  }

  function openMissions() {
    ensureState();
    const allClaimed = App.state.missions.every(m => m.claimed);
    const html = `
      <p style="font-size:13.5px;color:#475569;margin-bottom:12px;">수업 시작 5분 워밍업 미션! 완료할 때마다 사이언 코인과 볼을 받습니다.</p>
      ${App.state.missions.map((m, i) => {
        const done = m.prog >= m.target;
        return `<div class="mission-card ${done?'done':''}">
          <div>
            <b>${done?'✅':'🎯'} ${m.title}</b>
            <div style="font-size:12px;color:#475569;margin-top:3px;">진행도: <b>${m.prog} / ${m.target}</b> · 보상: 🪙+${m.rewardCoins}, ⚪+${m.rewardBalls}</div>
          </div>
          ${m.claimed
            ? '<span class="zone-badge">수령 완료</span>'
            : `<button class="btn sm ${done?'success':'secondary'}" ${done?'':'disabled'} onclick="Extras.claimMission(${i})">보상 받기</button>`}
        </div>`;
      }).join('')}
      <div style="text-align:right;margin-top:10px;">
        <button class="btn sm secondary" onclick="Extras.refreshMissions()">${allClaimed ? '✨ 새 미션 3개 받기' : '🔄 미션 새로고침'}</button>
      </div>
    `;
    App.openInfoModal('📋 오늘의 과학 워밍업 미션', html);
  }

  // ===== 4. TITLES & 4-CATEGORY CLASSROOM RANKING =====
  function openRanking(tab = 'rank') {
    ensureState();
    const st = App.state;
    const sCount = Object.values(st.labGrades || {}).filter(g => g === 'S').length;
    const myName = `${App.getPlayerName()} (나)`;

    let body = `
      <div class="social-tabs">
        <button class="btn sm ${tab==='rank'?'primary':'secondary'}" onclick="Extras.openRanking('rank')">🏅 4개 부문 학급 랭킹</button>
        <button class="btn sm ${tab==='titles'?'primary':'secondary'}" onclick="Extras.openRanking('titles')">🏆 내 칭호 장착 (${st.titles.length}개)</button>
      </div>
    `;

    if (tab === 'titles') {
      const mons = (window.GAME_DATA && window.GAME_DATA.monsters) || [];
      const caughtSet = new Set(st.caughtIds || []);
      const attrCounts = k => {
        const g = mons.filter(m => m.attribute === k);
        return `${g.filter(m => caughtSet.has(m.id)).length}/${g.length}`;
      };
      body += `
        <p style="font-size:13px;color:#475569;margin-bottom:10px;">장착한 칭호는 필드 캐릭터 머리 위와 상단 HUD에 빛납니다!</p>
        <div class="social-box" style="background:#fefce8;border-color:#facc15;margin-bottom:12px;">
          <b style="font-size:13px;color:#854d0e;">📖 도감 완성 업적 칭호 현황 (${caughtSet.size} / ${mons.length}종)</b>
          <div style="font-size:12px;color:#713f12;margin-top:6px;line-height:1.6;">
            · 10종: <b>🔍 신입 도감 탐험가</b> &nbsp;|&nbsp; 30종: <b>📘 과학 도감 수집가</b> &nbsp;|&nbsp; 50%(100종): <b>🌟 하프 도감 마스터</b><br/>
            · 영역 올클리어: ⚡물리(${attrCounts('physics')}) · 🧪화학(${attrCounts('chemistry')}) · 🌿생물(${attrCounts('biology')}) · 🌌지구(${attrCounts('earth')})<br/>
            · <b>200종 100% 완성</b>: <b>👑 전설의 사이언스 도감 마스터</b> (+🪙500 · 🌌퀀텀볼×3!)
          </div>
        </div>
        <div class="party-list">
          ${st.titles.map(t => {
            const eq = st.equippedTitle === t;
            return `<div class="party-card ${eq?'active-mon':''}">
              <div style="flex:1;">
                <span class="title-pill">${t}</span>
                <div style="margin-top:8px;">
                  ${eq ? '<span class="zone-badge">장착 중</span>' : `<button class="btn sm primary" onclick="Extras.equipTitle('${t.replace(/'/g, '')}')">장착하기</button>`}
                </div>
              </div>
            </div>`;
          }).join('')}
        </div>
      `;
    } else {
      // Live connected classmates from Realtime (fall back to sample bots if playing solo!)
      const livePeers = window.Realtime ? Realtime.getOnlinePlayers(true) : [];
      const meUid = window.Realtime ? Realtime.getUid() : 'me';
      const hasLiveClass = livePeers.length >= 2;
      const makeRows = (field, unit, fallbackBots) => {
        if (hasLiveClass) {
          return livePeers.map(p => ({
            name: p.uid === meUid ? `${p.name} (나)` : p.name,
            val: p[field] || 0,
            unit,
            me: p.uid === meUid
          }));
        }
        const myVal =
          field === 'caughtCount' ? st.caughtIds.length
          : field === 'sGrades' ? sCount
          : field === 'duelWins' ? (st.duelWins || 0)
          : (st.reviewedCount || 0);
        return [{ name: myName, val: myVal, unit, me: true }, ...fallbackBots];
      };

      const boards = [
        {
          title: '📖 도감 수집왕 (최대 200종)',
          rows: makeRows('caughtCount', '종', [
            { name: '김지민', val: 18, unit: '종' },
            { name: '박태호', val: 11, unit: '종' },
            { name: '이수빈', val: 7, unit: '종' }
          ])
        },
        {
          title: '🔬 가상실험 S등급 장인',
          rows: makeRows('sGrades', '개', [
            { name: '이수빈', val: 3, unit: '개' },
            { name: '최민지', val: 2, unit: '개' },
            { name: '박태호', val: 1, unit: '개' }
          ])
        },
        {
          title: '⚔️ 결투장 승수왕',
          rows: makeRows('duelWins', '승', [
            { name: '박태호', val: 4, unit: '승' },
            { name: '김지민', val: 2, unit: '승' },
            { name: '최민지', val: 1, unit: '승' }
          ])
        },
        {
          title: '🪞 오답 복습왕 (노력상!)',
          rows: makeRows('reviewedCount', '회', [
            { name: '최민지', val: 6, unit: '회' },
            { name: '김지민', val: 3, unit: '회' },
            { name: '이수빈', val: 2, unit: '회' }
          ])
        }
      ];

      body += `
        <p style="font-size:12.5px;color:#475569;margin-bottom:10px;">
          ${hasLiveClass ? `🟢 현재 <b>${Realtime.getClassCode()}반 실시간 접속자 ${livePeers.length}명</b>의 실제 기록으로 집계 중입니다!` : '4개 부문으로 나누어 누구나 1등을 노릴 수 있습니다! (같은 반 친구가 접속하면 실시간 합산으로 자동 전환)'}
        </p>
        <div class="party-list">
          ${boards.map(b => {
            const sorted = [...b.rows].sort((a, c) => c.val - a.val).slice(0, 6);
            return `<div class="social-box" style="margin:0;">
              <h4 style="margin-bottom:8px;">${b.title}</h4>
              ${sorted.map((r, idx) => `<div style="display:flex;justify-content:space-between;padding:4px 6px;border-radius:6px;font-size:13px;${r.me?'background:#eff6ff;font-weight:800;color:#1d4ed8;':''}">
                <span>${['🥇','🥈','🥉','4.','5.','6.'][idx] || (idx+1)+'.'} ${r.name}</span>
                <b>${r.val} ${r.unit}</b>
              </div>`).join('')}
            </div>`;
          }).join('')}
        </div>
      `;
    }
    App.openInfoModal('🏆 학급 랭킹 & 내 칭호', body);
  }

  // ===== 5. MIRROR OF OBLIVION (WRONG-ANSWER REVIEW BATTLE) =====
  function startMirrorBattle() {
    if (!App.state.wrongNotes || App.state.wrongNotes.length === 0) {
      App.toast('오답노트가 비어 있습니다! 틀린 문제가 쌓이면 도전해 보세요.');
      return;
    }
    App.closeInfoModal();
    const lv = Math.max(2, App.getActiveMonster().lv);
    Battle.start(
      { id: '064', lv },
      {
        mirrorMode: true,
        enemyTrainerSprite: 'assets/sprites/npc_zero.png',
        title: '🪞 망각의 거울 — 오답 복습 배틀 (EXP ×1.5!)'
      }
    );
  }

  return {
    BIKE_SKINS,
    ensureState,
    unlockTitle,
    checkDexMilestones,
    equipTitle,
    equipBike,
    getBikeSpeedMult,
    openChest,
    openGacha,
    pullGacha,
    trackMission,
    claimMission,
    refreshMissions,
    openMissions,
    openRanking,
    startMirrorBattle
  };
})();
