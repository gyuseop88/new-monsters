// Web Audio API 8비트 포켓몬풍 레트로 효과음 엔진 (외부 음원 파일 0개 · 무음 토글 지원)
window.SFX = (() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = 'square', vol = 0.08, delay = 0) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  function play(kind) {
    if (muted) return;
    if (kind === 'click') {
      tone(880, 0.05, 'square', 0.05);
    } else if (kind === 'correct') {
      tone(523.25, 0.08, 'square', 0.07, 0);
      tone(659.25, 0.08, 'square', 0.07, 0.07);
      tone(783.99, 0.14, 'square', 0.08, 0.14);
    } else if (kind === 'wrong') {
      tone(220, 0.12, 'sawtooth', 0.07, 0);
      tone(165, 0.2, 'sawtooth', 0.07, 0.11);
    } else if (kind === 'hit') {
      tone(190, 0.07, 'sawtooth', 0.09, 0);
      tone(110, 0.09, 'triangle', 0.09, 0.05);
    } else if (kind === 'fever') {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.09, 'square', 0.08, i * 0.06));
    } else if (kind === 'shiny') {
      [1046, 1318, 1568, 2093, 1568, 2093].forEach((f, i) => tone(f, 0.09, 'triangle', 0.09, i * 0.06));
    } else if (kind === 'catch' || kind === 'victory') {
      [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, i === 5 ? 0.28 : 0.09, 'square', 0.08, i * 0.09));
    } else if (kind === 'levelup') {
      [440, 554, 659, 880].forEach((f, i) => tone(f, 0.11, 'square', 0.08, i * 0.08));
    } else if (kind === 'chest' || kind === 'gacha') {
      [587, 740, 880, 1175].forEach((f, i) => tone(f, 0.12, 'triangle', 0.09, i * 0.08));
    } else if (kind === 'door') {
      tone(330, 0.06, 'triangle', 0.06, 0);
      tone(440, 0.08, 'triangle', 0.06, 0.06);
    } else if (kind === 'bike') {
      tone(1200, 0.06, 'triangle', 0.07, 0);
      tone(1500, 0.08, 'triangle', 0.07, 0.06);
    }
  }

  function toggleMute() {
    muted = !muted;
    const btn = document.getElementById('btn-sfx');
    if (btn) btn.textContent = muted ? '🔇 음소거' : '🔊 소리ON';
    return muted;
  }

  function isMuted() { return muted; }

  return { play, toggleMute, isMuted };
})();
