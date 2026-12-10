// 30명 실시간 학급 멀티플레이 엔진 (듀얼 모드: 로컬 멀티탭 즉시 연동 + Firebase Realtime Database 클라우드 연동)
window.Realtime = (() => {
  const STALE_MS = 18000;
  let uid = '';
  let classCode = '2-3';
  let dbUrl = '';
  let bc = null;
  let pollTimer = null;
  let fallbackTimer = null;
  let pushTimer = null;
  let room = createDefaultRoom();
  let lastRaidNoticeId = null;
  let lastDuelInviteId = null;
  let lastTradeSwapTs = 0;
  let listeners = [];

  function createDefaultRoom() {
    return {
      settings: {
        unlockedUnits: [1, 2, 3, 4, 5, 6, 7, 8],
        daeryongOpen: true,
        className: '우리 반'
      },
      players: {},
      ticker: [],
      tradeSlots: {},
      duels: {},
      tents: {},
      museum: {},
      weather: { mode: 'auto', updatedAt: 0 },
      melody: { notes: ['C5','E5','G4','A4','C5','D5','E5','_'], by: '기본 춘천 멜로디' },
      raid: { active: false, raidId: '', bossId: '050', bossName: '폭주한 코스모트론', unit: 'all', maxHp: 2500, hp: 2500, endsAt: 0, contributors: {} }
    };
  }

  function genId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function getUid() {
    if (!uid) {
      // Tab-unique UID (sessionStorage) so opening 2 tabs on 1 PC acts as 2 distinct students!
      uid = sessionStorage.getItem('sm_tab_uid');
      if (!uid) {
        uid = genId('stu');
        sessionStorage.setItem('sm_tab_uid', uid);
      }
    }
    return uid;
  }

  function isCloud() {
    return Boolean(dbUrl && dbUrl.startsWith('http'));
  }

  function storageKey() {
    return `sm_rt_room_${classCode}`;
  }

  function loadLocalRoom() {
    try {
      const raw = localStorage.getItem(storageKey());
      if (raw) {
        const parsed = JSON.parse(raw);
        return Object.assign(createDefaultRoom(), cleanDeep(parsed));
      }
    } catch {}
    return createDefaultRoom();
  }

  function saveLocalRoom(nextRoom) {
    try {
      localStorage.setItem(storageKey(), JSON.stringify(nextRoom));
      if (bc) bc.postMessage({ type: 'sync', ts: Date.now() });
    } catch {}
  }

  function mutateLocal(fn) {
    const r = loadLocalRoom();
    fn(r);
    saveLocalRoom(r);
    room = r;
    emitUpdate();
  }

  // ===== 🔐 Firebase 익명 로그인 (REST) — firebase_config.js에 apiKey가 있을 때만 사용 =====
  let authToken = '';
  let authExp = 0;
  let authRefresh = '';
  let authUid = '';
  let authPromise = null;

  function apiKey() {
    const cfg = window.FIREBASE_CONFIG || {};
    return String(cfg.apiKey || '').trim();
  }

  function isSecure() {
    return Boolean(apiKey());
  }

  async function ensureAuth() {
    if (!apiKey()) return '';
    if (authToken && Date.now() < authExp - 60000) return authToken;
    if (authPromise) return authPromise;
    authPromise = (async () => {
      try {
        const saved = authRefresh || sessionStorage.getItem('sm_auth_rt') || '';
        if (saved) {
          const res = await fetch(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(apiKey())}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(saved)}`
          });
          if (res.ok) {
            const j = await res.json();
            authToken = j.id_token;
            authRefresh = j.refresh_token;
            authUid = j.user_id;
            authExp = Date.now() + Number(j.expires_in || 3600) * 1000;
          }
        }
        if (!authToken || Date.now() >= authExp - 60000) {
          const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(apiKey())}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ returnSecureToken: true })
          });
          const j = await res.json();
          if (!res.ok) throw new Error((j.error && j.error.message) || 'signUp failed');
          authToken = j.idToken;
          authRefresh = j.refreshToken;
          authUid = j.localId;
          authExp = Date.now() + Number(j.expiresIn || 3600) * 1000;
        }
        try { sessionStorage.setItem('sm_auth_rt', authRefresh); } catch {}
        return authToken;
      } catch (e) {
        console.warn('[Realtime] 익명 로그인 실패 — Firebase 콘솔에서 [Authentication > 익명] 사용 설정을 확인하세요.', e);
        return '';
      } finally {
        authPromise = null;
      }
    })();
    return authPromise;
  }

  function signOutAuth() {
    authToken = ''; authExp = 0; authRefresh = ''; authUid = '';
    try { sessionStorage.removeItem('sm_auth_rt'); } catch {}
  }

  async function fbUrl(fullPath) {
    const t = await ensureAuth();
    return `${resolveDbUrl()}/${fullPath}.json${t ? `?auth=${encodeURIComponent(t)}` : ''}`;
  }

  async function fbReq(fullPath, method, body) {
    try {
      const opt = { method };
      if (body !== undefined) {
        opt.headers = { 'Content-Type': 'application/json' };
        opt.body = JSON.stringify(body);
      }
      return await fetch(await fbUrl(fullPath), opt);
    } catch {
      return null;
    }
  }

  function roomPath(subPath) {
    return `rooms/${encodeURIComponent(classCode)}${subPath ? '/' + subPath : ''}`;
  }

  function fbPut(subPath, val) { return fbReq(roomPath(subPath), 'PUT', val); }
  function fbPatch(subPath, val) { return fbReq(roomPath(subPath), 'PATCH', val); }
  function fbDelete(subPath) { return fbReq(roomPath(subPath), 'DELETE'); }

  function inc(n) {
    return { '.sv': { increment: n } };
  }

  // ===== 📡 실시간 스트리밍 (SSE) — 0.65초 폴링 대신 '바뀐 부분만' 받기 =====
  let es = null;
  let rawRoom = {};
  let emitPending = false;
  let closingRaidId = '';

  function setPath(obj, parts, val) {
    let o = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!o[parts[i]] || typeof o[parts[i]] !== 'object') {
        if (val === null || val === undefined) return;
        o[parts[i]] = {};
      }
      o = o[parts[i]];
    }
    const last = parts[parts.length - 1];
    if (val === null || val === undefined) delete o[last];
    else o[last] = val;
  }

  // 다른 학생이 이름 등에 HTML/스크립트를 넣어도 화면에서 실행되지 않도록 꺾쇠 제거
  function cleanDeep(v, depth = 0) {
    if (typeof v === 'string') return v.replace(/[<>]/g, '');
    if (!v || typeof v !== 'object' || depth > 6) return v;
    if (Array.isArray(v)) return v.map(x => cleanDeep(x, depth + 1));
    const o = {};
    for (const k of Object.keys(v)) o[k] = cleanDeep(v[k], depth + 1);
    return o;
  }

  function normalizeRoom(data) {
    const r = Object.assign(createDefaultRoom(), cleanDeep(data || {}));
    if (!r.players) r.players = {};
    if (!r.tradeSlots) r.tradeSlots = {};
    if (!r.duels) r.duels = {};
    if (!Array.isArray(r.ticker)) r.ticker = r.ticker ? Object.values(r.ticker) : [];
    if (r.raid) r.raid = Object.assign({}, r.raid, { hp: Math.max(0, Number(r.raid.hp) || 0) });
    return r;
  }

  function applyStream(kind, path, data) {
    const parts = String(path || '/').split('/').filter(Boolean);
    if (kind === 'put') {
      if (!parts.length) rawRoom = (data && typeof data === 'object') ? data : {};
      else setPath(rawRoom, parts, data);
    } else if (data && typeof data === 'object') {
      for (const k of Object.keys(data)) setPath(rawRoom, parts.concat(k.split('/').filter(Boolean)), data[k]);
    }
    scheduleEmit();
  }

  function scheduleEmit() {
    if (emitPending) return;
    emitPending = true;
    setTimeout(() => {
      emitPending = false;
      room = normalizeRoom(rawRoom);
      maybeCloseRaid();
      emitUpdate();
    }, 150);
  }

  function stopStream() {
    if (es) { try { es.close(); } catch {} es = null; }
    if (fallbackTimer) { clearInterval(fallbackTimer); fallbackTimer = null; }
  }

  async function startStream() {
    stopStream();
    if (typeof EventSource === 'undefined') {
      fbFetchRoom();
      if (fallbackTimer) clearInterval(fallbackTimer);
      fallbackTimer = setInterval(fbFetchRoom, 3000);
      return;
    }
    const url = await fbUrl(roomPath(''));
    const src = new EventSource(url);
    es = src;
    const handler = kind => e => {
      if (es !== src) return;
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }
      if (msg) applyStream(kind, msg.path, msg.data);
    };
    src.addEventListener('put', handler('put'));
    src.addEventListener('patch', handler('patch'));
    src.addEventListener('auth_revoked', () => {
      if (es !== src) return;
      authToken = '';
      startStream();
    });
    src.addEventListener('cancel', () => {
      if (es !== src) return;
      console.warn('[Realtime] 실시간 연결이 거부되었습니다(보안 규칙). 5초 뒤 다시 시도합니다.');
      stopStream();
      authToken = '';
      setTimeout(startStream, 5000);
    });
    src.onerror = () => {
      if (es === src && src.readyState === 2) setTimeout(() => { if (es === src) startStream(); }, 3000);
    };
  }

  async function fbFetchRoom() {
    const res = await fbReq(roomPath(''), 'GET');
    if (!res || !res.ok) return;
    try {
      rawRoom = (await res.json()) || {};
      scheduleEmit();
    } catch {}
  }

  // 레이드 HP가 0 이하가 되면 아무 학생이나 1번 마감 처리 (여러 명이 해도 결과 동일)
  function maybeCloseRaid() {
    const rd = rawRoom.raid;
    if (!isCloud() || !rd || !rd.active || !rd.raidId) return;
    if ((Number(rd.hp) || 0) > 0 || closingRaidId === rd.raidId) return;
    closingRaidId = rd.raidId;
    fbPatch('raid', { active: false, hp: 0, clearedAt: Date.now() });
    fbPut(`ticker/tk_clear_${rd.raidId}`, { id: `tk_clear_${rd.raidId}`, text: `🎉 반 전체 협동 레이드 대성공! [${rd.bossName}]을(를) 물리쳤습니다!`, ts: Date.now() });
  }

  // 오래된 접속자·교환·결투·뉴스 기록을 가끔 정리 (방 데이터가 끝없이 커지는 것 방지)
  let lastPruneAt = 0;
  function maybePrune() {
    const now = Date.now();
    if (now - lastPruneAt < 30000 || Math.random() > 0.25) return;
    lastPruneAt = now;
    let budget = 12;
    const del = p => { if (budget-- > 0) fbDelete(p); };
    for (const [k, p] of Object.entries(rawRoom.players || {})) if (now - (p.lastSeen || 0) > 90000) del(`players/${k}`);
    for (const [k, t] of Object.entries(rawRoom.tradeSlots || {})) if (now - (t.ts || 0) > 180000) del(`tradeSlots/${k}`);
    for (const [k, d] of Object.entries(rawRoom.duels || {})) if (now - (d.ts || 0) > 600000) del(`duels/${k}`);
    const tk = Object.entries(rawRoom.ticker || {}).sort((a, b) => ((b[1] && b[1].ts) || 0) - ((a[1] && a[1].ts) || 0));
    tk.slice(15).forEach(([k]) => del(`ticker/${k}`));
  }

  function init(code, customDbUrl) {
    getUid();
    const cfg = window.FIREBASE_CONFIG || {};
    classCode = (code || localStorage.getItem('sm_class_code') || cfg.defaultClassCode || '2-3').trim() || '2-3';
    dbUrl = (customDbUrl !== undefined ? customDbUrl : (localStorage.getItem('sm_firebase_url') || cfg.databaseURL || '')).trim();

    localStorage.setItem('sm_class_code', classCode);
    if (customDbUrl !== undefined) localStorage.setItem('sm_firebase_url', dbUrl);

    if (bc) { try { bc.close(); } catch {} bc = null; }
    if (pollTimer) clearInterval(pollTimer);
    if (pushTimer) clearInterval(pushTimer);
    stopStream();
    rawRoom = {};

    if (!isCloud()) {
      try {
        bc = new BroadcastChannel(`sm_rt_${classCode}`);
        bc.onmessage = () => {
          room = loadLocalRoom();
          emitUpdate();
        };
      } catch {}
      window.addEventListener('storage', e => {
        if (e.key === storageKey()) {
          room = loadLocalRoom();
          emitUpdate();
        }
      });
      room = loadLocalRoom();
      emitUpdate();
      pollTimer = setInterval(() => {
        room = loadLocalRoom();
        emitUpdate();
      }, 450);
    } else {
      startStream();
      // 데이터는 스트림으로 받고, 레이드 남은 시간 등 화면 표시만 1초마다 갱신
      pollTimer = setInterval(emitUpdate, 1000);
    }

    pushTimer = setInterval(pushPresence, isCloud() ? 1000 : 320);
    window.addEventListener('beforeunload', () => {
      leavePresence();
    });
  }

  function buildMyPayload() {
    if (!window.App || !window.World) return null;
    const st = App.state;
    const p = World.getPlayerPos ? World.getPlayerPos() : { x: 1152, y: 512, dir: 'down', bike: false };
    const lead = App.getActiveMonster ? App.getActiveMonster() : { id: '001', lv: 1 };
    const sGrades = Object.values(st.labGrades || {}).filter(g => g === 'S').length;
    return {
      uid: getUid(),
      name: App.getPlayerName ? App.getPlayerName() : '연구원',
      hero: st.heroId || 'minwoo',
      title: st.equippedTitle || '견습 연구원',
      zone: World.getZone ? World.getZone() : 'plaza',
      x: Math.round(p.x),
      y: Math.round(p.y),
      dir: p.dir || 'down',
      bike: !!p.bike,
      canoe: !!p.canoe,
      bikeSkin: st.equippedBike || 'default',
      caughtCount: (st.caughtIds || []).length,
      sGrades,
      duelWins: st.duelWins || 0,
      reviewedCount: st.reviewedCount || 0,
      coins: st.coins || 0,
      clearedUnits: st.clearedUnits || [],
      leadMonId: lead.id,
      leadMonLv: lead.lv,
      lastSeen: Date.now()
    };
  }

  const POS_KEYS = ['zone', 'x', 'y', 'dir', 'bike', 'canoe'];
  let presence = { profSig: '', posSig: '', fullAt: 0, posAt: 0 };

  function pushPresence() {
    if (!document.getElementById('game-screen') || !document.getElementById('game-screen').classList.contains('active')) return;
    const payload = buildMyPayload();
    if (!payload) return;
    if (isCloud()) {
      const now = Date.now();
      const pos = {};
      POS_KEYS.forEach(k => { pos[k] = payload[k]; });
      const posSig = JSON.stringify(pos);
      const prof = Object.assign({}, payload);
      POS_KEYS.forEach(k => delete prof[k]);
      delete prof.lastSeen;
      const profSig = JSON.stringify(prof);
      if (profSig !== presence.profSig || now - presence.fullAt > 20000) {
        fbPut(`players/${getUid()}`, payload);
        presence = { profSig, posSig, fullAt: now, posAt: now };
      } else if (posSig !== presence.posSig || now - presence.posAt > 5000) {
        fbPatch(`players/${getUid()}`, Object.assign(pos, { lastSeen: now }));
        presence.posSig = posSig;
        presence.posAt = now;
      }
      maybePrune();
    } else {
      mutateLocal(r => {
        if (!r.players) r.players = {};
        r.players[getUid()] = payload;
        // Prune very stale players (>60s)
        const now = Date.now();
        for (const k of Object.keys(r.players)) {
          if (now - (r.players[k].lastSeen || 0) > 60000) delete r.players[k];
        }
      });
    }
  }

  function leavePresence() {
    if (isCloud()) {
      fbDelete(`players/${getUid()}`);
      fbDelete(`tradeSlots/${getUid()}`);
    } else {
      mutateLocal(r => {
        if (r.players) delete r.players[getUid()];
        if (r.tradeSlots) delete r.tradeSlots[getUid()];
      });
    }
  }

  // ===== NEWS TICKER =====
  function announce(text) {
    const item = { id: genId('tk'), text, ts: Date.now() };
    if (isCloud()) {
      fbPut(`ticker/${item.id}`, item);
    } else {
      mutateLocal(r => {
        if (!Array.isArray(r.ticker)) r.ticker = [];
        r.ticker.unshift(item);
        r.ticker = r.ticker.slice(0, 15);
      });
    }
  }

  // ===== LIVE TRADE BOOTH (SIMULTANEOUS ROOM!) =====
  function enterTradeBooth(monIdx) {
    const mon = App.state.party[monIdx] || App.state.party[0];
    const def = App.getMonsterDef(mon.id);
    const slot = {
      uid: getUid(),
      name: App.getPlayerName(),
      monIdx,
      monId: mon.id,
      monLv: mon.lv,
      monName: def.name,
      partnerUid: '',
      ready: false,
      swapToken: '',
      ts: Date.now()
    };
    if (isCloud()) fbPut(`tradeSlots/${getUid()}`, slot);
    else mutateLocal(r => { if (!r.tradeSlots) r.tradeSlots = {}; r.tradeSlots[getUid()] = slot; });
  }

  function leaveTradeBooth() {
    if (isCloud()) fbDelete(`tradeSlots/${getUid()}`);
    else mutateLocal(r => { if (r.tradeSlots) delete r.tradeSlots[getUid()]; });
  }

  function selectTradePartner(partnerUid, monIdx) {
    const mon = App.state.party[monIdx] || App.state.party[0];
    const def = App.getMonsterDef(mon.id);
    const patch = {
      uid: getUid(),
      name: App.getPlayerName(),
      monIdx,
      monId: mon.id,
      monLv: mon.lv,
      monName: def.name,
      partnerUid,
      ready: true,
      ts: Date.now()
    };
    if (isCloud()) fbPatch(`tradeSlots/${getUid()}`, patch);
    else mutateLocal(r => {
      if (!r.tradeSlots) r.tradeSlots = {};
      r.tradeSlots[getUid()] = Object.assign(r.tradeSlots[getUid()] || {}, patch);
    });
  }

  function getActiveTradeSlots() {
    const now = Date.now();
    const out = [];
    for (const s of Object.values(room.tradeSlots || {})) {
      if (now - (s.ts || 0) < 120000) out.push(s);
    }
    return out;
  }

  // ===== LIVE DUEL MATCHING =====
  function createLiveDuel(targetUid, targetName, stake) {
    const lead = App.getActiveMonster();
    const def = App.getMonsterDef(lead.id);
    const id = genId('duel');
    const duel = {
      id,
      hostUid: getUid(),
      hostName: App.getPlayerName(),
      hostMonId: lead.id,
      hostMonLv: lead.lv,
      hostMonName: def.name,
      targetUid: targetUid || '',
      targetName: targetName || '아무나',
      guestUid: '',
      guestName: '',
      guestMonId: '',
      guestMonLv: 1,
      stake: parseInt(stake, 10) || 100,
      status: 'open',
      ts: Date.now()
    };
    if (isCloud()) fbPut(`duels/${id}`, duel);
    else mutateLocal(r => { if (!r.duels) r.duels = {}; r.duels[id] = duel; });
    announce(`⚔️ ${duel.hostName}님이 결투장에 🪙${duel.stake} 코인 내기 대결을 등록했습니다!`);
    return duel;
  }

  function acceptLiveDuel(duelId) {
    const d = (room.duels || {})[duelId];
    if (!d || d.status !== 'open' || d.hostUid === getUid()) return null;
    const lead = App.getActiveMonster();
    const patch = {
      guestUid: getUid(),
      guestName: App.getPlayerName(),
      guestMonId: lead.id,
      guestMonLv: lead.lv,
      status: 'accepted',
      acceptedAt: Date.now()
    };
    if (isCloud()) fbPatch(`duels/${duelId}`, patch);
    else mutateLocal(r => {
      if (r.duels && r.duels[duelId]) Object.assign(r.duels[duelId], patch);
    });
    return Object.assign({}, d, patch);
  }

  function cancelLiveDuel(duelId) {
    if (isCloud()) fbDelete(`duels/${duelId}`);
    else mutateLocal(r => { if (r.duels) delete r.duels[duelId]; });
  }

  function getOpenDuels() {
    const now = Date.now();
    return Object.values(room.duels || {}).filter(d => d.status === 'open' && now - (d.ts || 0) < 300000);
  }

  // ===== TEACHER RAID BOSS =====
  function dealRaidDamage(dmg) {
    if (!room.raid || !room.raid.active) return;
    const myId = getUid();
    const myName = App.getPlayerName();
    if (isCloud()) {
      // 서버에서 직접 빼기/더하기 → 30명이 동시에 때려도 데미지가 사라지지 않음
      fbPatch('raid', { hp: inc(-dmg) });
      fbPatch(`raid/contributors/${myId}`, { name: myName, dmg: inc(dmg) });
    } else {
      mutateLocal(r => {
        if (!r.raid || !r.raid.active) return;
        r.raid.hp = Math.max(0, (r.raid.hp || 0) - dmg);
        if (!r.raid.contributors) r.raid.contributors = {};
        const prev = (r.raid.contributors[myId] && r.raid.contributors[myId].dmg) || 0;
        r.raid.contributors[myId] = { name: myName, dmg: prev + dmg };
        if (r.raid.hp === 0) {
          r.raid.active = false;
          r.raid.clearedAt = Date.now();
          if (!Array.isArray(r.ticker)) r.ticker = [];
          r.ticker.unshift({ id: genId('tk'), text: `🎉 반 전체 협동 레이드 대성공! [${r.raid.bossName}]을(를) 물리쳤습니다!`, ts: Date.now() });
        }
      });
    }
  }

  // ===== TEACHER ADMIN CONTROLS =====
  function teacherUpdateSettings(newSettings) {
    if (isCloud()) fbPut('settings', newSettings);
    else mutateLocal(r => { r.settings = newSettings; });
  }

  function teacherStartRaid(bossId, bossName, unit, maxHp, minutes) {
    const raid = {
      active: true,
      raidId: genId('raid'),
      bossId: bossId || '050',
      bossName: bossName || '폭주한 코스모트론',
      unit: unit || 'all',
      maxHp: maxHp || 2500,
      hp: maxHp || 2500,
      endsAt: Date.now() + (minutes || 5) * 60 * 1000,
      contributors: {}
    };
    if (isCloud()) fbPut('raid', raid);
    else mutateLocal(r => { r.raid = raid; });
    announce(`🚨 [선생님 돌발 레이드 발동!] ${raid.bossName} (HP ${raid.maxHp})이(가) 출현했습니다! 제한시간 ${minutes || 5}분!`);
  }

  function teacherStopRaid() {
    if (isCloud()) fbPatch('raid', { active: false });
    else mutateLocal(r => { if (r.raid) r.raid.active = false; });
  }

  // ===== ANIMAL CROSSING CLASSROOM FEATURES (TENTS, SHARED MUSEUM, WEATHER, MELODY) =====
  function syncMyTent(tentData) {
    const myId = getUid();
    const key = (window.App && App.state.studentNo) ? `stu_${App.state.studentNo}` : myId;
    const payload = Object.assign({
      key,
      uid: myId,
      ownerName: window.App ? App.getPlayerName() : '연구원',
      studentNo: (window.App && App.state.studentNo) || '',
      color: 'blue',
      sign: '내 과학 아지트!',
      furnitureCount: 1,
      updatedAt: Date.now()
    }, tentData);
    if (isCloud()) fbPatch(`tents/${key}`, payload);
    else mutateLocal(r => { if (!r.tents) r.tents = {}; r.tents[key] = Object.assign({ likes: 0 }, r.tents[key] || {}, payload); });
  }

  function likeTent(tentKey) {
    if (isCloud()) {
      fbPatch(`tents/${tentKey}`, { likes: inc(1) });
    } else {
      mutateLocal(r => {
        if (r.tents && r.tents[tentKey]) r.tents[tentKey].likes = (r.tents[tentKey].likes || 0) + 1;
      });
    }
  }

  function getClassTents() {
    return Object.values(room.tents || {}).sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0));
  }

  function donateMuseumSpecimen(specId, info) {
    const donor = window.App ? `${classCode}반 ${App.state.studentNo ? App.state.studentNo + '번 ' : ''}${App.getPlayerName()}` : '연구원';
    const entry = Object.assign({ id: specId, donor, donatedAt: Date.now() }, info);
    if (isCloud()) fbPut(`museum/${specId}`, entry);
    else mutateLocal(r => { if (!r.museum) r.museum = {}; r.museum[specId] = entry; });
    announce(`🏛️ ${donor}님이 [${info.name}] 표본을 우리 반 과학 박물관에 최초 기증했습니다!`);
  }

  function getMuseumDonations() {
    return room.museum || {};
  }

  function teacherSetWeather(mode) {
    const w = { mode: mode || 'auto', updatedAt: Date.now() };
    if (isCloud()) fbPut('weather', w);
    else mutateLocal(r => { r.weather = w; });
    const labels = {
      auto: '🔄 자동 날씨 순환 모드',
      sunny: '☀️ 맑은 춘천 낮',
      sunset: '🌅 의암호 황금 노을',
      rain: '🌧️ 의암호 비 오는 날 (수생·전기몬 출현 2배!)',
      meteor: '🌠 구봉산 별빛 유성우 이벤트! (우주·발광몬 출현 2배!)'
    };
    announce(`🌦️ [날씨 변경] ${labels[mode] || mode}`);
  }

  function getEffectiveWeather() {
    const mode = (room.weather && room.weather.mode) || 'auto';
    if (mode !== 'auto') return mode;
    // Gentle 3-minute automatic cycle so students experience day/sunset/rain/starry night in one class!
    const cycle = ['sunny', 'sunny', 'sunset', 'rain', 'meteor'];
    return cycle[Math.floor(Date.now() / 180000) % cycle.length];
  }

  function setClassMelody(notes, byName) {
    const m = { notes, by: byName || '연구원', updatedAt: Date.now() };
    if (isCloud()) fbPut('melody', m);
    else mutateLocal(r => { r.melody = m; });
    announce(`🎹 ${m.by}님이 새로운 [우리 반 8비트 마을 멜로디]를 작곡했습니다!`);
  }

  // ===== QUERIES & LISTENERS =====
  function getOnlinePlayers(includeSelf = true) {
    const now = Date.now();
    return Object.values(room.players || {}).filter(p => {
      if (now - (p.lastSeen || 0) > STALE_MS) return false;
      if (!includeSelf && p.uid === getUid()) return false;
      return true;
    });
  }

  const smoothPos = {};
  function getZonePeers(zoneId) {
    const now = performance.now();
    return getOnlinePlayers(false).filter(p => p.zone === zoneId).map(p => {
      let s = smoothPos[p.uid];
      if (!s || s.zone !== p.zone || Math.hypot(p.x - s.x, p.y - s.y) > 360) {
        s = smoothPos[p.uid] = { x: p.x, y: p.y, zone: p.zone, t: now };
      } else {
        const k = Math.min(1, (now - s.t) / 120);
        s.x += (p.x - s.x) * k * 0.5;
        s.y += (p.y - s.y) * k * 0.5;
        s.t = now;
      }
      return Object.assign({}, p, { x: Math.round(s.x), y: Math.round(s.y) });
    });
  }

  function isUnitUnlocked(u) {
    if (u === 'daeryong') return room.settings ? room.settings.daeryongOpen !== false : true;
    const list = (room.settings && room.settings.unlockedUnits) || [1, 2, 3, 4, 5, 6, 7, 8];
    return list.includes(Number(u));
  }

  function getRoom() { return room; }
  function getClassCode() { return classCode; }
  function getDbUrl() { return dbUrl; }

  function onUpdate(fn) { listeners.push(fn); }

  function emitUpdate() {
    updateLiveHUD();
    checkIncomingEvents();
    for (const fn of listeners) {
      try { fn(room); } catch {}
    }
  }

  function updateLiveHUD() {
    const tickerEl = document.getElementById('live-ticker-text');
    const onlineEl = document.getElementById('hud-online-count');
    const raidBar = document.getElementById('raid-banner');

    if (onlineEl) {
      const cnt = Math.max(1, getOnlinePlayers(true).length);
      onlineEl.textContent = `${classCode}반 · 🟢 ${cnt}명 접속${isCloud() ? ' (클라우드)' : ''}`;
    }

    if (tickerEl) {
      const items = (room.ticker || []).slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
      if (items.length > 0) {
        tickerEl.textContent = items[0].text;
      }
    }

    if (raidBar) {
      const rd = room.raid;
      const remainMs = rd && rd.active ? rd.endsAt - Date.now() : 0;
      if (rd && rd.active && remainMs > 0 && rd.hp > 0) {
        raidBar.classList.remove('hidden');
        const sec = Math.max(0, Math.ceil(remainMs / 1000));
        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        const pct = Math.max(0, Math.round((rd.hp / rd.maxHp) * 100));
        const titleEl = document.getElementById('raid-banner-title');
        const hpEl = document.getElementById('raid-banner-hp');
        const fillEl = document.getElementById('raid-banner-fill');
        if (titleEl) titleEl.textContent = `🚨 돌발 레이드: ${rd.bossName} (남은시간 ${mm}:${ss})`;
        if (hpEl) hpEl.textContent = `HP ${rd.hp} / ${rd.maxHp} (${pct}%)`;
        if (fillEl) fillEl.style.width = `${pct}%`;
      } else {
        raidBar.classList.add('hidden');
      }
    }
  }

  function checkIncomingEvents() {
    if (!window.App || !document.getElementById('game-screen') || !document.getElementById('game-screen').classList.contains('active')) return;

    // 1. Check mutual simultaneous trade completion!
    const mySlot = (room.tradeSlots || {})[getUid()];
    if (mySlot && mySlot.ready && mySlot.partnerUid) {
      const pSlot = (room.tradeSlots || {})[mySlot.partnerUid];
      if (pSlot && pSlot.ready && pSlot.partnerUid === getUid()) {
        const swapKey = Math.max(mySlot.ts || 0, pSlot.ts || 0);
        if (swapKey > lastTradeSwapTs) {
          lastTradeSwapTs = swapKey;
          const sendIdx = mySlot.monIdx || 0;
          const recvId = pSlot.monId;
          const recvLv = pSlot.monLv || 1;
          const pName = pSlot.name || '친구';
          // Delay cleanup slightly so partner's poll also catches mutual ready!
          setTimeout(() => leaveTradeBooth(), 900);
          if (window.Social && Social.completeSwap) {
            Social.completeSwap(sendIdx, recvId, recvLv, pName);
          }
        }
      }
    }

    // 2. Check if our created live duel was accepted by a classmate!
    for (const d of Object.values(room.duels || {})) {
      if (d.hostUid === getUid() && d.status === 'accepted' && d.id !== lastDuelInviteId) {
        lastDuelInviteId = d.id;
        App.toast(`⚔️ ${d.guestName}님이 결투를 수락했습니다! 배틀을 시작합니다!`);
        setTimeout(() => cancelLiveDuel(d.id), 1500);
        if (window.Social && Social.startMatchedLiveDuel) {
          Social.startMatchedLiveDuel(d, true);
        }
        break;
      }
    }

    // 3. Check if a newly cleared Raid rewards this student!
    const rd = room.raid;
    if (rd && rd.raidId && !rd.active && rd.hp === 0 && rd.contributors && rd.contributors[getUid()] && lastRaidNoticeId !== rd.raidId) {
      lastRaidNoticeId = rd.raidId;
      App.state.coins += 200;
      App.state.quantumBalls = (App.state.quantumBalls || 0) + 1;
      if (window.Extras) Extras.unlockTitle('⚡ 협동 레이드 영웅');
      if (window.SFX) SFX.play('victory');
      App.save();
      App.updateHUD();
      App.toast('🎉 학급 협동 레이드 클리어 보상! 🪙+200 · 🌌퀀텀볼+1 · 칭호 획득!');
    }
  }

  // ===== 1-YEAR STUDENT CLOUD SAVE (학급 + 출석번호 + 4자리 PIN) =====
  function normalizeStudentNo(raw) {
    const s = String(raw || '').trim().replace(/[^0-9a-zA-Z가-힣_-]/g, '');
    if (!s) return '';
    if (/^\d{1,2}$/.test(s)) return s.padStart(2, '0');
    return s.slice(0, 12);
  }

  function hashPin(pin) {
    const str = `SM2026::${String(pin || '').trim()}::CHUNCHEON`;
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function localSavesKey(code) {
    return `sm_cloud_saves_${code || classCode}`;
  }

  function readLocalSavesMap(code) {
    try {
      return JSON.parse(localStorage.getItem(localSavesKey(code)) || '{}') || {};
    } catch {
      return {};
    }
  }

  function writeLocalSavesMap(code, map) {
    try {
      localStorage.setItem(localSavesKey(code), JSON.stringify(map));
    } catch {}
  }

  function resolveDbUrl() {
    const cfg = window.FIREBASE_CONFIG || {};
    return (dbUrl || localStorage.getItem('sm_firebase_url') || cfg.databaseURL || '').trim().replace(/\/$/, '');
  }

  // ----- 🔐 보안 모드(apiKey 있음): PIN 해시는 읽을 수 없는 곳(pins)에 두고, 규칙이 직접 대조 -----
  async function sha256Hex(text) {
    try {
      if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch {}
    return hashPin(text);
  }

  function securePinHash(c, no, pin) {
    return sha256Hex(`SM2026::${c}::${no}::${String(pin || '').trim()}::CHUNCHEON`);
  }

  function seg(v) { return encodeURIComponent(v); }

  async function claimSeat(c, no, hash) {
    await ensureAuth();
    if (!authUid) return false;
    const res = await fbReq(`sessions/${authUid}/${seg(c)}/${seg(no)}`, 'PUT', hash);
    return Boolean(res && res.ok);
  }

  async function readPinStatus(c, no) {
    const res = await fbReq(`pinStatus/${seg(c)}/${seg(no)}`, 'GET');
    if (!res || !res.ok) return null;
    try { return await res.json(); } catch { return null; }
  }

  const registered = {};

  async function secureSave(c, no, pin, rec) {
    const hash = await securePinHash(c, no, pin);
    const key = `${c}/${no}`;
    if (registered[key] !== hash) {
      // 처음 만드는 번호면 PIN 등록 (이미 있으면 규칙이 거부 → 무시)
      await fbReq(`pins/${seg(c)}/${seg(no)}`, 'PUT', hash);
      await claimSeat(c, no, hash);
      await fbReq(`pinStatus/${seg(c)}/${seg(no)}`, 'PUT', 'set');
      registered[key] = hash;
    }
    const res = await fbReq(`saves/${seg(c)}/${seg(no)}`, 'PUT', rec);
    if (res && res.status === 401) registered[key] = '';
    return Boolean(res && res.ok);
  }

  async function secureLoad(c, no, pin) {
    const hash = await securePinHash(c, no, pin);
    await claimSeat(c, no, hash);
    if (!authUid) return { status: 'auth_error', record: null };
    let res = await fbReq(`saves/${seg(c)}/${seg(no)}`, 'GET');
    if (!res) return { status: 'offline', record: null };
    if (res.ok) {
      const rec = await res.json().catch(() => null);
      registered[`${c}/${no}`] = hash;
      if (rec && rec.state) return { status: 'ok', record: rec };
      return { status: 'not_found', record: null };
    }
    const st = await readPinStatus(c, no);
    if (st === 'reset') {
      // 선생님이 PIN을 초기화한 번호 → 지금 입력한 PIN을 새 PIN으로 등록
      await fbReq(`pins/${seg(c)}/${seg(no)}`, 'PUT', hash);
      await fbReq(`pinStatus/${seg(c)}/${seg(no)}`, 'PUT', 'set');
      res = await fbReq(`saves/${seg(c)}/${seg(no)}`, 'GET');
      if (res && res.ok) {
        const rec = await res.json().catch(() => null);
        registered[`${c}/${no}`] = hash;
        if (rec && rec.state) return { status: 'ok', record: rec, pinWasReset: true };
        return { status: 'not_found', record: null };
      }
      return { status: 'wrong_pin', record: null };
    }
    if (st === 'set') return { status: 'wrong_pin', record: null };
    return { status: 'not_found', record: null };
  }

  async function saveStudentCloud(code, rawNo, pin, stateObj) {
    const c = (code || classCode || '2-3').trim();
    const no = normalizeStudentNo(rawNo);
    if (!no) return false;
    const url = resolveDbUrl();
    const cloud = url && url.startsWith('http');

    if (cloud && isSecure()) {
      return secureSave(c, no, pin, {
        classCode: c,
        studentNo: no,
        playerName: (stateObj && stateObj.playerName) || '연구원',
        updatedAt: Date.now(),
        state: stateObj
      });
    }

    const rec = {
      classCode: c,
      studentNo: no,
      pinHash: hashPin(pin),
      pinReset: false,
      playerName: (stateObj && stateObj.playerName) || '연구원',
      updatedAt: Date.now(),
      state: stateObj
    };
    if (!cloud) {
      // 로컬 테스트 모드에서만 기기에 학생별 사본 보관 (클라우드 모드에선 공용 태블릿에 남기지 않음)
      const map = readLocalSavesMap(c);
      map[no] = rec;
      writeLocalSavesMap(c, map);
      return true;
    }
    const res = await fbReq(`saves/${seg(c)}/${seg(no)}`, 'PUT', rec);
    return Boolean(res && res.ok);
  }

  async function loadStudentCloud(code, rawNo, pin) {
    const c = (code || classCode || '2-3').trim();
    const no = normalizeStudentNo(rawNo);
    if (!no) return { status: 'not_found', record: null };
    const url = resolveDbUrl();
    const cloud = url && url.startsWith('http');

    if (cloud && isSecure()) return secureLoad(c, no, pin);

    let rec = null;
    if (cloud) {
      const res = await fbReq(`saves/${seg(c)}/${seg(no)}`, 'GET');
      if (res && res.ok) rec = await res.json().catch(() => null);
    } else {
      rec = readLocalSavesMap(c)[no] || null;
    }
    if (!rec || !rec.state) return { status: 'not_found', record: null };

    if (rec.pinReset) {
      rec.pinHash = hashPin(pin);
      rec.pinReset = false;
      await saveStudentCloud(c, no, pin, rec.state);
      return { status: 'ok', record: rec, pinWasReset: true };
    }
    if (rec.pinHash && rec.pinHash !== hashPin(pin)) {
      return { status: 'wrong_pin', record: rec };
    }
    return { status: 'ok', record: rec };
  }

  // ----- 👩‍🏫 교사 인증: 콘솔에 넣어 둔 교사 코드와 같아야 성적부·PIN 초기화·설정 변경 가능 -----
  let teacherOk = false;
  async function teacherLogin(key) {
    const url = resolveDbUrl();
    if (!(url && url.startsWith('http')) || !isSecure()) { teacherOk = true; return true; }
    await ensureAuth();
    if (!authUid) return false;
    const res = await fbReq(`teachers/${authUid}`, 'PUT', String(key || ''));
    teacherOk = Boolean(res && res.ok);
    return teacherOk;
  }

  async function listClassSaves(code) {
    const c = (code || classCode || '2-3').trim();
    const url = resolveDbUrl();
    const cloud = url && url.startsWith('http');
    let merged = {};
    if (cloud) {
      const res = await fbReq(`saves/${seg(c)}`, 'GET');
      if (res && res.ok) merged = (await res.json().catch(() => null)) || {};
      if (isSecure()) {
        const st = await fbReq(`pinStatus/${seg(c)}`, 'GET');
        const stMap = (st && st.ok) ? ((await st.json().catch(() => null)) || {}) : {};
        for (const [no, r] of Object.entries(merged)) if (r) r.pinReset = stMap[no] === 'reset';
      }
    } else {
      merged = readLocalSavesMap(c);
    }
    return Object.values(merged)
      .filter(r => r && r.studentNo && r.state)
      .sort((a, b) => String(a.studentNo).localeCompare(String(b.studentNo), undefined, { numeric: true }));
  }

  async function teacherResetPin(code, rawNo) {
    const c = (code || classCode || '2-3').trim();
    const no = normalizeStudentNo(rawNo);
    if (!no) return false;
    const url = resolveDbUrl();
    const cloud = url && url.startsWith('http');
    if (cloud && isSecure()) {
      const a = await fbReq(`pins/${seg(c)}/${seg(no)}`, 'DELETE');
      const b = await fbReq(`pinStatus/${seg(c)}/${seg(no)}`, 'PUT', 'reset');
      return Boolean(a && a.ok && b && b.ok);
    }
    if (!cloud) {
      const map = readLocalSavesMap(c);
      if (map[no]) {
        map[no].pinReset = true;
        writeLocalSavesMap(c, map);
      }
      return true;
    }
    const res = await fbReq(`saves/${seg(c)}/${seg(no)}`, 'PATCH', { pinReset: true });
    return Boolean(res && res.ok);
  }

  return {
    init,
    getUid,
    getClassCode,
    getDbUrl,
    isCloud,
    getRoom,
    getOnlinePlayers,
    getZonePeers,
    isUnitUnlocked,
    pushPresence,
    leavePresence,
    announce,
    enterTradeBooth,
    leaveTradeBooth,
    selectTradePartner,
    getActiveTradeSlots,
    createLiveDuel,
    acceptLiveDuel,
    cancelLiveDuel,
    getOpenDuels,
    dealRaidDamage,
    teacherUpdateSettings,
    teacherStartRaid,
    teacherStopRaid,
    syncMyTent,
    likeTent,
    getClassTents,
    donateMuseumSpecimen,
    getMuseumDonations,
    teacherSetWeather,
    getEffectiveWeather,
    setClassMelody,
    normalizeStudentNo,
    saveStudentCloud,
    loadStudentCloud,
    listClassSaves,
    teacherResetPin,
    teacherLogin,
    isSecure,
    signOutAuth,
    onUpdate
  };
})();
