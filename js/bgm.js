// 0KB MP3! 포켓몬 GBC / 동물의 숲 감성 8비트 칩튠 BGM 신디사이저 + 우리 반 8음표 마을 멜로디 작곡기 (Ⅲ단원 파동·진동수 연계!)
window.BGM = (() => {
  let ctx = null;
  let muted = false;
  let timer = null;
  let currentTrack = null;
  let stepIdx = 0;
  let masterVol = 0.085;

  // Musical note frequencies (Hz)
  const N = {
    _: 0,
    C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94,
    C4: 261.63, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Ab4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
    C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00, B5: 987.77, C6: 1046.50
  };

  // 8 Distinct 8-bit Chiptune Themes (Lead + Bass)
  const TRACKS = {
    // 1. 중앙 광장 · 춘천역 (밝고 경쾌한 포켓몬 시작 마을)
    plaza: {
      tempoMs: 210, wave: 'square', bassWave: 'triangle',
      lead: ['C5','E5','G5','E5','A5','G5','E5','_','F5','A5','G5','E5','D5','E5','D5','_','C5','E5','G5','C6','B5','G5','A5','G5','F5','E5','D5','G5','C5','_','_','_'],
      bass: ['C3','_','G3','_','A3','_','E3','_','F3','_','C3','_','G3','_','G3','_','C3','_','E3','_','G3','_','E3','_','F3','_','G3','_','C3','_','G3','_']
    },
    // 2. 연금 시장 · 상점 · 용액 약방 (아기자기 통통 튀는 마켓)
    market: {
      tempoMs: 190, wave: 'square', bassWave: 'triangle',
      lead: ['F5','A5','C6','A5','G5','Bb4','D5','_','A5','G5','F5','D5','C5','E5','G5','_','F5','G5','A5','Bb4','A5','G5','F5','E5','D5','F5','E5','G5','F5','_','_','_'],
      bass: ['F3','_','C3','_','G3','_','C3','_','F3','_','D3','_','C3','_','C3','_','F3','_','C3','_','D3','_','A3','_','Bb4','_','C3','_','F3','_','C3','_']
    },
    // 3. 초록 들판 · 의암호 카누 · 캠핑장 · 내 텐트 (동물의 숲 힐링 오르골!)
    healing: {
      tempoMs: 280, wave: 'triangle', bassWave: 'sine',
      lead: ['G4','B4','D5','G5','Fs5','D5','B4','_','E5','G5','Fs5','D5','C5','E5','D5','_','G4','A4','B4','D5','E5','D5','B4','G4','A4','B4','A4','Fs4','G4','_','_','_'],
      bass: ['G3','_','D3','_','B3','_','G3','_','C3','_','G3','_','D3','_','D3','_','G3','_','D3','_','E3','_','B3','_','C3','_','D3','_','G3','_','_','_']
    },
    // 4. 지층 산맥 · 블록 섬 · 숨결 경기장 · 번개 댐 (모험심 넘치는 탐험 필드)
    adventure: {
      tempoMs: 175, wave: 'square', bassWave: 'triangle',
      lead: ['D5','Fs5','A5','Fs5','B5','A5','Fs5','D5','E5','G5','B5','A5','G5','Fs5','E5','_','D5','E5','Fs5','A5','G5','Fs5','E5','D5','E5','Fs5','G5','E5','D5','_','_','_'],
      bass: ['D3','D3','A3','_','G3','G3','D3','_','E3','_','A3','_','D3','_','A3','_','D3','_','Fs4','_','G3','_','D3','_','A3','_','A3','_','D3','_','A3','_']
    },
    // 5. 무지개 호수 · 별빛 고원 · 비밀 붕어섬 (몽환적이고 신비로운 밤하늘)
    mystic: {
      tempoMs: 260, wave: 'triangle', bassWave: 'sine',
      lead: ['A4','C5','E5','A5','G5','E5','C5','_','F5','E5','D5','C5','B4','D5','E5','_','A4','E5','A5','B5','C6','B5','A5','E5','F5','D5','E5','B4','A4','_','_','_'],
      bass: ['A3','_','E3','_','C3','_','G3','_','F3','_','C3','_','E3','_','E3','_','A3','_','E3','_','F3','_','C3','_','D3','_','E3','_','A3','_','_','_']
    },
    // 6. 현장 연구소 · 박물관 (차분하고 지적인 연구실)
    lab: {
      tempoMs: 230, wave: 'triangle', bassWave: 'triangle',
      lead: ['C5','D5','E5','G5','E5','D5','C5','_','D5','E5','F5','A5','G5','E5','D5','_','E5','G5','C6','G5','A5','F5','G5','E5','D5','F5','E5','D5','C5','_','_','_'],
      bass: ['C3','_','G3','_','C3','_','G3','_','F3','_','C3','_','G3','_','G3','_','C3','_','E3','_','F3','_','C3','_','G3','_','G3','_','C3','_','_','_']
    },
    // 7. 야생 배틀 · 결투장 (긴박한 8비트 포켓몬 배틀!)
    battle: {
      tempoMs: 135, wave: 'square', bassWave: 'sawtooth',
      lead: ['E5','E5','G5','E5','A5','G5','Fs5','E5','D5','D5','Fs5','D5','G5','Fs5','E5','D5','E5','G5','B5','A5','G5','Fs5','E5','G5','A5','G5','Fs5','D5','E5','_','B4','_'],
      bass: ['E3','E3','E3','G3','A3','A3','G3','Fs4','D3','D3','D3','Fs4','G3','G3','Fs4','D3','E3','E3','B3','B3','C3','C3','G3','G3','A3','A3','B3','B3','E3','_','E3','_']
    },
    // 8. 보스전 · 대룡산 단장 제로 · 5분 돌발 레이드 (웅장한 최종 보스!)
    boss: {
      tempoMs: 122, wave: 'sawtooth', bassWave: 'square',
      lead: ['A4','A4','C5','A4','Eb5','D5','C5','B4','A4','A4','E5','Eb5','D5','C5','B4','G4','A4','C5','E5','A5','G5','Fs5','E5','D5','E5','Eb5','D5','C5','B4','E5','A4','_'],
      bass: ['A3','A3','A3','A3','F3','F3','G3','G3','A3','A3','E3','E3','F3','F3','E3','E3','A3','A3','C3','C3','D3','D3','E3','E3','F3','F3','E3','E3','A3','E3','A3','_']
    }
  };

  function getCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      try { ctx.resume(); } catch {}
    }
    return ctx;
  }

  function playNote(freq, dur, wave, vol) {
    if (!freq || muted) return;
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playTrack(trackKey) {
    const key = TRACKS[trackKey] ? trackKey : 'plaza';
    if (currentTrack === key && timer) return;
    currentTrack = key;
    stepIdx = 0;
    if (timer) clearInterval(timer);
    const tr = TRACKS[key];
    timer = setInterval(() => {
      if (muted || !document.getElementById('game-screen')?.classList.contains('active')) return;
      const l = tr.lead[stepIdx % tr.lead.length];
      const b = tr.bass[stepIdx % tr.bass.length];
      const dur = (tr.tempoMs / 1000) * 0.92;
      if (l && l !== '_') playNote(N[l], dur, tr.wave, masterVol);
      if (b && b !== '_') playNote(N[b], dur * 1.2, tr.bassWave, masterVol * 0.65);
      stepIdx++;
    }, tr.tempoMs);
  }

  function pickTrackForZone(zoneId) {
    if (!zoneId) return 'plaza';
    if (zoneId === 'plaza' || zoneId === 'indoor_station') return 'plaza';
    if (zoneId === 'market' || zoneId === 'indoor_shop' || zoneId === 'indoor_pharmacy') return 'market';
    if (zoneId === 'unit5' || zoneId === 'indoor_my_tent' || zoneId.startsWith('indoor_shelter_')) return 'healing';
    if (zoneId === 'unit3' || zoneId === 'unit8' || zoneId === 'island_secret') return 'mystic';
    if (zoneId === 'daeryong') return 'boss';
    if (zoneId.startsWith('indoor_lab_') || zoneId === 'indoor_field_lab' || zoneId === 'indoor_core_lab' || zoneId === 'indoor_museum') return 'lab';
    if (zoneId === 'indoor_arena') return 'battle';
    return 'adventure';
  }

  function syncZone(zoneId) {
    playTrack(pickTrackForZone(zoneId));
  }

  function toggleMute() {
    muted = !muted;
    const btn = document.getElementById('btn-bgm');
    if (btn) btn.textContent = muted ? '🔇 BGM OFF' : '🎵 BGM ON';
    if (!muted && currentTrack) {
      getCtx();
      const t = currentTrack;
      currentTrack = null;
      playTrack(t);
    }
    if (window.App) App.toast(muted ? '🔇 배경음악을 껐습니다.' : '🎵 8비트 배경음악이 켜졌습니다!');
  }

  // ===== CLASSROOM 8-NOTE TOWN MELODY COMPOSER (Ⅲ단원 파동·진동수 연계!) =====
  const SCALE = [
    { key: '_',  label: '쉼표', hz: 0 },
    { key: 'C4', label: '도',   hz: 262 },
    { key: 'D4', label: '레',   hz: 294 },
    { key: 'E4', label: '미',   hz: 330 },
    { key: 'F4', label: '파',   hz: 349 },
    { key: 'G4', label: '솔',   hz: 392 },
    { key: 'A4', label: '라',   hz: 440 },
    { key: 'B4', label: '시',   hz: 494 },
    { key: 'C5', label: '높은도', hz: 523 },
    { key: 'D5', label: '높은레', hz: 587 },
    { key: 'E5', label: '높은미', hz: 659 }
  ];

  let draftMelody = ['C5', 'E5', 'G4', 'A4', 'C5', 'D5', 'E5', '_'];

  function playMelody(notes) {
    const arr = notes || draftMelody;
    const wasMuted = muted;
    muted = false;
    arr.forEach((k, i) => {
      setTimeout(() => {
        if (k && k !== '_' && N[k]) playNote(N[k], 0.24, 'square', 0.13);
      }, i * 240);
    });
    setTimeout(() => { muted = wasMuted; }, arr.length * 250 + 100);
  }

  function openMelodyComposer() {
    if (window.Realtime && Realtime.getRoom().melody && Array.isArray(Realtime.getRoom().melody.notes)) {
      draftMelody = [...Realtime.getRoom().melody.notes];
    }
    const author = (window.Realtime && Realtime.getRoom().melody && Realtime.getRoom().melody.by) || '기본 춘천 멜로디';
    const html = `
      <div class="info-strip" style="margin-top:0;margin-bottom:12px;">
        <b>🎹 우리 반 8비트 마을 멜로디 작곡기 (Ⅲ단원 파동·진동수 연계!)</b><br/>
        진동수(Hz)가 높을수록 높은 음이 납니다! 8개 음표를 골라 우리 반 대표 멜로디로 저장해 보세요. (현재 작곡자: <b>${author}</b>)
      </div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px;">
        ${draftMelody.map((cur, idx) => {
          const info = SCALE.find(s => s.key === cur) || SCALE[0];
          return `<div style="background:#f8fafc;border:2px solid #cbd5e1;border-radius:10px;padding:8px;text-align:center;">
            <div style="font-size:11px;font-weight:800;color:#64748b;">음표 ${idx + 1}</div>
            <select style="width:100%;padding:6px;margin-top:4px;border-radius:6px;font-weight:700;" onchange="BGM.setDraftNote(${idx}, this.value)">
              ${SCALE.map(s => `<option value="${s.key}" ${s.key===cur?'selected':''}>${s.label} (${s.hz ? s.hz+'Hz' : '-'})</option>`).join('')}
            </select>
            <div style="font-size:11px;color:#2563eb;margin-top:4px;font-weight:700;">${info.hz ? info.hz + ' Hz' : '쉼표'}</div>
          </div>`;
        }).join('')}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
        <button class="btn primary" onclick="BGM.playMelody()">▶️ 미리 듣기</button>
        <button class="btn success" onclick="BGM.saveClassMelody()">🎵 우리 반 마을 멜로디로 등록!</button>
      </div>
    `;
    App.openInfoModal('🎹 우리 반 8비트 마을 멜로디 작곡기', html);
  }

  function setDraftNote(idx, key) {
    draftMelody[idx] = key;
    const f = N[key];
    if (f) {
      const wasMuted = muted;
      muted = false;
      playNote(f, 0.2, 'square', 0.12);
      muted = wasMuted;
    }
  }

  function saveClassMelody() {
    playMelody(draftMelody);
    if (window.Realtime && Realtime.setClassMelody) {
      Realtime.setClassMelody(draftMelody, App.getPlayerName());
    }
    if (window.Extras) Extras.unlockTitle('🎵 춘천 8비트 작곡가');
    App.toast('🎵 우리 반 마을 멜로디가 등록되었습니다!');
    openMelodyComposer();
  }

  return {
    playTrack,
    syncZone,
    toggleMute,
    playMelody,
    openMelodyComposer,
    setDraftNote,
    saveClassMelody,
    isMuted: () => muted
  };
})();
