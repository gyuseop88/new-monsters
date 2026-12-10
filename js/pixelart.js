// 16x16 포켓몬(GBC/GBA) 감성 실외·실내 도트 타일셋 & 4방향 도트 캐릭터 렌더러
window.PixelArt = (() => {
  const tileCache = {};
  const charCache = {};
  const monPixelCache = {};

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return { c, g };
  }

  function drawGrid(g, rows, palette, ox = 0, oy = 0) {
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = palette[ch];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  // ===== 16x16 PIXEL TILES (OUTDOOR + INDOOR) =====
  function getTile(name, frame = 0) {
    const key = `${name}_${frame}`;
    if (tileCache[key]) return tileCache[key];
    const { c, g } = makeCanvas(16, 16);

    if (name === 'grass') {
      g.fillStyle = '#88d068';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#70b850';
      [[2,3],[3,4],[11,2],[12,3],[6,10],[7,11],[13,12],[14,13]].forEach(([x,y]) => g.fillRect(x, y, 1, 1));
      g.fillStyle = '#a0e078';
      g.fillRect(2, 2, 1, 1); g.fillRect(11, 1, 1, 1); g.fillRect(6, 9, 1, 1);
    } else if (name === 'grass_flower') {
      g.drawImage(getTile('grass'), 0, 0);
      const shift = frame % 2;
      const fx = 4 + shift, fy = 4;
      g.fillStyle = '#ffffff';
      g.fillRect(fx, fy-1, 2, 1); g.fillRect(fx, fy+2, 2, 1);
      g.fillRect(fx-1, fy, 1, 2); g.fillRect(fx+2, fy, 1, 2);
      g.fillStyle = '#f8c828';
      g.fillRect(fx, fy, 2, 2);
      const fx2 = 11 - shift, fy2 = 10;
      g.fillStyle = '#ff98b8';
      g.fillRect(fx2, fy2-1, 2, 1); g.fillRect(fx2, fy2+2, 2, 1);
      g.fillRect(fx2-1, fy2, 1, 2); g.fillRect(fx2+2, fy2, 1, 2);
      g.fillStyle = '#fff060';
      g.fillRect(fx2, fy2, 2, 2);
    } else if (name === 'path_plaza') {
      g.fillStyle = '#e8f0e8';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#b8c8b8';
      g.fillRect(2, 3, 2, 1); g.fillRect(10, 2, 2, 1);
      g.fillRect(6, 9, 2, 1); g.fillRect(13, 12, 2, 1);
      g.fillRect(1, 13, 2, 1);
      g.fillStyle = '#d0dcd0';
      g.fillRect(0, 7, 16, 1); g.fillRect(0, 15, 16, 1);
      g.fillRect(7, 0, 1, 7); g.fillRect(15, 8, 1, 7);
    } else if (name === 'path_market') {
      g.fillStyle = '#e8d0a0';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#c8a870';
      g.fillRect(0, 7, 16, 1); g.fillRect(0, 15, 16, 1);
      g.fillRect(7, 0, 1, 7); g.fillRect(15, 0, 1, 7);
      g.fillRect(3, 8, 1, 7); g.fillRect(11, 8, 1, 7);
      g.fillStyle = '#f8e4b8';
      g.fillRect(1, 1, 5, 1); g.fillRect(9, 1, 5, 1);
      g.fillRect(5, 9, 5, 1);
    } else if (name === 'market_ground') {
      g.fillStyle = '#d8bc88';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#c4a46c';
      g.fillRect(3, 4, 2, 1); g.fillRect(11, 10, 2, 1); g.fillRect(6, 14, 2, 1);
      g.fillStyle = '#e8d098';
      g.fillRect(2, 3, 1, 1); g.fillRect(10, 9, 1, 1);
    } else if (name === 'rock_ground') {
      g.fillStyle = '#a89f91';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#877d70';
      g.fillRect(2, 3, 4, 2); g.fillRect(10, 9, 4, 2); g.fillRect(5, 13, 3, 2);
      g.fillStyle = '#c4bcb0';
      g.fillRect(2, 2, 3, 1); g.fillRect(10, 8, 3, 1);
    } else if (name === 'block_ground') {
      g.fillStyle = '#dbeafe';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#93c5fd';
      g.fillRect(0, 0, 8, 8); g.fillRect(8, 8, 8, 8);
      g.fillStyle = '#bfdbfe';
      g.fillRect(2, 2, 4, 4); g.fillRect(10, 10, 4, 4);
    } else if (name === 'track_ground') {
      g.fillStyle = '#c97a63';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#f8fafc';
      g.fillRect(0, 14, 16, 1);
      g.fillStyle = '#b4624c';
      g.fillRect(3, 4, 2, 1); g.fillRect(11, 8, 2, 1);
    } else if (name === 'dam_ground') {
      g.fillStyle = '#94a3b8';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#64748b';
      g.fillRect(0, 7, 16, 1); g.fillRect(7, 0, 1, 16);
      g.fillStyle = '#cbd5e1';
      g.fillRect(1, 1, 5, 1); g.fillRect(9, 9, 5, 1);
    } else if (name === 'star_ground') {
      g.fillStyle = '#1e1b4b';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#312e81';
      g.fillRect(0, 0, 8, 8); g.fillRect(8, 8, 8, 8);
      g.fillStyle = frame % 2 ? '#fde047' : '#a5b4fc';
      g.fillRect(3, 4, 1, 1); g.fillRect(12, 11, 1, 1);
    } else if (name === 'bike_path') {
      // 의암호 자전거길 (붉은빛 아스팔트 + 흰 점선)
      g.fillStyle = '#c26b4a';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#a45335';
      g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16);
      g.fillStyle = '#fef3c7';
      g.fillRect(7, 2, 2, 4);
      g.fillRect(7, 10, 2, 4);
    } else if (name === 'rail_v') {
      // 경춘선 철로 (세로)
      g.fillStyle = '#b4a898';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#78563a';
      for (let y = 1; y < 16; y += 4) g.fillRect(1, y, 14, 2);
      g.fillStyle = '#475569';
      g.fillRect(3, 0, 2, 16); g.fillRect(11, 0, 2, 16);
      g.fillStyle = '#cbd5e1';
      g.fillRect(3, 0, 1, 16); g.fillRect(11, 0, 1, 16);
    } else if (name === 'boardwalk') {
      g.fillStyle = '#c08850';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#885828';
      for (let y = 0; y < 16; y += 4) g.fillRect(0, y, 16, 1);
      g.fillStyle = '#d8a868';
      for (let y = 1; y < 16; y += 4) g.fillRect(1, y, 14, 1);
    } else if (name === 'water') {
      g.fillStyle = '#3898e8';
      g.fillRect(0, 0, 16, 16);
      const off = (frame % 4) * 2;
      g.fillStyle = '#70c8ff';
      g.fillRect((2 + off) % 14, 3, 5, 1);
      g.fillRect((9 + off) % 14, 10, 5, 1);
      g.fillStyle = '#d8f4ff';
      g.fillRect((3 + off) % 14, 3, 2, 1);
      g.fillRect((10 + off) % 14, 10, 2, 1);
      g.fillStyle = '#2070c0';
      g.fillRect((1 + off) % 14, 4, 5, 1);
      g.fillRect((8 + off) % 14, 11, 5, 1);
    } else if (name === 'tall_grass') {
      g.fillStyle = '#409838';
      g.fillRect(0, 0, 16, 16);
      const rows = [
        '................',
        '.d.d...d.d..d.d.',
        '.lgl.d.lgl..lgl.',
        '.gGg.l.gGg..gGg.',
        'dGGGdGdGGGd.GGG.',
        '.dGd.d.dGd..dGd.',
        '................',
        '..d.d...d.d..d..',
        '..lgl.d.lgl..lg.',
        '..gGg.l.gGg..gG.',
        '.dGGGdGdGGGd.GG.',
        '..dGd.d.dGd..dG.',
        '................',
        '.d.d..d.d..d.d..',
        '.lgl..lgl..lgl..',
        '.dGd..dGd..dGd..'
      ];
      drawGrid(g, rows, { d: '#184818', g: '#287028', G: '#58b848', l: '#90e870' });
      if (frame % 2) {
        g.fillStyle = '#a8f880';
        g.fillRect(2, 2, 1, 1); g.fillRect(9, 8, 1, 1);
      }
    } else if (name === 'tree') {
      g.fillStyle = '#88d068';
      g.fillRect(0, 0, 16, 16);
      const rows = [
        '.....kkkkkk.....',
        '...kkllllllkk...',
        '..kllGGGGGGllk..',
        '.klGGllllllGGlk.',
        '.kGGllGGGGllGGk.',
        'kGGllGGGGGGllGGk',
        'kGddGGGGGGGGddGk',
        'kdddGGGGGGGGdddk',
        '.kddGGGGGGGGddk.',
        'kGGddddddddddGGk',
        'kdddGGGGGGGGdddk',
        '.kddddddddddddk.',
        '..kkkddttddkkk..',
        '.....kttttk.....',
        '....kttddttk....',
        '....kkkkkkkk....'
      ];
      drawGrid(g, rows, { k: '#183018', d: '#205828', G: '#388830', l: '#70c850', t: '#885830' });
    } else if (name === 'sign') {
      const rows = [
        '................',
        '..kkkkkkkkkkkk..',
        '.kwwwwwwwwwwwwk.',
        '.kwbbbbbbbbbbwk.',
        '.kwbggggggggbwk.',
        '.kwbbbbbbbbbbwk.',
        '.kwbggggggggbwk.',
        '.kwbbbbbbbbbbwk.',
        '.kwwwwwwwwwwwwk.',
        '..kkkkkkkkkkkk..',
        '......kddk......',
        '......kddk......',
        '......kddk......',
        '.....kddddk.....',
        '.....kkkkkk.....',
        '................'
      ];
      drawGrid(g, rows, { k: '#202020', w: '#f0f0e8', b: '#c8c8b8', g: '#505860', d: '#886038' });
    } else if (name === 'cauldron') {
      const bubble = frame % 2;
      const rows = [
        bubble ? '......c..c......' : '.....c....c.....',
        bubble ? '....c...c.......' : '.......c........',
        '....kkkkkkkk....',
        '...kggggggggk...',
        '..kgGGGGGGGGgk..',
        '..kkkkkkkkkkkk..',
        '..kddddddddddk..',
        '.kddbbbbbbbbddk.',
        '.kddbbbbbbbbddk.',
        '.kddddbbbbddddk.',
        '..kddddddddddk..',
        '...kkkkkkkkkk...',
        '...krr....rrk...',
        '..koorroorrook..',
        '...kkkkkkkkkk...',
        '................'
      ];
      drawGrid(g, rows, {
        k: '#181820', d: '#384050', b: '#586478', g: '#10b981', G: '#6ee7b7',
        c: '#a7f3d0', r: '#dc2626', o: '#f59e0b'
      });
    } else if (name === 'lamp') {
      const glow = frame % 2;
      const rows = [
        '.....kkkkkk.....',
        '....kYYYYYYk....',
        '....kYwwwwYk....',
        '....kYYYYYYk....',
        '.....kkkkkk.....',
        '......kddk......',
        '......kddk......',
        '......kddk......',
        '......kddk......',
        '......kddk......',
        '......kddk......',
        '......kddk......',
        '.....kddddk.....',
        '....kddddddk....',
        '....kkkkkkkk....',
        '................'
      ];
      drawGrid(g, rows, { k: '#1e293b', d: '#475569', Y: glow ? '#fde047' : '#f59e0b', w: '#fffbeb' });
    } else if (name === 'bench') {
      const rows = [
        '................',
        '................',
        '.kkkkkkkkkkkkkk.',
        '.kllllllllllllk.',
        '.kbbbbbbbbbbbbk.',
        '.kkkkkkkkkkkkkk.',
        '.kllllllllllllk.',
        '.kbbbbbbbbbbbbk.',
        '.kddddddddddddk.',
        '.kkkkkkkkkkkkkk.',
        '..kk........kk..',
        '..kk........kk..',
        '..kk........kk..',
        '................',
        '................',
        '................'
      ];
      drawGrid(g, rows, { k: '#291a0e', l: '#d99b52', b: '#a86b32', d: '#784418' });

    // ===== INDOOR TILES (Reference #1 Pokémon GBC/GBA Room Aesthetic!) =====
    } else if (name === 'wood_floor') {
      // Exact horizontal striped wooden floor from Reference #1!
      g.fillStyle = '#e0c878';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#b89448';
      for (let y = 0; y < 16; y += 4) g.fillRect(0, y, 16, 1);
      g.fillStyle = '#caa85c';
      for (let y = 2; y < 16; y += 4) g.fillRect(0, y, 16, 1);
      g.fillStyle = '#9c7834';
      g.fillRect(0, 3, 1, 1); g.fillRect(8, 11, 1, 1);
    } else if (name === 'lab_floor') {
      g.fillStyle = '#e2e8f0';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#cbd5e1';
      g.fillRect(0, 0, 8, 8); g.fillRect(8, 8, 8, 8);
      g.fillStyle = '#94a3b8';
      g.fillRect(0, 15, 16, 1); g.fillRect(15, 0, 1, 16);
    } else if (name === 'shop_floor') {
      g.fillStyle = '#fef3c7';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#fde68a';
      g.fillRect(0, 0, 8, 8); g.fillRect(8, 8, 8, 8);
      g.fillStyle = '#d97706';
      g.fillRect(0, 15, 16, 1);
    } else if (name === 'arena_floor') {
      g.fillStyle = '#1e293b';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#334155';
      g.fillRect(1, 1, 14, 14);
      g.fillStyle = '#475569';
      g.fillRect(2, 2, 12, 12);
    } else if (name === 'trade_floor') {
      g.fillStyle = '#ecfeff';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#cffafe';
      g.fillRect(0, 0, 8, 8); g.fillRect(8, 8, 8, 8);
      g.fillStyle = '#06b6d4';
      g.fillRect(0, 15, 16, 1);
    } else if (name === 'indoor_wall') {
      // Wood-paneled indoor top wall (like Reference #1!)
      g.fillStyle = '#967838';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#705824';
      g.fillRect(0, 0, 16, 2);
      g.fillRect(0, 14, 16, 2);
      g.fillRect(7, 2, 2, 12); g.fillRect(15, 2, 1, 12);
      g.fillStyle = '#b49450';
      g.fillRect(2, 4, 3, 8); g.fillRect(10, 4, 3, 8);
    } else if (name === 'lab_wall') {
      g.fillStyle = '#64748b';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#94a3b8';
      g.fillRect(1, 2, 14, 10);
      g.fillStyle = '#334155';
      g.fillRect(0, 0, 16, 2); g.fillRect(0, 13, 16, 3);
      g.fillStyle = '#38bdf8';
      g.fillRect(2, 11, 12, 1);
    } else if (name === 'doormat') {
      g.fillStyle = '#dc2626';
      g.fillRect(0, 2, 16, 12);
      g.fillStyle = '#facc15';
      g.fillRect(2, 4, 12, 8);
      g.fillStyle = '#b91c1c';
      g.fillRect(4, 6, 8, 4);
      g.fillStyle = '#ffffff';
      g.fillRect(7, 7, 2, 2);
    } else if (name === 'pc_desk') {
      // Classic Pokémon Retro PC + Desk (Reference #1!)
      const glow = frame % 2;
      const rows = [
        '..kkkkkkkkkkkk..',
        '.kggggggggggggk.',
        '.kgkbbbbbbbbkgk.',
        '.kgkbBBBBBBbkgk.',
        '.kgkbBwwwBBbkgk.',
        '.kgkbBBBBBBbkgk.',
        '.kgkbbbbbbbbkgk.',
        '.kggggggggggggk.',
        '..kkkggggggkkk..',
        '.kddddddddddddk.',
        '.kdwwwwwwwwwddk.',
        '.kdgggggggggddk.',
        '.kddddddddddddk.',
        '..kk........kk..',
        '..kk........kk..',
        '................'
      ];
      drawGrid(g, rows, {
        k: '#182028', g: '#94a3b8', d: '#64748b', w: '#f8fafc',
        b: '#1e3a8a', B: glow ? '#38bdf8' : '#2563eb'
      });
    } else if (name === 'heal_machine') {
      // Glowing Blue Core / Recovery Machine (Reference #1!)
      const blink = frame % 2;
      const rows = [
        '.kkkkkkkkkkkkkk.',
        '.kbbbbbbbbbbbbk.',
        '.kbbBBBBBBBBbbk.',
        '.kbBccccccccBbk.',
        '.kbBcYYccYYcBbk.',
        '.kbBccccccccBbk.',
        '.kbbBBBBBBBBbbk.',
        '.kkkkkkkkkkkkkk.',
        '.kggggggggggggk.',
        '.kgddggggggddgk.',
        '.kgddggggggddgk.',
        '.kggggggggggggk.',
        '.kddddddddddddk.',
        '.kddddddddddddk.',
        '..kkkkkkkkkkkk..',
        '................'
      ];
      drawGrid(g, rows, {
        k: '#182028', b: '#1e3a8a', B: '#3b82f6', c: '#93c5fd',
        Y: blink ? '#fde047' : '#ef4444', g: '#cbd5e1', d: '#475569'
      });
    } else if (name === 'bookshelf') {
      const rows = [
        '.kkkkkkkkkkkkkk.',
        '.kwwwwwwwwwwwwk.',
        '.kwrrbbggyybbwk.',
        '.kwrrbbggyybbwk.',
        '.kddddddddddddk.',
        '.kwggrryybbggwk.',
        '.kwggrryybbggwk.',
        '.kddddddddddddk.',
        '.kwbbyyggrrbbwk.',
        '.kwbbyyggrrbbwk.',
        '.kddddddddddddk.',
        '.kggggggggggggk.',
        '.kggddggggddggk.',
        '.kggggggggggggk.',
        '.kkkkkkkkkkkkkk.',
        '................'
      ];
      drawGrid(g, rows, {
        k: '#182028', w: '#e2e8f0', d: '#475569', g: '#94a3b8',
        r: '#ef4444', b: '#3b82f6', y: '#eab308'
      });
    } else if (name === 'lab_bench') {
      // Scale + Graduated Cylinder + Gold Coins Lab Table!
      const rows = [
        '................',
        '..kk..kkk..kkk..',
        '.kcckkgggkkyyyk.',
        '.kcckkgGgkkyYyk.',
        '..kk..kkk..kkk..',
        'kkkkkkkkkkkkkkkk',
        'kwwwwwwwwwwwwwwk',
        'kggggggggggggggk',
        'kddddddddddddddk',
        'kggggggggggggggk',
        'kggggggggggggggk',
        'kddddddddddddddk',
        '.kk..........kk.',
        '.kk..........kk.',
        '.kk..........kk.',
        '................'
      ];
      drawGrid(g, rows, {
        k: '#182028', c: '#38bdf8', g: '#cbd5e1', G: '#4ade80',
        y: '#d97706', Y: '#fde047', w: '#f8fafc', d: '#64748b'
      });
    } else if (name === 'table_wood') {
      const rows = [
        '................',
        '................',
        'kkkkkkkkkkkkkkkk',
        'kllllllllllllllk',
        'kbbbbbbbbbbbbbbk',
        'kbbbbbbbbbbbbbbk',
        'kbbbbbbbbbbbbbbk',
        'kddddddddddddddk',
        'kkkkkkkkkkkkkkkk',
        '.kk..........kk.',
        '.kk..........kk.',
        '.kk..........kk.',
        '.kk..........kk.',
        '................',
        '................',
        '................'
      ];
      drawGrid(g, rows, { k: '#291a0e', l: '#e2b868', b: '#b88940', d: '#805a22' });
    } else if (name === 'counter') {
      const rows = [
        'kkkkkkkkkkkkkkkk',
        'kllllllllllllllk',
        'kbbbbbbbbbbbbbbk',
        'kbbbbbbbbbbbbbbk',
        'kkkkkkkkkkkkkkkk',
        'kddddddddddddddk',
        'kddggggggggggddk',
        'kddggggggggggddk',
        'kddggggggggggddk',
        'kddddddddddddddk',
        'kddddddddddddddk',
        'kkkkkkkkkkkkkkkk',
        '................',
        '................',
        '................',
        '................'
      ];
      drawGrid(g, rows, { k: '#3b1e08', l: '#fcd34d', b: '#d97706', d: '#92400e', g: '#b45309' });
    } else if (name === 'blackboard') {
      const rows = [
        'kkkkkkkkkkkkkkkk',
        'kddddddddddddddk',
        'kdGGGGGGGGGGGGdk',
        'kdGwwGGGGGGyGGdk',
        'kdGwGGGGGGyGGGdk',
        'kdGwwGGGGyGGGGdk',
        'kdGGGGGGyGGGGGdk',
        'kdGwwwwwwwwwGGdk',
        'kdGGGGGGGGGGGGdk',
        'kddddddddddddddk',
        'kkkkkkkkkkkkkkkk',
        '................',
        '................',
        '................',
        '................',
        '................'
      ];
      drawGrid(g, rows, { k: '#291a0e', d: '#92400e', G: '#14532d', w: '#f8fafc', y: '#fde047' });
    } else if (name === 'chest_closed') {
      const sh = frame % 2;
      const rows = [
        sh ? '......y.........' : '..........y.....',
        '................',
        '..kkkkkkkkkkkk..',
        '.kYYYYYYYYYYYYk.',
        '.kYbbbbbbbbbbYk.',
        '.kYbbbbbbbbbbYk.',
        '.kkkkkkkkkkkkkk.',
        '.kYbbbYYYYbbbYk.',
        '.kYbbbYkkYbbbYk.',
        '.kYdddYYYYdddYk.',
        '.kYddddddddddYk.',
        '.kYYYYYYYYYYYYk.',
        '..kkkkkkkkkkkk..',
        '................',
        '................',
        '................'
      ];
      drawGrid(g, rows, { k: '#291a0e', Y: '#facc15', y: '#fef08a', b: '#b45309', d: '#78350f' });
    } else if (name === 'chest_open') {
      const rows = [
        '................',
        '..kkkkkkkkkkkk..',
        '.kddddddddddddk.',
        '.kdggggggggggdk.',
        '.kkkkkkkkkkkkkk.',
        '.kYbbbbbbbbbbYk.',
        '.kYbbbbbbbbbbYk.',
        '.kYddddddddddYk.',
        '.kYddddddddddYk.',
        '.kYYYYYYYYYYYYk.',
        '..kkkkkkkkkkkk..',
        '................',
        '................',
        '................',
        '................',
        '................'
      ];
      drawGrid(g, rows, { k: '#291a0e', Y: '#ca8a04', b: '#92400e', d: '#57534e', g: '#334155' });
    } else if (name === 'gacha_machine') {
      const gl = frame % 2;
      const rows = [
        '...kkkkkkkkkk...',
        '..krrrrrrrrrrk..',
        '.krwwwwwwwwwwrk.',
        '.krwccrrggyywrk.',
        '.krwccrrggyywrk.',
        '.krwyyccrrggwrk.',
        '.krwwwwwwwwwwrk.',
        '.kkkkkkkkkkkkkk.',
        '.krrrrrrrrrrrrk.',
        '.krrrYYYYYYrrrk.',
        '.krrrkggggkrrrk.',
        '.krrrkggggkrrrk.',
        '.krrrrrrrrrrrrk.',
        '..kddddddddddk..',
        '..kkkkkkkkkkkk..',
        '................'
      ];
      drawGrid(g, rows, {
        k: '#182028', r: '#ef4444', d: '#991b1b', w: '#f8fafc',
        c: '#38bdf8', g: '#4ade80', y: gl ? '#fde047' : '#f59e0b', Y: '#facc15'
      });
    // ===== ANIMAL CROSSING LIFE TILES (Orchard, Tents, Campfire, Fishing, Bugs, Fossils, Museum!) =====
    } else if (name === 'soil_plot') {
      g.fillStyle = '#78350f'; g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#92400e'; g.fillRect(1, 1, 14, 14);
      g.fillStyle = '#451a03';
      g.fillRect(2, 4, 12, 1); g.fillRect(2, 8, 12, 1); g.fillRect(2, 12, 12, 1);
    } else if (name === 'tree_sprout') {
      g.fillStyle = '#92400e'; g.fillRect(1, 1, 14, 14);
      g.fillStyle = '#15803d'; g.fillRect(7, 8, 2, 5);
      g.fillStyle = '#4ade80'; g.fillRect(4, 6, 3, 3); g.fillRect(9, 6, 3, 3);
      g.fillStyle = '#bbf7d0'; g.fillRect(5, 6, 1, 1); g.fillRect(10, 6, 1, 1);
    } else if (name === 'tree_sapling') {
      g.fillStyle = '#92400e'; g.fillRect(1, 10, 14, 5);
      g.fillStyle = '#78350f'; g.fillRect(6, 9, 4, 5);
      g.fillStyle = '#166534'; g.fillRect(3, 3, 10, 7);
      g.fillStyle = '#22c55e'; g.fillRect(4, 2, 8, 6);
      g.fillStyle = '#86efac'; g.fillRect(5, 3, 3, 2);
    } else if (name.startsWith('tree_fruit_')) {
      const fCol = name.endsWith('apple') ? '#ef4444' : name.endsWith('lemon') ? '#fde047' : name.endsWith('berry') ? '#6366f1' : '#f59e0b';
      const fHi  = name.endsWith('gold') ? '#fef08a' : '#ffffff';
      g.fillStyle = '#78350f'; g.fillRect(6, 10, 4, 6);
      g.fillStyle = '#14532d'; g.fillRect(1, 2, 14, 10);
      g.fillStyle = '#16a34a'; g.fillRect(2, 1, 12, 9);
      g.fillStyle = '#4ade80'; g.fillRect(4, 2, 8, 4);
      // 3 plump fruits!
      [[3, 4], [10, 4], [6, 7]].forEach(([fx, fy]) => {
        g.fillStyle = '#182028'; g.fillRect(fx - 1, fy - 1, 4, 4);
        g.fillStyle = fCol; g.fillRect(fx, fy, 2, 2);
        g.fillStyle = fHi; g.fillRect(fx, fy, 1, 1);
      });
    } else if (name === 'campfire') {
      const fl = frame % 2;
      g.fillStyle = '#57534e'; g.fillRect(2, 10, 12, 4);
      g.fillStyle = '#78350f'; g.fillRect(3, 11, 10, 3);
      g.fillStyle = '#ea580c'; g.fillRect(4, 5 + fl, 8, 7 - fl);
      g.fillStyle = '#facc15'; g.fillRect(5, 6, 6, 5);
      g.fillStyle = '#fef9c3'; g.fillRect(7, 7 - fl, 2, 3);
    } else if (name === 'fossil_crack') {
      // Classic Animal Crossing star-shaped dig spot!
      const p = frame % 2;
      g.fillStyle = '#451a03';
      g.fillRect(7, 3, 2, 10); g.fillRect(3, 7, 10, 2);
      g.fillRect(4, 4, 2, 2); g.fillRect(10, 4, 2, 2);
      g.fillRect(4, 10, 2, 2); g.fillRect(10, 10, 2, 2);
      g.fillStyle = p ? '#fde047' : '#f59e0b';
      g.fillRect(7, 7, 2, 2);
    } else if (name === 'bug_spot') {
      const flap = frame % 2;
      g.fillStyle = '#182028';
      g.fillRect(7, 5 + flap, 2, 6);
      g.fillStyle = flap ? '#38bdf8' : '#a855f7';
      g.fillRect(3, 4 + flap, 4, 5);
      g.fillRect(9, 4 + flap, 4, 5);
      g.fillStyle = '#fef08a';
      g.fillRect(4, 5 + flap, 2, 2);
      g.fillRect(10, 5 + flap, 2, 2);
    } else if (name === 'fishing_pier') {
      g.fillStyle = '#78350f'; g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#b45309';
      for (let y = 1; y < 16; y += 4) g.fillRect(0, y, 16, 3);
      g.fillStyle = '#facc15'; g.fillRect(12, 2, 3, 3);
    } else if (name === 'melody_board') {
      g.fillStyle = '#1e293b'; g.fillRect(1, 1, 14, 12);
      g.fillStyle = '#fef3c7'; g.fillRect(2, 2, 12, 10);
      g.fillStyle = '#3b82f6'; g.fillRect(4, 4, 2, 6); g.fillRect(4, 4, 5, 2); g.fillRect(9, 5, 2, 5);
      g.fillStyle = '#78350f'; g.fillRect(7, 13, 2, 3);
    } else if (name === 'aquarium') {
      const f = frame % 2;
      g.fillStyle = '#1e293b'; g.fillRect(1, 1, 14, 14);
      g.fillStyle = '#0284c7'; g.fillRect(2, 2, 12, 9);
      g.fillStyle = '#38bdf8'; g.fillRect(3, 3, 10, 3);
      g.fillStyle = '#fb923c'; g.fillRect(4 + f * 3, 6, 3, 2);
      g.fillStyle = '#78350f'; g.fillRect(2, 11, 12, 3);
    } else if (name === 'trophy_case') {
      g.fillStyle = '#1e293b'; g.fillRect(2, 1, 12, 14);
      g.fillStyle = '#e2e8f0'; g.fillRect(3, 2, 10, 8);
      g.fillStyle = '#facc15'; g.fillRect(6, 3, 4, 4); g.fillRect(7, 7, 2, 2);
      g.fillStyle = '#78350f'; g.fillRect(3, 10, 10, 4);
    } else if (name === 'bed_camp') {
      g.fillStyle = '#1e293b'; g.fillRect(1, 1, 14, 14);
      g.fillStyle = '#f8fafc'; g.fillRect(2, 2, 12, 4);
      g.fillStyle = '#ef4444'; g.fillRect(2, 6, 12, 8);
      g.fillStyle = '#fca5a5'; g.fillRect(3, 7, 10, 2);
    } else if (name.startsWith('tent_')) {
      const pal = {
        tent_red:    ['#dc2626', '#fca5a5', '#7f1d1d'],
        tent_blue:   ['#2563eb', '#93c5fd', '#1e3a8a'],
        tent_green:  ['#16a34a', '#86efac', '#14532d'],
        tent_yellow: ['#eab308', '#fef08a', '#854d0e'],
        tent_purple: ['#9333ea', '#d8b4fe', '#581c87']
      }[name] || ['#2563eb', '#93c5fd', '#1e3a8a'];
      g.fillStyle = '#182028';
      g.fillRect(7, 1, 2, 2); g.fillRect(5, 3, 6, 2); g.fillRect(3, 5, 10, 3); g.fillRect(1, 8, 14, 7);
      g.fillStyle = pal[0];
      g.fillRect(6, 3, 4, 2); g.fillRect(4, 5, 8, 3); g.fillRect(2, 8, 12, 6);
      g.fillStyle = pal[1];
      g.fillRect(6, 4, 2, 8);
      g.fillStyle = pal[2];
      g.fillRect(6, 9, 4, 5);
    }

    tileCache[key] = c;
    return c;
  }

  // ===== PIXEL-ART BUILDING RENDERER (Striped Pokémon Roof + Textured Wall + Enterable Door!) =====
  function drawPixelBuilding(ctx, x, y, w, h, style, label) {
    ctx.fillStyle = 'rgba(20, 32, 24, 0.28)';
    ctx.fillRect(x + 4, y + h - 4, w, 8);

    const roofH = Math.floor(h * 0.44);
    const wallY = y + roofH;
    const wallH = h - roofH;

    const palettes = {
      lab:     { dark: '#1e3a8a', main: '#3b82f6', hi: '#93c5fd', wall: '#f0f4f8', brick: '#cbd5e1' },
      shop:    { dark: '#92400e', main: '#f59e0b', hi: '#fde68a', wall: '#fef3c7', brick: '#e8d098' },
      trade:   { dark: '#0e7490', main: '#06b6d4', hi: '#a5f3fc', wall: '#ecfeff', brick: '#bae6fd' },
      arena:   { dark: '#991b1b', main: '#dc2626', hi: '#fca5a5', wall: '#fef2f2', brick: '#fecaca' },
      field:   { dark: '#14532d', main: '#22c55e', hi: '#86efac', wall: '#f8f4e0', brick: '#d8cfa8' },
      station: { dark: '#334155', main: '#64748b', hi: '#cbd5e1', wall: '#f1f5f9', brick: '#cbd5e1' },
      museum:  { dark: '#854d0e', main: '#ca8a04', hi: '#fef08a', wall: '#fefce8', brick: '#e7e5e4' },
      stallR:  { dark: '#7f1d1d', main: '#ef4444', hi: '#fecaca', wall: '#fff7ed', brick: '#fed7aa' },
      stallT:  { dark: '#115e59', main: '#14b8a6', hi: '#99f6e4', wall: '#f0fdfa', brick: '#99f6e4' }
    };
    const p = palettes[style] || palettes.field;

    ctx.fillStyle = '#182028';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);

    ctx.fillStyle = p.main;
    ctx.fillRect(x, y, w, roofH);

    for (let rx = x + 6; rx < x + w - 4; rx += 12) {
      ctx.fillStyle = p.hi;
      ctx.fillRect(rx, y + 4, 4, roofH - 10);
      ctx.fillStyle = p.dark;
      ctx.fillRect(rx + 4, y + 4, 2, roofH - 8);
    }
    ctx.fillStyle = p.hi;
    ctx.fillRect(x, y, w, 4);
    ctx.fillStyle = p.dark;
    ctx.fillRect(x, y + roofH - 6, w, 6);
    ctx.fillStyle = '#182028';
    ctx.fillRect(x, y + roofH - 2, w, 2);

    ctx.fillStyle = p.wall;
    ctx.fillRect(x, wallY, w, wallH);
    ctx.fillStyle = p.brick;
    for (let wy = wallY + 4; wy < y + h - 8; wy += 8) {
      for (let wx = x + 6; wx < x + w - 6; wx += 12) {
        const shift = ((wy - wallY) / 8) % 2 === 0 ? 0 : 6;
        ctx.fillRect(wx + shift, wy, 4, 2);
      }
    }
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x, y + h - 8, w, 8);
    ctx.fillStyle = '#475569';
    ctx.fillRect(x, y + h - 4, w, 4);

    // Door (centered)
    const dw = 34, dh = 42;
    const dx = Math.floor(x + w / 2 - dw / 2);
    const dy = y + h - dh;
    ctx.fillStyle = '#182028';
    ctx.fillRect(dx - 2, dy - 2, dw + 4, dh + 2);
    ctx.fillStyle = '#292524'; // dark welcoming doorway
    ctx.fillRect(dx, dy, dw, dh);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(dx + 2, dy + 2, dw - 4, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(dx + 6, dy + 10, dw - 12, 14);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(dx + dw - 9, dy + 28, 4, 4);

    // Windows
    const winPositions = [x + 18, x + w - 48];
    winPositions.forEach(wx => {
      if (wx + 30 < dx - 4 || wx > dx + dw + 4) {
        const wy = wallY + 14;
        ctx.fillStyle = '#182028';
        ctx.fillRect(wx - 2, wy - 2, 34, 24);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(wx, wy, 30, 20);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(wx + 2, wy + 2, 12, 16);
        ctx.fillRect(wx + 16, wy + 2, 12, 16);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(wx + 4, wy + 4, 4, 6);
        ctx.fillRect(wx + 18, wy + 4, 4, 6);
      }
    });

    if (label) {
      ctx.font = 'bold 12px monospace';
      const tw = ctx.measureText(label).width + 16;
      const sx = Math.floor(x + w / 2 - tw / 2);
      const sy = y + 10;
      ctx.fillStyle = '#182028';
      ctx.fillRect(sx - 2, sy - 2, tw + 4, 24);
      ctx.fillStyle = '#fffbeb';
      ctx.fillRect(sx, sy, tw, 20);
      ctx.fillStyle = '#182028';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + w / 2, sy + 14);
      ctx.textAlign = 'left';
    }
  }

  // ===== 16x18 4-DIRECTIONAL DISTINCT PIXEL CHARACTERS =====
  const CHAR_PALETTES = {
    minwoo:   { H: '#b46228', h: '#e08838', C: '#dc2626', c: '#ffffff', P: '#374151', S: '#ffcc99', G: '#fb923c', B: '#dc2626', y: '#facc15', d: '#991b1b' },
    sihoo:    { H: '#154354', h: '#2dd4bf', C: '#f8fafc', c: '#14b8a6', P: '#334155', S: '#ffcca0', G: '#facc15', B: '#0d9488', y: '#38bdf8', d: '#1e293b' },
    hana:     { H: '#854d27', h: '#b46936', A: '#4d7c0f', a: '#84cc16', C: '#a3a847', c: '#fef9c3', P: '#9a7b4f', S: '#ffd2aa', G: '#65a30d', B: '#78350f', y: '#22c55e', d: '#3f6212' },
    seoah:    { H: '#3b3578', h: '#6366f1', C: '#60a5fa', c: '#bae6fd', P: '#312e81', S: '#ffd8b8', G: '#fde047', B: '#64748b', y: '#fef08a', d: '#1d4ed8' },
    dr_q:     { H: '#cbd5e1', h: '#f1f5f9', C: '#ffffff', c: '#0d9488', P: '#a89f81', S: '#ffd0a8', G: '#38bdf8', B: '#57534e', y: '#38bdf8', d: '#1e293b' },
    mari:     { H: '#9a5228', h: '#c27038', C: '#fef08a', c: '#65a30d', P: '#3b82f6', S: '#ffd2aa', G: '#84cc16', B: '#78350f', y: '#facc15', d: '#15803d' },
    leo:      { H: '#1e293b', h: '#38bdf8', C: '#334155', c: '#38bdf8', P: '#0f172a', S: '#ffc898', G: '#a855f7', B: '#1e293b', y: '#f8fafc', d: '#1e1b4b' },
    merchant: { H: '#b4824a', h: '#d4a36a', C: '#855834', c: '#e5d3b3', P: '#475569', S: '#ffc898', G: '#facc15', B: '#5c3a21', y: '#fde047', d: '#5c3a21' },
    assistant:{ H: '#784828', h: '#a4683c', C: '#ffffff', c: '#0d9488', P: '#334155', S: '#ffd2aa', G: '#94a3b8', B: '#64748b', y: '#38bdf8', d: '#0f766e' },
    resident: { H: '#78350f', h: '#b45309', A: '#b49a68', a: '#d6c292', C: '#a39c70', c: '#fef3c7', P: '#57534e', S: '#ffd2aa', G: '#d97706', B: '#451a03', y: '#d97706', d: '#57534e' },
    daechung: { H: '#5c4028', h: '#785638', C: '#1e293b', c: '#64748b', P: '#111827', S: '#f5c098', G: '#eab308', B: '#451a03', y: '#94a3b8', d: '#0f172a' },
    molla:    { H: '#1e1b4b', h: '#475569', C: '#334155', c: '#94a3b8', P: '#0f172a', S: '#f5d0b8', G: '#64748b', B: '#1e293b', y: '#cbd5e1', d: '#0f172a' },
    geunyang: { H: '#451a03', h: '#78350f', C: '#18181b', c: '#a855f7', P: '#27272a', S: '#ffd0a8', G: '#38bdf8', B: '#3f3f46', y: '#f43f5e', d: '#18181b' },
    zero:     { H: '#0f172a', h: '#334155', C: '#1e293b', c: '#7c3aed', P: '#020617', S: '#f1d2be', G: '#a855f7', B: '#0f172a', y: '#c084fc', d: '#020617' }
  };

  function getHeroRows(charId, dir, step) {
    const legD = step === 1 ? ['....kkP..Pkk....', '...kBBk..kBBk...']
               : step === 2 ? ['....kPP..PPk....', '....kBBkkBBk....']
               :              ['....kPPkkPPk....', '....kBBkkBBk....'];
    const legS = step === 1 ? ['...kPPk..kPPk...', '...kBBk..kBBk...']
               :              ['.....kPPPPk.....', '.....kBBBBk.....'];

    // 1. HANA (생물): 초록 탐험 모자(A/a) + 옆 포니테일(H/h) + 초록 스카프(y) + 카키 조끼(C)
    if (charId === 'hana') {
      if (dir === 'down') return [
        '....kkkkkkkk....',
        '...kAAaaaaAAk...',
        '..kAAAAAAAAAAk..',
        '.kddAAAAAAAAkk..',
        '..kHSSSSSSSSkHk.',
        '..kSSeSSSSSeSkHk',
        '..kSSSSSSSSSSkhk',
        '...kkSyyyySkk.kk',
        '..kCCcCyyCcCCk..',
        '.kSCcCCccCCcCSk.',
        '.kSkCCCCCCCCkSk.',
        '..kkCccccccCkk..',
        '....kPPPPPPk....',
        legD[0], legD[1],
        '....kkkkkkkk....'
      ];
      if (dir === 'up') return [
        '....kkkkkkkk....',
        '...kAAaaaaAAk...',
        '..kAAAAAAAAAAk..',
        '..kAAddddddAAk..',
        '..kHHHHHHHHHHk..',
        '..kHHHHkkHHHHk..',
        '..kHHHkhhkHHHk..',
        '...kkHkHHkHkk...',
        '..kCCCCkkCCCCk..',
        '.kSCcCCCCCCcCSk.',
        '.kSkCCCCCCCCkSk.',
        '..kkCCCCCCCCkk..',
        '....kPPPPPPk....',
        legD[0], legD[1],
        '....kkkkkkkk....'
      ];
      return [
        '....kkkkkkkk....',
        '...kAAaaaaAAk...',
        '.kddAAAAAAAAAk..',
        '..kHAAAAAAAAHk..',
        '..kSSSHHHHHHkk..',
        '..kSeSSHHHHHkHk.',
        '..kSSSSSSHHHkHk.',
        '...kkSSyyHHk.kk.',
        '...kCCyCCCCk....',
        '..kSScCCCCCCk...',
        '..kSkCCCCCCCCk..',
        '...kkCCCCCCkk...',
        '....kPPPPPPk....',
        legS[0], legS[1],
        '....kkkkkkkk....'
      ];
    }

    // 2. SEOAH (지구과학): 보라색 양갈래 트윈테일(양옆 볼륨) + 노란 별핀(G) + 하늘색 후드(C) + 노란 이너(y)
    if (charId === 'seoah') {
      if (dir === 'down') return [
        '...kkkkkkkkkk...',
        '..kHHHHHHHHHHk..',
        '.kHHHHHGGHHHHHk.',
        '.kHhhHHHHHHhhHk.',
        'kHHkSSSSSSSSkHHk',
        'kHhkSSeSSSeSkhHk',
        'kHHkSSSSSSSSkHHk',
        '.kk.kSSyySSk.kk.',
        '..kCCCyyyyCCCk..',
        '.kCCcCyyyyCcCCk.',
        '.kSkCCyyyyCCkSk.',
        '..kkCCcCCcCCkk..',
        '....kPPPPPPk....',
        legD[0], legD[1],
        '....kkkkkkkk....'
      ];
      if (dir === 'up') return [
        '...kkkkkkkkkk...',
        '..kHHHHHHHHHHk..',
        '.kHHhHHHHHHhHHk.',
        '.kHHHHHHHHHHHHk.',
        'kHHkHHHHHHHHkHHk',
        'kHhkHHhhhhHHkhHk',
        'kHHkHHHHHHHHkHHk',
        '.kk.kHHHHHHk.kk.',
        '..kCCCCCCCCCCk..',
        '.kCCcCCCCCCcCCk.',
        '.kSkCCcCCcCCkSk.',
        '..kkCCCCCCCCkk..',
        '....kPPPPPPk....',
        legD[0], legD[1],
        '....kkkkkkkk....'
      ];
      return [
        '...kkkkkkkkk....',
        '..kHHHHHHHHHk...',
        '..kHHGGHHHHHHk..',
        '..kHHHHHHHHHHkk.',
        '..kSSSHHHHHHkHHk',
        '..kSeSSHHHHHkhHk',
        '..kSSSSSSHHHkHHk',
        '...kkSSyyHHk.kk.',
        '...kCCyyCCCk....',
        '..kCCcCyyCCCk...',
        '..kSkCCyyCCCk...',
        '...kkCCCCCCkk...',
        '....kPPPPPPk....',
        legS[0], legS[1],
        '....kkkkkkkk....'
      ];
    }

    // 3. MINWOO (물리): 삐죽 갈색 머리 + 주황 고글(G) + 노란 목 스카프(y) + 빨간/흰 재킷(C/c)
    if (charId === 'minwoo') {
      if (dir === 'down') return [
        '..k.kkkkkkkk.k..',
        '..kHHHHHHHHHHk..',
        '..kHGkGGGGkGHk..',
        '..kHHHHHHHHHHk..',
        '..kHSSSSSSSShk..',
        '..kSSeSSSSSeSk..',
        '..kSSSSSSSSSSk..',
        '..kkyyyyyyyykk..',
        '..kCCCyccyCCCk..',
        '.kSCcCCccCCcCSk.',
        '.kSkCCCccCCCkSk.',
        '..kkCccccccCkk..',
        '....kPPPPPPk....',
        legD[0], legD[1],
        '....kkkkkkkk....'
      ];
      if (dir === 'up') return [
        '..k.kkkkkkkk.k..',
        '..kHHHHHHHHHHk..',
        '..kHHhhhhhhHHk..',
        '..kHHHHHHHHHHk..',
        '..kHHHHHHHHHHk..',
        '..kHHhhhhhhHHk..',
        '..kHHHHHHHHHHk..',
        '..kkyyyyyyyykk..',
        '..kCCCCCCCCCCk..',
        '.kSCcCCCCCCcCSk.',
        '.kSkCCCCCCCCkSk.',
        '..kkCCCCCCCCkk..',
        '....kPPPPPPk....',
        legD[0], legD[1],
        '....kkkkkkkk....'
      ];
      return [
        '...k.kkkkkkk....',
        '..kHHHHHHHHHk...',
        '..kGGHHHHHHHHk..',
        '..kHHHHHHHHHHk..',
        '..kSSSHHHHHHHk..',
        '..kSeSSHHHHHHk..',
        '..kSSSSSSHHHHk..',
        '...kkyyyyyykk...',
        '...kCCcCCCCk....',
        '..kSScCCCCCCk...',
        '..kSkCCCCCCCCk..',
        '...kkCCCCCCkk...',
        '....kPPPPPPk....',
        legS[0], legS[1],
        '....kkkkkkkk....'
      ];
    }

    // 4. SIHOO (화학): 청록 삐죽 머리 + 노란 고글(G) + 흰·민트 오픈 후드(C/c) + 남색 원자 티(d/y)
    if (charId === 'sihoo') {
      if (dir === 'down') return [
        '...k.kkkkkk.k...',
        '..kHHHHHHHHHHk..',
        '..kHGGGGGGGGHk..',
        '..kHHhhhhhhHHk..',
        '..kHSSSSSSSShk..',
        '..kSSeSSSSSeSk..',
        '..kSSSSSSSSSSk..',
        '...kkSddddSkk...',
        '..kCcCddddCcCk..',
        '.kSCcCdyydCcCSk.',
        '.kSkCCddddCCkSk.',
        '..kkCCddddCCkk..',
        '....kPPPPPPk....',
        legD[0], legD[1],
        '....kkkkkkkk....'
      ];
      if (dir === 'up') return [
        '...k.kkkkkk.k...',
        '..kHHHHHHHHHHk..',
        '..kHHhhhhhhHHk..',
        '..kHHHHHHHHHHk..',
        '..kHHHHHHHHHHk..',
        '..kHHhhhhhhHHk..',
        '..kHHHHHHHHHHk..',
        '...kkcccccckk...',
        '..kCCccccccCCk..',
        '.kSCcCCCCCCcCSk.',
        '.kSkCCCCCCCCkSk.',
        '..kkCCCCCCCCkk..',
        '....kPPPPPPk....',
        legD[0], legD[1],
        '....kkkkkkkk....'
      ];
      return [
        '...k.kkkkkkk....',
        '..kHHHHHHHHHk...',
        '..kGGHHHHHHHHk..',
        '..kHHhhhhHHHHk..',
        '..kSSSHHHHHHHk..',
        '..kSeSSHHHHHHk..',
        '..kSSSSSSHHHHk..',
        '...kkSddddHkk...',
        '...kCCdCCCCk....',
        '..kSScCCCCCCk...',
        '..kSkCCCCCCCCk..',
        '...kkCCCCCCkk...',
        '....kPPPPPPk....',
        legS[0], legS[1],
        '....kkkkkkkk....'
      ];
    }

    // Default NPC overworld template
    if (dir === 'down') return [
      '....kkkkkkkk....',
      '...kHHHHHHHHk...',
      '..kHHGGGGGGHHk..',
      '..kHHHHHHHHHHk..',
      '..kHSSSSSSSShk..',
      '..kSSeSSSSSeSk..',
      '..kSSSSSSSSSSk..',
      '...kkSSSSSSkk...',
      '..kCCcCCCCcCCk..',
      '.kSCcCCCCCCcCSk.',
      '.kSkCCCCCCCCkSk.',
      '..kkCccccccCkk..',
      '....kPPPPPPk....',
      legD[0], legD[1],
      '....kkkkkkkk....'
    ];
    if (dir === 'up') return [
      '....kkkkkkkk....',
      '...kHHHHHHHHk...',
      '..kHHhhhhhhHHk..',
      '..kHHHHHHHHHHk..',
      '..kHHHHHHHHHHk..',
      '..kHHhhhhhhHHk..',
      '..kHHHHHHHHHHk..',
      '...kkHHHHHHkk...',
      '..kCCCCCCCCCCk..',
      '.kSCcCCCCCCcCSk.',
      '.kSkCCCCCCCCkSk.',
      '..kkCCCCCCCCkk..',
      '....kPPPPPPk....',
      legD[0], legD[1],
      '....kkkkkkkk....'
    ];
    return [
      '....kkkkkkkk....',
      '...kHHHHHHHHk...',
      '..kGGHHHHHHHHk..',
      '..kHHHHHHHHHHk..',
      '..kSSSHHHHHHHk..',
      '..kSeSSHHHHHHk..',
      '..kSSSSSSHHHHk..',
      '...kkSSSSHHkk...',
      '...kCCcCCCCk....',
      '..kSScCCCCCCk...',
      '..kSkCCCCCCCCk..',
      '...kkCCCCCCkk...',
      '....kPPPPPPk....',
      legS[0], legS[1],
      '....kkkkkkkk....'
    ];
  }

  function getCharSprite(charId, dir = 'down', step = 0, bike = false, bikeSkin = 'default', canoe = false) {
    const key = `${charId}_${dir}_${step}_${bike ? bikeSkin : 0}_${canoe ? 1 : 0}`;
    if (charCache[key]) return charCache[key];
    const p = Object.assign({ k: '#141418', e: '#141418', w: '#ffffff', y: '#facc15', t: '#334155' }, CHAR_PALETTES[charId] || CHAR_PALETTES.sihoo);
    const { c, g } = makeCanvas(16, 18);
    const rows = getHeroRows(charId, dir, step);

    if (dir === 'right') {
      g.save();
      g.translate(16, 0);
      g.scale(-1, 1);
      drawGrid(g, rows, p, 0, (bike || canoe) ? 0 : 1);
      g.restore();
    } else {
      drawGrid(g, rows, p, 0, (bike || canoe) ? 0 : 1);
    }

    if (canoe) {
      // Cute wooden pixel canoe + paddle ripple on Uiam Lake!
      g.fillStyle = '#38bdf8';
      g.fillRect(0, 16, 16, 2);
      g.fillStyle = '#451a03';
      g.fillRect(0, 12, 16, 4);
      g.fillStyle = '#b45309';
      g.fillRect(1, 13, 14, 2);
      g.fillStyle = '#fde68a';
      g.fillRect(2, 12, 12, 1);
      // Paddle stroke
      const px = step % 2 === 0 ? 1 : 13;
      g.fillStyle = '#fef3c7';
      g.fillRect(px, 9, 2, 7);
    } else if (bike) {
      const frameCol = bikeSkin === 'gold' ? '#facc15' : bikeSkin === 'neon' ? '#22d3ee' : bikeSkin === 'racing' ? '#ef4444' : '#f59e0b';
      const rimCol   = bikeSkin === 'gold' ? '#fef08a' : bikeSkin === 'neon' ? '#e879f9' : '#94a3b8';
      g.fillStyle = '#141418';
      if (dir === 'left' || dir === 'right') {
        g.fillRect(1, 13, 4, 4);
        g.fillRect(11, 13, 4, 4);
        g.fillStyle = rimCol;
        g.fillRect(2, 14, 2, 2);
        g.fillRect(12, 14, 2, 2);
        g.fillStyle = frameCol;
        g.fillRect(4, 13, 8, 2);
      } else {
        g.fillRect(6, 14, 4, 4);
        g.fillStyle = frameCol;
        g.fillRect(4, 11, 8, 2);
        g.fillStyle = rimCol;
        g.fillRect(7, 15, 2, 2);
      }
    }

    charCache[key] = c;
    return c;
  }

  function getPixelMonster(img, id) {
    if (monPixelCache[id]) return monPixelCache[id];
    if (!img || !img.complete || img.naturalWidth === 0) return null;
    const { c, g } = makeCanvas(20, 20);
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 1, 1, 18, 18);
    // Optional quantization when served over HTTP (safely skipped on file:// where getImageData is blocked)
    try {
      const idata = g.getImageData(0, 0, 20, 20);
      const d = idata.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 110) {
          d[i + 3] = 0;
        } else {
          d[i + 3] = 255;
          d[i]     = Math.round(d[i] / 24) * 24;
          d[i + 1] = Math.round(d[i + 1] / 24) * 24;
          d[i + 2] = Math.round(d[i + 2] / 24) * 24;
        }
      }
      g.putImageData(idata, 0, 0);
    } catch (e) {
      // On file:// protocol, offscreen 20x20 nearest-neighbor drawImage already gives crisp pixel look!
    }
    monPixelCache[id] = c;
    return c;
  }

  return { getTile, drawPixelBuilding, getCharSprite, getPixelMonster };
})();
