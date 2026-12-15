// 포켓몬식 턴제 과학 퀴즈 배틀 + 반짝이(이로치) + 연속 정답 피버 + 오답 복습 배틀 + 결투장 내기
window.Battle = (() => {
  const ATTR_LABEL = {
    physics: '물리',
    chemistry: '화학',
    biology: '생물',
    earth: '지구과학'
  };

  const ADVANTAGE = {
    physics: { beats: 'chemistry', reason: '압력·열 같은 물리적 에너지가 화학 반응을 촉진한다!' },
    chemistry: { beats: 'biology', reason: '영양소·물질 대사 같은 화학 물질이 생명 활동을 유지한다!' },
    biology: { beats: 'earth', reason: '생명체가 토양 형성·산소 공급·화석으로 지구 환경을 바꾼다!' },
    earth: { beats: 'physics', reason: '중력·지각 변동·파동 등 지구와 우주의 현상이 물리 법칙으로 이어진다!' }
  };

  let cur = null;

  function checkAdvantage(atkAttr, defAttr) {
    if (ADVANTAGE[atkAttr] && ADVANTAGE[atkAttr].beats === defAttr) {
      return { mult: 1.5, reason: ADVANTAGE[atkAttr].reason, state: 'super' };
    }
    if (ADVANTAGE[defAttr] && ADVANTAGE[defAttr].beats === atkAttr) {
      return { mult: 0.85, reason: null, state: 'weak' };
    }
    return { mult: 1.0, reason: null, state: 'normal' };
  }

  function findQuestionById(qid) {
    for (let u = 1; u <= 8; u++) {
      const hit = (window.GAME_DATA.questions[u] || []).find(q => q.id === qid);
      if (hit) return hit;
    }
    return null;
  }

  function pickQuestion(difficulty) {
    // 🪞 Mirror of Oblivion Mode: pull straight from player's wrong notes!
    if (cur.mirrorMode && App.state.wrongNotes.length > 0) {
      const note = App.state.wrongNotes.find(n => !cur.usedQIds.has(n.id)) || App.state.wrongNotes[0];
      const fullQ = findQuestionById(note.id);
      if (fullQ) {
        cur.usedQIds.add(fullQ.id);
        return fullQ;
      }
    }

    let pool = [];
    if (cur.unit === 'all') {
      for (let u = 1; u <= 8; u++) pool = pool.concat(window.GAME_DATA.questions[u] || []);
    } else {
      pool = window.GAME_DATA.questions[cur.unit || 1] || window.GAME_DATA.questions[1];
    }
    let filtered = pool.filter(q => q.difficulty === difficulty);
    if (!filtered.length) filtered = pool;
    const used = cur.usedQIds;
    const fresh = filtered.filter(q => !used.has(q.id));
    const list = fresh.length > 0 ? fresh : filtered;
    const q = list[Math.floor(Math.random() * list.length)];
    used.add(q.id);
    return q;
  }

  function start(enemySpec, options = {}) {
    let activeMon = App.getActiveMonster();
    if (!activeMon) return;
    if (activeMon.hp <= 0) {
      // 연전(최종전)에서는 회복 없이, 체력이 남은 몬스터가 먼저 나감
      const aliveIdx = options.noHeal ? App.state.party.findIndex(m => m.hp > 0) : -1;
      if (aliveIdx > 0) {
        const [m] = App.state.party.splice(aliveIdx, 1);
        App.state.party.unshift(m);
        activeMon = m;
      } else {
        activeMon.hp = activeMon.maxHp;
      }
    }

    const enemyData = App.getMonsterDef(enemySpec.id);
    const enemyLv = enemySpec.lv || 2;
    const isShiny = !!options.isShiny;
    const shinyMult = isShiny ? 1.15 : 1.0;
    const isRaid = !!options.raidMode;
    const raidObj = isRaid && window.Realtime ? Realtime.getRoom().raid : null;
    // 보스 강화 배율 (난이도 곡선: app.js DIFFICULTY)
    const hpMult = options.hpMult || 1;
    const atkMult = options.atkMult || 1;
    const enemyMaxHp = isRaid && raidObj ? raidObj.maxHp : Math.round((enemyData.hp + (enemyLv - 1) * 14) * shinyMult * hpMult);
    const enemyCurHp = isRaid && raidObj ? raidObj.hp : enemyMaxHp;
    const enemyAtk = Math.round((enemyData.atk + (enemyLv - 1) * 3) * shinyMult * atkMult);

    cur = {
      unit: options.unit || World.getCurrentUnit() || 1,
      isBoss: !!options.isBoss,
      isRaid,
      isDuel: !!options.isDuel,
      mirrorMode: !!options.mirrorMode,
      isShiny,
      pvpMode: !!options.pvpMode,
      pvpTurn: 1,
      p2Name: options.p2Name || '상대 연구원',
      stake: options.stake || 0,
      enemyTrainerSprite: options.enemyTrainerSprite || null,
      bossTitle: options.title || (isShiny ? `✨ 희귀 반짝이 ${enemyData.name} 조우!` : options.isBoss ? '무물단 보스전!' : '야생 몬스터 조우!'),
      onVictory: options.onVictory || null,
      enemy: {
        id: enemyData.id,
        def: enemyData,
        lv: enemyLv,
        hp: enemyCurHp,
        maxHp: enemyMaxHp,
        atk: enemyAtk,
        isShiny
      },
      player: activeMon,
      playerDef: App.getMonsterDef(activeMon.id),
      usedQIds: new Set(),
      pendingAction: null,
      currentQ: null,
      catchTriesLeft: 0,
      locked: false
    };

    document.getElementById('battle-modal').classList.remove('hidden');
    document.getElementById('battle-title').textContent = cur.bossTitle;

    if (isShiny) SFX.play('shiny');
    if (window.BGM) BGM.playTrack(cur.isBoss || cur.isRaid ? 'boss' : 'battle');

    const runBtn = document.getElementById('btn-battle-run');
    runBtn.classList.toggle('hidden', cur.isBoss && !cur.isRaid);
    runBtn.textContent = cur.isRaid ? '레이드 일시 퇴각' : cur.isDuel ? `기권하기 (-🪙${cur.stake})` : '도망가기';

    const rivalImg = document.getElementById('battle-enemy-trainer');
    if (cur.enemyTrainerSprite) {
      rivalImg.src = cur.enemyTrainerSprite;
      rivalImg.classList.remove('hidden');
    } else {
      rivalImg.classList.add('hidden');
    }

    updateAdvBadge();
    renderBattleUI();
    showActions();

    if (cur.mirrorMode) {
      setLog('🪞 <b>망각의 거울 — 오답 복습 배틀!</b> 예전에 틀렸던 문제를 맞힐 때마다 오답노트가 정화되고 <b>EXP 1.5배</b>를 얻습니다!');
    } else if (isShiny) {
      setLog(`✨ <b>대박!! 희귀 반짝이(이로치) ${enemyData.name}</b>이(가) 나타났다!! 능력치 +15%! 사이언스볼로 꼭 포획하자!`);
    } else {
      setLog(options.introLog || `야생의 ${cur.enemy.def.name}(이)가 나타났다! 문제를 풀어 공격하거나 사이언스볼로 포획하자.`);
    }
  }

  function updateAdvBadge() {
    const adv = checkAdvantage(cur.playerDef.attribute, cur.enemy.def.attribute);
    const advEl = document.getElementById('battle-advantage');
    const combo = App.state.combo || 0;
    const feverTag = combo >= 3 ? ` · 🔥 FEVER ×${combo}!` : combo > 0 ? ` · ${combo}연속` : '';

    if (cur.mirrorMode) {
      advEl.textContent = `🪞 오답 복습 보너스 (EXP ×1.5)${feverTag}`;
    } else if (cur.isDuel) {
      advEl.textContent = `💰 내기 🪙 ${cur.stake} 코인 (지면 차감!)${feverTag}`;
    } else if (adv.state === 'super') {
      advEl.textContent = `🔥 상성 유리 1.5배${feverTag}`;
    } else if (adv.state === 'weak') {
      advEl.textContent = `⚠️ 상성 불리${feverTag}`;
    } else {
      advEl.textContent = `⚖️ 동등 상성${feverTag}`;
    }
  }

  function renderBattleUI() {
    const e = cur.enemy;
    const p = cur.player;
    const pDef = App.getMonsterDef(p.id);
    cur.playerDef = pDef;

    const ePrefix = cur.pvpMode ? `[${cur.p2Name}] ` : e.isShiny ? '✨ 반짝이 ' : '';
    document.getElementById('enemy-name').textContent = `${ePrefix}${e.def.name}`;
    document.getElementById('enemy-lv').textContent = `Lv.${e.lv}`;
    const eAttr = document.getElementById('enemy-attr');
    eAttr.textContent = ATTR_LABEL[e.def.attribute];
    eAttr.className = `attr-pill ${e.def.attribute}`;
    document.getElementById('enemy-concept').textContent = `개념: ${e.def.concept}`;
    const eSpr = document.getElementById('enemy-sprite');
    eSpr.src = e.def.sprite;
    eSpr.classList.toggle('shiny-mon', !!e.isShiny);
    updateHpBar('enemy', e.hp, e.maxHp);

    const pPrefix = cur.pvpMode ? `[${App.getPlayerName()}] ` : p.isShiny ? '✨ ' : '';
    document.getElementById('player-mon-name').textContent = `${pPrefix}${pDef.name}`;
    document.getElementById('player-mon-lv').textContent = `Lv.${p.lv}`;
    const pAttr = document.getElementById('player-mon-attr');
    pAttr.textContent = ATTR_LABEL[pDef.attribute];
    pAttr.className = `attr-pill ${pDef.attribute}`;
    document.getElementById('player-mon-concept').textContent = `개념: ${pDef.concept}`;
    const pSpr = document.getElementById('player-sprite');
    pSpr.src = pDef.sprite;
    pSpr.classList.toggle('shiny-mon', !!p.isShiny);
    const heroSpr = document.getElementById('battle-hero-sprite');
    if (heroSpr) heroSpr.src = App.getHeroDef().sprite;
    updateHpBar('player', p.hp, p.maxHp);
    document.getElementById('player-exp-text').textContent = `${p.exp}/${p.lv * 30}`;

    const totalBalls = App.state.balls + App.state.chemBalls + (App.state.quantumBalls || 0);
    const catchMeta = document.getElementById('catch-meta');
    const hpRatio = e.hp / e.maxHp;
    const catchHint = hpRatio <= 0.45 ? '포획 최적! (난이도 하)' : 'HP 45% 이하 권장 (난이도 중)';
    if (cur.isDuel) catchMeta.textContent = '결투 중 포획 불가';
    else if (cur.mirrorMode) catchMeta.textContent = '복습 배틀 (포획 불가)';
    else if (cur.isBoss) catchMeta.textContent = '보스전: HP를 0으로 만들어 정화!';
    else catchMeta.textContent = `보유 볼 ${totalBalls}개 · ${catchHint}`;
    document.getElementById('btn-action-catch').disabled = cur.isBoss || cur.isDuel || cur.mirrorMode || totalBalls <= 0;
    const swBtn = document.getElementById('btn-action-switch');
    if (swBtn) {
      const n = switchCandidates().length;
      swBtn.disabled = !canSwitch();
      document.getElementById('switch-meta').textContent = cur.pvpMode || cur.isDuel
        ? '결투 중에는 교체할 수 없어요'
        : n ? `교체 가능 ${n}마리 · 교체하면 상대가 1회 반격` : '교체할 몬스터 없음 (파티 2마리 이상 필요)';
    }
  }

  function updateHpBar(who, hp, maxHp) {
    const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
    const fill = document.getElementById(`${who}-hp-fill`);
    fill.style.width = `${pct}%`;
    fill.classList.remove('mid', 'low');
    if (pct <= 25) fill.classList.add('low');
    else if (pct <= 55) fill.classList.add('mid');
    document.getElementById(`${who}-hp-text`).textContent = `${Math.max(0, hp)} / ${maxHp}`;
  }

  function setLog(msg) {
    document.getElementById('battle-log').innerHTML = msg;
  }

  // ===== 🔄 몬스터 교체 =====
  function switchCandidates() {
    return App.state.party
      .map((m, idx) => ({ m, idx }))
      .filter(({ m, idx }) => idx > 0 && m.hp > 0);
  }

  function canSwitch() {
    return cur && !cur.pvpMode && !cur.isDuel && switchCandidates().length > 0;
  }

  function openSwitchPanel(forced) {
    if (!cur || (cur.locked && !forced)) return;
    const list = switchCandidates();
    if (!list.length) { App.toast('교체할 수 있는 몬스터가 없어요! (파티 2마리 이상 · 체력이 남은 몬스터)'); return; }
    SFX.play('click');
    cur.switchForced = !!forced;
    document.getElementById('battle-actions').classList.add('hidden');
    document.getElementById('battle-quiz').classList.add('hidden');
    document.getElementById('battle-feedback').classList.add('hidden');
    document.getElementById('switch-title').textContent = forced
      ? `💫 ${cur.playerDef.name}(이)가 지쳤다! 다음 몬스터를 고르세요`
      : '교체할 몬스터를 고르세요 (교체하면 상대가 1회 반격해요)';
    document.getElementById('btn-switch-cancel').classList.toggle('hidden', !!forced);
    const wrap = document.getElementById('switch-list');
    wrap.innerHTML = '';
    list.forEach(({ m, idx }) => {
      const def = App.getMonsterDef(m.id);
      const adv = checkAdvantage(def.attribute, cur.enemy.def.attribute);
      const advTag = adv.state === 'super' ? '<span class="sw-adv good">상성 유리</span>' : adv.state === 'weak' ? '<span class="sw-adv bad">상성 불리</span>' : '';
      const pct = Math.round((m.hp / m.maxHp) * 100);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'switch-card';
      btn.innerHTML = `<img src="${def.sprite}" class="${m.isShiny ? 'shiny-mon' : ''}" alt="" />
        <span class="sw-info"><span class="sw-name"><b>${m.isShiny ? '✨ ' : ''}${def.name}</b> <span class="lv-pill">Lv.${m.lv}</span></span>
        <span class="sw-sub">${ATTR_LABEL[def.attribute]} ${advTag}</span>
        <span class="sw-hp"><span style="width:${pct}%"></span></span>
        <span class="sw-sub">HP ${m.hp}/${m.maxHp}</span></span>`;
      btn.addEventListener('click', () => doSwitch(idx));
      wrap.appendChild(btn);
    });
    document.getElementById('battle-switch').classList.remove('hidden');
  }

  function closeSwitchPanel() {
    document.getElementById('battle-switch').classList.add('hidden');
  }

  function doSwitch(idx) {
    if (!cur) return;
    const forced = cur.switchForced;
    const prevName = cur.playerDef.name;
    const [mon] = App.state.party.splice(idx, 1);
    App.state.party.unshift(mon);
    cur.player = mon;
    cur.playerDef = App.getMonsterDef(mon.id);
    cur.switchForced = false;
    closeSwitchPanel();
    renderBattleUI();
    updateAdvBadge();
    App.save();
    App.updateHUD();
    SFX.play('click');
    if (forced) {
      setLog(`가랏, <b>${cur.playerDef.name}</b>! 다시 과학 문제로 맞서자!`);
      showActions();
    } else {
      cur.locked = true;
      setLog(`${prevName}, 돌아와! 가랏, <b>${cur.playerDef.name}</b>!`);
      setTimeout(() => { if (cur) enemyCounterTurn(); }, 700);
    }
  }

  function showActions() {
    closeSwitchPanel();
    document.getElementById('battle-actions').classList.remove('hidden');
    document.getElementById('battle-quiz').classList.add('hidden');
    document.getElementById('battle-feedback').classList.add('hidden');
    cur.locked = false;
    updateAdvBadge();
    if (cur.pvpMode) {
      const who = cur.pvpTurn === 1 ? `🔵 [1P ${App.getPlayerName()}]의 공격 차례!` : `🔴 [2P ${cur.p2Name}]의 공격 차례!`;
      setLog(`<div class="pvp-turn-banner">${who}</div>기술 난이도를 선택하고 과학 문제를 풀어 공격하세요!`);
    }
  }

  function beginAction(action) {
    if (cur.locked) return;
    SFX.play('click');
    cur.pendingAction = action;
    let diff = action;
    let tries = 1;

    if (action === 'catch') {
      const ballEl = document.getElementById('catch-ball-anim');
      if ((App.state.quantumBalls || 0) > 0 && (cur.isShiny || cur.enemy.def.stage >= 2)) {
        App.state.quantumBalls--;
        tries = 3;
        ballEl.src = 'assets/sprites/item_ball_quantum.png';
        setLog('🌌 퀀텀볼을 던졌다! 문제 기회가 무려 <b>3회</b> 주어진다!');
      } else if (App.state.chemBalls > 0 && cur.enemy.def.attribute === 'chemistry') {
        App.state.chemBalls--;
        tries = 2;
        ballEl.src = 'assets/sprites/item_ball_chemistry.png';
        setLog('🧪 화학 속성볼을 던졌다! 같은 속성이므로 문제 기회가 <b>2회</b> 주어진다!');
      } else if (App.state.balls > 0) {
        App.state.balls--;
        tries = 1;
        ballEl.src = 'assets/sprites/item_ball_basic.png';
        setLog('⚪ 기본 사이언스볼을 던졌다! 문제를 맞히면 포획 성공!');
      } else {
        App.toast('사이언스볼이 부족합니다! 광장 상점에서 구매하세요.');
        return;
      }
      const cBuff = window.Life ? Life.getActiveBuff() : null;
      if (cBuff && cBuff.kind === 'catch') {
        tries += 1;
        setLog(document.getElementById('battle-log').innerHTML + ' <b style="color:#fde047;">🍜 막국수 버프: 포획 기회 +1!</b>');
      }
      App.updateHUD();
      diff = cur.enemy.hp / cur.enemy.maxHp <= 0.45 ? 'easy' : 'medium';
    }

    cur.catchTriesLeft = tries;
    presentQuiz(diff);
  }

  function presentQuiz(diff) {
    const q = pickQuestion(diff);
    cur.currentQ = q;
    const diffName = diff === 'easy' ? '난이도 하' : diff === 'medium' ? '난이도 중' : '난이도 상';
    document.getElementById('battle-actions').classList.add('hidden');
    document.getElementById('battle-feedback').classList.add('hidden');
    document.getElementById('battle-quiz').classList.remove('hidden');

    const turnTag = cur.pvpMode ? (cur.pvpTurn === 1 ? `[1P ${App.getPlayerName()}] ` : `[2P ${cur.p2Name}] `) : '';
    document.getElementById('quiz-badge').textContent =
      cur.mirrorMode ? '🪞 오답 복습 문제' : cur.pendingAction === 'catch' ? `포획 문제 (${diffName})` : `${turnTag}${diffName}`;
    document.getElementById('quiz-subunit').textContent = q.subunit;
    document.getElementById('quiz-tries').textContent =
      cur.pendingAction === 'catch' ? `남은 포획 기회: ${cur.catchTriesLeft}회` : '';
    document.getElementById('quiz-prompt').textContent = q.prompt;

    const wrap = document.getElementById('quiz-choices');
    wrap.innerHTML = '';
    q.choices.forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.textContent = q.type === 'ox' ? (idx === 0 ? '⭕ O (옳다)' : '❌ X (틀리다)') : `${['①', '②', '③', '④'][idx]} ${ch}`;
      btn.addEventListener('click', () => handleAnswer(idx, btn));
      wrap.appendChild(btn);
    });
  }

  function handleAnswer(chosenIdx, btnEl) {
    if (cur.locked) return;
    cur.locked = true;
    const q = cur.currentQ;
    const buttons = [...document.querySelectorAll('#quiz-choices .choice-btn')];
    buttons.forEach(b => (b.disabled = true));

    const correct = chosenIdx === q.answer;
    if (correct) {
      btnEl.classList.add('correct');
      onCorrectAnswer(q);
    } else {
      btnEl.classList.add('wrong');
      if (buttons[q.answer]) buttons[q.answer].classList.add('correct');
      if (!cur.pvpMode || cur.pvpTurn === 1) {
        App.state.combo = 0;
        App.recordWrongAnswer(q);
      }
      SFX.play('wrong');
      onWrongAnswer(q);
    }
  }

  function animateHit(targetId, attackerId, isPlayerAtk) {
    SFX.play('hit');
    const atkEl = document.getElementById(attackerId);
    const defEl = document.getElementById(targetId);
    atkEl.classList.add(isPlayerAtk ? 'lunge-right' : 'lunge-left');
    setTimeout(() => {
      atkEl.classList.remove('lunge-right', 'lunge-left');
      defEl.classList.add('hit-shake');
      setTimeout(() => defEl.classList.remove('hit-shake'), 380);
    }, 160);
  }

  function onCorrectAnswer(q) {
    const action = cur.pendingAction;

    // 2P PvP turn
    if (cur.pvpMode && cur.pvpTurn === 2) {
      SFX.play('correct');
      const baseMult = action === 'easy' ? 1.0 : action === 'medium' ? 1.45 : 2.05;
      const adv = checkAdvantage(cur.enemy.def.attribute, cur.playerDef.attribute);
      const useAdv = action !== 'easy' ? adv.mult : 1.0;
      const dmg = Math.max(10, Math.round(cur.enemy.atk * baseMult * useAdv));
      cur.player.hp = Math.max(0, cur.player.hp - dmg);
      animateHit('player-sprite', 'enemy-sprite', false);
      renderBattleUI();
      setLog(`💥 <b>${cur.p2Name}</b> 정답! <b>${dmg}</b> 데미지!`);
      if (cur.player.hp <= 0) finishDuelLoss(q.explanation);
      else showFeedback('2P 명중!', q.explanation, () => { cur.pvpTurn = 1; showActions(); });
      return;
    }

    // Increment Player 1 Answer Combo & Check Fever!
    App.state.combo = (App.state.combo || 0) + 1;
    App.state.maxCombo = Math.max(App.state.maxCombo || 0, App.state.combo);
    if (App.state.combo === 3 || App.state.combo === 5) SFX.play('fever');
    else SFX.play('correct');
    if (action === 'hard' && window.Extras) Extras.trackMission('hard_hit', 1);
    if (App.state.combo >= 5 && window.Extras) Extras.unlockTitle('🔥 5연속 피버 천재');
    updateAdvBadge();

    // If Mirror Mode, purify this wrong note!
    if (cur.mirrorMode) {
      const idx = App.state.wrongNotes.findIndex(n => n.id === q.id);
      if (idx >= 0) {
        App.state.wrongNotes.splice(idx, 1);
        App.state.reviewedCount = (App.state.reviewedCount || 0) + 1;
        if (window.Extras) Extras.trackMission('review', 1);
        if (App.state.reviewedCount >= 5 && window.Extras) Extras.unlockTitle('🪞 오답 정복자');
      }
    }

    // Catch Success
    if (action === 'catch') {
      SFX.play('catch');
      const ballEl = document.getElementById('catch-ball-anim');
      const eSprite = document.getElementById('enemy-sprite');
      eSprite.style.opacity = '0.25';
      ballEl.classList.remove('hidden');
      const shinyMsg = cur.isShiny ? '✨ 반짝이(이로치) ' : '';
      setLog(`🎉 정답! <b>${shinyMsg}${cur.enemy.def.name}</b>(을)를 포획(정화)했다!`);
      if (cur.isShiny && window.Extras) Extras.unlockTitle('✨ 반짝이 사냥꾼');
      if (cur.isShiny && window.Realtime) Realtime.announce(`✨ 대박! ${App.getPlayerName()}님이 5% 희귀 반짝이 [${cur.enemy.def.name}]을(를) 포획했습니다!`);
      if (window.Extras) Extras.trackMission('catch', 1);

      showFeedback(cur.isShiny ? '✨ 반짝이 포획!' : '포획 성공!', q.explanation, () => {
        ballEl.classList.add('hidden');
        eSprite.style.opacity = '1';
        App.addCaughtMonster(cur.enemy.id, cur.enemy.lv, cur.isShiny);
        const coinMult = App.state.combo >= 5 ? 2 : App.state.combo >= 3 ? 1.5 : 1;
        App.state.coins += Math.round((cur.isShiny ? 120 : 45) * coinMult);
        grantExpAndClose(cur.isShiny ? 45 : 28);
      });
      return;
    }

    // Player 1 Attack Damage (with Shiny bonus + Fever bonus!)
    const pAtk = (cur.playerDef.atk + (cur.player.lv - 1) * 4) * (cur.player.isShiny ? 1.15 : 1.0);
    const baseMult = action === 'easy' ? 1.0 : action === 'medium' ? 1.45 : 2.05;
    const adv = checkAdvantage(cur.playerDef.attribute, cur.enemy.def.attribute);
    const useAdv = action !== 'easy' ? adv.mult : 1.0;
    const feverMult = App.state.combo >= 3 ? 1.3 : 1.0;
    const dmg = Math.max(10, Math.round(pAtk * baseMult * useAdv * feverMult * (0.95 + Math.random() * 0.12)));

    if (cur.isRaid && window.Realtime) {
      const raidDmg = dmg * 2; // Cooperative raid bonus multiplier!
      Realtime.dealRaidDamage(raidDmg);
      const latestRaid = Realtime.getRoom().raid;
      cur.enemy.hp = latestRaid ? latestRaid.hp : Math.max(0, cur.enemy.hp - raidDmg);
      App.state.coins += 20;
      App.updateHUD();
      animateHit('enemy-sprite', 'player-sprite', true);
      renderBattleUI();
      setLog(`🚨 학급 협동 레이드 명중! <b>${raidDmg}</b> 데미지를 입혔다! (즉시 보상 🪙+20 · 보스 남은 공유 HP: <b>${cur.enemy.hp}</b>)`);
      if (cur.enemy.hp <= 0) {
        SFX.play('victory');
        showFeedback('🎉 학급 협동 레이드 격파!', `${q.explanation} — 우리 반 전체의 힘으로 보스를 쓰러뜨렸습니다!`, () => grantExpAndClose(60));
      } else {
        showFeedback('레이드 공격 성공! (🪙+20)', q.explanation, () => enemyCounterTurn());
      }
      return;
    }

    cur.enemy.hp = Math.max(0, cur.enemy.hp - dmg);
    animateHit('enemy-sprite', 'player-sprite', true);
    renderBattleUI();

    let extra = '';
    if (App.state.combo >= 3) extra += ` <span style="color:#fb923c;">🔥 FEVER ×${App.state.combo} (1.3배!)</span>`;
    if (action !== 'easy' && adv.state === 'super') {
      extra += `<br><span style="color:#fde047;">⚡ 상성 효과 1.5배! "${adv.reason}"</span>`;
    }
    setLog(`⚡ 정답! <b>${cur.playerDef.name}</b>의 공격으로 <b>${dmg}</b> 데미지!${extra}`);

    if (cur.enemy.hp <= 0) {
      SFX.play('victory');
      const coinMult = App.state.combo >= 5 ? 2 : App.state.combo >= 3 ? 1.5 : 1;
      if (cur.isDuel) {
        App.state.coins += cur.stake;
        App.state.duelWins += 1;
        cur.player.hp = cur.player.maxHp;
        if (App.state.duelWins >= 3 && window.Extras) Extras.unlockTitle('⚔️ 결투장 챔피언');
        showFeedback(
          `🏆 결투 승리! (+🪙 ${cur.stake})`,
          `${q.explanation} — 상대에게서 내기 코인 🪙 ${cur.stake}을(를) 빼앗았습니다!`,
          () => grantExpAndClose(35)
        );
      } else {
        const baseCoins = cur.isBoss ? 250 : cur.mirrorMode ? 65 : 35 + cur.enemy.lv * 10;
        const rewardCoins = Math.round(baseCoins * coinMult);
        const rewardExp = Math.round((cur.isBoss ? 75 : 22 + cur.enemy.lv * 8) * (cur.mirrorMode ? 1.5 : 1.0));
        App.state.coins += rewardCoins;
        if (!cur.isBoss && !cur.mirrorMode && window.Extras) Extras.trackMission('win', 1);
        showFeedback(
          cur.mirrorMode ? '🪞 오답 복습 승리! (EXP 1.5배)' : '전투 승리!',
          `${q.explanation} (보상: 🪙 +${rewardCoins}${coinMult > 1 ? ' [피버!]' : ''}, EXP +${rewardExp})`,
          () => {
            if (cur.isBoss) App.addCaughtMonster(cur.enemy.id, cur.enemy.lv, false);
            grantExpAndClose(rewardExp);
          }
        );
      }
    } else if (cur.pvpMode) {
      showFeedback('1P 명중!', q.explanation, () => { cur.pvpTurn = 2; showActions(); });
    } else {
      showFeedback('명중!', q.explanation, () => enemyCounterTurn());
    }
  }

  function onWrongAnswer(q) {
    if (cur.pvpMode && cur.pvpTurn === 2) {
      setLog(`❌ ${cur.p2Name} 오답! 공격이 빗나갔다!`);
      showFeedback('2P 오답 해설', q.explanation, () => { cur.pvpTurn = 1; showActions(); });
      return;
    }

    if (cur.pendingAction === 'catch' && cur.catchTriesLeft > 1) {
      cur.catchTriesLeft--;
      setLog('❌ 아쉽다! 하지만 볼 효과로 <b>기회</b>가 남아 있다!');
      showFeedback('오답 해설 (재도전)', q.explanation, () => { cur.locked = false; presentQuiz('easy'); });
      return;
    }

    setLog(
      cur.pendingAction === 'catch'
        ? `❌ 포획 실패! ${cur.enemy.def.name}(이)가 볼에서 빠져나왔다!`
        : `❌ 오답! 공격이 빗나가고 연속 콤보가 초기화되었다. (오답노트 자동 기록)`
    );
    showFeedback('오답 해설', q.explanation, () => {
      if (cur.pvpMode) { cur.pvpTurn = 2; showActions(); }
      else enemyCounterTurn();
    });
  }

  function finishDuelLoss(expl) {
    const lost = Math.min(App.state.coins, cur.stake);
    App.state.coins = Math.max(0, App.state.coins - lost);
    App.state.duelLosses += 1;
    setLog(`💸 결투 패배… 상대에게 내기 코인 <b>🪙 ${lost}</b>을(를) 빼앗겼다!`);
    showFeedback(
      `💸 결투 패배 (-🪙 ${lost})`,
      `${expl ? expl + ' · ' : ''}내기 코인 🪙 ${lost}을(를) 빼앗겼습니다!`,
      () => {
        cur.player.hp = cur.player.maxHp;
        App.save();
        App.updateHUD();
        close();
      }
    );
  }

  function enemyCounterTurn() {
    const dmg = Math.max(6, Math.round(cur.enemy.atk * (0.75 + Math.random() * 0.25)));
    cur.player.hp = Math.max(0, cur.player.hp - dmg);
    animateHit('player-sprite', 'enemy-sprite', false);
    renderBattleUI();

    if (cur.player.hp <= 0) {
      if (cur.isDuel) finishDuelLoss('');
      else if (canSwitch()) {
        // 다른 몬스터가 남아 있으면 교체해서 계속 싸우기
        setLog(`💫 ${cur.playerDef.name}(이)가 지쳤다! 다음 몬스터를 내보내자!`);
        showFeedback(`💫 ${cur.playerDef.name} 기절!`, '파티에 체력이 남은 몬스터가 있어요. 다음 몬스터를 골라 계속 싸워요!', () => openSwitchPanel(true));
      } else {
        setLog(`💦 파티의 몬스터가 모두 지쳤다! 연구소에서 체력이 자동 회복됩니다.`);
        showFeedback('전투 종료', '오답노트에서 망각의 거울 복습 배틀로 빠르게 레벨업해 보세요!', () => {
          App.state.party.forEach(m => (m.hp = m.maxHp));
          App.save();
          close();
        });
      }
    } else {
      setLog(`💥 ${cur.enemy.def.name}의 반격! <b>${dmg}</b> 데미지를 입었다.`);
      showActions();
    }
  }

  function showFeedback(badge, text, onOk) {
    document.getElementById('battle-quiz').classList.add('hidden');
    const fb = document.getElementById('battle-feedback');
    document.getElementById('feedback-badge').textContent = badge;
    document.getElementById('feedback-text').textContent = text;
    fb.classList.remove('hidden');
    const okBtn = document.getElementById('btn-feedback-ok');
    const clone = okBtn.cloneNode(true);
    okBtn.parentNode.replaceChild(clone, okBtn);
    clone.addEventListener('click', () => {
      SFX.play('click');
      fb.classList.add('hidden');
      onOk();
    });
  }

  function grantExpAndClose(expGain) {
    const victoryCb = cur.onVictory;
    const pMon = cur.player;
    const eBuff = window.Life ? Life.getActiveBuff() : null;
    const finalExp = eBuff && eBuff.kind === 'exp' ? Math.round(expGain * 1.5) : expGain;
    close();
    if (window.Life) Life.consumeBuffTurn();
    App.gainExp(pMon, finalExp);
    App.save();
    App.updateHUD();
    if (victoryCb) victoryCb();
  }

  function close() {
    document.getElementById('battle-modal').classList.add('hidden');
    cur = null;
    if (window.BGM && window.World) BGM.syncZone(World.getZone());
  }

  function bindEvents() {
    document.querySelectorAll('#battle-actions .skill-btn[data-action]').forEach(btn => {
      btn.addEventListener('click', () => beginAction(btn.dataset.action));
    });
    document.getElementById('btn-action-switch').addEventListener('click', () => openSwitchPanel(false));
    document.getElementById('btn-switch-cancel').addEventListener('click', () => { SFX.play('click'); showActions(); });
    document.getElementById('btn-battle-run').addEventListener('click', () => {
      if (cur && cur.isDuel) {
        const lost = Math.min(App.state.coins, cur.stake);
        App.state.coins = Math.max(0, App.state.coins - lost);
        App.state.duelLosses += 1;
        cur.player.hp = cur.player.maxHp;
        App.save();
        App.updateHUD();
        App.toast(`💸 결투 기권! 내기 코인 🪙 ${lost}을(를) 빼앗겼습니다.`);
        close();
      } else {
        SFX.play('click');
        App.toast('안전하게 도망쳤습니다!');
        close();
      }
    });
  }

  return { start, close, bindEvents, ATTR_LABEL };
})();
