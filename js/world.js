// 대형 스크롤 오픈월드 (물음표 춘천 시안 1 구조) + 포켓몬식 건물 실내 맵 3종
window.World = (() => {
  const TILE = 32;
  // 화면 크기에 맞춰 바뀌는 시야 (폰 세로 화면 대응). 기본은 1024×608
  let VIEW_W = 1024;
  let VIEW_H = 608;

  let canvas, ctx;
  let running = false;
  let lastTime = 0;
  let animTick = 0;
  let battleFlash = 0;
  let fadeTimer = 0;
  let pendingWarp = null;

  const keys = {};
  const touchDirs = { up: false, down: false, left: false, right: false };
  const spriteCache = {};

  const player = {
    x: 36 * TILE,
    y: 16 * TILE,
    dir: 'down',
    stepPhase: 0,
    moving: false,
    bike: false,
    canoe: false,
    trail: []
  };

  let currentZone = 'plaza';
  let camX = 0, camY = 0;
  let encounterCooldown = 0;
  let portalCooldown = 0;
  let grassSteps = 0;
  let nearbyTarget = null;
  const particles = [];

  function rectTiles(c1, r1, c2, r2) {
    const arr = [];
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) arr.push({ c, r });
    }
    return arr;
  }

  // ===== ALL MAPS (2 LARGE OUTDOOR ZONES + 3 INDOOR ROOMS) =====
  const ZONES = {
    // 1. 중앙 광장 & 춘천역 (76 x 52 tiles = 2432 x 1664 px — 30명 동시 접속 여유!)
    plaza: {
      name: '중앙 광장 · 춘천역 (도청·대학가)',
      cols: 76,
      rows: 52,
      indoor: false,
      baseTile: 'grass',
      waterCols: [0, 1, 2, 3, 4, 5, 6],
      bridges: [{ r1: 22, r2: 26 }],
      bikeCols: [7, 8],
      railCols: [14, 15],
      railStartRow: 8,
      trees: [
        // Perimeter pine forest with openings for all 4 directions
        ...rectTiles(9, 0, 34, 1),
        ...rectTiles(43, 0, 75, 1),
        ...rectTiles(9, 50, 33, 51),
        ...rectTiles(44, 50, 75, 51),
        ...rectTiles(74, 2, 75, 21),
        ...rectTiles(74, 28, 75, 49),
        // Scenic tree groves around plaza (leaving south-west for Camping Village & east for Science Orchard!)
        ...rectTiles(10, 14, 12, 17),
        ...rectTiles(70, 8, 72, 13)
      ],
      flowers: [
        { c: 22, r: 12 }, { c: 23, r: 12 }, { c: 24, r: 12 },
        { c: 43, r: 12 }, { c: 44, r: 12 }, { c: 58, r: 15 }, { c: 59, r: 15 },
        { c: 24, r: 35 }, { c: 25, r: 36 }, { c: 52, r: 35 }, { c: 53, r: 36 },
        { c: 32, r: 42 }, { c: 45, r: 42 }, { c: 11, r: 26 }, { c: 11, r: 27 }
      ],
      paths: [
        // Giant Central Plaza Courtyard (30 classmates fit comfortably!)
        { c: 22, r: 14, w: 34, h: 20, tile: 'path_plaza' },
        // North path toward 초록 들판
        { c: 35, r: 0, w: 8, h: 14, tile: 'path_plaza' },
        // South boulevard toward Ⅰ단원 연금 시장 (matching 시안 1 map!)
        { c: 34, r: 34, w: 10, h: 18, tile: 'path_plaza' },
        // West road across 경춘선 to 의암호 자전거길 & 블록 섬 bridge
        { c: 9, r: 22, w: 13, h: 5, tile: 'path_plaza' },
        // East road toward 별빛 고원
        { c: 56, r: 22, w: 20, h: 6, tile: 'path_plaza' },
        // Approach walkways to Station, Core Lab, Shop
        { c: 17, r: 9, w: 4, h: 13, tile: 'path_plaza' },
        { c: 29, r: 10, w: 6, h: 4, tile: 'path_plaza' },
        { c: 49, r: 10, w: 6, h: 4, tile: 'path_plaza' },
        // Approach walkways to Trade Center & Duel Arena
        { c: 22, r: 40, w: 12, h: 3, tile: 'path_plaza' },
        { c: 44, r: 40, w: 12, h: 3, tile: 'path_plaza' }
      ],
      buildings: [
        { c: 11, r: 4, w: 9, h: 4, style: 'station', label: '🚉 춘천역 (경춘선)', door: { c: 15, r: 7.8, to: 'indoor_station', spawnX: 10 * TILE, spawnY: 11.5 * TILE } },
        { c: 27, r: 5, w: 9, h: 5, style: 'lab', label: '코어 연구소', door: { c: 31, r: 9.8, to: 'indoor_core_lab', spawnX: 10 * TILE, spawnY: 11.5 * TILE } },
        { c: 47, r: 5, w: 9, h: 5, style: 'shop', label: '마리의 상점', door: { c: 51, r: 9.8, to: 'indoor_shop', spawnX: 10 * TILE, spawnY: 11.5 * TILE } },
        { c: 59, r: 5, w: 9, h: 5, style: 'museum', label: '🏛️ 학급 과학 박물관', door: { c: 63, r: 9.8, to: 'indoor_museum', spawnX: 10 * TILE, spawnY: 11.5 * TILE } },
        { c: 21, r: 35, w: 9, h: 5, style: 'trade', label: '🔄 몬스터 교환소', door: { c: 25, r: 39.8, to: 'indoor_trade', spawnX: 10 * TILE, spawnY: 11.5 * TILE } },
        { c: 48, r: 35, w: 9, h: 5, style: 'arena', label: '⚔️ 연구원 결투장', door: { c: 52, r: 39.8, to: 'indoor_arena', spawnX: 10 * TILE, spawnY: 11.5 * TILE } }
      ],
      fountain: { c: 37, r: 22, w: 4, h: 3 },
      props: [
        { c: 25, r: 16, tile: 'lamp' }, { c: 52, r: 16, tile: 'lamp' },
        { c: 25, r: 31, tile: 'lamp' }, { c: 52, r: 31, tile: 'lamp' },
        { c: 33, r: 20, tile: 'bench' }, { c: 44, r: 20, tile: 'bench' },
        { c: 33, r: 27, tile: 'bench' }, { c: 44, r: 27, tile: 'bench' },
        { c: 33, r: 38, tile: 'lamp' }, { c: 44, r: 38, tile: 'lamp' },
        { c: 6, r: 18, tile: 'fishing_pier' }, { c: 6, r: 29, tile: 'fishing_pier' }
      ],
      cauldrons: [],
      grassZones: [],
      portals: [
        // Matching Chuncheon 시안 1 ALL 4 DIRECTIONS + Canoe Water Portal to Secret Bungeo Island!
        { x: 34 * TILE, y: 50.2 * TILE, w: 10 * TILE, h: 1.8 * TILE, to: 'market', spawnX: 36 * TILE, spawnY: 3 * TILE, label: '▼ Ⅰ단원: 연금 시장' },
        { x: 35 * TILE, y: 0, w: 8 * TILE, h: 1.5 * TILE, to: 'unit5', spawnX: 32.5 * TILE, spawnY: 42.5 * TILE, label: '▲ Ⅴ단원: 초록 들판' },
        { x: 74 * TILE, y: 22 * TILE, w: 2 * TILE, h: 6 * TILE, to: 'unit8', spawnX: 3.5 * TILE, spawnY: 22.5 * TILE, label: '▶ Ⅷ단원: 별빛 고원' },
        { x: 0, y: 22 * TILE, w: 2 * TILE, h: 5 * TILE, to: 'unit4', spawnX: 60.5 * TILE, spawnY: 22.5 * TILE, label: '◀ Ⅳ단원: 블록 섬' },
        { x: 0, y: 49 * TILE, w: 7 * TILE, h: 3 * TILE, to: 'island_secret', spawnX: 18 * TILE, spawnY: 3 * TILE, label: '🛶 비밀 붕어섬 (카누!)', waterOnly: true }
      ],
      interactables: [
        { id: 'dr_q', x: 34 * TILE, y: 12 * TILE, charId: 'dr_q', dir: 'down', name: '큐 박사', label: '큐 박사와 대화 (체력 회복)' },
        { id: 'leo', x: 28 * TILE, y: 26 * TILE, charId: 'leo', dir: 'right', name: '라이벌 레오', label: '레오와 대화 (상성 팁)' },
        { id: 'guide_trade', x: 28.5 * TILE, y: 41.4 * TILE, charId: 'assistant', dir: 'down', name: '교환소 도우미 하늘', label: '🔄 친구와 몬스터 교환하는 방법 듣기' },
        { id: 'guide_arena', x: 49.5 * TILE, y: 41.4 * TILE, charId: 'resident', dir: 'down', name: '결투장 도우미 강철', label: '⚔️ 친구와 결투하는 방법 듣기' },
        { id: 'sign_daeryong', x: 43 * TILE, y: 17 * TILE, isSign: true, name: '춘천 월드맵', label: '물음표 춘천 8개 지역 보기' },
        { id: 'sign_west', x: 10 * TILE, y: 21 * TILE, isSign: true, name: '의암호 표지판', label: '서쪽: 블록 섬(Ⅳ) · 무지개 호수(Ⅲ)' },
        { id: 'sign_east', x: 69 * TILE, y: 21 * TILE, isSign: true, name: '구봉산 표지판', label: '동쪽: 별빛 고원(Ⅷ) · 대룡산 코어 탑' },
        { id: 'sign_north', x: 39 * TILE, y: 3 * TILE, isSign: true, name: '우두산 표지판', label: '북쪽: 초록 들판(Ⅴ단원)' },
        { id: 'gacha_machine', x: 46 * TILE, y: 25 * TILE, isGacha: true, name: '🎰 캡슐 뽑기', label: '🎰 사이언스 캡슐 뽑기 (자전거 스킨·칭호·퀀텀볼!)' },
        { id: 'melody_board', x: 43 * TILE, y: 25 * TILE, isMelody: true, name: '🎹 8비트 멜로디', label: '🎹 우리 반 8비트 마을 멜로디 작곡기!' },
        { id: 'fishing_plaza', x: 7.5 * TILE, y: 18 * TILE, isFishing: true, name: '🎣 의암호 낚시터', label: '🎣 의암호 낚시하기 (수생 과학몬 · 반짝이 10%!)' },
        { id: 'canoe_dock', x: 7.5 * TILE, y: 29 * TILE, isCanoeDock: true, name: '🛶 카누 선착장', label: '🛶 춘천 물레길 카누 탑승! (의암호 물길 · 비밀 붕어섬)' },
        { id: 'tent_manager', x: 15 * TILE, y: 31 * TILE, charId: 'resident', dir: 'down', name: '⛺ 캠핑장 관리인', label: '⛺ 내 텐트 설치 · 꾸미기 · 반 친구 텐트촌 구경!' },
        { id: 'campfire_cook', x: 12 * TILE, y: 31 * TILE, isCampfire: true, name: '🔥 춘천 모닥불', label: '🔥 캠핑장 모닥불 요리 (닭갈비·막국수 버프!)' },
        { id: 'plot_p1', x: 61 * TILE, y: 32 * TILE, isPlot: true, name: '🌱 과수원 1', label: '🌳 과학 과수원 (씨앗 심기 · 광합성 키우기 · 수확!)' },
        { id: 'plot_p2', x: 64 * TILE, y: 32 * TILE, isPlot: true, name: '🌱 과수원 2', label: '🌳 과학 과수원 (씨앗 심기 · 광합성 키우기 · 수확!)' },
        { id: 'plot_p3', x: 67 * TILE, y: 32 * TILE, isPlot: true, name: '🌱 과수원 3', label: '🌳 과학 과수원 (씨앗 심기 · 광합성 키우기 · 수확!)' },
        { id: 'plot_p4', x: 61 * TILE, y: 36 * TILE, isPlot: true, name: '🌱 과수원 4', label: '🌳 과학 과수원 (씨앗 심기 · 광합성 키우기 · 수확!)' },
        { id: 'plot_p5', x: 64 * TILE, y: 36 * TILE, isPlot: true, name: '🌱 과수원 5', label: '🌳 과학 과수원 (씨앗 심기 · 광합성 키우기 · 수확!)' },
        { id: 'plot_p6', x: 67 * TILE, y: 36 * TILE, isPlot: true, name: '🌱 과수원 6', label: '🌳 과학 과수원 (씨앗 심기 · 광합성 키우기 · 수확!)' },
        { id: 'bug_plaza', x: 58.5 * TILE, y: 15.5 * TILE, isBug: true, name: '🦋 빛나는 곤충', label: '🦋 잠자리채로 곤충형 과학몬 채집하기!' },
        { id: 'fossil_plaza', x: 66 * TILE, y: 44 * TILE, isFossil: true, name: '★ 화석 균열', label: '🦕 삽으로 별모양 지층 화석 발굴하기!' },
        { id: 'chest_plaza_1', x: 9.5 * TILE, y: 6 * TILE, isChest: true, name: '보물상자', label: '🎁 숨겨진 의암호 보물상자 열기!' },
        { id: 'chest_plaza_2', x: 69 * TILE, y: 15 * TILE, isChest: true, name: '보물상자', label: '🎁 박물관 옆 비밀 보물상자 열기!' }
      ]
    },

    // 2. Ⅰ단원: 연금 시장 (72 x 50 tiles = 2304 x 1600 px — 명동·남춘천 먹자골목)
    market: {
      name: 'Ⅰ단원: 연금 시장 (명동·남춘천)',
      cols: 72,
      rows: 50,
      indoor: false,
      baseTile: 'market_ground',
      waterCols: [],
      bikeCols: [],
      railCols: [7, 8],
      railStartRow: 0,
      trees: [
        ...rectTiles(0, 0, 30, 1),
        ...rectTiles(41, 0, 71, 1),
        ...rectTiles(0, 48, 30, 49),
        ...rectTiles(41, 48, 71, 49),
        // West opening (r: 20..27 -> unit6) & East opening (r: 20..27 -> daeryong)
        ...rectTiles(0, 2, 1, 19),
        ...rectTiles(0, 28, 1, 47),
        ...rectTiles(70, 2, 71, 19),
        ...rectTiles(70, 28, 71, 47),
        ...rectTiles(2, 13, 5, 18),
        ...rectTiles(65, 6, 68, 12)
      ],
      flowers: [
        { c: 28, r: 14 }, { c: 29, r: 14 }, { c: 43, r: 14 }, { c: 44, r: 14 },
        { c: 27, r: 29 }, { c: 44, r: 29 }, { c: 12, r: 25 }, { c: 63, r: 29 }
      ],
      paths: [
        // Main North-South Boulevard from 중앙 광장 -> 지층 산맥
        { c: 31, r: 0, w: 10, h: 50, tile: 'path_market' },
        // Wide East-West Alchemy Market Street (West: 숨결 경기장 <-> East: 대룡산 코어 탑)
        { c: 0, r: 20, w: 72, h: 8, tile: 'path_market' },
        // Field Lab Forecourt
        { c: 29, r: 12, w: 14, h: 8, tile: 'path_market' },
        // Boss Arena Courtyard (East)
        { c: 53, r: 18, w: 12, h: 12, tile: 'path_plaza' }
      ],
      buildings: [
        { c: 31, r: 6, w: 10, h: 5, style: 'field', label: '🔬 현장 연구소 (들어가기)', door: { c: 36, r: 10.8, to: 'indoor_field_lab', spawnX: 10 * TILE, spawnY: 11.5 * TILE } },
        { c: 14, r: 15, w: 7, h: 4, style: 'stallR', label: '🍯 연금 가판대' },
        { c: 14, r: 29, w: 7, h: 4, style: 'stallT', label: '⚖️ 밀도 저울 상점' },
        { c: 44, r: 15, w: 7, h: 4, style: 'stallR', label: '🧪 용액 약방 (회복·상점)', door: { c: 47, r: 18.8, to: 'indoor_pharmacy', spawnX: 10 * TILE, spawnY: 11.5 * TILE } }
      ],
      fountain: null,
      props: [
        { c: 29, r: 19, tile: 'lamp' }, { c: 42, r: 19, tile: 'lamp' },
        { c: 29, r: 28, tile: 'lamp' }, { c: 42, r: 28, tile: 'lamp' },
        { c: 52, r: 19, tile: 'lamp' }, { c: 52, r: 28, tile: 'lamp' },
        { c: 24, r: 22, tile: 'bench' }, { c: 46, r: 26, tile: 'bench' }
      ],
      cauldrons: [
        { c: 22, r: 17 }, { c: 22, r: 30 }, { c: 42, r: 17 }, { c: 51, r: 17 }, { c: 44, r: 30 }
      ],
      // 5 spacious wild encounter zones (plenty of room for 30 students!)
      grassZones: [
        { c: 12, r: 5, w: 14, h: 8, label: '북서 화학 골목 풀숲' },
        { c: 45, r: 5, w: 16, h: 8, label: '북동 기체·확산 공터' },
        { c: 12, r: 35, w: 15, h: 10, label: '남서 용해·용액 풀숲' },
        { c: 45, r: 34, w: 18, h: 11, label: '남동 솥단지 안개숲' },
        { c: 2, r: 32, w: 4, h: 12, label: '철길 옆 풀숲' }
      ],
      portals: [
        { x: 31 * TILE, y: 0, w: 10 * TILE, h: 1.5 * TILE, to: 'plaza', spawnX: 39 * TILE, spawnY: 48 * TILE, label: '▲ 중앙 광장' },
        { x: 31 * TILE, y: 48.2 * TILE, w: 10 * TILE, h: 1.8 * TILE, to: 'unit2', spawnX: 32.5 * TILE, spawnY: 3 * TILE, label: '▼ Ⅱ단원: 지층 산맥' },
        { x: 0, y: 20 * TILE, w: 2 * TILE, h: 8 * TILE, to: 'unit6', spawnX: 60.5 * TILE, spawnY: 22.5 * TILE, label: '◀ Ⅵ단원: 숨결 경기장' },
        { x: 70 * TILE, y: 20 * TILE, w: 2 * TILE, h: 8 * TILE, to: 'daeryong', spawnX: 3.5 * TILE, spawnY: 18 * TILE, label: '▶ 대룡산 코어 탑' }
      ],
      interactables: [
        { id: 'merchant', x: 25 * TILE, y: 26 * TILE, charId: 'merchant', dir: 'right', name: '연금 시장 상인', label: '가짜 금화 단서 듣기' },
        { id: 'stall_snack', x: 17.5 * TILE, y: 19.6 * TILE, invisible: true, name: '🍯 연금 가판대', label: '🍯 연금 특제 간식 먹기 (🪙30 → 완전 회복 + 콤보 UP!)' },
        { id: 'spawn_guide_1', x: 17.5 * TILE, y: 33.6 * TILE, invisible: true, name: '⚖️ 밀도 저울 상점', label: '🔍 Ⅰ단원 야생 몬스터 출현표 & 희귀도 확률 보기' },
        { id: 'boss_daechung', x: 59 * TILE, y: 24 * TILE, charId: 'daechung', dir: 'left', name: '무물단 간부 대충', label: '보스전: 대충 & 수호 몬스터 알케미온!' },
        { id: 'sign_south_unit2', x: 36 * TILE, y: 46 * TILE, isSign: true, name: '남쪽 이정표', label: '▼ 남쪽 길로 내려가면 Ⅱ단원: 지층 산맥!' },
        { id: 'chest_u1', x: 63 * TILE, y: 10 * TILE, isChest: true, name: '보물상자', label: '🎁 연금 시장 숨겨진 황금 상자 열기!' }
      ]
    },

    // ===== 3 POKEMON-STYLE INDOOR ROOMS (Reference #1 Aesthetic!) =====
    indoor_core_lab: {
      name: '🏛️ 코어 연구소 (실내)',
      cols: 20,
      rows: 14,
      indoor: true,
      floorTile: 'wood_floor',
      wallTile: 'indoor_wall',
      furniture: [
        // Top row furniture just like Reference #1!
        { c: 3, r: 2, tile: 'bookshelf' }, { c: 4, r: 2, tile: 'bookshelf' },
        { c: 6, r: 2, tile: 'pc_desk', interactId: 'indoor_pc' },
        { c: 9, r: 2, tile: 'heal_machine', interactId: 'indoor_heal' },
        { c: 10, r: 2, tile: 'heal_machine', interactId: 'indoor_heal' },
        { c: 12, r: 2, tile: 'blackboard' }, { c: 13, r: 2, tile: 'blackboard' },
        { c: 15, r: 2, tile: 'bookshelf' }, { c: 16, r: 2, tile: 'bookshelf' },
        // Center wooden tables (like Reference #1!)
        { c: 12, r: 8, tile: 'table_wood' }, { c: 13, r: 8, tile: 'table_wood' }, { c: 14, r: 8, tile: 'table_wood' },
        { c: 3, r: 8, tile: 'table_wood' }, { c: 4, r: 8, tile: 'table_wood' }
      ],
      exitMat: { c: 9, r: 12, w: 2, to: 'plaza', spawnX: 31.5 * TILE, spawnY: 11.4 * TILE },
      interactables: [
        { id: 'dr_q', x: 7.5 * TILE, y: 5.5 * TILE, charId: 'dr_q', dir: 'down', name: '큐 박사', label: '큐 박사와 대화 (체력 회복 & 조언)' },
        { id: 'indoor_heal', x: 10 * TILE, y: 3.3 * TILE, invisible: true, name: '회복 머신', label: '파티 몬스터 완전 회복!' },
        { id: 'indoor_pc', x: 6.5 * TILE, y: 3.3 * TILE, invisible: true, name: '연구 PC', label: '도감 & 오답노트 확인' }
      ]
    },

    indoor_shop: {
      name: '🛍️ 마리의 광장 상점 (실내)',
      cols: 20,
      rows: 14,
      indoor: true,
      floorTile: 'shop_floor',
      wallTile: 'indoor_wall',
      furniture: [
        { c: 2, r: 2, tile: 'bookshelf' }, { c: 3, r: 2, tile: 'bookshelf' },
        { c: 15, r: 2, tile: 'bookshelf' }, { c: 16, r: 2, tile: 'bookshelf' }, { c: 17, r: 2, tile: 'bookshelf' },
        // Shop counter
        { c: 5, r: 5, tile: 'counter' }, { c: 6, r: 5, tile: 'counter' }, { c: 7, r: 5, tile: 'counter' },
        { c: 8, r: 5, tile: 'counter' }, { c: 9, r: 5, tile: 'counter' }, { c: 10, r: 5, tile: 'counter' },
        // Display tables
        { c: 13, r: 7, tile: 'table_wood' }, { c: 14, r: 7, tile: 'table_wood' },
        { c: 13, r: 9, tile: 'table_wood' }, { c: 14, r: 9, tile: 'table_wood' },
        { c: 3, r: 9, tile: 'table_wood' }, { c: 4, r: 9, tile: 'table_wood' }
      ],
      exitMat: { c: 9, r: 12, w: 2, to: 'plaza', spawnX: 51.5 * TILE, spawnY: 11.4 * TILE },
      interactables: [
        { id: 'mari', x: 8 * TILE, y: 4.1 * TILE, charId: 'mari', dir: 'down', name: '상점 주인 마리', label: '상점 열기 (사이언스볼·회복 구매)' },
        { id: 'mari', x: 8 * TILE, y: 6.3 * TILE, invisible: true, name: '상점 카운터', label: '마리에게 물건 구매하기' }
      ]
    },

    indoor_field_lab: {
      name: '🔬 연금 시장 현장 연구소 (실내)',
      cols: 20,
      rows: 14,
      indoor: true,
      floorTile: 'lab_floor',
      wallTile: 'lab_wall',
      furniture: [
        { c: 3, r: 2, tile: 'bookshelf' }, { c: 4, r: 2, tile: 'bookshelf' },
        { c: 7, r: 2, tile: 'blackboard' }, { c: 8, r: 2, tile: 'blackboard' },
        { c: 9, r: 2, tile: 'blackboard' }, { c: 10, r: 2, tile: 'blackboard' },
        { c: 12, r: 2, tile: 'pc_desk' },
        { c: 15, r: 2, tile: 'heal_machine' }, { c: 16, r: 2, tile: 'bookshelf' },
        // 3 Interactive Experiment Lab Benches!
        { c: 5, r: 6, tile: 'lab_bench' }, { c: 6, r: 6, tile: 'lab_bench' },
        { c: 9, r: 6, tile: 'lab_bench' }, { c: 10, r: 6, tile: 'lab_bench' },
        { c: 13, r: 6, tile: 'lab_bench' }, { c: 14, r: 6, tile: 'lab_bench' }
      ],
      exitMat: { c: 9, r: 12, w: 2, to: 'market', spawnX: 36 * TILE, spawnY: 12.4 * TILE },
      interactables: [
        { id: 'lab_entry', x: 10 * TILE, y: 7.4 * TILE, invisible: true, questPulse: true, name: '밀도 실험대', label: '🔬 가상실험: 가짜 금화 판별 시작!' },
        { id: 'lab_assistant', x: 7.5 * TILE, y: 4.5 * TILE, charId: 'assistant', dir: 'down', name: '현장 연구원', label: '실험 안내 듣기 & 가상실험 시작' },
        { id: 'indoor_heal', x: 15.5 * TILE, y: 3.3 * TILE, invisible: true, name: '현장 회복장치', label: '파티 몬스터 체력 회복!' }
      ]
    },

    // 4. 몬스터 교환소 (실내)
    indoor_trade: {
      name: '🔄 몬스터 교환소 (실내)',
      cols: 20,
      rows: 14,
      indoor: true,
      floorTile: 'trade_floor',
      wallTile: 'lab_wall',
      furniture: [
        { c: 4, r: 2, tile: 'pc_desk' }, { c: 5, r: 2, tile: 'heal_machine' },
        { c: 9, r: 2, tile: 'blackboard' }, { c: 10, r: 2, tile: 'blackboard' },
        { c: 14, r: 2, tile: 'heal_machine' }, { c: 15, r: 2, tile: 'pc_desk' },
        // Trade link desks in center
        { c: 6, r: 6, tile: 'counter' }, { c: 7, r: 6, tile: 'counter' },
        { c: 12, r: 6, tile: 'counter' }, { c: 13, r: 6, tile: 'counter' }
      ],
      exitMat: { c: 9, r: 12, w: 2, to: 'plaza', spawnX: 25.5 * TILE, spawnY: 41.3 * TILE },
      interactables: [
        { id: 'trade_desk', x: 9.8 * TILE, y: 5.5 * TILE, charId: 'resident', dir: 'down', name: '교환소 안내원', label: '🔄 몬스터 교환소 열기 (친구 코드 · NPC 교환)' },
        { id: 'trade_desk', x: 6.5 * TILE, y: 7.2 * TILE, invisible: true, questPulse: true, name: '교환 머신', label: '🔄 친구와 몬스터 1:1 교환하기' }
      ]
    },

    // 5. 연구원 결투장 (실내)
    indoor_arena: {
      name: '⚔️ 연구원 결투장 (실내)',
      cols: 20,
      rows: 14,
      indoor: true,
      floorTile: 'arena_floor',
      wallTile: 'lab_wall',
      furniture: [
        { c: 3, r: 2, tile: 'bookshelf' }, { c: 4, r: 2, tile: 'pc_desk' },
        { c: 8, r: 2, tile: 'blackboard' }, { c: 9, r: 2, tile: 'blackboard' },
        { c: 10, r: 2, tile: 'blackboard' }, { c: 11, r: 2, tile: 'blackboard' },
        { c: 15, r: 2, tile: 'heal_machine' }, { c: 16, r: 2, tile: 'bookshelf' }
      ],
      exitMat: { c: 9, r: 12, w: 2, to: 'plaza', spawnX: 52.5 * TILE, spawnY: 41.3 * TILE },
      interactables: [
        { id: 'arena_host', x: 10 * TILE, y: 5.4 * TILE, charId: 'leo', dir: 'down', name: '결투장 진행자 레오', label: '⚔️ 코인 내기 결투 시작 (친구 PvP · 라이벌전!)' },
        { id: 'arena_host', x: 10 * TILE, y: 7.4 * TILE, invisible: true, questPulse: true, name: '배틀 코트', label: '⚔️ 결투장 입장 (지면 코인 차감!)' },
        { id: 'indoor_heal', x: 15.5 * TILE, y: 3.3 * TILE, invisible: true, name: '결투장 회복장치', label: '파티 몬스터 체력 회복!' }
      ]
    },

    // 6. 연금 시장 용액 약방 (실내 — 체력 회복 & 포션/화학볼 구매!)
    indoor_pharmacy: {
      name: '🧪 연금 시장 용액 약방 (실내)',
      unit: 1,
      cols: 20,
      rows: 14,
      indoor: true,
      floorTile: 'wood_floor',
      wallTile: 'indoor_wall',
      furniture: [
        { c: 3, r: 2, tile: 'bookshelf' }, { c: 4, r: 2, tile: 'bookshelf' },
        { c: 8, r: 2, tile: 'heal_machine' }, { c: 9, r: 2, tile: 'heal_machine' },
        { c: 13, r: 2, tile: 'bookshelf' }, { c: 14, r: 2, tile: 'bookshelf' },
        { c: 6, r: 5, tile: 'counter' }, { c: 7, r: 5, tile: 'counter' },
        { c: 8, r: 5, tile: 'counter' }, { c: 9, r: 5, tile: 'counter' },
        { c: 13, r: 7, tile: 'lab_bench' }, { c: 14, r: 7, tile: 'lab_bench' }
      ],
      exitMat: { c: 9, r: 12, w: 2, to: 'market', spawnX: 47.5 * TILE, spawnY: 20.3 * TILE },
      interactables: [
        { id: 'mari', x: 8 * TILE, y: 4.1 * TILE, charId: 'mari', dir: 'down', name: '용액 약방 주인', label: '🧪 화학볼 · 회복 약 구매하기' },
        { id: 'mari', x: 8 * TILE, y: 6.3 * TILE, invisible: true, name: '약방 카운터', label: '🧪 화학볼 · 회복 약 구매하기' },
        { id: 'indoor_heal', x: 9 * TILE, y: 3.3 * TILE, invisible: true, name: '무료 회복 용액기', label: '💙 파티 몬스터 무료 완전 회복!' }
      ]
    },

    // 7. 춘천역 (경춘선 급행 열차 · 8단원 스탬프 랠리 · 일일 퀴즈 자판기!)
    indoor_station: {
      name: '🚉 춘천역 — 경춘선 승강장 (실내)',
      cols: 20,
      rows: 14,
      indoor: true,
      floorTile: 'shop_floor',
      wallTile: 'lab_wall',
      furniture: [
        { c: 3, r: 2, tile: 'pc_desk' }, { c: 4, r: 2, tile: 'bookshelf' },
        { c: 7, r: 2, tile: 'blackboard' }, { c: 8, r: 2, tile: 'blackboard' },
        { c: 9, r: 2, tile: 'blackboard' }, { c: 10, r: 2, tile: 'blackboard' },
        { c: 11, r: 2, tile: 'blackboard' }, { c: 12, r: 2, tile: 'blackboard' },
        { c: 15, r: 2, tile: 'pc_desk' }, { c: 16, r: 2, tile: 'heal_machine' },
        { c: 6, r: 6, tile: 'counter' }, { c: 7, r: 6, tile: 'counter' },
        { c: 8, r: 6, tile: 'counter' }, { c: 9, r: 6, tile: 'counter' }
      ],
      exitMat: { c: 9, r: 12, w: 2, to: 'plaza', spawnX: 15.5 * TILE, spawnY: 9.3 * TILE },
      interactables: [
        { id: 'station_train', x: 8 * TILE, y: 4.8 * TILE, charId: 'assistant', dir: 'down', name: '경춘선 역무원', label: '🚂 경춘선 급행 열차 탑승 (춘천 전역 무료 이동!)' },
        { id: 'station_train', x: 8 * TILE, y: 7.2 * TILE, invisible: true, questPulse: true, name: '매표소 카운터', label: '🚂 경춘선 급행 열차 노선표 열기' },
        { id: 'station_stamps', x: 10 * TILE, y: 3.3 * TILE, invisible: true, name: '스탬프 현황판', label: '🎫 물음표 춘천 8개 지역 스탬프 랠리 확인!' },
        { id: 'station_quiz', x: 15 * TILE, y: 3.3 * TILE, invisible: true, name: '퀴즈 자판기', label: '🎯 춘천역 오늘의 과학 퀴즈 자판기 (정답 시 🪙+40!)' },
        { id: 'indoor_heal', x: 16.5 * TILE, y: 3.3 * TILE, invisible: true, name: '역내 회복기', label: '💙 출발 전 파티 몬스터 무료 회복!' }
      ]
    },

    // 8. 우리 반 공동 과학 박물관 (실내 전시관!)
    indoor_museum: {
      name: '🏛️ 춘천 학급 공동 과학 박물관 (실내)',
      cols: 20,
      rows: 14,
      indoor: true,
      floorTile: 'lab_floor',
      wallTile: 'indoor_wall',
      furniture: [
        { c: 3, r: 2, tile: 'aquarium' }, { c: 4, r: 2, tile: 'aquarium' }, { c: 5, r: 2, tile: 'aquarium' },
        { c: 8, r: 2, tile: 'trophy_case' }, { c: 9, r: 2, tile: 'trophy_case' }, { c: 10, r: 2, tile: 'trophy_case' },
        { c: 13, r: 2, tile: 'bookshelf' }, { c: 14, r: 2, tile: 'bookshelf' }, { c: 15, r: 2, tile: 'aquarium' },
        { c: 4, r: 7, tile: 'trophy_case' }, { c: 14, r: 7, tile: 'trophy_case' }
      ],
      exitMat: { c: 9, r: 12, w: 2, to: 'plaza', spawnX: 63.5 * TILE, spawnY: 11.4 * TILE },
      interactables: [
        { id: 'museum_curator', x: 9.5 * TILE, y: 5.5 * TILE, charId: 'dr_q', dir: 'down', name: '박물관 관장', label: '🏛️ 우리 반 공동 과학 박물관 표본 기증 & 전시관 보기!' },
        { id: 'museum_curator', x: 4 * TILE, y: 3.5 * TILE, invisible: true, name: '수족관 전시대', label: '🐟 의암호 수족관 기증 현황 보기' },
        { id: 'museum_curator', x: 14 * TILE, y: 8.5 * TILE, invisible: true, name: '화석 전시대', label: '🦕 지층 화석관 기증 현황 보기' }
      ]
    },

    // 9. 나만의 텐트 실내 아지트 (구매한 가구가 실시간 배치!)
    indoor_my_tent: {
      name: '⛺ 나만의 의암호 과학 아지트 텐트 (실내)',
      cols: 20,
      rows: 14,
      indoor: true,
      isMyTent: true,
      floorTile: 'wood_floor',
      wallTile: 'indoor_wall',
      furniture: [],
      exitMat: { c: 9, r: 12, w: 2, to: 'plaza', spawnX: 15 * TILE, spawnY: 32.8 * TILE },
      interactables: [
        { id: 'indoor_heal', x: 3.5 * TILE, y: 4.3 * TILE, invisible: true, questPulse: true, name: '캠핑 침대', label: '🛏️ 텐트 침대에서 푹 쉬기 (파티 100% 무료 회복!)' },
        { id: 'tent_decor', x: 10 * TILE, y: 5.5 * TILE, invisible: true, name: '아지트 꾸미기', label: '🛋️ 텐트 가구 구매 & 인테리어 꾸미기!' }
      ]
    },

    // 10. 카누 전용 비밀 섬 — 의암호 붕어섬 (수생 레어 + 비밀 보물상자 + 낚시터!)
    island_secret: {
      name: '🏝️ 의암호 비밀 붕어섬 (카누 전용!)',
      unit: 3,
      cols: 36,
      rows: 28,
      indoor: false,
      baseTile: 'grass',
      waterCols: [0, 1, 2, 3, 4, 31, 32, 33, 34, 35],
      bridges: [],
      bikeCols: [],
      railCols: [],
      trees: [
        ...rectTiles(5, 0, 14, 1), ...rectTiles(22, 0, 30, 1),
        ...rectTiles(5, 26, 30, 27)
      ],
      flowers: [
        { c: 12, r: 10 }, { c: 13, r: 10 }, { c: 22, r: 10 }, { c: 23, r: 10 },
        { c: 16, r: 18 }, { c: 19, r: 18 }
      ],
      paths: [
        { c: 15, r: 0, w: 7, h: 16, tile: 'path_plaza' },
        { c: 10, r: 11, w: 16, h: 6, tile: 'path_plaza' }
      ],
      buildings: [],
      fountain: null,
      props: [
        { c: 4, r: 13, tile: 'fishing_pier' }, { c: 4, r: 15, tile: 'fishing_pier' }, { c: 31, r: 13, tile: 'fishing_pier' }
      ],
      cauldrons: [],
      grassZones: [
        { c: 7, r: 5, w: 7, h: 6, label: '🏝️ 붕어섬 희귀 수생 풀숲 ①' },
        { c: 22, r: 5, w: 7, h: 6, label: '🏝️ 붕어섬 희귀 수생 풀숲 ②' },
        { c: 10, r: 18, w: 16, h: 6, label: '🏝️ 붕어섬 반짝이 비밀 정원' }
      ],
      portals: [
        { x: 14 * TILE, y: 0, w: 9 * TILE, h: 1.8 * TILE, to: 'plaza', spawnX: 4 * TILE, spawnY: 46 * TILE, label: '▲ 🛶 의암호 광장으로 복귀' }
      ],
      interactables: [
        { id: 'fishing_island', x: 5.5 * TILE, y: 13 * TILE, isFishing: true, name: '🎣 붕어섬 황금 낚시터', label: '🎣 붕어섬 특급 낚시! (수생 과학몬 · 반짝이 UP!)' },
        { id: 'canoe_dock', x: 5.5 * TILE, y: 15.5 * TILE, isCanoeDock: true, name: '🛶 카누 선착장', label: '🛶 카누 탑승! 의암호 물 위에서 자유롭게 낚시 & 탐험!' },
        { id: 'campfire_cook', x: 18 * TILE, y: 13 * TILE, isCampfire: true, name: '🔥 섬 모닥불', label: '🔥 비밀 섬 모닥불에서 춘천 요리 만들기!' },
        { id: 'chest_island_secret', x: 26 * TILE, y: 14 * TILE, isChest: true, name: '황금 보물상자', label: '🎁 카누 전용 붕어섬 비밀 보물상자 열기!' },
        { id: 'fossil_island', x: 9 * TILE, y: 21 * TILE, isFossil: true, name: '★ 호수 화석', label: '🦕 붕어섬 고대 화석 발굴하기!' }
      ]
    }
  };

  // ===== REGISTER UNITS 2~8 LARGE REGIONS + INDOOR FIELD LABS + INDOOR SHELTERS + INTERCONNECTED PORTALS =====
  const REGION_PORTALS = {
    unit2: [
      { x: 28 * TILE, y: 0, w: 9 * TILE, h: 1.5 * TILE, to: 'market', spawnX: 36 * TILE, spawnY: 46 * TILE, label: '▲ Ⅰ단원: 연금 시장' },
      { x: 0, y: 19 * TILE, w: 2 * TILE, h: 7 * TILE, to: 'unit6', spawnX: 32.5 * TILE, spawnY: 42.5 * TILE, label: '◀ Ⅵ단원: 숨결 경기장' },
      { x: 62 * TILE, y: 19 * TILE, w: 2 * TILE, h: 7 * TILE, to: 'daeryong', spawnX: 22.5 * TILE, spawnY: 32 * TILE, label: '▶ 대룡산 코어 탑' }
    ],
    unit3: [
      { x: 62 * TILE, y: 19 * TILE, w: 2 * TILE, h: 7 * TILE, to: 'unit4', spawnX: 3.5 * TILE, spawnY: 22.5 * TILE, label: '▶ Ⅳ단원: 블록 섬' },
      { x: 28 * TILE, y: 44.2 * TILE, w: 9 * TILE, h: 1.8 * TILE, to: 'unit7', spawnX: 32.5 * TILE, spawnY: 3 * TILE, label: '▼ Ⅶ단원: 번개 댐' },
      { x: 28 * TILE, y: 0, w: 9 * TILE, h: 1.5 * TILE, to: 'unit5', spawnX: 3.5 * TILE, spawnY: 22.5 * TILE, label: '▲ Ⅴ단원: 초록 들판' }
    ],
    unit4: [
      { x: 62 * TILE, y: 19 * TILE, w: 2 * TILE, h: 7 * TILE, to: 'plaza', spawnX: 3.5 * TILE, spawnY: 24.5 * TILE, label: '▶ 중앙 광장 (다리)' },
      { x: 0, y: 19 * TILE, w: 2 * TILE, h: 7 * TILE, to: 'unit3', spawnX: 60.5 * TILE, spawnY: 22.5 * TILE, label: '◀ Ⅲ단원: 무지개 호수' },
      { x: 28 * TILE, y: 44.2 * TILE, w: 9 * TILE, h: 1.8 * TILE, to: 'unit6', spawnX: 32.5 * TILE, spawnY: 3 * TILE, label: '▼ Ⅵ단원: 숨결 경기장' }
    ],
    unit5: [
      { x: 28 * TILE, y: 44.2 * TILE, w: 9 * TILE, h: 1.8 * TILE, to: 'plaza', spawnX: 39 * TILE, spawnY: 3 * TILE, label: '▼ 중앙 광장으로' },
      { x: 0, y: 19 * TILE, w: 2 * TILE, h: 7 * TILE, to: 'unit3', spawnX: 32.5 * TILE, spawnY: 3 * TILE, label: '◀ Ⅲ단원: 무지개 호수' },
      { x: 62 * TILE, y: 19 * TILE, w: 2 * TILE, h: 7 * TILE, to: 'unit8', spawnX: 32.5 * TILE, spawnY: 3 * TILE, label: '▶ Ⅷ단원: 별빛 고원' }
    ],
    unit6: [
      { x: 28 * TILE, y: 0, w: 9 * TILE, h: 1.5 * TILE, to: 'unit4', spawnX: 32.5 * TILE, spawnY: 42.5 * TILE, label: '▲ Ⅳ단원: 블록 섬' },
      { x: 0, y: 19 * TILE, w: 2 * TILE, h: 7 * TILE, to: 'unit7', spawnX: 60.5 * TILE, spawnY: 22.5 * TILE, label: '◀ Ⅶ단원: 번개 댐' },
      { x: 62 * TILE, y: 19 * TILE, w: 2 * TILE, h: 7 * TILE, to: 'market', spawnX: 3.5 * TILE, spawnY: 24 * TILE, label: '▶ Ⅰ단원: 연금 시장' },
      { x: 28 * TILE, y: 44.2 * TILE, w: 9 * TILE, h: 1.8 * TILE, to: 'unit2', spawnX: 3.5 * TILE, spawnY: 22.5 * TILE, label: '▼ Ⅱ단원: 지층 산맥' }
    ],
    unit7: [
      { x: 28 * TILE, y: 0, w: 9 * TILE, h: 1.5 * TILE, to: 'unit3', spawnX: 32.5 * TILE, spawnY: 42.5 * TILE, label: '▲ Ⅲ단원: 무지개 호수' },
      { x: 62 * TILE, y: 19 * TILE, w: 2 * TILE, h: 7 * TILE, to: 'unit6', spawnX: 3.5 * TILE, spawnY: 22.5 * TILE, label: '▶ Ⅵ단원: 숨결 경기장' }
    ],
    unit8: [
      { x: 0, y: 19 * TILE, w: 2 * TILE, h: 7 * TILE, to: 'plaza', spawnX: 71.5 * TILE, spawnY: 25 * TILE, label: '◀ 중앙 광장으로' },
      { x: 28 * TILE, y: 0, w: 9 * TILE, h: 1.5 * TILE, to: 'unit5', spawnX: 60.5 * TILE, spawnY: 22.5 * TILE, label: '▲ Ⅴ단원: 초록 들판' },
      { x: 28 * TILE, y: 44.2 * TILE, w: 9 * TILE, h: 1.8 * TILE, to: 'daeryong', spawnX: 40.5 * TILE, spawnY: 18 * TILE, label: '▼ 대룡산 코어 탑' }
    ]
  };

  const REGION_SPECS = [
    { id: 'unit2', unit: 2, name: 'Ⅱ단원: 지층 산맥 (안마산·향로산)', baseTile: 'rock_ground', pathTile: 'path_market', waterCols: [], bossChar: 'daechung', bossName: '간부 대충', guardianName: '테라가디언', labLabel: '🔬 광물 현장 연구소', grassLabel: '지층 암석 풀숲', style: 'stallR' },
    { id: 'unit3', unit: 3, name: 'Ⅲ단원: 무지개 호수 (의암호·상중도)', baseTile: 'grass', pathTile: 'path_plaza', waterCols: [0,1,2,3,4,5,58,59,60,61,62,63], bossChar: 'daechung', bossName: '간부 대충', guardianName: '크로노스피어', labLabel: '🔬 광학 현장 연구소', grassLabel: '호숫가 무지개 풀숲', style: 'trade' },
    { id: 'unit4', unit: 4, name: 'Ⅳ단원: 블록 섬 (하중도)', baseTile: 'block_ground', pathTile: 'path_plaza', waterCols: [0,1,2,3,60,61,62,63], bossChar: 'molla', bossName: '간부 몰라', guardianName: '아토미아', labLabel: '🔬 이온 현장 연구소', grassLabel: '원소 블록 풀숲', style: 'lab' },
    { id: 'unit5', unit: 5, name: 'Ⅴ단원: 초록 들판 (우두산·소양강)', baseTile: 'grass', pathTile: 'path_market', waterCols: [0,1,2,3], bossChar: 'molla', bossName: '간부 몰라', guardianName: '제네시스', labLabel: '🔬 광합성 현장 연구소', grassLabel: '초록 비닐하우스 풀숲', style: 'field' },
    { id: 'unit6', unit: 6, name: 'Ⅵ단원: 숨결 경기장 (송암스포츠타운)', baseTile: 'track_ground', pathTile: 'path_plaza', waterCols: [0,1,2], bossChar: 'molla', bossName: '간부 몰라', guardianName: '가이아온', labLabel: '🔬 생명 에너지 연구소', grassLabel: '경기장 외곽 풀숲', style: 'shop' },
    { id: 'unit7', unit: 7, name: 'Ⅶ단원: 번개 댐 (의암댐)', baseTile: 'dam_ground', pathTile: 'path_plaza', waterCols: [0,1,2,3,4,5], bossChar: 'geunyang', bossName: '간부 그냥', guardianName: '코스모트론', labLabel: '🔬 전기 회로 연구소', grassLabel: '발전소 자석 풀숲', style: 'lab' },
    { id: 'unit8', unit: 8, name: 'Ⅷ단원: 별빛 고원 (구봉산 전망대)', baseTile: 'star_ground', pathTile: 'path_plaza', waterCols: [], bossChar: 'geunyang', bossName: '간부 그냥', guardianName: '코스모돈', labLabel: '🔬 천문 관측 연구소', grassLabel: '별빛 고원 풀숲', style: 'arena' }
  ];

  for (const sp of REGION_SPECS) {
    const labId = `indoor_lab_u${sp.unit}`;
    const shelterId = `indoor_shelter_u${sp.unit}`;
    const leftEdge = sp.waterCols.includes(0) ? 6 : 0;
    const rightEdge = sp.waterCols.includes(63) ? 57 : 63;
    const leftWaterCols = sp.waterCols.filter(c => c < 20);
    const rightWaterCols = sp.waterCols.filter(c => c > 40);
    const leftDockCol = leftWaterCols.length ? Math.max(...leftWaterCols) + 1 : -1;
    const rightDockCol = rightWaterCols.length ? Math.min(...rightWaterCols) - 1 : -1;
    const dockProps = [];
    const dockInteracts = [];
    if (leftDockCol > 0) {
      dockProps.push({ c: leftDockCol - 1, r: 27, tile: 'fishing_pier' });
      dockInteracts.push({ id: 'canoe_dock', x: (leftDockCol + 0.5) * TILE, y: 27.5 * TILE, isCanoeDock: true, name: '🛶 카누 선착장', label: `🛶 ${sp.unit}단원 카누 탑승! (물길 낚시 & 비밀 붕어섬!)` });
    }
    if (rightDockCol > 0) {
      dockProps.push({ c: rightDockCol + 1, r: 27, tile: 'fishing_pier' });
      dockInteracts.push({ id: 'canoe_dock', x: (rightDockCol + 0.5) * TILE, y: 27.5 * TILE, isCanoeDock: true, name: '🛶 동쪽 카누 선착장', label: `🛶 ${sp.unit}단원 동쪽 카누 선착장 탑승!` });
    }
    const canoePortals = leftWaterCols.length
      ? [{ x: 0, y: 44 * TILE, w: (leftDockCol) * TILE, h: 2 * TILE, to: 'island_secret', spawnX: 18 * TILE, spawnY: 3 * TILE, label: '🛶 비밀 붕어섬', waterOnly: true }]
      : [];

    ZONES[sp.id] = {
      name: sp.name,
      unit: sp.unit,
      cols: 64,
      rows: 46,
      indoor: false,
      baseTile: sp.baseTile,
      waterCols: sp.waterCols,
      bridges: sp.waterCols.length ? [{ r1: 19, r2: 25 }] : [],
      bikeCols: [],
      railCols: [],
      trees: [
        ...rectTiles(leftEdge, 0, 27, 1),
        ...rectTiles(37, 0, rightEdge, 1),
        ...rectTiles(leftEdge, 44, 27, 45),
        ...rectTiles(37, 44, rightEdge, 45)
      ],
      flowers: [
        { c: 24, r: 13 }, { c: 25, r: 13 }, { c: 39, r: 13 }, { c: 40, r: 13 },
        { c: 24, r: 28 }, { c: 40, r: 28 }
      ],
      paths: [
        { c: 28, r: 0, w: 9, h: 46, tile: sp.pathTile },
        { c: 0, r: 19, w: 64, h: 7, tile: sp.pathTile },
        { c: 26, r: 11, w: 13, h: 8, tile: sp.pathTile },
        { c: 46, r: 17, w: 11, h: 11, tile: 'path_plaza' }
      ],
      buildings: [
        { c: 27, r: 5, w: 10, h: 5, style: sp.style, label: sp.labLabel, door: { c: 32, r: 9.8, to: labId, spawnX: 10 * TILE, spawnY: 11.5 * TILE } },
        { c: 13, r: 14, w: 7, h: 4, style: 'stallT', label: '🏕️ 탐사 쉼터 (회복·도감)', door: { c: 16, r: 17.8, to: shelterId, spawnX: 10 * TILE, spawnY: 11.5 * TILE } }
      ],
      fountain: null,
      props: [
        { c: 26, r: 18, tile: 'lamp' }, { c: 38, r: 18, tile: 'lamp' },
        { c: 26, r: 26, tile: 'lamp' }, { c: 38, r: 26, tile: 'lamp' },
        { c: 22, r: 21, tile: 'bench' }, { c: 42, r: 24, tile: 'bench' },
        ...dockProps
      ],
      cauldrons: [],
      grassZones: [
        { c: 10, r: 5, w: 13, h: 7, label: `${sp.grassLabel} ①` },
        { c: 41, r: 5, w: 13, h: 7, label: `${sp.grassLabel} ②` },
        { c: 10, r: 30, w: 15, h: 10, label: `${sp.grassLabel} ③` },
        { c: 40, r: 30, w: 15, h: 10, label: `${sp.grassLabel} ④` }
      ],
      portals: [
        ...(REGION_PORTALS[sp.id] || [{ x: 28 * TILE, y: 0, w: 9 * TILE, h: 1.5 * TILE, to: 'plaza', spawnX: 38 * TILE, spawnY: 20 * TILE, label: '▲ 중앙 광장으로' }]),
        ...canoePortals
      ],
      interactables: [
        { id: `npc_u${sp.unit}`, x: 22 * TILE, y: 24 * TILE, charId: 'resident', dir: 'right', name: '지역 안내원', label: `${sp.unit}단원 이상 현상 단서 듣기` },
        { id: `boss_u${sp.unit}`, x: 51 * TILE, y: 22.5 * TILE, charId: sp.bossChar, dir: 'left', name: sp.bossName, label: `보스전: ${sp.bossName} & ${sp.guardianName}!` },
        { id: `chest_u${sp.unit}`, x: 14 * TILE, y: 38 * TILE, isChest: true, name: '보물상자', label: `🎁 ${sp.unit}단원 숨겨진 보물상자 열기!` },
        ...dockInteracts,
        ...(leftDockCol > 0 ? [{ id: `fishing_u${sp.unit}`, x: (leftDockCol + 0.5) * TILE, y: 16 * TILE, isFishing: true, name: '🎣 호수 낚시터', label: '🎣 수생 과학몬 낚시하기! (물가 어디서나 F키도 가능)' }] : []),
        ...(sp.unit === 5 ? [
          { id: 'bug_u5', x: 24 * TILE, y: 13 * TILE, isBug: true, name: '🦋 희귀 곤충', label: '🦋 잠자리채로 곤충 과학몬 채집하기!' },
          { id: 'plot_u5_1', x: 42 * TILE, y: 14 * TILE, isPlot: true, name: '🌱 들판 밭 1', label: '🌳 초록 들판 과학 과수원!' },
          { id: 'plot_u5_2', x: 45 * TILE, y: 14 * TILE, isPlot: true, name: '🌱 들판 밭 2', label: '🌳 초록 들판 과학 과수원!' }
        ] : []),
        ...((sp.unit === 2 || sp.unit === 8) ? [
          { id: `fossil_u${sp.unit}`, x: 20 * TILE, y: 28 * TILE, isFossil: true, name: '★ 지층 화석', label: '🦕 삽으로 별모양 지층 화석 발굴하기!' }
        ] : [])
      ]
    };

    ZONES[labId] = {
      name: `${sp.labLabel} (실내)`,
      unit: sp.unit,
      cols: 20,
      rows: 14,
      indoor: true,
      floorTile: 'lab_floor',
      wallTile: 'lab_wall',
      furniture: [
        { c: 3, r: 2, tile: 'bookshelf' }, { c: 4, r: 2, tile: 'bookshelf' },
        { c: 7, r: 2, tile: 'blackboard' }, { c: 8, r: 2, tile: 'blackboard' },
        { c: 9, r: 2, tile: 'blackboard' }, { c: 10, r: 2, tile: 'blackboard' },
        { c: 12, r: 2, tile: 'pc_desk' }, { c: 15, r: 2, tile: 'heal_machine' }, { c: 16, r: 2, tile: 'bookshelf' },
        { c: 5, r: 6, tile: 'lab_bench' }, { c: 6, r: 6, tile: 'lab_bench' },
        { c: 9, r: 6, tile: 'lab_bench' }, { c: 10, r: 6, tile: 'lab_bench' },
        { c: 13, r: 6, tile: 'lab_bench' }, { c: 14, r: 6, tile: 'lab_bench' }
      ],
      exitMat: { c: 9, r: 12, w: 2, to: sp.id, spawnX: 32.5 * TILE, spawnY: 11.4 * TILE },
      interactables: [
        { id: `lab_u${sp.unit}`, x: 10 * TILE, y: 7.4 * TILE, invisible: true, questPulse: true, name: `${sp.unit}단원 실험대`, label: `🔬 ${sp.unit}단원 가상실험 시작!` },
        { id: `assist_u${sp.unit}`, x: 7.5 * TILE, y: 4.5 * TILE, charId: 'assistant', dir: 'down', name: '현장 연구원', label: `${sp.unit}단원 실험 안내 & 시작` },
        { id: 'indoor_heal', x: 15.5 * TILE, y: 3.3 * TILE, invisible: true, name: '현장 회복장치', label: '파티 몬스터 체력 회복!' }
      ]
    };

    // Enterable Regional Explorer Shelter (Free Heal + Field Shop + Wild Spawn Table!)
    ZONES[shelterId] = {
      name: `🏕️ ${sp.unit}단원 탐사 쉼터 (실내)`,
      unit: sp.unit,
      cols: 20,
      rows: 14,
      indoor: true,
      floorTile: 'wood_floor',
      wallTile: 'indoor_wall',
      furniture: [
        { c: 3, r: 2, tile: 'bookshelf' }, { c: 4, r: 2, tile: 'pc_desk' },
        { c: 8, r: 2, tile: 'heal_machine' }, { c: 9, r: 2, tile: 'heal_machine' },
        { c: 13, r: 2, tile: 'blackboard' }, { c: 14, r: 2, tile: 'blackboard' }, { c: 15, r: 2, tile: 'bookshelf' },
        { c: 5, r: 6, tile: 'table_wood' }, { c: 6, r: 6, tile: 'table_wood' },
        { c: 13, r: 6, tile: 'counter' }, { c: 14, r: 6, tile: 'counter' }, { c: 15, r: 6, tile: 'counter' }
      ],
      exitMat: { c: 9, r: 12, w: 2, to: sp.id, spawnX: 16.5 * TILE, spawnY: 19.3 * TILE },
      interactables: [
        { id: 'indoor_heal', x: 9 * TILE, y: 3.3 * TILE, invisible: true, questPulse: true, name: '캠프 회복기', label: '💙 탐사 쉼터 무료 완전 회복!' },
        { id: `spawn_guide_${sp.unit}`, x: 14 * TILE, y: 3.3 * TILE, invisible: true, name: '출현 생태 칠판', label: `🔍 ${sp.unit}단원 야생 몬스터 출현표 & 희귀도 확률 보기!` },
        { id: 'mari', x: 14 * TILE, y: 5.0 * TILE, charId: 'merchant', dir: 'down', name: '쉼터 보급원', label: '🛍️ 현장 사이언스볼 · 회복 보급 상점 열기' },
        { id: 'mari', x: 14 * TILE, y: 7.2 * TILE, invisible: true, name: '보급 카운터', label: '🛍️ 현장 사이언스볼 · 회복 보급 상점 열기' }
      ]
    };
  }

  // 최종장: 대룡산 정상 코어 탑 (899m)
  ZONES.daeryong = {
    name: '🏔️ 최종장: 대룡산 코어 탑 (899m)',
    unit: 'all',
    cols: 44,
    rows: 36,
    indoor: false,
    baseTile: 'star_ground',
    waterCols: [],
    bikeCols: [],
    railCols: [],
    trees: [
      ...rectTiles(0, 0, 43, 1),
      ...rectTiles(0, 34, 17, 35),
      ...rectTiles(27, 34, 43, 35),
      ...rectTiles(0, 2, 1, 14),
      ...rectTiles(0, 22, 1, 33),
      ...rectTiles(42, 2, 43, 14),
      ...rectTiles(42, 22, 43, 33)
    ],
    flowers: [],
    paths: [
      { c: 18, r: 8, w: 9, h: 28, tile: 'path_plaza' },
      { c: 0, r: 15, w: 44, h: 7, tile: 'path_plaza' },
      { c: 13, r: 8, w: 19, h: 12, tile: 'path_plaza' }
    ],
    buildings: [
      { c: 17, r: 2, w: 11, h: 5, style: 'arena', label: '💎 사이언스 코어 탑' }
    ],
    fountain: null,
    props: [
      { c: 15, r: 10, tile: 'lamp' }, { c: 29, r: 10, tile: 'lamp' },
      { c: 15, r: 18, tile: 'lamp' }, { c: 29, r: 18, tile: 'lamp' }
    ],
    cauldrons: [],
    grassZones: [],
    portals: [
      { x: 18 * TILE, y: 34.2 * TILE, w: 9 * TILE, h: 1.8 * TILE, to: 'unit2', spawnX: 60.5 * TILE, spawnY: 22.5 * TILE, label: '▼ Ⅱ단원: 지층 산맥' },
      { x: 0, y: 15 * TILE, w: 2 * TILE, h: 7 * TILE, to: 'market', spawnX: 68 * TILE, spawnY: 24 * TILE, label: '◀ Ⅰ단원: 연금 시장' },
      { x: 42 * TILE, y: 15 * TILE, w: 2 * TILE, h: 7 * TILE, to: 'unit8', spawnX: 32.5 * TILE, spawnY: 42.5 * TILE, label: '▶ Ⅷ단원: 별빛 고원' }
    ],
    interactables: [
      { id: 'boss_zero', x: 22.5 * TILE, y: 12 * TILE, charId: 'zero', dir: 'down', name: '무물단 단장 제로', label: '⚡ 최종장 대결: 무물단 단장 제로 (1~8단원 통합)!' },
      { id: 'dr_q', x: 18 * TILE, y: 24 * TILE, charId: 'dr_q', dir: 'right', name: '큐 박사', label: '최종전 전 체력 회복 & 격려' }
    ]
  };

  function getSprite(src) {
    if (!spriteCache[src]) {
      const img = new Image();
      img.src = src;
      spriteCache[src] = img;
    }
    return spriteCache[src];
  }

  // 📱 폰·세로 화면에서는 게임 화면이 남은 공간을 꽉 채우도록 시야 비율을 바꿈
  const MOBILE_MQ = '(max-width: 900px), (orientation: portrait)';
  function fitView() {
    if (!canvas) return;
    let w = 1024, h = 608;
    const wrap = canvas.parentElement;
    if (window.matchMedia && window.matchMedia(MOBILE_MQ).matches && wrap && wrap.clientWidth > 50 && wrap.clientHeight > 50) {
      const aspect = wrap.clientWidth / wrap.clientHeight;
      h = 608;
      w = Math.round(Math.max(360, Math.min(1280, h * aspect)));
    }
    if (canvas.width !== w || canvas.height !== h) {
      VIEW_W = w;
      VIEW_H = h;
      canvas.width = w;
      canvas.height = h;
      if (ctx) ctx.imageSmoothingEnabled = false;
    }
  }

  function init() {
    canvas = document.getElementById('world-canvas');
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    fitView();
    window.addEventListener('resize', fitView);
    window.addEventListener('orientationchange', () => setTimeout(fitView, 250));
    if (window.ResizeObserver && canvas.parentElement) new ResizeObserver(fitView).observe(canvas.parentElement);

    window.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      // Allow toggling Full World Map with M (or closing with Escape) anytime while in-game!
      const mapModal = document.getElementById('worldmap-modal');
      if (mapModal && !mapModal.classList.contains('hidden')) {
        if (k === 'm' || k === 'escape') {
          e.preventDefault();
          App.toggleWorldMap(false);
        }
        return;
      }
      if (isModalOpen() || battleFlash > 0 || fadeTimer > 0) return;
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      keys[k] = true;
      if (k === 'm') { App.toggleWorldMap(true); return; }
      if (k === 'b') toggleBike();
      if (k === 'f' && window.Life) Life.useEquippedRod();
      if (k === 'g' && window.Life) Life.useEquippedNet();
      if (k === ' ' || k === 'e' || k === 'enter') handleInteractKey();
    });
    window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

    document.querySelectorAll('.dpad-btn').forEach(btn => {
      const dir = btn.dataset.dir;
      const on = ev => { ev.preventDefault(); touchDirs[dir] = true; };
      const off = ev => { ev.preventDefault(); touchDirs[dir] = false; };
      btn.addEventListener('touchstart', on, { passive: false });
      btn.addEventListener('touchend', off, { passive: false });
      btn.addEventListener('touchcancel', off, { passive: false });
      btn.addEventListener('mousedown', on);
      btn.addEventListener('mouseup', off);
      btn.addEventListener('mouseleave', off);
    });
    document.getElementById('touch-interact').addEventListener('click', handleInteractKey);
    document.getElementById('touch-bike').addEventListener('click', toggleBike);
    const tFish = document.getElementById('touch-fish');
    if (tFish) tFish.addEventListener('click', () => { if (window.Life) Life.useEquippedRod(); });
    const tNet = document.getElementById('touch-net');
    if (tNet) tNet.addEventListener('click', () => { if (window.Life) Life.useEquippedNet(); });
    document.getElementById('interact-hint').addEventListener('click', handleInteractKey);

    canvas.addEventListener('click', () => {
      if (!isModalOpen() && nearbyTarget) handleInteractKey();
    });
  }

  function isModalOpen() {
    const wm = document.getElementById('worldmap-modal');
    return (
      !document.getElementById('battle-modal').classList.contains('hidden') ||
      !document.getElementById('lab-modal').classList.contains('hidden') ||
      !document.getElementById('info-modal').classList.contains('hidden') ||
      !document.getElementById('evo-modal').classList.contains('hidden') ||
      !document.getElementById('dialog-box').classList.contains('hidden') ||
      (wm && !wm.classList.contains('hidden'))
    );
  }

  function handleInteractKey() {
    if (!document.getElementById('dialog-box').classList.contains('hidden')) {
      App.nextDialog();
      return;
    }
    if (isModalOpen() || battleFlash > 0 || fadeTimer > 0) return;
    if (nearbyTarget) {
      if (!nearbyTarget.isSign && !nearbyTarget.invisible) {
        const dx = player.x - nearbyTarget.x;
        const dy = player.y - nearbyTarget.y;
        if (Math.abs(dx) > Math.abs(dy)) nearbyTarget.dir = dx > 0 ? 'right' : 'left';
        else nearbyTarget.dir = dy > 0 ? 'down' : 'up';
      }
      App.interactWith(nearbyTarget.id);
    } else if (isNearWater() && window.Life) {
      Life.useEquippedRod();
    }
  }

  function toggleBike() {
    if (ZONES[currentZone].indoor) {
      App.toast('큐 박사: "실내에서는 자전거를 탈 수 없네!"');
      return;
    }
    player.bike = !player.bike;
    updateBikeButton();
    if (window.SFX) SFX.play('bike');
    App.toast(player.bike ? '🚲 자전거 탑승! 넓은 춘천을 시원하게 달려보자!' : '자전거에서 내렸습니다.');
  }

  function updateBikeButton() {
    const btn = document.getElementById('btn-bike');
    btn.classList.toggle('bike-on', player.bike);
    document.getElementById('bike-state').textContent = player.bike ? 'ON' : 'OFF';
  }

  function warpWithFade(zoneId, spawnX, spawnY, toastMsg) {
    Object.keys(keys).forEach(k => (keys[k] = false));
    if (window.SFX) SFX.play('door');
    fadeTimer = 0.36;
    pendingWarp = { zoneId, spawnX, spawnY, toastMsg, swapped: false };
  }

  function boardCanoe() {
    const z = ZONES[currentZone];
    const wCols = z.waterCols || [];
    if (z.indoor || !wCols.length) {
      App.toast('물가 선착장이 있는 호수·강가 지역에서 카누를 탈 수 있습니다!');
      return;
    }
    const curCol = player.x / TILE;
    if (player.canoe) {
      // Find closest dry shore column to current position
      let bestLand = -1, bestDist = 999;
      for (let c = 0; c < z.cols; c++) {
        if (!wCols.includes(c)) {
          const d = Math.abs(c + 0.5 - curCol);
          if (d < bestDist) { bestDist = d; bestLand = c; }
        }
      }
      player.canoe = false;
      if (bestLand >= 0) player.x = (bestLand + 0.5) * TILE;
      if (window.BGM) BGM.syncZone(currentZone);
      App.toast('🛶 카누에서 내려 선착장에 상륙했습니다!');
      return;
    }
    // Find nearest water column and launch 1 tile deeper into water so it never instantly auto-lands!
    let nearWc = wCols[0], bestD = 999;
    for (const wc of wCols) {
      const d = Math.abs(wc + 0.5 - curCol);
      if (d < bestD) { bestD = d; nearWc = wc; }
    }
    const inward = nearWc < curCol ? nearWc - 1 : nearWc + 1;
    const launchCol = wCols.includes(inward) ? inward : nearWc;

    player.bike = false;
    updateBikeButton();
    player.canoe = true;
    player.x = (launchCol + 0.5) * TILE;
    if (window.SFX) SFX.play('door');
    if (window.BGM) BGM.playTrack('healing');
    if (window.Extras) Extras.unlockTitle('🛶 의암호 카누 항해사');
    App.toast('🛶 춘천 물레길 카누 탑승! 물 위에서 [F]키로 낚시하거나 남쪽 [🏝️ 비밀 붕어섬]으로 노 저어 가 보세요!');
  }

  function setZone(zoneId, spawnX, spawnY) {
    if (!ZONES[zoneId]) zoneId = 'plaza';
    currentZone = zoneId;
    const z = ZONES[zoneId];
    if (z.indoor && player.bike) {
      player.bike = false;
      updateBikeButton();
    }
    if (z.indoor) player.canoe = false;
    if (z.isMyTent && window.Life) {
      Life.ensureState();
      const owned = App.state.myTent.furniture || ['bed_camp'];
      z.furniture = Life.TENT_FURNITURE.filter(f => owned.includes(f.id)).map(f => ({ c: f.c, r: f.r, tile: f.tile }));
    }
    const defX = z.indoor ? 10 * TILE : zoneId === 'plaza' ? 36 * TILE : zoneId === 'daeryong' ? 22 * TILE : zoneId === 'island_secret' ? 18 * TILE : 32 * TILE;
    const defY = z.indoor ? 11 * TILE : zoneId === 'plaza' ? 16 * TILE : zoneId === 'daeryong' ? 28 * TILE : zoneId === 'island_secret' ? 8 * TILE : 15 * TILE;
    player.x = spawnX ?? defX;
    player.y = spawnY ?? defY;
    // Keep canoe active if landing on water column, otherwise land on foot
    if (!z.indoor) {
      const col = Math.floor(player.x / TILE);
      player.canoe = (z.waterCols || []).includes(col) && !(z.bridges || []).some(br => player.y >= br.r1 * TILE && player.y <= (br.r2 + 1) * TILE);
    }
    player.trail = [];
    grassSteps = 0;
    encounterCooldown = 1.2;
    portalCooldown = 0.6;
    App.state.zone = zoneId;
    if (window.BGM) BGM.syncZone(zoneId);
    updateCamera();
    App.updateHUD();
    if (App.onZoneEnter) App.onZoneEnter(zoneId);
  }

  function getZone() { return currentZone; }

  function updateCamera() {
    const z = ZONES[currentZone];
    const mapW = z.cols * TILE;
    const mapH = z.rows * TILE;
    if (mapW <= VIEW_W) {
      camX = -(VIEW_W - mapW) / 2;
    } else {
      camX = Math.max(0, Math.min(mapW - VIEW_W, player.x - VIEW_W / 2));
    }
    if (mapH <= VIEW_H) {
      camY = -(VIEW_H - mapH) / 2;
    } else {
      camY = Math.max(0, Math.min(mapH - VIEW_H, player.y - VIEW_H / 2));
    }
  }

  function startLoop() {
    if (running) return;
    running = true;
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    animTick += dt;

    try {
      if (fadeTimer > 0) {
        fadeTimer = Math.max(0, fadeTimer - dt);
        if (pendingWarp && !pendingWarp.swapped && fadeTimer <= 0.18) {
          pendingWarp.swapped = true;
          setZone(pendingWarp.zoneId, pendingWarp.spawnX, pendingWarp.spawnY);
          if (pendingWarp.toastMsg) App.toast(pendingWarp.toastMsg);
        }
        if (fadeTimer === 0) pendingWarp = null;
      } else if (battleFlash > 0) {
        battleFlash = Math.max(0, battleFlash - dt);
      } else if (!isModalOpen()) {
        update(dt);
      }
      render();
    } catch (err) {
      console.error('World loop error:', err);
    }
  }

  function update(dt) {
    const z = ZONES[currentZone];
    const mapW = z.cols * TILE;
    const mapH = z.rows * TILE;

    if (encounterCooldown > 0) encounterCooldown -= dt;
    if (portalCooldown > 0) portalCooldown -= dt;

    let vx = 0, vy = 0;
    if (keys['arrowup'] || keys['w'] || touchDirs.up) vy -= 1;
    if (keys['arrowdown'] || keys['s'] || touchDirs.down) vy += 1;
    if (keys['arrowleft'] || keys['a'] || touchDirs.left) vx -= 1;
    if (keys['arrowright'] || keys['d'] || touchDirs.right) vx += 1;

    if (vx !== 0 || vy !== 0) {
      player.moving = true;
      const len = Math.hypot(vx, vy);
      vx /= len; vy /= len;
      if (Math.abs(vx) > Math.abs(vy)) player.dir = vx > 0 ? 'right' : 'left';
      else player.dir = vy > 0 ? 'down' : 'up';

      const bikeMult = window.Extras ? Extras.getBikeSpeedMult() : 1.0;
      const speed = player.canoe ? 245 : player.bike ? Math.round(330 * bikeMult) : 195;
      const minX = z.indoor ? 1.5 * TILE : 16;
      const maxX = z.indoor ? (z.cols - 1.5) * TILE : mapW - 16;
      const minY = z.indoor ? 2.5 * TILE : 16;
      const maxY = z.indoor ? (z.rows - 1.2) * TILE : mapH - 16;

      const nx = Math.max(minX, Math.min(maxX, player.x + vx * speed * dt));
      const ny = Math.max(minY, Math.min(maxY, player.y + vy * speed * dt));

      // Safety unstick if somehow overlapping a water shoreline edge while on foot
      if (!player.canoe && !z.indoor && collides(player.x, player.y)) {
        const dirToCenter = player.x < mapW / 2 ? 1 : -1;
        for (let step = 4; step <= 48; step += 4) {
          if (!collides(player.x + dirToCenter * step, player.y)) {
            player.x += dirToCenter * step;
            break;
          }
        }
      }

      if (!collides(nx, player.y)) player.x = nx;
      if (!collides(player.x, ny)) player.y = ny;

      // Auto-disembark canoe cleanly onto dry land (nudging full 11px hitbox clear of water!)
      if (player.canoe && !z.indoor) {
        const wCols = z.waterCols || [];
        const curCol = Math.floor(player.x / TILE);
        if (!wCols.includes(curCol)) {
          const leftCol = Math.floor((player.x - 13) / TILE);
          const rightCol = Math.floor((player.x + 13) / TILE);
          if (wCols.includes(leftCol)) player.x = curCol * TILE + 15;
          else if (wCols.includes(rightCol)) player.x = (curCol + 1) * TILE - 15;
          player.canoe = false;
          if (window.BGM) BGM.syncZone(currentZone);
          App.toast('🛶 카누에서 내려 육지에 상륙했습니다!');
        } else if (Math.random() < 0.35) {
          particles.push({ x: player.x + (Math.random() - 0.5) * 14, y: player.y + 12, life: 0.4, maxLife: 0.4, color: '#bae6fd', size: 4 });
        }
      }

      player.stepPhase += dt * (player.bike ? 13 : 8.5);
      player.trail.unshift({ x: player.x, y: player.y });
      if (player.trail.length > 26) player.trail.pop();

      if (player.bike && Math.random() < 0.35) {
        const sk = App.state.equippedBike || 'default';
        const pCol = sk === 'gold' ? '#fde047' : sk === 'neon' ? '#22d3ee' : sk === 'racing' ? '#f87171' : '#ffffff';
        particles.push({ x: player.x, y: player.y + 12, life: 0.35, maxLife: 0.35, color: pCol, size: 4 });
      }

      updateCamera();

      // Check building doors (outdoor -> indoor!)
      if (!z.indoor && portalCooldown <= 0) {
        for (const b of z.buildings) {
          if (!b.door) continue;
          const dx = Math.abs(player.x - (b.door.c + 0.5) * TILE);
          const dy = Math.abs(player.y - (b.door.r + 0.3) * TILE);
          if (dx < 24 && dy < 20) {
            warpWithFade(b.door.to, b.door.spawnX, b.door.spawnY, `${ZONES[b.door.to].name}에 입장했습니다!`);
            return;
          }
        }
        // Check zone portals (respecting teacher unit lock!)
        for (const p of z.portals) {
          if (player.x >= p.x && player.x <= p.x + p.w && player.y >= p.y && player.y <= p.y + p.h) {
            const targetZone = ZONES[p.to];
            const targetUnit = p.to === 'market' ? 1 : p.to === 'daeryong' ? 'daeryong' : (targetZone && targetZone.unit);
            if (targetUnit && window.Realtime && !Realtime.isUnitUnlocked(targetUnit)) {
              portalCooldown = 1.2;
              App.toast('🔒 선생님이 아직 해금하지 않은 지역입니다! (교사 대시보드에서 해금 가능)');
              return;
            }
            warpWithFade(p.to, p.spawnX, p.spawnY, `${ZONES[p.to].name}(으)로 이동했습니다!`);
            return;
          }
        }
      }

      // Check indoor exit mat (indoor -> outdoor!)
      if (z.indoor && z.exitMat && portalCooldown <= 0) {
        const em = z.exitMat;
        if (
          player.x >= em.c * TILE &&
          player.x <= (em.c + em.w) * TILE &&
          player.y >= em.r * TILE &&
          player.y <= (em.r + 1.2) * TILE
        ) {
          warpWithFade(em.to, em.spawnX, em.spawnY, `${ZONES[em.to].name}(으)로 나왔습니다!`);
          return;
        }
      }

      // Check wild grass encounter
      if (!z.indoor && inGrass(player.x, player.y)) {
        if (Math.random() < 0.22) {
          particles.push({ x: player.x + (Math.random() - 0.5) * 18, y: player.y + 8, life: 0.3, maxLife: 0.3, color: '#86efac', size: 4 });
        }
        if (encounterCooldown <= 0) {
          grassSteps += dt * (player.bike ? 1.4 : 1.0);
          if (grassSteps > 1.35 && Math.random() < 0.052) {
            grassSteps = 0;
            encounterCooldown = 3.2;
            triggerWildEncounter();
          }
        }
      }
    } else {
      player.moving = false;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      particles[i].life -= dt;
      if (particles[i].life <= 0) particles.splice(i, 1);
    }

    nearbyTarget = null;
    let bestDist = 56;
    for (const obj of z.interactables) {
      const d = Math.hypot(player.x - obj.x, player.y - obj.y);
      if (d < bestDist) {
        bestDist = d;
        nearbyTarget = obj;
      }
    }

    const hintEl = document.getElementById('interact-hint');
    if (nearbyTarget) {
      document.getElementById('interact-label').textContent = nearbyTarget.label;
      hintEl.classList.remove('hidden');
    } else if (isNearWater()) {
      const rodName = window.Life ? Life.getEquippedRod().name : '낚시대';
      document.getElementById('interact-label').textContent = `🌊 호숫가! [F] / Space: ${rodName} 던지기!`;
      hintEl.classList.remove('hidden');
    } else {
      hintEl.classList.add('hidden');
    }
  }

  function collides(px, py) {
    const r = 11;
    const z = ZONES[currentZone];

    if (z.indoor) {
      for (const f of z.furniture) {
        const fx = f.c * TILE, fy = f.r * TILE;
        if (px + r > fx + 2 && px - r < fx + TILE - 2 && py + r > fy + 4 && py - r < fy + TILE - 2) return true;
      }
      return false;
    }

    const onBridge = (z.bridges || []).some(br => py >= br.r1 * TILE + 6 && py <= (br.r2 + 1) * TILE - 6);
    if (!onBridge && !player.canoe) {
      for (const c of z.waterCols) {
        if (px - r < (c + 1) * TILE && px + r > c * TILE) return true;
      }
    }
    for (const t of z.trees) {
      const tx = t.c * TILE, ty = t.r * TILE;
      if (px + r > tx + 4 && px - r < tx + TILE - 4 && py + r > ty + 6 && py - r < ty + TILE - 2) return true;
    }
    for (const b of z.buildings) {
      const bx = b.c * TILE, by = b.r * TILE, bw = b.w * TILE, bh = b.h * TILE;
      // Leave doorway recess walkable so player steps smoothly into building doors!
      if (b.door) {
        const doorX = (b.door.c + 0.5) * TILE;
        if (Math.abs(px - doorX) < 20 && py > by + bh - 18) continue;
      }
      if (px + r > bx && px - r < bx + bw && py + r > by + 10 && py - r < by + bh) return true;
    }
    if (z.fountain) {
      const f = z.fountain;
      if (px + r > f.c * TILE && px - r < (f.c + f.w) * TILE && py + r > f.r * TILE && py - r < (f.r + f.h) * TILE) return true;
    }
    for (const cd of z.cauldrons) {
      const cx = cd.c * TILE, cy = cd.r * TILE;
      if (px + r > cx + 4 && px - r < cx + TILE - 4 && py + r > cy + 4 && py - r < cy + TILE - 4) return true;
    }
    return false;
  }

  function inGrass(px, py) {
    for (const g of ZONES[currentZone].grassZones) {
      if (px >= g.c * TILE && px <= (g.c + g.w) * TILE && py >= g.r * TILE && py <= (g.r + g.h) * TILE) return true;
    }
    return false;
  }

  function getCurrentUnit() {
    const z = ZONES[currentZone];
    if (!z) return 1;
    if (z.unit) return z.unit;
    if (currentZone === 'market' || currentZone === 'indoor_field_lab') return 1;
    if (currentZone === 'indoor_arena') return 'all';
    return 1;
  }

  function getUnitWildTable(unit) {
    const u = Number(unit) || 1;
    let wilds = (window.GAME_DATA && window.GAME_DATA.monsters || []).filter(m => m.wildUnit === u);
    if (!wilds.length) wilds = window.GAME_DATA.monsters.filter(m => m.wildUnit === 1);
    const ultra = wilds.filter(m => m.starter);
    const rare = wilds.filter(m => !m.starter && m.stage === 2);
    const common = wilds.filter(m => !m.starter && m.stage === 1);
    // Normalize tier weights if a unit has no starter
    const wUltra = ultra.length ? 6 : 0;
    const wRare = rare.length ? 22 : 0;
    const wCommon = 100 - wUltra - wRare;
    const entries = [];
    common.forEach(m => entries.push({ mon: m, tier: 'common', tierLabel: '🟢 일반', rate: +(wCommon / common.length).toFixed(1) }));
    rare.forEach(m => entries.push({ mon: m, tier: 'rare', tierLabel: '🔵 희귀 (진화형)', rate: +(wRare / rare.length).toFixed(1) }));
    ultra.forEach(m => entries.push({ mon: m, tier: 'ultra', tierLabel: '🟣 초희귀 (스타터)', rate: +(wUltra / ultra.length).toFixed(1) }));
    return { entries, common, rare, ultra, wCommon, wRare, wUltra };
  }

  function triggerWildEncounter() {
    Object.keys(keys).forEach(k => (keys[k] = false));
    const u = getCurrentUnit();
    const weather = window.Realtime ? Realtime.getEffectiveWeather() : 'sunny';
    const buff = window.Life ? Life.getActiveBuff() : null;
    let mon = null;
    let rarityTag = '';

    // Secret Bungeo Island & Weather-exclusive bonus spawns!
    if (currentZone === 'island_secret' && Math.random() < 0.75) {
      const aq = ['019', '020', '075', '116', '131', '163', '181'];
      mon = App.getMonsterDef(aq[Math.floor(Math.random() * aq.length)]);
      rarityTag = '🏝️ 붕어섬 특산 ';
    } else if (weather === 'rain' && Math.random() < 0.35) {
      const rainPool = ['019', '075', '076', '116', '163', '016'];
      mon = App.getMonsterDef(rainPool[Math.floor(Math.random() * rainPool.length)]);
      rarityTag = '🌧️ 우천 출현 ';
    } else if (weather === 'meteor' && Math.random() < 0.35) {
      const starPool = ['134', '135', '172', '181', '187', '190'];
      mon = App.getMonsterDef(starPool[Math.floor(Math.random() * starPool.length)]);
      rarityTag = '🌠 유성우 출현 ';
    }

    if (!mon) {
      const tbl = getUnitWildTable(u);
      const roll = Math.random() * 100;
      let pool = tbl.common;
      if (tbl.ultra.length && roll < tbl.wUltra) {
        pool = tbl.ultra;
        rarityTag = '🟣 초희귀 ';
      } else if (tbl.rare.length && roll < tbl.wUltra + tbl.wRare) {
        pool = tbl.rare;
        rarityTag = '🔵 희귀 ';
      }
      if (!pool.length) pool = tbl.entries.map(e => e.mon);
      mon = pool[Math.floor(Math.random() * pool.length)];
    }
    // 📈 단원이 올라갈수록 야생 몬스터도 강해짐 (Ⅰ단원 Lv1~3 → Ⅷ단원 Lv22~24, 2단계 몬스터는 +3)
    const baseLv = typeof u === 'number' ? 3 * u - 2 : 20;
    const lv = baseLv + (mon.stage === 2 ? 3 : 0) + Math.floor(Math.random() * 3);

    const shinyChance = (buff && buff.kind === 'shiny') ? 0.15 : currentZone === 'island_secret' ? 0.10 : 0.05;
    const isShiny = Math.random() < shinyChance;
    battleFlash = 0.55;
    setTimeout(() => {
      Battle.start(
        { id: mon.id, lv },
        { unit: u, isShiny, title: `${isShiny ? '✨ 반짝이 ' : rarityTag}${u}단원 야생 ${mon.name} 조우!` }
      );
    }, 520);
  }

  function render() {
    ctx.imageSmoothingEnabled = false;
    const z = ZONES[currentZone];
    const animFrame = Math.floor(animTick * 2.5);

    ctx.fillStyle = z.indoor ? '#111827' : '#183018';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.save();
    ctx.translate(-Math.round(camX), -Math.round(camY));

    if (z.indoor) {
      renderIndoor(z, animFrame);
    } else {
      renderOutdoor(z, animFrame);
    }

    // Y-Sorted Entities (NPCs, Partner Monster, Player)
    const entities = [];

    for (const obj of z.interactables) {
      if (obj.invisible) {
        if (obj.questPulse) {
          entities.push({
            y: obj.y - 10,
            draw: () => {
              const exY = obj.y - 44 - (animFrame % 2) * 3;
              ctx.fillStyle = '#182028';
              ctx.fillRect(obj.x - 10, exY - 2, 20, 20);
              ctx.fillStyle = '#facc15';
              ctx.fillRect(obj.x - 8, exY, 16, 16);
              ctx.fillStyle = '#182028';
              ctx.font = 'bold 12px monospace';
              ctx.textAlign = 'center';
              ctx.fillText('!', obj.x, exY + 12);
              ctx.textAlign = 'left';
            }
          });
        }
        continue;
      }
      entities.push({
        y: obj.y,
        draw: () => {
          if (obj.isSign) {
            ctx.drawImage(PixelArt.getTile('sign'), obj.x - 16, obj.y - 16, 32, 32);
          } else if (obj.isChest) {
            const opened = (App.state.openedChests || []).includes(obj.id);
            ctx.drawImage(PixelArt.getTile(opened ? 'chest_open' : 'chest_closed', animFrame), obj.x - 16, obj.y - 16, 32, 32);
          } else if (obj.isGacha) {
            ctx.drawImage(PixelArt.getTile('gacha_machine', animFrame), obj.x - 18, obj.y - 22, 36, 36);
          } else if (obj.isMelody) {
            ctx.drawImage(PixelArt.getTile('melody_board', animFrame), obj.x - 16, obj.y - 16, 32, 32);
          } else if (obj.isCampfire) {
            ctx.drawImage(PixelArt.getTile('campfire', animFrame), obj.x - 18, obj.y - 18, 36, 36);
          } else if (obj.isBug) {
            const bob = Math.sin(animTick * 5) * 4;
            ctx.drawImage(PixelArt.getTile('bug_spot', animFrame), obj.x - 16, obj.y - 18 + bob, 32, 32);
          } else if (obj.isFossil) {
            ctx.drawImage(PixelArt.getTile('fossil_crack', animFrame), obj.x - 16, obj.y - 16, 32, 32);
          } else if (obj.isFishing || obj.isCanoeDock) {
            ctx.drawImage(PixelArt.getTile('sign'), obj.x - 14, obj.y - 16, 28, 28);
          } else if (obj.isPlot) {
            const plot = (App.state.orchard || {})[obj.id];
            const stg = window.Life ? Life.getPlotStage(plot) : 0;
            const tName = stg === 0 ? 'soil_plot' : stg === 1 ? 'tree_sprout' : stg === 2 ? 'tree_sapling' : `tree_fruit_${(plot && plot.seedId) || 'apple'}`;
            const sz = stg >= 3 ? 44 : 34;
            ctx.drawImage(PixelArt.getTile(tName, animFrame), obj.x - sz / 2, obj.y - sz + 14, sz, sz);
          } else {
            ctx.fillStyle = 'rgba(0,0,0,0.24)';
            ctx.fillRect(obj.x - 10, obj.y + 12, 20, 6);
            const npcSpr = PixelArt.getCharSprite(obj.charId, obj.dir || 'down', 0, false);
            ctx.drawImage(npcSpr, obj.x - 18, obj.y - 22, 36, 40);
            if (obj.id === 'boss_daechung' || obj.id === 'lab_assistant') {
              const exY = obj.y - 38 - (animFrame % 2) * 3;
              ctx.fillStyle = '#182028';
              ctx.fillRect(obj.x - 8, exY - 2, 16, 16);
              ctx.fillStyle = obj.id === 'boss_daechung' ? '#ef4444' : '#facc15';
              ctx.fillRect(obj.x - 6, exY, 12, 12);
              ctx.fillStyle = '#182028';
              ctx.font = 'bold 11px monospace';
              ctx.textAlign = 'center';
              ctx.fillText('!', obj.x, exY + 10);
              ctx.textAlign = 'left';
            }
          }
          ctx.font = 'bold 11px monospace';
          const tw = ctx.measureText(obj.name).width + 10;
          ctx.fillStyle = 'rgba(20, 24, 32, 0.85)';
          ctx.fillRect(obj.x - tw / 2, obj.y + 18, tw, 16);
          ctx.fillStyle = '#f8fafc';
          ctx.textAlign = 'center';
          ctx.fillText(obj.name, obj.x, obj.y + 30);
          ctx.textAlign = 'left';
        }
      });
    }

    // Partner Monster (Pixel follower)
    const activeMon = App.getActiveMonster();
    if (activeMon && player.trail.length > 10) {
      const mDef = App.getMonsterDef(activeMon.id);
      const pos = player.trail[Math.min(16, player.trail.length - 1)];
      entities.push({
        y: pos.y,
        draw: () => {
          const rawImg = getSprite(mDef.sprite);
          const pixMon = PixelArt.getPixelMonster(rawImg, mDef.id);
          const hop = player.moving ? (Math.floor(player.stepPhase) % 2) * 4 : (animFrame % 2) * 2;
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(pos.x - 10, pos.y + 12, 20, 5);
          if (pixMon) ctx.drawImage(pixMon, pos.x - 18, pos.y - 18 - hop, 36, 36);
        }
      });
    }

    // Render 30-Student Classroom Lakeside Tent Village in Plaza Camping Zone!
    if (currentZone === 'plaza' && window.Realtime && Realtime.getClassTents) {
      const tents = Realtime.getClassTents().slice(0, 12);
      tents.forEach((ct, idx) => {
        const col = 10 + (idx % 3) * 3.2;
        const row = 34 + Math.floor(idx / 3) * 3.2;
        const tx = col * TILE, ty = row * TILE;
        entities.push({
          y: ty,
          draw: () => {
            ctx.drawImage(PixelArt.getTile(`tent_${ct.color || 'blue'}`), tx - 24, ty - 28, 48, 44);
            const label = `⛺ ${ct.ownerName}`;
            ctx.font = 'bold 10px monospace';
            const lw = ctx.measureText(label).width + 8;
            ctx.fillStyle = 'rgba(15,23,42,0.82)';
            ctx.fillRect(tx - lw / 2, ty + 14, lw, 14);
            ctx.fillStyle = '#fde68a';
            ctx.textAlign = 'center';
            ctx.fillText(label, tx, ty + 24);
            ctx.textAlign = 'left';
          }
        });
      });
    }

    // Connected Classmates in Same Zone (30-student Realtime Multiplayer Avatars!)
    if (window.Realtime && Realtime.getZonePeers) {
      const peers = Realtime.getZonePeers(currentZone);
      for (const peer of peers) {
        entities.push({
          y: peer.y,
          draw: () => {
            const pSpr = PixelArt.getCharSprite(peer.hero || 'minwoo', peer.dir || 'down', animFrame % 2, !!peer.bike, peer.bikeSkin || 'default', !!peer.canoe);
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.fillRect(peer.x - 11, peer.y + 13, 22, 6);
            ctx.drawImage(pSpr, peer.x - 18, peer.y - 22, 36, 40);
            const pTag = `${peer.title ? '[' + peer.title + '] ' : ''}${peer.name || '친구'}`;
            ctx.font = 'bold 10px monospace';
            const ptw = ctx.measureText(pTag).width + 10;
            ctx.fillStyle = 'rgba(12, 74, 110, 0.86)';
            ctx.fillRect(peer.x - ptw / 2, peer.y - 40, ptw, 15);
            ctx.fillStyle = '#7dd3fc';
            ctx.textAlign = 'center';
            ctx.fillText(pTag, peer.x, peer.y - 29);
            ctx.textAlign = 'left';
          }
        });
      }
    }

    // Player
    entities.push({
      y: player.y,
      draw: () => {
        const hero = App.getHeroDef();
        const step = player.moving ? (Math.floor(player.stepPhase) % 2) + 1 : 0;
        const spr = PixelArt.getCharSprite(hero.id, player.dir, step, player.bike, App.state.equippedBike || 'default', player.canoe);
        const hop = player.moving ? (step === 1 ? 2 : 0) : 0;
        ctx.fillStyle = 'rgba(0,0,0,0.26)';
        ctx.fillRect(player.x - 11, player.y + 13, 22, 6);
        ctx.drawImage(spr, player.x - 18, player.y - 22 - hop, 36, 40);
        // Show player equipped title + name above head!
        const tag = `${App.state.equippedTitle ? '[' + App.state.equippedTitle + '] ' : ''}${App.getPlayerName()}`;
        ctx.font = 'bold 10.5px monospace';
        const tw = ctx.measureText(tag).width + 10;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
        ctx.fillRect(player.x - tw / 2, player.y - 40 - hop, tw, 15);
        ctx.fillStyle = '#fde047';
        ctx.textAlign = 'center';
        ctx.fillText(tag, player.x, player.y - 29 - hop);
        ctx.textAlign = 'left';
      }
    });

    entities.sort((a, b) => a.y - b.y);
    entities.forEach(e => e.draw());

    // Square pixel particles
    for (const pt of particles) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }

    ctx.restore();

    // Live Weather & Day/Sunset/Rain/Meteor Night Overlay (outdoor only!)
    if (!z.indoor) {
      renderWeatherOverlay();
      drawMinimap(z);
    }

    // Classic Wild Battle Flash
    if (battleFlash > 0) {
      const flicker = Math.floor(battleFlash * 16) % 2 === 0;
      ctx.fillStyle = flicker ? 'rgba(255,255,255,0.85)' : 'rgba(15,23,42,0.75)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }

    // Door / Zone Transition Black Fade
    if (fadeTimer > 0) {
      const alpha = fadeTimer > 0.18 ? (0.36 - fadeTimer) / 0.18 : fadeTimer / 0.18;
      ctx.fillStyle = `rgba(10, 14, 24, ${Math.min(1, alpha)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  function renderIndoor(z, animFrame) {
    const mapW = z.cols * TILE, mapH = z.rows * TILE;
    // Outer room border frame
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6, -6, mapW + 12, mapH + 12);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.strokeRect(-4, -4, mapW + 8, mapH + 8);

    const floorT = PixelArt.getTile(z.floorTile);
    const wallT = PixelArt.getTile(z.wallTile);
    for (let r = 0; r < z.rows; r++) {
      for (let c = 0; c < z.cols; c++) {
        if (r < 2) {
          ctx.drawImage(wallT, c * TILE, r * TILE, TILE, TILE);
        } else if (c === 0 || c === z.cols - 1 || r === z.rows - 1) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
        } else {
          ctx.drawImage(floorT, c * TILE, r * TILE, TILE, TILE);
        }
      }
    }

    // Exit Doormat
    if (z.exitMat) {
      const em = z.exitMat;
      const matT = PixelArt.getTile('doormat');
      for (let i = 0; i < em.w; i++) {
        ctx.drawImage(matT, (em.c + i) * TILE, em.r * TILE, TILE, TILE);
      }
      ctx.fillStyle = 'rgba(15,23,42,0.8)';
      ctx.fillRect(em.c * TILE - 4, (em.r + 1) * TILE - 2, em.w * TILE + 8, 16);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('▼ 밖으로 나가기', (em.c + em.w / 2) * TILE, (em.r + 1) * TILE + 10);
      ctx.textAlign = 'left';
    }

    // Indoor Furniture
    for (const f of z.furniture) {
      ctx.drawImage(PixelArt.getTile(f.tile, animFrame), f.c * TILE, f.r * TILE, TILE, TILE);
    }

    // Room Title Banner at top wall
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(mapW / 2 - 140, 10, 280, 26);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(z.name, mapW / 2, 28);
    ctx.textAlign = 'left';
  }

  function renderOutdoor(z, animFrame) {
    // Only draw tiles inside current scrolling camera viewport!
    const cStart = Math.max(0, Math.floor(camX / TILE) - 1);
    const cEnd = Math.min(z.cols - 1, Math.ceil((camX + VIEW_W) / TILE) + 1);
    const rStart = Math.max(0, Math.floor(camY / TILE) - 1);
    const rEnd = Math.min(z.rows - 1, Math.ceil((camY + VIEW_H) / TILE) + 1);

    const baseTile = PixelArt.getTile(z.baseTile);
    const waterTile = PixelArt.getTile('water', animFrame);
    const bikeTile = PixelArt.getTile('bike_path');
    const railTile = PixelArt.getTile('rail_v');

    for (let r = rStart; r <= rEnd; r++) {
      for (let c = cStart; c <= cEnd; c++) {
        if (z.waterCols.includes(c)) {
          const isBr = (z.bridges || []).some(br => r >= br.r1 && r <= br.r2);
          if (isBr) {
            ctx.fillStyle = '#92400e';
            ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
            ctx.fillStyle = '#b45309';
            ctx.fillRect(c * TILE + 2, r * TILE + 3, TILE - 4, TILE - 6);
            ctx.fillStyle = '#78350f';
            ctx.fillRect(c * TILE, r * TILE + 15, TILE, 2);
            if (r === (z.bridges[0] && z.bridges[0].r1)) {
              ctx.fillStyle = '#451a03';
              ctx.fillRect(c * TILE, r * TILE, TILE, 4);
            }
            if (r === (z.bridges[0] && z.bridges[0].r2)) {
              ctx.fillStyle = '#451a03';
              ctx.fillRect(c * TILE, (r + 1) * TILE - 4, TILE, 4);
            }
          } else {
            ctx.drawImage(waterTile, c * TILE, r * TILE, TILE, TILE);
          }
        } else if (z.bikeCols && z.bikeCols.includes(c)) {
          ctx.drawImage(bikeTile, c * TILE, r * TILE, TILE, TILE);
        } else {
          ctx.drawImage(baseTile, c * TILE, r * TILE, TILE, TILE);
        }
      }
    }

    // Paved Paths
    for (const p of z.paths) {
      const pTile = PixelArt.getTile(p.tile);
      const rc0 = Math.max(cStart, p.c), rc1 = Math.min(cEnd, p.c + p.w - 1);
      const rr0 = Math.max(rStart, p.r), rr1 = Math.min(rEnd, p.r + p.h - 1);
      for (let r = rr0; r <= rr1; r++) {
        for (let c = rc0; c <= rc1; c++) {
          ctx.drawImage(pTile, c * TILE, r * TILE, TILE, TILE);
        }
      }
    }

    // 경춘선 Railway track!
    if (z.railCols && z.railCols.length) {
      for (const c of z.railCols) {
        if (c < cStart || c > cEnd) continue;
        for (let r = Math.max(rStart, z.railStartRow || 0); r <= rEnd; r++) {
          ctx.drawImage(railTile, c * TILE, r * TILE, TILE, TILE);
        }
      }
    }

    // Uiam Lake & Bike Path Labels
    if (currentZone === 'plaza') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(2 * TILE, 23 * TILE, 110, 26);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 13px monospace';
      ctx.fillText('🌊 의암호', 2 * TILE + 12, 23 * TILE + 18);

      ctx.fillStyle = 'rgba(124, 45, 18, 0.85)';
      ctx.fillRect(6.5 * TILE, 15 * TILE, 118, 22);
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('🚲 의암호 자전거길', 6.5 * TILE + 6, 15 * TILE + 15);
    }

    // Flowers
    const flowerTile = PixelArt.getTile('grass_flower', animFrame);
    for (const fl of z.flowers) {
      if (fl.c >= cStart && fl.c <= cEnd && fl.r >= rStart && fl.r <= rEnd) {
        ctx.drawImage(flowerTile, fl.c * TILE, fl.r * TILE, TILE, TILE);
      }
    }

    // Tall Grass Zones
    const grassTile = PixelArt.getTile('tall_grass', animFrame);
    for (const g of z.grassZones) {
      const gc0 = Math.max(cStart, g.c), gc1 = Math.min(cEnd, g.c + g.w - 1);
      const gr0 = Math.max(rStart, g.r), gr1 = Math.min(rEnd, g.r + g.h - 1);
      for (let r = gr0; r <= gr1; r++) {
        for (let c = gc0; c <= gc1; c++) {
          ctx.drawImage(grassTile, c * TILE, r * TILE, TILE, TILE);
        }
      }
      ctx.strokeStyle = '#184818';
      ctx.lineWidth = 2;
      ctx.strokeRect(g.c * TILE + 1, g.r * TILE + 1, g.w * TILE - 2, g.h * TILE - 2);
      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = 'rgba(20, 48, 24, 0.82)';
      ctx.fillRect(g.c * TILE + 6, g.r * TILE + 4, ctx.measureText(g.label).width + 14, 18);
      ctx.fillStyle = '#d9f99d';
      ctx.fillText(g.label, g.c * TILE + 12, g.r * TILE + 16);
    }

    // Fountain
    if (z.fountain) {
      const f = z.fountain;
      const fx = f.c * TILE, fy = f.r * TILE, fw = f.w * TILE, fh = f.h * TILE;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(fx - 2, fy - 2, fw + 4, fh + 4);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(fx, fy, fw, fh);
      for (let r = 0; r < f.h; r++) {
        for (let c = 0; c < f.w; c++) {
          ctx.drawImage(waterTile, fx + 8 + c * (TILE - 4), fy + 8 + r * (TILE - 5), TILE - 4, TILE - 5);
        }
      }
      const sp = (animFrame % 2) * 3;
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(fx + fw / 2 - 4, fy + fh / 2 - 12 - sp, 8, 12 + sp);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(fx + fw / 2 - 8, fy + fh / 2 - 14 - sp, 16, 4);
    }

    // Trees
    const treeTile = PixelArt.getTile('tree');
    for (const t of z.trees) {
      if (t.c >= cStart && t.c <= cEnd && t.r >= rStart && t.r <= rEnd) {
        ctx.drawImage(treeTile, t.c * TILE, t.r * TILE, TILE, TILE);
      }
    }

    // Buildings (with glowing door mat indicator on enterable buildings!)
    for (const b of z.buildings) {
      PixelArt.drawPixelBuilding(ctx, b.c * TILE, b.r * TILE, b.w * TILE, b.h * TILE, b.style, b.label);
      if (b.door) {
        const dx = b.door.c * TILE;
        const dy = (b.r + b.h) * TILE;
        ctx.drawImage(PixelArt.getTile('doormat'), dx, dy, TILE, 18);
      }
    }

    // Props (Lamps, Benches) & Cauldrons
    for (const pr of (z.props || [])) {
      if (pr.c >= cStart && pr.c <= cEnd && pr.r >= rStart && pr.r <= rEnd) {
        ctx.drawImage(PixelArt.getTile(pr.tile, animFrame), pr.c * TILE, pr.r * TILE, TILE, TILE);
      }
    }
    const cauldTile = PixelArt.getTile('cauldron', animFrame);
    for (const cd of z.cauldrons) {
      ctx.drawImage(cauldTile, cd.c * TILE, cd.r * TILE, TILE, TILE);
    }

    // Boss Arena border in Market
    if (currentZone === 'market') {
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3;
      ctx.strokeRect(53 * TILE + 4, 18 * TILE + 4, 12 * TILE - 8, 12 * TILE - 8);
    }

    // Portals
    for (const p of z.portals) {
      const pulse = (animFrame % 2) * 3;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      const bx = Math.max(10, Math.min(z.cols * TILE - 172, p.x + p.w / 2 - 80));
      const by = p.y < 100
        ? p.y + 52 + pulse
        : p.y > (z.rows - 4) * TILE
        ? p.y - 36 - pulse
        : p.y + p.h / 2 - 12;
      ctx.fillStyle = '#182028';
      ctx.fillRect(bx - 2, by - 2, 164, 28);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(bx, by, 160, 24);
      ctx.fillStyle = '#182028';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.label, bx + 80, by + 16);
      ctx.textAlign = 'left';
    }
  }

  function drawMinimap(z) {
    const mw = 152, mh = 104;
    const mx = VIEW_W - mw - 12, my = 12;
    ctx.fillStyle = '#182028';
    ctx.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
    ctx.fillStyle = '#2d4a36';
    ctx.fillRect(mx, my, mw, mh);

    const sx = mw / z.cols, sy = mh / z.rows;
    for (const c of z.waterCols) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(mx + c * sx, my, Math.ceil(sx), mh);
    }
    for (const p of z.paths) {
      ctx.fillStyle = '#d6d3d1';
      ctx.fillRect(mx + p.c * sx, my + p.r * sy, p.w * sx, p.h * sy);
    }
    for (const g of z.grassZones) {
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(mx + g.c * sx, my + g.r * sy, g.w * sx, g.h * sy);
    }
    for (const b of z.buildings) {
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(mx + b.c * sx, my + b.r * sy, b.w * sx, b.h * sy);
    }
    // Current camera viewport box on minimap
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(mx + (camX / TILE) * sx, my + (camY / TILE) * sy, (VIEW_W / TILE) * sx, (VIEW_H / TILE) * sy);

    // Connected classmates blue dots on minimap
    if (window.Realtime && Realtime.getZonePeers) {
      ctx.fillStyle = '#38bdf8';
      for (const peer of Realtime.getZonePeers(currentZone)) {
        ctx.fillRect(mx + (peer.x / TILE) * sx - 2, my + (peer.y / TILE) * sy - 2, 4, 4);
      }
    }

    // Player red pixel dot
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(mx + (player.x / TILE) * sx - 2, my + (player.y / TILE) * sy - 2, 5, 5);
  }

  function renderWeatherOverlay() {
    const w = window.Realtime ? Realtime.getEffectiveWeather() : 'sunny';
    if (w === 'sunset') {
      ctx.fillStyle = 'rgba(234, 88, 12, 0.16)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    } else if (w === 'rain') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
      for (let i = 0; i < 65; i++) {
        const rx = ((i * 73 + Math.floor(animTick * 240)) % (VIEW_W + 60)) - 30;
        const ry = ((i * 53 + Math.floor(animTick * 480)) % VIEW_H);
        ctx.fillRect(rx, ry, 2, 11);
      }
    } else if (w === 'meteor') {
      ctx.fillStyle = 'rgba(15, 23, 62, 0.36)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      // Twinkling fireflies & shooting stars
      for (let i = 0; i < 24; i++) {
        const fx = (i * 97 + Math.sin(animTick * 1.4 + i) * 18 + VIEW_W) % VIEW_W;
        const fy = (i * 61 + Math.cos(animTick * 1.1 + i) * 14 + VIEW_H) % VIEW_H;
        const a = 0.45 + 0.55 * Math.sin(animTick * 4 + i);
        ctx.fillStyle = `rgba(253, 224, 71, ${a.toFixed(2)})`;
        ctx.fillRect(fx, fy, 4, 4);
      }
      // Periodic shooting star streak
      const phase = (animTick * 0.45) % 1;
      if (phase < 0.25) {
        const p = phase / 0.25;
        const sx = 180 + p * 420, sy = 40 + p * 140;
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - 48, sy - 16);
        ctx.stroke();
      }
    }
    const badge = {
      sunny: '☀️ 맑은 춘천',
      sunset: '🌅 의암호 노을',
      rain: '🌧️ 비 (수생·전기몬 UP!)',
      meteor: '🌠 유성우 밤 (우주·발광몬 UP!)'
    }[w] || '☀️ 맑음';
    ctx.font = 'bold 12px monospace';
    const bw = ctx.measureText(badge).width + 18;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(12, 12, bw, 24);
    ctx.strokeStyle = w === 'meteor' ? '#facc15' : w === 'rain' ? '#38bdf8' : '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(12, 12, bw, 24);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(badge, 21, 28);
  }

  function isNearWater() {
    const z = ZONES[currentZone];
    if (!z || z.indoor) return false;
    if (player.canoe) return true;
    const pCol = player.x / TILE;
    for (const wc of (z.waterCols || [])) {
      if (Math.abs(pCol - (wc + 0.5)) <= 2.3) return true;
    }
    if (z.fountain) {
      const f = z.fountain;
      const fx = (f.c + f.w / 2) * TILE, fy = (f.r + f.h / 2) * TILE;
      if (Math.hypot(player.x - fx, player.y - fy) <= (f.w / 2 + 1.8) * TILE) return true;
    }
    return false;
  }

  function canUseNet() {
    const z = ZONES[currentZone];
    return !!(z && !z.indoor && !player.canoe);
  }

  function playNetSwing() {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      particles.push({
        x: player.x + Math.cos(a) * 20,
        y: player.y + Math.sin(a) * 20,
        life: 0.45,
        maxLife: 0.45,
        color: i % 2 === 0 ? '#4ade80' : '#fde047',
        size: 5
      });
    }
  }

  function getPlayerPos() {
    return { x: player.x, y: player.y, dir: player.dir, bike: player.bike, canoe: player.canoe };
  }

  return { init, startLoop, setZone, getZone, getCurrentUnit, getUnitWildTable, getPlayerPos, isNearWater, canUseNet, playNetSwing, toggleBike, boardCanoe, warpWithFade, ZONES };
})();
