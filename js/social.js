// 몬스터 교환소 (실시간 교환기 동시 접속 + 교환 코드 + NPC 교환) & 연구원 결투장 (실시간 학급 매칭 · 2인 PvP · 라이벌전)
window.Social = (() => {
  let tradeTab = 'live'; // 'live' | 'code' | 'npc'
  let selectedSendIdx = 0;
  let arenaTab = 'live'; // 'live' | 'pvp' | 'code' | 'rival'
  let selectedStake = 50;
  let pvpFriendHero = 'minwoo';
  let pvpFriendMon = '001';
  let activeModalKind = null; // 'trade' | 'arena' | null
  let rtSubscribed = false;

  function ensureRtSub() {
    if (rtSubscribed || !window.Realtime) return;
    rtSubscribed = true;
    Realtime.onUpdate(() => {
      const modal = document.getElementById('info-modal');
      if (!modal || modal.classList.contains('hidden')) {
        if (activeModalKind === 'trade') {
          activeModalKind = null;
          Realtime.leaveTradeBooth();
        } else {
          activeModalKind = null;
        }
        return;
      }
      if (activeModalKind === 'trade' && tradeTab === 'live') renderTradeLiveBody();
      if (activeModalKind === 'arena' && arenaTab === 'live') renderArenaLiveBody();
    });
  }

  const NPC_TRADERS = [
    { id: 't1', name: '연구원 지민', avatar: 'assets/sprites/hero_hana.png', offerId: '001', offerLv: 3, comment: '물리 속성 기어컵을 키우고 있어! 화학 몬스터랑 바꿀래?' },
    { id: 't2', name: '연구원 태호', avatar: 'assets/sprites/hero_minwoo.png', offerId: '101', offerLv: 3, comment: '생물 속성 스푸라우트야! 교환하면 인연 보너스 경험치를 받는다던데?' },
    { id: 't3', name: '연구원 수빈', avatar: 'assets/sprites/hero_seoah.png', offerId: '151', offerLv: 3, comment: '지구과학 페블릿을 데려왔어. 서로 도감을 채워 보자!' },
    { id: 't4', name: '화학부 민지', avatar: 'assets/sprites/npc_assistant.png', offerId: '067', offerLv: 4, comment: '1차 진화한 용해도 몬스터 몰베어야! 네 몬스터랑 1:1 교환할래?' }
  ];

  // ===== SIMPLE ENCODE/DECODE FOR CLASSROOM SHARE CODES =====
  function makeTradeCode(partyIdx) {
    const mon = App.state.party[partyIdx];
    if (!mon) return '';
    const payload = {
      t: 'TRADE',
      n: App.getPlayerName(),
      id: mon.id,
      lv: mon.lv
    };
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    return `SM-T1-${b64}`;
  }

  function parseTradeCode(code) {
    try {
      const clean = code.trim();
      if (!clean.startsWith('SM-T1-')) return null;
      const obj = JSON.parse(decodeURIComponent(escape(atob(clean.slice(6)))));
      if (obj.t !== 'TRADE' || !obj.id) return null;
      return obj;
    } catch {
      return null;
    }
  }

  function makeDuelCode() {
    const lead = App.getActiveMonster();
    const payload = {
      t: 'DUEL',
      n: App.getPlayerName(),
      h: App.state.heroId,
      id: lead.id,
      lv: lead.lv
    };
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    return `SM-D1-${b64}`;
  }

  function parseDuelCode(code) {
    try {
      const clean = code.trim();
      if (!clean.startsWith('SM-D1-')) return null;
      const obj = JSON.parse(decodeURIComponent(escape(atob(clean.slice(6)))));
      if (obj.t !== 'DUEL' || !obj.id) return null;
      return obj;
    } catch {
      return null;
    }
  }

  // ===== 1. MONSTER TRADE CENTER =====
  function openTrade(tab = tradeTab) {
    ensureRtSub();
    tradeTab = tab;
    activeModalKind = 'trade';
    if (selectedSendIdx >= App.state.party.length) selectedSendIdx = 0;

    if (tradeTab === 'live' && window.Realtime) {
      Realtime.enterTradeBooth(selectedSendIdx);
    }

    const myPartyOptions = App.state.party
      .map((m, i) => {
        const d = App.getMonsterDef(m.id);
        return `<option value="${i}" ${i === selectedSendIdx ? 'selected' : ''}>${d.name} (Lv.${m.lv} · ${Battle.ATTR_LABEL[d.attribute]})</option>`;
      })
      .join('');

    const myCode = makeTradeCode(selectedSendIdx);

    let body = `
      <div class="social-tabs">
        <button class="btn sm ${tradeTab === 'live' ? 'primary' : 'secondary'}" onclick="Social.openTrade('live')">🖥️ 교환기 동시 접속 (실시간!)</button>
        <button class="btn sm ${tradeTab === 'code' ? 'primary' : 'secondary'}" onclick="Social.openTrade('code')">🔗 교환 코드</button>
        <button class="btn sm ${tradeTab === 'npc' ? 'primary' : 'secondary'}" onclick="Social.openTrade('npc')">🤝 광장 NPC 교환</button>
      </div>
      <div class="info-strip" style="margin-top:0;margin-bottom:12px;">
        ✨ <b>인연 보너스 규칙:</b> 친구와 몬스터를 교환하면 받은 몬스터가 <b>인연 보너스 EXP +35</b>를 얻고 도감에 즉시 등록됩니다!
      </div>
    `;

    if (tradeTab === 'live') {
      body += `
        <div class="social-box" style="margin-bottom:10px;background:#eff6ff;border-color:#60a5fa;">
          <h4 style="margin-bottom:6px;">🖥️ 교환기 실시간 대기실 (학급: ${window.Realtime ? Realtime.getClassCode() : '2-3'}반)</h4>
          <p style="font-size:12.5px;color:#1e40af;margin-bottom:8px;">
            코드 복사 없이 <b>친구와 동시에 교환기에 접속</b>해서 서로를 선택하면 즉시 1:1 교환이 완료됩니다!
          </p>
          <label style="font-size:13px;font-weight:700;">내가 교환기에 올릴 몬스터:</label>
          <select id="trade-send-select" style="width:100%;padding:8px;border-radius:8px;border:1.5px solid #94a3b8;margin-top:4px;" onchange="Social.setSendIdx(this.value)">
            ${myPartyOptions}
          </select>
        </div>
        <div id="live-trade-peers"></div>
      `;
      App.openInfoModal('🔄 춘천 광장 몬스터 교환소 (실시간 교환기)', body);
      renderTradeLiveBody();
      return;
    }

    if (tradeTab === 'code') {
      body += `
        <div class="social-box">
          <h4 style="margin-bottom:6px;">1️⃣ 내 몬스터 교환 코드 보내기</h4>
          <label style="font-size:13px;font-weight:700;">보낼 내 몬스터:</label>
          <select id="trade-send-select" style="width:100%;padding:8px;border-radius:8px;border:1.5px solid #94a3b8;margin-top:4px;" onchange="Social.setSendIdx(this.value)">
            ${myPartyOptions}
          </select>
          <input type="text" class="code-input" id="my-trade-code" readonly value="${myCode}" />
          <button class="btn sm primary" onclick="Social.copyText('my-trade-code', '교환 코드를 복사했습니다! 친구에게 전달해 주세요.')">📋 내 교환 코드 복사</button>
        </div>

        <div class="social-box">
          <h4 style="margin-bottom:6px;">2️⃣ 친구 교환 코드 입력하여 1:1 교환 확정</h4>
          <p style="font-size:12.5px;color:#475569;">위에서 선택한 내 몬스터를 보내고, 친구가 보낸 코드의 몬스터를 받습니다.</p>
          <input type="text" class="code-input" id="friend-trade-code" placeholder="친구에게 받은 SM-T1-... 코드를 붙여넣으세요" />
          <button class="btn accent" onclick="Social.executeCodeTrade()">🔄 1:1 교환 수락 및 실행</button>
        </div>
      `;
    } else {
      body += `
        <div class="social-box" style="margin-bottom:10px;">
          <label style="font-size:13px;font-weight:700;">내가 보낼 몬스터 선택:</label>
          <select id="trade-send-select" style="width:100%;padding:8px;border-radius:8px;border:1.5px solid #94a3b8;margin-top:4px;" onchange="Social.setSendIdx(this.value)">
            ${myPartyOptions}
          </select>
        </div>
        <div class="party-list">
          ${NPC_TRADERS.map(t => {
            const def = App.getMonsterDef(t.offerId);
            return `<div class="party-card">
              <img src="${def.sprite}" alt="${def.name}" />
              <div style="flex:1;">
                <div style="font-size:12px;color:#0d9488;font-weight:800;">${t.name}</div>
                <b>${def.name}</b> <span class="lv-pill">Lv.${t.offerLv}</span>
                <div style="font-size:11.5px;color:#64748b;margin:3px 0;">${t.comment}</div>
                <button class="btn sm primary" onclick="Social.executeNpcTrade('${t.id}')">🔄 이 몬스터와 교환</button>
              </div>
            </div>`;
          }).join('')}
        </div>
      `;
    }

    App.openInfoModal('🔄 춘천 광장 몬스터 교환소', body);
  }

  function renderTradeLiveBody() {
    const el = document.getElementById('live-trade-peers');
    if (!el || !window.Realtime) return;
    const myUid = Realtime.getUid();
    const slots = Realtime.getActiveTradeSlots();
    const mySlot = slots.find(s => s.uid === myUid);
    const others = slots.filter(s => s.uid !== myUid);

    if (others.length === 0) {
      el.innerHTML = `
        <div class="social-box" style="text-align:center;padding:22px;color:#475569;">
          <div style="font-size:28px;margin-bottom:6px;">📡</div>
          <b>현재 교환기에 접속한 다른 친구를 기다리는 중…</b>
          <div style="font-size:12.5px;margin-top:6px;">
            친구가 같은 학급 코드(<b>${Realtime.getClassCode()}반</b>)로 들어와 교환소를 열면 여기에 실시간으로 나타납니다!<br/>
            (혼자 테스트할 때는 브라우저 새 탭으로 <b>index.html</b>을 하나 더 열어 교환소에 들어와 보세요!)
          </div>
        </div>
      `;
      return;
    }

    el.innerHTML = `<div class="party-list">${others.map(p => {
      const def = App.getMonsterDef(p.monId);
      const iPickedThem = mySlot && mySlot.ready && mySlot.partnerUid === p.uid;
      const theyPickedMe = p.ready && p.partnerUid === myUid;
      return `<div class="party-card ${theyPickedMe ? 'active-mon' : ''}">
        <img src="${def ? def.sprite : 'assets/sprites/mon_001.png'}" alt="${p.monName}" />
        <div style="flex:1;">
          <div style="font-size:12px;color:#0284c7;font-weight:800;">🟢 접속 중 · ${p.name}</div>
          <b>${p.monName}</b> <span class="lv-pill">Lv.${p.monLv}</span>
          <div style="font-size:11.5px;margin:4px 0;color:${theyPickedMe ? '#15803d' : '#64748b'};font-weight:700;">
            ${theyPickedMe ? '✨ 상대가 나와 교환 준비 완료! 아래 버튼을 누르면 즉시 교환!' : iPickedThem ? '⏳ 내가 교환 신청 완료 (상대 수락 대기 중…)' : '교환 대기 중'}
          </div>
          <button class="btn sm ${theyPickedMe ? 'success' : iPickedThem ? 'secondary' : 'primary'}" onclick="Social.selectLiveTrade('${p.uid}')">
            ${theyPickedMe ? '✅ 지금 즉시 1:1 교환!' : iPickedThem ? '⏳ 준비 완료됨' : '🔄 이 친구와 교환 신청'}
          </button>
        </div>
      </div>`;
    }).join('')}</div>`;
  }

  function selectLiveTrade(partnerUid) {
    if (!window.Realtime) return;
    Realtime.selectTradePartner(partnerUid, selectedSendIdx);
    if (window.SFX) SFX.play('click');
    App.toast('교환 준비 완료! 상대 친구도 수락하면 즉시 교환됩니다!');
    renderTradeLiveBody();
  }

  function setSendIdx(val) {
    selectedSendIdx = parseInt(val, 10) || 0;
    openTrade(tradeTab);
  }

  function completeSwap(sendIdx, receiveId, receiveLv, partnerName) {
    const sentMon = App.state.party[sendIdx];
    const sentDef = App.getMonsterDef(sentMon.id);
    const recvDef = App.getMonsterDef(receiveId);

    const newMon = {
      id: receiveId,
      lv: receiveLv,
      exp: 0,
      hp: Math.round(recvDef.hp + (receiveLv - 1) * 14),
      maxHp: Math.round(recvDef.hp + (receiveLv - 1) * 14)
    };
    App.state.party[sendIdx] = newMon;
    if (!App.state.caughtIds.includes(receiveId)) App.state.caughtIds.push(receiveId);
    if (window.Extras && Extras.checkDexMilestones) Extras.checkDexMilestones();
    App.gainExp(newMon, 35); // 인연 보너스!
    App.save();
    App.updateHUD();
    App.closeInfoModal();
    App.showDialog([
      {
        speaker: '교환소 안내원',
        portrait: 'assets/sprites/npc_resident.png',
        text: `✨ 교환 성공! ${App.getPlayerName()}의 '${sentDef.name}'와(과) ${partnerName}의 '${recvDef.name}'을(를) 교환했습니다!`
      },
      {
        speaker: `새 동료 ${recvDef.name}`,
        portrait: recvDef.sprite,
        text: `다른 연구원의 질문을 들은 '${recvDef.name}'이(가) [인연 보너스 EXP +35]를 얻어 한층 성장했다!`
      }
    ]);
  }

  function executeCodeTrade() {
    const raw = document.getElementById('friend-trade-code').value;
    const parsed = parseTradeCode(raw);
    if (!parsed) {
      App.toast('올바른 교환 코드(SM-T1-...)가 아닙니다!');
      return;
    }
    if (!App.getMonsterDef(parsed.id)) {
      App.toast('존재하지 않는 몬스터 코드입니다.');
      return;
    }
    completeSwap(selectedSendIdx, parsed.id, parsed.lv || 3, parsed.n || '친구');
  }

  function executeNpcTrade(traderId) {
    const t = NPC_TRADERS.find(x => x.id === traderId);
    if (!t) return;
    completeSwap(selectedSendIdx, t.offerId, t.offerLv, t.name);
  }

  // ===== 2. RESEARCHER DUEL ARENA (COIN-STAKE BATTLES!) =====
  function openArena(tab = arenaTab) {
    ensureRtSub();
    arenaTab = tab;
    activeModalKind = 'arena';
    const coins = App.state.coins;
    if (selectedStake > coins && coins > 0) selectedStake = Math.min(50, coins);
    if (coins === 0) selectedStake = 0;

    const stakes = [0, 50, 100, 200];
    const stakeHtml = `
      <div class="social-box" style="background:#fef2f2;border-color:#fca5a5;">
        <div style="font-weight:800;font-size:14px;color:#991b1b;">💰 결투 내기 코인 설정 (보유: 🪙 ${coins} 코인 · 전적: ${App.state.duelWins}승 ${App.state.duelLosses}패)</div>
        <div style="font-size:12.5px;color:#7f1d1d;margin-top:3px;">
          🏆 <b>이기면 상대 코인 획득 (+내기금)</b> / 💸 <b>지면 내 코인 차감 (-내기금)</b>! (기권·도망도 패배 처리)
        </div>
        <div class="stake-row">
          ${stakes
            .map(st => {
              const dis = st > coins;
              return `<button class="stake-btn ${selectedStake === st ? 'active' : ''}" ${dis ? 'disabled' : ''} onclick="Social.setStake(${st})">${st === 0 ? '무료 연습 (0)' : '🪙 ' + st + ' 코인 걸기'}</button>`;
            })
            .join('')}
        </div>
      </div>
    `;

    let body = `
      ${stakeHtml}
      <div class="social-tabs">
        <button class="btn sm ${arenaTab === 'live' ? 'primary' : 'secondary'}" onclick="Social.openArena('live')">🌐 실시간 학급 결투 매칭</button>
        <button class="btn sm ${arenaTab === 'pvp' ? 'primary' : 'secondary'}" onclick="Social.openArena('pvp')">👥 같은 기기 2인 결투</button>
        <button class="btn sm ${arenaTab === 'code' ? 'primary' : 'secondary'}" onclick="Social.openArena('code')">🔗 결투 코드</button>
        <button class="btn sm ${arenaTab === 'rival' ? 'primary' : 'secondary'}" onclick="Social.openArena('rival')">🔥 NPC 라이벌</button>
      </div>
    `;

    if (arenaTab === 'live') {
      body += `
        <div class="social-box" style="background:#fff7ed;border-color:#fdba74;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <b>⚔️ ${window.Realtime ? Realtime.getClassCode() : '2-3'}반 실시간 결투 대기실</b>
            <div style="font-size:12px;color:#9a3412;">내 결투 방을 만들거나, 대기 중인 친구의 도전을 수락해 코인 내기 대결을 시작하세요!</div>
          </div>
          <button class="btn accent sm" onclick="Social.createLiveDuelRoom()">➕ 🪙${selectedStake} 내기 방 만들기</button>
        </div>
        <div id="live-arena-rooms"></div>
      `;
      App.openInfoModal('⚔️ 춘천 광장 연구원 결투장 (실시간 매칭)', body);
      renderArenaLiveBody();
      return;
    }

    if (arenaTab === 'pvp') {
      const heroOpts = window.GAME_DATA.heroes
        .map(h => `<option value="${h.id}" ${h.id === pvpFriendHero ? 'selected' : ''}>${h.name} (${h.attrLabel})</option>`)
        .join('');
      const monOpts = window.GAME_DATA.monsters
        .filter(m => m.stage <= 2)
        .map(m => `<option value="${m.id}" ${m.id === pvpFriendMon ? 'selected' : ''}>${m.name} (${Battle.ATTR_LABEL[m.attribute]})</option>`)
        .join('');
      body += `
        <div class="social-box">
          <h4 style="margin-bottom:8px;">👥 같은 기기에서 친구와 1:1 턴제 과학 결투!</h4>
          <p style="font-size:13px;color:#475569;margin-bottom:10px;">
            <b>${App.getPlayerName()}</b>(1P)와 도전자(2P)가 번갈아 과학 문제를 풀어 상대 몬스터를 공격합니다! 이긴 쪽이 내기 코인(🪙 ${selectedStake})을 가져갑니다.
          </p>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
            <div>
              <label style="font-size:12.5px;font-weight:700;">도전자(2P) 이름</label>
              <input type="text" id="pvp-p2-name" class="code-input" style="margin:4px 0;" value="친구 도전자" maxlength="10" />
            </div>
            <div>
              <label style="font-size:12.5px;font-weight:700;">도전자(2P) 캐릭터</label>
              <select id="pvp-p2-hero" style="width:100%;padding:9px;border-radius:8px;border:1.5px solid #94a3b8;margin-top:4px;">${heroOpts}</select>
            </div>
          </div>
          <div style="margin-bottom:12px;">
            <label style="font-size:12.5px;font-weight:700;">도전자(2P) 출전 몬스터</label>
            <select id="pvp-p2-mon" style="width:100%;padding:9px;border-radius:8px;border:1.5px solid #94a3b8;margin-top:4px;">${monOpts}</select>
          </div>
          <button class="btn primary lg" onclick="Social.startLocalPvp()">⚔️ 🪙 ${selectedStake} 코인 걸고 1:1 결투 시작!</button>
        </div>
      `;
    } else if (arenaTab === 'code') {
      const myDuelCode = makeDuelCode();
      body += `
        <div class="social-box">
          <h4 style="margin-bottom:6px;">1️⃣ 내 결투 코드 공유하기</h4>
          <p style="font-size:12.5px;color:#475569;">내 이름과 선발 몬스터 정보를 친구에게 보내 도전받으세요!</p>
          <input type="text" class="code-input" id="my-duel-code" readonly value="${myDuelCode}" />
          <button class="btn sm primary" onclick="Social.copyText('my-duel-code', '결투 코드를 복사했습니다! 친구에게 공유하세요.')">📋 내 결투 코드 복사</button>
        </div>
        <div class="social-box">
          <h4 style="margin-bottom:6px;">2️⃣ 친구의 결투 코드로 내기 결투하기</h4>
          <input type="text" class="code-input" id="friend-duel-code" placeholder="친구의 SM-D1-... 결투 코드를 붙여넣으세요" />
          <button class="btn accent" onclick="Social.startCodeDuel()">⚔️ 🪙 ${selectedStake} 코인 걸고 친구에게 도전!</button>
        </div>
      `;
    } else {
      const rivals = [
        { name: '라이벌 레오', sprite: 'assets/sprites/npc_leo.png', monId: '002', lv: 4, quote: '내 액셀레오를 이기면 코인을 두둑이 넘겨주지. 지면 네 코인을 내놔!' },
        { name: '무물단 간부 대충', sprite: 'assets/sprites/npc_daechung.png', monId: '070', lv: 5, quote: '결투장에서도 한 판 붙자고! 지면 코인 뺏기는 거 알지?' },
        { name: '무물단 간부 몰라', sprite: 'assets/sprites/npc_molla.png', monId: '067', lv: 5, quote: '귀찮지만… 코인을 걸겠다면 상대해 줄게…' }
      ];
      body += `
        <div class="party-list">
          ${rivals
            .map(
              (r, idx) => `<div class="party-card">
                <img src="${r.sprite}" alt="${r.name}" />
                <div style="flex:1;">
                  <b>${r.name}</b> <span class="lv-pill">Lv.${r.lv}</span>
                  <div style="font-size:12px;color:#475569;margin:4px 0;">"${r.quote}"</div>
                  <button class="btn sm accent" onclick="Social.startRivalDuel(${idx})">⚔️ 🪙 ${selectedStake} 걸고 도전</button>
                </div>
              </div>`
            )
            .join('')}
        </div>
      `;
    }

    App.openInfoModal('⚔️ 춘천 광장 연구원 결투장', body);
  }

  function setStake(val) {
    selectedStake = val;
    openArena(arenaTab);
  }

  function startLocalPvp() {
    const p2Name = (document.getElementById('pvp-p2-name').value || '친구 도전자').trim();
    pvpFriendHero = document.getElementById('pvp-p2-hero').value;
    pvpFriendMon = document.getElementById('pvp-p2-mon').value;
    const hDef = App.getHeroDef(pvpFriendHero);
    const p1Lv = App.getActiveMonster().lv;
    App.closeInfoModal();
    Battle.start(
      { id: pvpFriendMon, lv: p1Lv },
      {
        isDuel: true,
        pvpMode: true,
        stake: selectedStake,
        p2Name,
        enemyTrainerSprite: hDef.sprite,
        title: `⚔️ 1:1 학생 결투: ${App.getPlayerName()} vs ${p2Name} (내기 🪙${selectedStake})`,
        introLog: `⚔️ <b>${App.getPlayerName()}</b> vs <b>${p2Name}</b>! 번갈아 과학 문제를 풀어 공격하세요! (내기 🪙 ${selectedStake} 코인)`
      }
    );
  }

  function startCodeDuel() {
    const raw = document.getElementById('friend-duel-code').value;
    const parsed = parseDuelCode(raw);
    if (!parsed || !App.getMonsterDef(parsed.id)) {
      App.toast('올바른 결투 코드(SM-D1-...)가 아닙니다!');
      return;
    }
    const hDef = App.getHeroDef(parsed.h || 'sihoo');
    App.closeInfoModal();
    Battle.start(
      { id: parsed.id, lv: parsed.lv || 3 },
      {
        isDuel: true,
        stake: selectedStake,
        enemyTrainerSprite: hDef.sprite,
        title: `⚔️ 친구 결투: ${App.getPlayerName()} vs ${parsed.n} (내기 🪙${selectedStake})`,
        introLog: `친구 <b>${parsed.n}</b>의 몬스터와 🪙 ${selectedStake} 코인을 건 승부다!`
      }
    );
  }

  function startRivalDuel(idx) {
    const list = [
      { name: '라이벌 레오', sprite: 'assets/sprites/npc_leo.png', monId: '002', lv: 4 },
      { name: '무물단 간부 대충', sprite: 'assets/sprites/npc_daechung.png', monId: '070', lv: 5 },
      { name: '무물단 간부 몰라', sprite: 'assets/sprites/npc_molla.png', monId: '067', lv: 5 }
    ];
    const r = list[idx];
    if (!r) return;
    App.closeInfoModal();
    Battle.start(
      { id: r.monId, lv: r.lv },
      {
        isDuel: true,
        stake: selectedStake,
        enemyTrainerSprite: r.sprite,
        title: `⚔️ 결투장 승부: vs ${r.name} (내기 🪙${selectedStake})`,
        introLog: `<b>${r.name}</b>(이)가 🪙 ${selectedStake} 코인을 걸고 결투를 신청했다!`
      }
    );
  }

  function copyText(inputId, msg) {
    const el = document.getElementById(inputId);
    if (!el) return;
    el.select();
    try {
      navigator.clipboard.writeText(el.value);
    } catch {
      document.execCommand('copy');
    }
    App.toast(msg);
  }

  function renderArenaLiveBody() {
    const el = document.getElementById('live-arena-rooms');
    if (!el || !window.Realtime) return;
    const myUid = Realtime.getUid();
    const duels = Realtime.getOpenDuels();
    if (duels.length === 0) {
      el.innerHTML = `
        <div class="social-box" style="text-align:center;padding:20px;color:#475569;">
          현재 열린 실시간 결투 방이 없습니다.<br/>
          위 <b>[➕ 내기 방 만들기]</b> 버튼을 눌러 친구들의 도전을 받아 보세요!
        </div>
      `;
      return;
    }
    el.innerHTML = `<div class="party-list">${duels.map(d => {
      const def = App.getMonsterDef(d.hostMonId);
      const isMine = d.hostUid === myUid;
      const cantAfford = !isMine && App.state.coins < d.stake;
      return `<div class="party-card ${isMine ? 'active-mon' : ''}">
        <img src="${def ? def.sprite : 'assets/sprites/mon_001.png'}" alt="${d.hostMonName}" />
        <div style="flex:1;">
          <b>${d.hostName}</b> ${isMine ? '<span class="zone-badge">내 방</span>' : ''}
          <div style="font-size:12px;color:#475569;">선발: ${d.hostMonName} (Lv.${d.hostMonLv}) · 내기: <b>🪙 ${d.stake}</b></div>
          <div style="margin-top:6px;">
            ${isMine
              ? `<button class="btn sm secondary" onclick="Social.cancelLiveDuelRoom('${d.id}')">❌ 방 취소하기</button>`
              : `<button class="btn sm accent" ${cantAfford ? 'disabled' : ''} onclick="Social.acceptLiveDuelRoom('${d.id}')">${cantAfford ? '코인 부족' : `⚔️ 🪙${d.stake} 걸고 수락!`}</button>`}
          </div>
        </div>
      </div>`;
    }).join('')}</div>`;
  }

  function createLiveDuelRoom() {
    if (!window.Realtime) return;
    Realtime.createLiveDuel('', '', selectedStake);
    if (window.SFX) SFX.play('click');
    App.toast(`⚔️ 🪙${selectedStake} 코인 내기 결투 방을 만들었습니다! 친구의 수락을 기다립니다.`);
    renderArenaLiveBody();
  }

  function cancelLiveDuelRoom(duelId) {
    if (!window.Realtime) return;
    Realtime.cancelLiveDuel(duelId);
    renderArenaLiveBody();
  }

  function acceptLiveDuelRoom(duelId) {
    if (!window.Realtime) return;
    const accepted = Realtime.acceptLiveDuel(duelId);
    if (!accepted) {
      App.toast('이미 마감되거나 취소된 결투 방입니다.');
      renderArenaLiveBody();
      return;
    }
    startMatchedLiveDuel(accepted, false);
  }

  function startMatchedLiveDuel(d, isHost) {
    activeModalKind = null;
    App.closeInfoModal();
    const oppName = isHost ? d.guestName : d.hostName;
    const oppMonId = isHost ? d.guestMonId : d.hostMonId;
    const oppMonLv = isHost ? d.guestMonLv : d.hostMonLv;
    Battle.start(
      { id: oppMonId, lv: oppMonLv || 3 },
      {
        isDuel: true,
        stake: d.stake || 50,
        enemyTrainerSprite: 'assets/sprites/npc_leo.png',
        title: `⚔️ 실시간 학급 결투: ${App.getPlayerName()} vs ${oppName} (내기 🪙${d.stake})`,
        introLog: `⚔️ 같은 반 친구 <b>${oppName}</b>와(과) 🪙 <b>${d.stake} 코인</b>을 건 실시간 결투 시작! 이기면 코인을 빼앗고, 지면 코인을 잃습니다!`
      }
    );
  }

  function onModalClose() {
    if (activeModalKind === 'trade' && window.Realtime) Realtime.leaveTradeBooth();
    activeModalKind = null;
  }

  return {
    openTrade,
    setSendIdx,
    selectLiveTrade,
    completeSwap,
    executeCodeTrade,
    executeNpcTrade,
    openArena,
    setStake,
    createLiveDuelRoom,
    cancelLiveDuelRoom,
    acceptLiveDuelRoom,
    startMatchedLiveDuel,
    onModalClose,
    startLocalPvp,
    startCodeDuel,
    startRivalDuel,
    copyText
  };
})();
