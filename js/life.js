// 동물의 숲 × 춘천 라이프 모듈: 낚시 · 잠자리채 · 화석발굴 · 과학 과수원 · 모닥불 요리 · 학급 텐트촌 · 공동 박물관 · 트레이너 카드
window.Life = (() => {
  const SEEDS = {
    apple: { id: 'apple', name: '🍎 에너지 사과', cost: 20, rewardDesc: '파티 100% 회복 + 🪙50 + 🍎사과(요리 재료)' },
    lemon: { id: 'lemon', name: '🍋 이온 레몬', cost: 25, rewardDesc: '🧪화학볼 +1 + 🪙40 + 🍋레몬(요리 재료)' },
    berry: { id: 'berry', name: '🫐 별빛 블루베리', cost: 30, rewardDesc: '선발 EXP +50 + 🪙60 + 🫐블루베리(요리 재료)' },
    gold:  { id: 'gold',  name: '🌟 황금 과학열매', cost: 50, rewardDesc: '🌌퀀텀볼 +1 + 🪙120 + 🌟황금열매(특급 요리!)' }
  };

  // ===== 3-TIER FISHING RODS & BUG NETS (TOOL INVENTORY!) =====
  const RODS = {
    rod_1: {
      id: 'rod_1', tier: 1, name: '🪵 대나무 낚시대 (일반)', cost: 0, shinyRate: 0.08, lvRange: [1, 3],
      desc: '기본형 수생 과학몬 6종 (부오니스·이온일·옥시핀·심비크랩·마린웨일·프로토레이)',
      pool: ['019', '075', '116', '131', '163', '181'],
      rarePool: ['019', '075', '116', '131', '163', '181']
    },
    rod_2: {
      id: 'rod_2', tier: 2, name: '🎣 탄소섬유 낚시대 (고급)', cost: 120, shinyRate: 0.12, lvRange: [3, 6],
      desc: '1차 진화형 수생몬 출현! (하이드로터·볼타일·헤모돌·코랄크랩·커런트웨일·노바레이 · 반짝이 12%)',
      pool: ['019', '075', '116', '131', '163', '181'],
      rarePool: ['020', '076', '117', '132', '164', '182']
    },
    rod_3: {
      id: 'rod_3', tier: 3, name: '🌟 황금 과학 낚시대 (전설)', cost: 280, shinyRate: 0.18, lvRange: [6, 9],
      desc: '최종 진화형 초희귀 수생몬 출현!! (레비아터·갈바니온·카디오돈·에코크랩·넵투니온·펄사레이 · 반짝이 18%!)',
      pool: ['020', '076', '117', '132', '164', '182'],
      rarePool: ['021', '077', '118', '133', '165', '183']
    }
  };

  const NETS = {
    net_1: {
      id: 'net_1', tier: 1, name: '🥅 기본 잠자리채 (일반)', cost: 0, shinyRate: 0.08, lvRange: [1, 3],
      desc: '기본형 곤충 과학몬 5종 (크리비·아이소모스·나노티스·루미플라이·라바피)',
      pool: ['060', '084', '096', '134', '137'],
      rarePool: ['060', '084', '096', '134', '137']
    },
    net_2: {
      id: 'net_2', tier: 2, name: '🦋 실크 잠자리채 (고급)', cost: 120, shinyRate: 0.12, lvRange: [3, 6],
      desc: '1차 진화형 곤충몬 출현! (라티스비·하프모스·튜브티스·포토플라이·푸파온 · 반짝이 12%)',
      pool: ['060', '084', '096', '134', '137'],
      rarePool: ['061', '085', '097', '135', '138']
    },
    net_3: {
      id: 'net_3', tier: 3, name: '✨ 황금 나노 잠자리채 (전설)', cost: 280, shinyRate: 0.18, lvRange: [6, 9],
      desc: '최종 진화형 초희귀 곤충몬 출현!! (다이아몬트론·라디오모스·메타티스·바이오루민·모포닉스 · 반짝이 18%!)',
      pool: ['061', '085', '097', '135', '138'],
      rarePool: ['062', '086', '098', '136', '139']
    }
  };

  const FOSSIL_IDS  = ['151', '154', '166', '167', '175', '176', '178', '179'];

  const TENT_FURNITURE = [
    { id: 'bed_camp',    name: '🛏️ 캠핑 침대 (무료 회복)', cost: 0,  tile: 'bed_camp',    c: 3, r: 3 },
    { id: 'aquarium',    name: '🐠 의암호 수족관',           cost: 80, tile: 'aquarium',    c: 15, r: 3 },
    { id: 'trophy_case', name: '🏆 과학 도감 트로피 진열대', cost: 90, tile: 'trophy_case', c: 13, r: 3 },
    { id: 'bookshelf',   name: '📚 과학 백과사전 책장',      cost: 60, tile: 'bookshelf',   c: 5, r: 3 },
    { id: 'pc_desk',     name: '💻 개인 연구용 PC',          cost: 100, tile: 'pc_desk',    c: 10, r: 3 },
    { id: 'lab_bench',   name: '🔬 아지트 미니 실험대',      cost: 120, tile: 'lab_bench',  c: 9, r: 7 }
  ];

  const MUSEUM_EXHIBITS = [
    // 🐟 의암호 수족관
    { id: 'mus_019', wing: '🐟 의암호 수족관', monId: '019', name: '부오니스 (부력 수달)' },
    { id: 'mus_075', wing: '🐟 의암호 수족관', monId: '075', name: '이온일 (전해질 뱀장어)' },
    { id: 'mus_116', wing: '🐟 의암호 수족관', monId: '116', name: '옥시핀 (호흡 돌고래)' },
    { id: 'mus_163', wing: '🐟 의암호 수족관', monId: '163', name: '마린웨일 (해류 고래)' },
    // 🦋 춘천 곤충관
    { id: 'mus_060', wing: '🦋 춘천 곤충관', monId: '060', name: '크리비 (분자 꿀벌)' },
    { id: 'mus_096', wing: '🦋 춘천 곤충관', monId: '096', name: '나노티스 (나노 사마귀)' },
    { id: 'mus_134', wing: '🦋 춘천 곤충관', monId: '134', name: '루미플라이 (생물발광 반딧불)' },
    { id: 'mus_137', wing: '🦋 춘천 곤충관', monId: '137', name: '라바피 (완전변태 유충)' },
    // 🦕 지층 화석관
    { id: 'mus_166', wing: '🦕 지층 화석관', monId: '166', name: '포실톱스 (표준 화석)' },
    { id: 'mus_175', wing: '🦕 지층 화석관', monId: '175', name: '퀘이몰 (지진파 두더지)' },
    { id: 'mus_178', wing: '🦕 지층 화석관', monId: '178', name: '쿼츠크록 (조흔색 광물악어)' },
    { id: 'mus_181', wing: '🦕 지층 화석관', monId: '181', name: '프로토레이 (원시별 가오리)' }
  ];

  function ensureState() {
    const st = App.state;
    if (!st.orchard) st.orchard = {};
    if (!st.pantry) st.pantry = { fish: 0, apple: 0, lemon: 0, berry: 0, gold: 0, fossils: 0 };
    if (!st.myTent) st.myTent = { installed: false, color: 'blue', sign: `${App.getPlayerName()}의 과학 아지트!`, furniture: ['bed_camp'] };
    if (st.fishCount == null) st.fishCount = 0;
    if (st.bugCount == null) st.bugCount = 0;
    if (st.fossilCount == null) st.fossilCount = 0;
    if (st.activeBuff === undefined) st.activeBuff = null;
    if (!st.tools) {
      st.tools = {
        ownedRods: ['rod_1'],
        equippedRod: 'rod_1',
        ownedNets: ['net_1'],
        equippedNet: 'net_1'
      };
    }
  }

  function getEquippedRod() {
    ensureState();
    return RODS[App.state.tools.equippedRod] || RODS.rod_1;
  }

  function getEquippedNet() {
    ensureState();
    return NETS[App.state.tools.equippedNet] || NETS.net_1;
  }

  // ===== 🎒 TOOL INVENTORY & UPGRADE SHOP =====
  function openToolBag(tab = 'bag') {
    ensureState();
    const tl = App.state.tools;
    const eqRod = getEquippedRod();
    const eqNet = getEquippedNet();
    const nearW = window.World && World.isNearWater ? World.isNearWater() : false;
    const canNet = window.World && World.canUseNet ? World.canUseNet() : false;

    let body = `
      <div class="social-box" style="background:#eff6ff;border-color:#60a5fa;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div>
          <div style="font-size:13px;font-weight:800;color:#1e3a8a;">현재 장착 도구 (보유 코인: 🪙 ${App.state.coins})</div>
          <div style="font-size:12.5px;color:#334155;margin-top:3px;">
            낚시대: <b>${eqRod.name}</b> &nbsp;|&nbsp; 잠자리채: <b>${eqNet.name}</b>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn sm primary" onclick="Life.useEquippedRod()">🎣 낚시대 던지기 (F) ${nearW ? '✅물가' : ''}</button>
          <button class="btn sm success" onclick="Life.useEquippedNet()">🦋 잠자리채 쓰기 (G) ${canNet ? '✅야외' : ''}</button>
        </div>
      </div>
      <div class="info-strip" style="margin-top:0;margin-bottom:10px;">
        💡 <b>자유 사용 팁:</b> <b>호숫가·강가·카누 위·분수대 어디서나 [F]키</b>로 낚시대를 던지고, <b>야외 꽃밭·풀숲 어디서나 [G]키</b>로 잠자리채를 휘두를 수 있습니다! 등급이 높을수록 <b>2차·최종 진화형 희귀 몬스터</b>가 잡힙니다!
      </div>
      <div class="social-tabs">
        <button class="btn sm ${tab==='bag'?'primary':'secondary'}" onclick="Life.openToolBag('bag')">🎣 낚시대 인벤토리 (${tl.ownedRods.length}/3)</button>
        <button class="btn sm ${tab==='net'?'primary':'secondary'}" onclick="Life.openToolBag('net')">🦋 잠자리채 인벤토리 (${tl.ownedNets.length}/3)</button>
      </div>`;

    const list = tab === 'bag' ? Object.values(RODS) : Object.values(NETS);
    const ownedArr = tab === 'bag' ? tl.ownedRods : tl.ownedNets;
    const eqId = tab === 'bag' ? tl.equippedRod : tl.equippedNet;
    const kind = tab === 'bag' ? 'rod' : 'net';

    body += `<div class="party-list">${list.map(item => {
      const owned = ownedArr.includes(item.id);
      const eq = eqId === item.id;
      return `<div class="party-card ${eq ? 'active-mon' : ''}" style="opacity:${owned ? 1 : 0.85};">
        <div style="font-size:32px;">${item.name.slice(0, 2)}</div>
        <div style="flex:1;">
          <b>${item.name}</b> ${eq ? '<span class="zone-badge">장착 중</span>' : ''}
          <div style="font-size:12px;color:#475569;margin:4px 0;">${item.desc}</div>
          <div style="margin-top:6px;">
            ${owned
              ? (eq ? `<button class="btn sm success" onclick="${kind==='rod'?'Life.useEquippedRod()':'Life.useEquippedNet()'}">⚡ 지금 꺼내 쓰기</button>`
                    : `<button class="btn sm primary" onclick="Life.equipTool('${kind}','${item.id}')">장착하기</button>`)
              : `<button class="btn sm accent" ${App.state.coins < item.cost ? 'disabled' : ''} onclick="Life.buyTool('${kind}','${item.id}')">🪙 ${item.cost} 구매 & 장착</button>`}
          </div>
        </div>
      </div>`;
    }).join('')}</div>`;

    App.openInfoModal('🎒 채집 도구 인벤토리 (낚시대 · 잠자리채)', body);
  }

  function equipTool(kind, id) {
    ensureState();
    if (kind === 'rod') App.state.tools.equippedRod = id;
    else App.state.tools.equippedNet = id;
    if (window.SFX) SFX.play('click');
    App.save();
    App.toast(`🎒 [${kind === 'rod' ? RODS[id].name : NETS[id].name}] 장착 완료!`);
    openToolBag(kind === 'rod' ? 'bag' : 'net');
  }

  function buyTool(kind, id) {
    ensureState();
    const item = kind === 'rod' ? RODS[id] : NETS[id];
    if (!item || App.state.coins < item.cost) return;
    App.state.coins -= item.cost;
    if (kind === 'rod') {
      if (!App.state.tools.ownedRods.includes(id)) App.state.tools.ownedRods.push(id);
      App.state.tools.equippedRod = id;
      if (id === 'rod_3' && window.Extras) Extras.unlockTitle('🌟 전설의 강태공');
    } else {
      if (!App.state.tools.ownedNets.includes(id)) App.state.tools.ownedNets.push(id);
      App.state.tools.equippedNet = id;
      if (id === 'net_3' && window.Extras) Extras.unlockTitle('✨ 황금 나비 채집가');
    }
    if (window.SFX) SFX.play('chest');
    App.save();
    App.updateHUD();
    App.toast(`🎉 [${item.name}] 구매 & 즉시 장착 완료!`);
    openToolBag(kind === 'rod' ? 'bag' : 'net');
  }

  function useEquippedRod() {
    ensureState();
    if (window.World && World.isNearWater && !World.isNearWater()) {
      App.toast('🌊 호숫가·강가·다리·카누 위·분수대 근처라면 어디서나 [F]키로 낚시할 수 있어요!');
      return;
    }
    openFishing();
  }

  function useEquippedNet() {
    ensureState();
    if (window.World && World.canUseNet && !World.canUseNet()) {
      App.toast('🌿 실내가 아닌 야외 풀숲·꽃밭·들판에서 [G]키로 잠자리채를 휘두를 수 있어요!');
      return;
    }
    if (window.World && World.playNetSwing) World.playNetSwing();
    openBugCatch();
  }

  function getActiveBuff() {
    ensureState();
    const b = App.state.activeBuff;
    if (!b || b.battlesLeft <= 0) return null;
    return b;
  }

  function consumeBuffTurn() {
    ensureState();
    if (App.state.activeBuff && App.state.activeBuff.battlesLeft > 0) {
      App.state.activeBuff.battlesLeft -= 1;
      if (App.state.activeBuff.battlesLeft <= 0) {
        App.state.activeBuff = null;
        App.toast('🍽️ 요리 버프 효과가 종료되었습니다.');
      }
      App.save();
    }
  }

  // ===== 1. 🎣 의암호 낚시 미니게임 =====
  let fishTimer = null;
  let fishState = 'idle'; // idle | waiting | biting | done

  function openFishing() {
    ensureState();
    clearTimeout(fishTimer);
    fishState = 'waiting';
    const rod = getEquippedRod();
    const weather = window.Realtime ? Realtime.getEffectiveWeather() : 'sunny';
    const rainBonus = weather === 'rain';
    const html = `
      <div class="social-box" style="text-align:center;background:linear-gradient(180deg,#e0f2fe,#bae6fd);border-color:#0284c7;padding:24px;">
        <div style="font-size:13px;font-weight:800;color:#0369a1;">${rod.name} · 누적 낚시 ${App.state.fishCount}회 ${rainBonus ? '· 🌧️ 비 보너스!' : ''}</div>
        <div id="fish-stage" style="font-size:54px;margin:18px 0;">🌊 🎣 🌊</div>
        <div id="fish-msg" style="font-size:15px;font-weight:800;color:#0f172a;margin-bottom:14px;">찌를 던졌습니다… 물고기가 물 때까지 기다리세요!</div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button id="btn-fish-pull" class="btn primary lg" onclick="Life.pullFishingRod()">⚡ 찌 당기기!</button>
          <button class="btn secondary sm" onclick="Life.openToolBag('bag')">🎒 낚시대 교체/업그레이드</button>
        </div>
      </div>
      <p style="font-size:12px;color:#475569;margin-top:8px;text-align:center;">
        <b>현재 낚시대 출현 대상:</b> ${rod.desc}
      </p>`;
    App.openInfoModal(`🎣 낚시 — ${rod.name}`, html);
    if (window.SFX) SFX.play('click');

    const waitMs = 1100 + Math.floor(Math.random() * 1700);
    fishTimer = setTimeout(() => {
      if (fishState !== 'waiting') return;
      fishState = 'biting';
      const stEl = document.getElementById('fish-stage');
      const msgEl = document.getElementById('fish-msg');
      const btn = document.getElementById('btn-fish-pull');
      if (stEl) stEl.textContent = '💦 ❗🐟❗ 💦';
      if (msgEl) { msgEl.textContent = '첨벙!! 입질이 왔다!! 지금 당장 당기세요!!'; msgEl.style.color = '#dc2626'; }
      if (btn) btn.className = 'btn accent lg';
      if (window.SFX) SFX.play('shiny');

      fishTimer = setTimeout(() => {
        if (fishState !== 'biting') return;
        fishState = 'done';
        if (stEl) stEl.textContent = '💨 🌊 💨';
        if (msgEl) { msgEl.textContent = '앗! 너무 늦어서 물고기가 도망갔어요… 다시 던져 보세요!'; msgEl.style.color = '#475569'; }
      }, 1750);
    }, waitMs);
  }

  function pullFishingRod() {
    clearTimeout(fishTimer);
    if (fishState === 'waiting') {
      fishState = 'done';
      const msgEl = document.getElementById('fish-msg');
      if (msgEl) { msgEl.textContent = '아직 입질이 오기 전이었어요! 첨벙! 할 때 당겨 보세요.'; msgEl.style.color = '#b45309'; }
      setTimeout(() => { if (!document.getElementById('info-modal').classList.contains('hidden')) openFishing(); }, 1100);
      return;
    }
    if (fishState !== 'biting') {
      openFishing();
      return;
    }
    fishState = 'done';
    const rod = getEquippedRod();
    App.state.fishCount += 1;
    App.state.pantry.fish += 1;
    if (App.state.fishCount >= 3 && window.Extras) Extras.unlockTitle('🎣 의암호 낚시왕');
    App.save();

    const weather = window.Realtime ? Realtime.getEffectiveWeather() : 'sunny';
    const monChance = weather === 'rain' ? 0.85 : rod.tier === 3 ? 0.82 : 0.72;
    if (Math.random() < monChance) {
      const useRare = Math.random() < (rod.tier === 1 ? 0.0 : 0.65);
      const pool = useRare ? rod.rarePool : rod.pool;
      const id = pool[Math.floor(Math.random() * pool.length)];
      const mon = App.getMonsterDef(id);
      const lv = rod.lvRange[0] + Math.floor(Math.random() * (rod.lvRange[1] - rod.lvRange[0] + 1));
      const buff = getActiveBuff();
      const shinyRate = buff && buff.kind === 'shiny' ? Math.min(0.35, rod.shinyRate * 2) : rod.shinyRate;
      const isShiny = Math.random() < shinyRate;
      App.closeInfoModal();
      App.toast(`🎣 [${rod.name}] 월척! ${mon.stage === 3 ? '👑최종진화 ' : ''}[${mon.name}] 조우! (+🐟물고기)`);
      Battle.start(
        { id, lv },
        { unit: mon.wildUnit || 1, isShiny, title: `🎣 ${rod.name} 조우! ${isShiny ? '✨ 반짝이 ' : ''}${mon.name}` }
      );
    } else {
      const bonus = Math.random() < (rod.tier >= 2 ? 0.35 : 0.2) ? 'evo' : 'coins';
      if (bonus === 'evo') {
        App.state.evoStones += 1;
        App.state.coins += 50;
      } else {
        App.state.coins += 55 + rod.tier * 20;
        App.state.pantry.fish += 1;
      }
      if (window.SFX) SFX.play('chest');
      App.save();
      App.updateHUD();
      const msg = bonus === 'evo'
        ? '💎 대박! 호수 바닥에서 [진화 결정 ×1 + 🪙50 + 🐟물고기]를 낚았습니다!'
        : `🐟 신선한 물고기 ×2 + 🪙 ${55 + rod.tier * 20} 코인을 낚았습니다! (모닥불 요리에 쓰세요!)`;
      App.openInfoModal('🎣 낚시 성공!', `<div class="social-box" style="text-align:center;background:#f0fdf4;border-color:#4ade80;padding:20px;">
        <div style="font-size:44px;">${bonus === 'evo' ? '💎' : '🐟'}</div>
        <h3 style="margin:10px 0;">${msg}</h3>
        <button class="btn primary" onclick="Life.openFishing()">🎣 한 번 더 낚시하기</button>
      </div>`);
    }
  }

  // ===== 2. 🦋 잠자리채 곤충 채집 (3등급 잠자리채!) =====
  function openBugCatch() {
    ensureState();
    const net = getEquippedNet();
    const weather = window.Realtime ? Realtime.getEffectiveWeather() : 'sunny';
    const isNight = weather === 'meteor';
    const useRare = Math.random() < (net.tier === 1 ? 0.0 : 0.65);
    let pool = useRare ? net.rarePool : net.pool;
    if (isNight && net.tier >= 2 && Math.random() < 0.45) pool = ['135', '136', '085', '086'].filter(x => net.tier === 3 || ['135', '085'].includes(x));
    const id = pool[Math.floor(Math.random() * pool.length)];
    const html = `
      <div class="social-box" style="text-align:center;background:#f0fdf4;border-color:#4ade80;padding:22px;">
        <div style="font-size:13px;font-weight:800;color:#15803d;">${net.name} · 누적 채집 ${App.state.bugCount}회 ${isNight ? '· 🌠 밤 발광몬 UP!' : ''}</div>
        <div style="font-size:52px;margin:14px 0;">🌸 🦋 🌿</div>
        <p style="font-size:13px;color:#334155;margin-bottom:14px;"><b>출현 대상:</b> ${net.desc}</p>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button class="btn success lg" onclick="Life.swingNet('${id}')">🥅 잠자리채 휘두르기!</button>
          <button class="btn secondary sm" onclick="Life.openToolBag('net')">🎒 잠자리채 교체/업그레이드</button>
        </div>
      </div>`;
    App.openInfoModal(`🦋 곤충 채집 — ${net.name}`, html);
  }

  function swingNet(id) {
    ensureState();
    const net = getEquippedNet();
    App.state.bugCount += 1;
    if (App.state.bugCount >= 3 && window.Extras) Extras.unlockTitle('🦋 춘천 곤충 박사');
    App.save();
    const mon = App.getMonsterDef(id);
    const lv = net.lvRange[0] + Math.floor(Math.random() * (net.lvRange[1] - net.lvRange[0] + 1));
    const buff = getActiveBuff();
    const shinyRate = buff && buff.kind === 'shiny' ? Math.min(0.35, net.shinyRate * 2) : net.shinyRate;
    const isShiny = Math.random() < shinyRate;
    App.closeInfoModal();
    if (window.SFX) SFX.play('correct');
    Battle.start(
      { id, lv },
      { unit: mon.wildUnit || 5, isShiny, title: `🦋 ${net.name} 채집! ${isShiny ? '✨ 반짝이 ' : ''}${mon.name}` }
    );
  }

  // ===== 3. 🦕 지층 화석 발굴 =====
  let digClicks = 0;
  function openFossilDig() {
    ensureState();
    digClicks = 0;
    renderDigModal();
  }

  function renderDigModal() {
    const layers = ['🪨 단단한 퇴적암 지층 (3회 파기)', '🧱 사암층이 드러났다! (2회 남음)', '✨ 반짝이는 화석이 보인다! (마지막 1회!)'];
    const html = `
      <div class="social-box" style="text-align:center;background:#fef3c7;border-color:#d97706;padding:22px;">
        <div style="font-size:13px;font-weight:800;color:#92400e;">🦕 지층 속 ★ 균열 발굴 · 누적 발굴 ${App.state.fossilCount}회</div>
        <div style="font-size:50px;margin:14px 0;">${digClicks === 0 ? '⛏️🪨' : digClicks === 1 ? '⛏️🧱' : '✨🦴✨'}</div>
        <div style="font-size:15px;font-weight:800;margin-bottom:14px;">${layers[digClicks] || ''}</div>
        <button class="btn accent lg" onclick="Life.digStep()">⛏️ 삽으로 파내기!</button>
      </div>`;
    App.openInfoModal('🦕 지층 화석 발굴', html);
  }

  function digStep() {
    digClicks++;
    if (window.SFX) SFX.play('click');
    if (digClicks < 3) { renderDigModal(); return; }
    App.state.fossilCount += 1;
    App.state.pantry.fossils += 1;
    if (App.state.fossilCount >= 3 && window.Extras) Extras.unlockTitle('🦕 지층 화석 발굴가');
    App.save();

    if (Math.random() < 0.7) {
      const id = FOSSIL_IDS[Math.floor(Math.random() * FOSSIL_IDS.length)];
      const mon = App.getMonsterDef(id);
      const buff = getActiveBuff();
      const isShiny = Math.random() < (buff && buff.kind === 'shiny' ? 0.22 : 0.08);
      App.closeInfoModal();
      App.toast(`🦕 화석 지층에서 [${mon.name}]이(가) 깨어났습니다!`);
      Battle.start(
        { id, lv: 2 + Math.floor(Math.random() * 4) },
        { unit: 2, isShiny, title: `🦕 지층 화석 발굴! ${isShiny ? '✨ 반짝이 ' : ''}${mon.name}` }
      );
    } else {
      const relics = ['삼엽충 표준 화석', '암모나이트 화석', '석영 투명 광물 결정', '공룡 발자국 화석'];
      const relic = relics[Math.floor(Math.random() * relics.length)];
      App.state.coins += 75;
      if (window.SFX) SFX.play('chest');
      App.save();
      App.updateHUD();
      App.openInfoModal('🦕 고대 화석 발견!', `<div class="social-box" style="text-align:center;background:#f0fdf4;border-color:#4ade80;padding:20px;">
        <div style="font-size:48px;">🦴</div>
        <h3 style="margin:10px 0;">[${relic}]을(를) 발굴했습니다!</h3>
        <p style="font-size:13.5px;color:#334155;">감정 보너스 <b>🪙 +75 코인</b> 획득! (보유 화석 표본: ${App.state.pantry.fossils}개)</p>
      </div>`);
    }
  }

  // ===== 4. 🌳 과학 나무 심기 & 광합성 수확 =====
  function getPlotStage(plot) {
    if (!plot || !plot.seedId) return 0;
    const elapsedStages = Math.floor((Date.now() - (plot.plantedAt || Date.now())) / 150000); // auto +1 stage every 2.5 min
    return Math.min(3, (plot.stage || 1) + elapsedStages);
  }

  let activeOrchardQuiz = null;

  function openPlot(plotId) {
    ensureState();
    const plot = App.state.orchard[plotId];
    const stg = getPlotStage(plot);

    if (!plot || !plot.seedId) {
      const html = `
        <p style="font-size:13.5px;color:#475569;margin-bottom:10px;">
          빈 과학 과수원 밭입니다! 씨앗을 심고 <b>💧물 주기 + ☀️광합성 퀴즈</b>로 키워 열매를 수확하세요. (보유 코인: <b>🪙 ${App.state.coins}</b>)
        </p>
        <div class="party-list">
          ${Object.values(SEEDS).map(s => `<div class="party-card">
            <div style="font-size:34px;">${s.name.slice(0, 2)}</div>
            <div style="flex:1;">
              <b>${s.name}</b> <span class="lv-pill">🪙 ${s.cost}</span>
              <div style="font-size:12px;color:#475569;margin:4px 0;">수확 보상: ${s.rewardDesc}</div>
              <button class="btn sm primary" ${App.state.coins < s.cost ? 'disabled' : ''} onclick="Life.plantSeed('${plotId}', '${s.id}')">🌱 심기 (-🪙${s.cost})</button>
            </div>
          </div>`).join('')}
        </div>`;
      App.openInfoModal('🌱 과학 과수원 — 씨앗 심기', html);
      return;
    }

    const seed = SEEDS[plot.seedId] || SEEDS.apple;
    if (stg >= 3) {
      const html = `
        <div class="social-box" style="text-align:center;background:#f0fdf4;border-color:#22c55e;padding:22px;">
          <div style="font-size:52px;">🌳✨</div>
          <h3 style="margin:8px 0;">${seed.name} 나무가 활짝 열매를 맺었습니다!</h3>
          <p style="font-size:13.5px;color:#334155;margin-bottom:14px;">수확 보상: <b>${seed.rewardDesc}</b></p>
          <button class="btn success lg" onclick="Life.harvestPlot('${plotId}')">🧺 열매 수확하기!</button>
        </div>`;
      App.openInfoModal('🌳 열매 수확!', html);
    } else {
      const stageNames = ['', '🌱 1단계: 새싹', '🌿 2단계: 묘목 (조금만 더!)'];
      const html = `
        <div class="social-box" style="text-align:center;background:#fefce8;border-color:#facc15;padding:20px;">
          <div style="font-size:48px;">${stg === 1 ? '🌱' : '🌿'}</div>
          <h3 style="margin:8px 0;">${seed.name} · ${stageNames[stg]}</h3>
          <p style="font-size:13px;color:#475569;margin-bottom:14px;">
            시간이 지나도 자라지만, <b>☀️ 광합성 과학 퀴즈 1문제</b>를 맞히면 빛 에너지를 받아 <b>즉시 다음 단계로 쑥쑥 자랍니다!</b>
          </p>
          <button class="btn primary lg" onclick="Life.startPhotoQuiz('${plotId}')">☀️ 물 주고 광합성 퀴즈로 성장시키기!</button>
        </div>`;
      App.openInfoModal('🌿 과학 나무 키우기', html);
    }
  }

  function plantSeed(plotId, seedId) {
    ensureState();
    const s = SEEDS[seedId];
    if (!s || App.state.coins < s.cost) return;
    App.state.coins -= s.cost;
    App.state.orchard[plotId] = { seedId, stage: 1, plantedAt: Date.now() };
    if (window.SFX) SFX.play('correct');
    App.save();
    App.updateHUD();
    App.toast(`🌱 ${s.name} 씨앗을 심었습니다!`);
    openPlot(plotId);
  }

  function startPhotoQuiz(plotId) {
    const qs = window.GAME_DATA.questions;
    const u5 = qs.filter(q => q.unit === 5);
    const pool = u5.length && Math.random() < 0.6 ? u5 : qs;
    const q = pool[Math.floor(Math.random() * pool.length)];
    activeOrchardQuiz = { plotId, q };
    const html = `
      <div class="social-box" style="background:#f0fdf4;border-color:#22c55e;">
        <div style="font-size:12px;font-weight:800;color:#15803d;margin-bottom:6px;">☀️ 광합성 성장 촉진 퀴즈 · ${q.subunit}</div>
        <div style="font-size:15px;font-weight:800;line-height:1.55;margin-bottom:12px;white-space:pre-line;">${q.prompt}</div>
        <div class="quiz-choices">
          ${q.choices.map((ch, i) => `<button class="choice-btn" onclick="Life.answerPhotoQuiz(${i})">${i + 1}. ${ch}</button>`).join('')}
        </div>
      </div>`;
    App.openInfoModal('☀️ 광합성 에너지 공급!', html);
  }

  function answerPhotoQuiz(idx) {
    if (!activeOrchardQuiz) return;
    const { plotId, q } = activeOrchardQuiz;
    activeOrchardQuiz = null;
    if (idx === q.answer) {
      const p = App.state.orchard[plotId];
      if (p) p.stage = Math.min(3, getPlotStage(p) + 1);
      if (window.SFX) SFX.play('levelup');
      App.save();
      App.toast('☀️ 정답! 광합성 에너지로 나무가 쑥쑥 자랐습니다!');
      openPlot(plotId);
    } else {
      if (window.SFX) SFX.play('wrong');
      App.recordWrongAnswer(q);
      App.openInfoModal('❌ 광합성 부족!', `<div class="social-box" style="background:#fef2f2;border-color:#fca5a5;">
        <b>정답: ${q.choices[q.answer]}</b>
        <p style="margin-top:6px;font-size:13px;">해설: ${q.explanation}</p>
        <button class="btn primary sm" style="margin-top:10px;" onclick="Life.startPhotoQuiz('${plotId}')">🔄 다른 퀴즈로 다시 물주기</button>
      </div>`);
    }
  }

  function harvestPlot(plotId) {
    ensureState();
    const p = App.state.orchard[plotId];
    if (!p) return;
    const s = SEEDS[p.seedId] || SEEDS.apple;
    if (s.id === 'apple') {
      App.state.party.forEach(m => (m.hp = m.maxHp));
      App.state.coins += 50;
      App.state.pantry.apple += 1;
    } else if (s.id === 'lemon') {
      App.state.chemBalls += 1;
      App.state.coins += 40;
      App.state.pantry.lemon += 1;
    } else if (s.id === 'berry') {
      App.gainExp(App.getActiveMonster(), 50);
      App.state.coins += 60;
      App.state.pantry.berry += 1;
    } else {
      App.state.quantumBalls = (App.state.quantumBalls || 0) + 1;
      App.state.coins += 120;
      App.state.pantry.gold += 1;
    }
    delete App.state.orchard[plotId];
    if (window.Extras) Extras.unlockTitle('🌳 춘천 과수원 농부');
    if (window.SFX) SFX.play('chest');
    App.save();
    App.updateHUD();
    App.closeInfoModal();
    App.toast(`🧺 ${s.name} 수확 완료! (${s.rewardDesc})`);
  }

  // ===== 5. 🔥 캠핑장 모닥불 & 춘천 명물 요리 버프 =====
  function openCampfire() {
    ensureState();
    const pt = App.state.pantry;
    const curB = getActiveBuff();
    const recipes = [
      {
        id: 'dakgalbi', name: '🍗 매콤 춘천 과학 닭갈비',
        buff: { kind: 'exp', label: '🍗 닭갈비 버프 (EXP ×1.5)', battlesLeft: 5 },
        desc: '5회 배틀 동안 경험치 1.5배! (재료: 🍎사과×1 + 🪙25 또는 재료 없이 🪙55)',
        hasIng: pt.apple >= 1 && App.state.coins >= 25,
        coinOnly: App.state.coins >= 55
      },
      {
        id: 'makguksu', name: '🍜 시원한 의암호 밀도 막국수',
        buff: { kind: 'catch', label: '🍜 막국수 버프 (포획기회 +1)', battlesLeft: 5 },
        desc: '5회 배틀 동안 사이언스볼 포획 기회 +1! (재료: 🐟물고기×1 + 🪙25 또는 재료 없이 🪙55)',
        hasIng: pt.fish >= 1 && App.state.coins >= 25,
        coinOnly: App.state.coins >= 55
      },
      {
        id: 'juice', name: '🧃 황금 과학열매 주스',
        buff: { kind: 'shiny', label: '🧃 황금주스 버프 (반짝이 3배!)', battlesLeft: 5 },
        desc: '5회 배틀 동안 희귀 반짝이(이로치) 출현 확률 3배(15%)! (재료: 🌟황금열매×1 또는 🍋레몬+🫐블루베리 또는 🪙90)',
        hasIng: pt.gold >= 1 || (pt.lemon >= 1 && pt.berry >= 1),
        coinOnly: App.state.coins >= 90
      }
    ];

    const html = `
      <div class="info-strip" style="margin-top:0;margin-bottom:10px;">
        <b>🎒 보유 요리 재료:</b> 🐟물고기 ${pt.fish} · 🍎사과 ${pt.apple} · 🍋레몬 ${pt.lemon} · 🫐블루베리 ${pt.berry} · 🌟황금열매 ${pt.gold} · 🪙${App.state.coins}
        ${curB ? `<br/><b style="color:#dc2626;">🔥 현재 적용 중 버프: ${curB.label} (남은 ${curB.battlesLeft}전투)</b>` : ''}
      </div>
      <div class="party-list">
        ${recipes.map(r => `<div class="party-card">
          <div style="font-size:34px;">${r.name.slice(0, 2)}</div>
          <div style="flex:1;">
            <b>${r.name}</b>
            <div style="font-size:12px;color:#475569;margin:4px 0;">${r.desc}</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${r.hasIng ? `<button class="btn sm success" onclick="Life.cookDish('${r.id}', true)">🔥 재료로 요리하기</button>` : ''}
              <button class="btn sm primary" ${r.coinOnly ? '' : 'disabled'} onclick="Life.cookDish('${r.id}', false)">🪙 코인으로 바로 요리</button>
            </div>
          </div>
        </div>`).join('')}
      </div>`;
    App.openInfoModal('🔥 의암호 캠핑장 모닥불 — 춘천 명물 요리', html);
  }

  function cookDish(id, useIng) {
    ensureState();
    const pt = App.state.pantry;
    if (id === 'dakgalbi') {
      if (useIng && pt.apple >= 1 && App.state.coins >= 25) { pt.apple--; App.state.coins -= 25; }
      else if (App.state.coins >= 55) App.state.coins -= 55;
      else return;
      App.state.activeBuff = { kind: 'exp', label: '🍗 닭갈비 (EXP×1.5)', battlesLeft: 5 };
    } else if (id === 'makguksu') {
      if (useIng && pt.fish >= 1 && App.state.coins >= 25) { pt.fish--; App.state.coins -= 25; }
      else if (App.state.coins >= 55) App.state.coins -= 55;
      else return;
      App.state.activeBuff = { kind: 'catch', label: '🍜 막국수 (포획+1)', battlesLeft: 5 };
    } else if (id === 'juice') {
      if (useIng && pt.gold >= 1) pt.gold--;
      else if (useIng && pt.lemon >= 1 && pt.berry >= 1) { pt.lemon--; pt.berry--; }
      else if (App.state.coins >= 90) App.state.coins -= 90;
      else return;
      App.state.activeBuff = { kind: 'shiny', label: '🧃 황금주스 (반짝이×3)', battlesLeft: 5 };
    }
    App.state.party.forEach(m => (m.hp = m.maxHp));
    if (window.SFX) SFX.play('chest');
    if (window.Extras) Extras.unlockTitle('🍳 춘천 캠핑 셰프');
    App.save();
    App.updateHUD();
    App.toast(`🔥 요리 완성! ${App.state.activeBuff.label} 적용 & 파티 완전 회복!`);
    openCampfire();
  }

  // ===== 6. ⛺ 학급 텐트 설치 · 꾸미기 · 반 친구 텐트 방문 =====
  function openTentMenu(tab = 'setup') {
    ensureState();
    const t = App.state.myTent;
    const colors = [
      { id: 'red', label: '🔴 빨강' }, { id: 'blue', label: '🔵 파랑' },
      { id: 'green', label: '🟢 초록' }, { id: 'yellow', label: '🟡 노랑' }, { id: 'purple', label: '🟣 보라' }
    ];
    let body = `
      <div class="social-tabs">
        <button class="btn sm ${tab==='setup'?'primary':'secondary'}" onclick="Life.openTentMenu('setup')">⛺ 내 텐트 설치/색상</button>
        <button class="btn sm ${tab==='decor'?'primary':'secondary'}" onclick="Life.openTentMenu('decor')">🛋️ 텐트 실내 꾸미기 (${t.furniture.length}/${TENT_FURNITURE.length})</button>
        <button class="btn sm ${tab==='village'?'primary':'secondary'}" onclick="Life.openTentMenu('village')">🏕️ 반 친구 텐트촌 구경</button>
      </div>`;

    if (tab === 'setup') {
      body += `
        <div class="social-box" style="background:#f0fdf4;border-color:#4ade80;">
          <h4 style="margin-bottom:8px;">⛺ 의암호 캠핑장에 나만의 텐트 세우기!</h4>
          <p style="font-size:12.5px;color:#334155;margin-bottom:10px;">
            설치한 텐트는 <b>우리 반 30명 모두의 캠핑장 화면에 실시간으로 표시</b>됩니다! 텐트 안으로 들어가 무료 회복과 인테리어도 즐길 수 있어요.
          </p>
          <div style="margin-bottom:10px;">
            <label style="font-size:12.5px;font-weight:700;">텐트 색상 선택:</label>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
              ${colors.map(c => `<button class="btn sm ${t.color===c.id?'primary':'secondary'}" onclick="Life.setTentColor('${c.id}')">${c.label}</button>`).join('')}
            </div>
          </div>
          <div style="margin-bottom:12px;">
            <label style="font-size:12.5px;font-weight:700;">내 텐트 문패 문구 (최대 18자):</label>
            <input id="tent-sign-inp" class="code-input" style="margin-top:4px;" maxlength="18" value="${(t.sign || '').replace(/"/g, '')}" />
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn success" onclick="Life.saveAndPitchTent()">⛺ 캠핑장에 텐트 설치/업데이트!</button>
            ${t.installed ? '<button class="btn primary" onclick="Life.enterMyTent()">🚪 내 텐트 실내로 들어가기</button>' : ''}
          </div>
        </div>`;
    } else if (tab === 'decor') {
      body += `
        <p style="font-size:13px;color:#475569;margin-bottom:10px;">가구를 구매하면 <b>내 텐트 실내(🚪 들어가기)</b>에 도트 가구로 즉시 배치됩니다! (보유 코인: 🪙 ${App.state.coins})</p>
        <div class="party-list">
          ${TENT_FURNITURE.map(f => {
            const owned = t.furniture.includes(f.id);
            return `<div class="party-card ${owned?'active-mon':''}">
              <div style="font-size:30px;">${f.name.slice(0, 2)}</div>
              <div style="flex:1;">
                <b>${f.name}</b>
                <div style="margin-top:6px;">
                  ${owned
                    ? '<span class="zone-badge">✅ 배치 완료</span>'
                    : `<button class="btn sm primary" ${App.state.coins < f.cost ? 'disabled' : ''} onclick="Life.buyFurniture('${f.id}')">🪙 ${f.cost} 구매 & 배치</button>`}
                </div>
              </div>
            </div>`;
          }).join('')}
        </div>`;
    } else {
      const tents = window.Realtime ? Realtime.getClassTents() : [];
      body += tents.length === 0
        ? '<p style="text-align:center;color:#64748b;padding:24px;">아직 설치된 반 텐트가 없습니다! 첫 번째로 내 텐트를 설치해 보세요!</p>'
        : `<div class="party-list">${tents.map(ct => `<div class="party-card">
            <div style="font-size:32px;">⛺</div>
            <div style="flex:1;">
              <b>${ct.ownerName}의 텐트</b> <span class="lv-pill">💛 ${ct.likes || 0}</span>
              <div style="font-size:12px;color:#475569;margin:3px 0;">"${ct.sign}" · 가구 ${ct.furnitureCount || 1}개</div>
              <button class="btn sm accent" onclick="Life.cheerTent('${ct.key}')">💛 응원 좋아요 남기기</button>
            </div>
          </div>`).join('')}</div>`;
    }
    App.openInfoModal('⛺ 의암호 학급 캠핑장 — 텐트 관리', body);
  }

  function setTentColor(col) {
    ensureState();
    App.state.myTent.color = col;
    App.save();
    openTentMenu('setup');
  }

  function saveAndPitchTent() {
    ensureState();
    const inp = document.getElementById('tent-sign-inp');
    if (inp && inp.value.trim()) App.state.myTent.sign = inp.value.trim().slice(0, 18);
    App.state.myTent.installed = true;
    if (window.Realtime) {
      Realtime.syncMyTent({
        color: App.state.myTent.color,
        sign: App.state.myTent.sign,
        furnitureCount: App.state.myTent.furniture.length
      });
    }
    if (window.Extras) Extras.unlockTitle('⛺ 의암호 캠퍼');
    if (window.SFX) SFX.play('chest');
    App.save();
    App.toast('⛺ 의암호 캠핑장에 나만의 텐트를 설치했습니다!');
    openTentMenu('setup');
  }

  function buyFurniture(fid) {
    ensureState();
    const f = TENT_FURNITURE.find(x => x.id === fid);
    if (!f || App.state.myTent.furniture.includes(fid) || App.state.coins < f.cost) return;
    App.state.coins -= f.cost;
    App.state.myTent.furniture.push(fid);
    if (window.Realtime && App.state.myTent.installed) {
      Realtime.syncMyTent({
        color: App.state.myTent.color,
        sign: App.state.myTent.sign,
        furnitureCount: App.state.myTent.furniture.length
      });
    }
    if (window.SFX) SFX.play('chest');
    App.save();
    App.updateHUD();
    App.toast(`🛋️ [${f.name}] 구매 & 내 텐트 실내 배치 완료!`);
    openTentMenu('decor');
  }

  function enterMyTent() {
    App.closeInfoModal();
    World.warpWithFade('indoor_my_tent', 10 * 32, 11.5 * 32, `⛺ ${App.getPlayerName()}의 아지트 텐트에 입장했습니다!`);
  }

  function cheerTent(tentKey) {
    if (window.Realtime) Realtime.likeTent(tentKey);
    if (window.SFX) SFX.play('correct');
    App.toast('💛 친구 텐트에 응원 좋아요를 남겼습니다!');
    openTentMenu('village');
  }

  // ===== 7. 🏛️ 우리 반 공동 과학 박물관 =====
  function openMuseum() {
    ensureState();
    const donations = window.Realtime ? Realtime.getMuseumDonations() : {};
    const caught = new Set(App.state.caughtIds || []);
    const donatedCount = Object.keys(donations).length;

    const html = `
      <div class="info-strip" style="margin-top:0;margin-bottom:12px;">
        <b>🏛️ 우리 반 공동 과학 박물관 기증 현황: ${donatedCount} / ${MUSEUM_EXHIBITS.length} 표본</b><br/>
        낚시·잠자리채·화석 발굴로 잡은 과학몬 표본을 기증하면 <b>내 이름 명패</b>가 영구 기록되고 <b>🪙 +80 코인</b>을 받습니다!
      </div>
      <div class="dex-grid">
        ${MUSEUM_EXHIBITS.map(ex => {
          const d = donations[ex.id];
          const canDonate = !d && caught.has(ex.monId);
          const mon = App.getMonsterDef(ex.monId);
          return `<div class="dex-card ${d ? '' : 'locked'}" style="${d ? 'border-color:#eab308;background:#fefce8;' : ''}">
            <div class="dex-no">${ex.wing}</div>
            <img src="${mon ? mon.sprite : ''}" alt="${ex.name}" loading="lazy" />
            <div class="dex-name">${ex.name}</div>
            ${d
              ? `<div style="font-size:11px;color:#b45309;font-weight:800;margin-top:4px;">🏅 기증: ${d.donor}</div>`
              : canDonate
              ? `<button class="btn sm success" style="margin-top:6px;" onclick="Life.donateExhibit('${ex.id}')">🏛️ 기증 (+🪙80)</button>`
              : '<div style="font-size:11px;color:#64748b;margin-top:4px;">미기증 (포획 필요)</div>'}
          </div>`;
        }).join('')}
      </div>`;
    App.openInfoModal('🏛️ 춘천 학급 공동 과학 박물관', html);
  }

  function donateExhibit(exId) {
    const ex = MUSEUM_EXHIBITS.find(x => x.id === exId);
    if (!ex) return;
    if (window.Realtime) Realtime.donateMuseumSpecimen(exId, { name: ex.name, monId: ex.monId, wing: ex.wing });
    App.state.coins += 80;
    if (window.Extras) Extras.unlockTitle('🏛️ 박물관 명예 기증자');
    if (window.SFX) SFX.play('chest');
    App.save();
    App.updateHUD();
    App.toast(`🏛️ [${ex.name}] 박물관 최초 기증 완료! 🪙 +80 코인!`);
    openMuseum();
  }

  // ===== 8. 🪪 나만의 연구원 트레이너 카드 PNG 저장 =====
  function openTrainerCard() {
    ensureState();
    const html = `
      <div style="text-align:center;">
        <canvas id="trainer-card-canvas" width="820" height="480" style="width:100%;max-width:780px;border-radius:16px;border:3px solid #1e293b;box-shadow:0 10px 28px rgba(0,0,0,0.22);"></canvas>
        <div style="margin-top:12px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <button class="btn primary lg" onclick="Life.downloadTrainerCard()">📥 트레이너 카드 이미지(.png) 저장</button>
        </div>
        <p style="font-size:12px;color:#64748b;margin-top:6px;">학기말 패들렛·학급 게시판에 내 연구원 신분증을 자랑해 보세요! (오프라인 파일 실행 시 우클릭/캡처로도 저장 가능)</p>
      </div>`;
    App.openInfoModal('🪪 나만의 춘천 과학 연구원 트레이너 카드', html);
    setTimeout(drawTrainerCard, 40);
  }

  function drawTrainerCard() {
    const cv = document.getElementById('trainer-card-canvas');
    if (!cv) return;
    const g = cv.getContext('2d');
    const st = App.state;
    const hero = App.getHeroDef();
    const lead = App.getActiveMonster();
    const leadDef = App.getMonsterDef(lead.id);
    const dex = (st.caughtIds || []).length;
    const cores = (st.clearedUnits || []).length;
    const sCnt = Object.values(st.labGrades || {}).filter(x => x === 'S').length;

    // Background gradient
    const bg = g.createLinearGradient(0, 0, 820, 480);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(0.55, '#1e3a8a');
    bg.addColorStop(1, '#0d9488');
    g.fillStyle = bg;
    g.fillRect(0, 0, 820, 480);

    // Gold border frame
    g.strokeStyle = '#facc15';
    g.lineWidth = 6;
    g.strokeRect(14, 14, 792, 452);

    // Header bar
    g.fillStyle = 'rgba(15,23,42,0.72)';
    g.fillRect(28, 28, 764, 62);
    g.fillStyle = '#fde047';
    g.font = '900 24px sans-serif';
    g.fillText('🪪 SCIENCE MONSTERS · 물음표 춘천 연구원증', 46, 68);
    g.fillStyle = '#93c5fd';
    g.font = '700 16px sans-serif';
    g.textAlign = 'right';
    g.fillText(`${st.classCode || '2-3'}반 ${st.studentNo ? st.studentNo + '번' : ''}`, 772, 66);
    g.textAlign = 'left';

    // Info card left
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(36, 112, 410, 326);
    g.fillStyle = '#fef08a';
    g.font = '800 16px sans-serif';
    g.fillText(`[${st.equippedTitle || '견습 연구원'}]`, 56, 148);
    g.fillStyle = '#ffffff';
    g.font = '900 34px sans-serif';
    g.fillText(App.getPlayerName(), 56, 192);

    g.font = '700 17px sans-serif';
    g.fillStyle = '#e2e8f0';
    const lines = [
      `📖 전국 도감 수집: ${dex} / 200종 (${Math.round((dex / 200) * 100)}%)`,
      `💎 정화한 사이언스 코어: ${cores} / 8개`,
      `🔬 가상실험 S등급: ${sCnt}개`,
      `⚔️ 결투장 전적: ${st.duelWins || 0}승 ${st.duelLosses || 0}패`,
      `🎣 낚시 ${st.fishCount || 0}회 · 🦋 채집 ${st.bugCount || 0}회 · 🦕 발굴 ${st.fossilCount || 0}회`,
      `🪙 보유 코인: ${st.coins}  ·  🏆 칭호: ${(st.titles || []).length}개`
    ];
    lines.forEach((ln, i) => g.fillText(ln, 56, 238 + i * 32));

    // Right portrait stage
    g.fillStyle = 'rgba(255,255,255,0.14)';
    g.fillRect(468, 112, 316, 326);
    g.fillStyle = '#fde68a';
    g.font = '800 15px sans-serif';
    g.textAlign = 'center';
    g.fillText(`파트너: ${lead.isShiny ? '✨ ' : ''}${leadDef.name} (Lv.${lead.lv})`, 626, 418);
    g.textAlign = 'left';

    const drawImg = (src, x, y, w, h) => {
      const im = new Image();
      im.onload = () => g.drawImage(im, x, y, w, h);
      im.src = src;
    };
    drawImg(hero.sprite, 476, 134, 165, 250);
    drawImg(leadDef.sprite, 616, 175, 160, 195);
  }

  function downloadTrainerCard() {
    const cv = document.getElementById('trainer-card-canvas');
    if (!cv) return;
    try {
      const a = document.createElement('a');
      a.href = cv.toDataURL('image/png');
      a.download = `사이언스몬스터즈_${App.getPlayerName()}_연구원증.png`;
      a.click();
      App.toast('📥 연구원 트레이너 카드 PNG 저장 완료!');
    } catch {
      App.toast('💡 브라우저 보안상 오프라인(file://)에서는 위 카드를 우클릭/스크린샷으로 저장해 주세요! (웹 배포 시 원클릭 저장됩니다)');
    }
  }

  return {
    SEEDS,
    RODS,
    NETS,
    TENT_FURNITURE,
    MUSEUM_EXHIBITS,
    ensureState,
    getEquippedRod,
    getEquippedNet,
    openToolBag,
    equipTool,
    buyTool,
    useEquippedRod,
    useEquippedNet,
    getActiveBuff,
    consumeBuffTurn,
    getPlotStage,
    openFishing,
    pullFishingRod,
    openBugCatch,
    swingNet,
    openFossilDig,
    digStep,
    openPlot,
    plantSeed,
    startPhotoQuiz,
    answerPhotoQuiz,
    harvestPlot,
    openCampfire,
    cookDish,
    openTentMenu,
    setTentColor,
    saveAndPitchTent,
    buyFurniture,
    enterMyTent,
    cheerTent,
    openMuseum,
    donateExhibit,
    openTrainerCard,
    downloadTrainerCard
  };
})();
