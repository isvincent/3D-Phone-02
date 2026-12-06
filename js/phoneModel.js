import * as THREE from 'three';

// 建立圓角矩形 Shape 輔助函式
function createRoundedRectShape(width, height, radius) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

// 產生程序化 PCB 電路走線貼圖
function createPcbTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0d261c';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#c89d3c';
  ctx.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    const sx = (i * 37) % 480 + 16;
    const sy = (i * 73) % 480 + 16;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 40, sy);
    ctx.lineTo(sx + 68, sy + 28);
    ctx.lineTo(sx + 68, sy + 85);
    ctx.stroke();

    ctx.fillStyle = '#e5b84b';
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 產生程序化繁體中文高密度電池標籤貼圖
function createBatteryLabelTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 0, 512, 768);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 476, 732);

  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(42, 52, 92, 8);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px "Noto Sans TC", sans-serif';
  ctx.fillText('二次鋰離子高密度電池組', 42, 112);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '24px "JetBrains Mono", monospace';
  ctx.fillText('SILICON-CARBON ANODE CELL', 42, 152);

  const specs = [
    ['額定容量', '4685 mAh / 18.22 Wh'],
    ['標稱電壓', '3.89 V DC'],
    ['充電限制電壓', '4.48 V DC'],
    ['快充支援', '45W PD / 25W MagSafe'],
    ['循環壽命', '≥ 1000 次 (80% 健康度)']
  ];

  specs.forEach(([k, v], i) => {
    const y = 240 + i * 68;
    ctx.fillStyle = '#64748b';
    ctx.font = '22px "Noto Sans TC", sans-serif';
    ctx.fillText(k, 42, y);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.fillText(v, 42, y + 32);
  });

  // 底部安全認證與正負極標示
  ctx.strokeStyle = '#f0983e';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 610, 428, 96);
  ctx.fillStyle = '#f0983e';
  ctx.font = 'bold 22px "Noto Sans TC", sans-serif';
  ctx.fillText('⚠ 精密電芯 · 嚴禁穿刺或高溫拆解', 64, 666);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 產生 SoC 晶片頂部雷雕貼圖
function createChipTopTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#14181f';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 236, 236);

  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'center';
  ctx.font = 'bold 42px "JetBrains Mono", monospace';
  ctx.fillText('A19 PRO', 128, 108);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '22px "JetBrains Mono", monospace';
  ctx.fillText('3nm N3E · NPU', 128, 148);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '18px "JetBrains Mono", monospace';
  ctx.fillText('TW-2648-X9', 128, 192);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class PhoneTeardownModel {
  constructor(displaySystem) {
    this.displaySystem = displaySystem;
    this.root = new THREE.Group();
    this.root.position.set(0, 2.35, 0);
    // 微傾仰角展示，兼具正面觀察與側向爆炸層次立體感
    this.root.rotation.x = 0.22;

    this.phoneWidth = 2.4;
    this.phoneLength = 4.95;
    this.cornerRadius = 0.34;

    this.layers = [];
    this.guideLines = [];
    this.selectableMeshes = [];

    this.hapticWeightMesh = null;
    this.oisLensGroup = null;
    this.coilEnergyRing = null;
    this.socGlowMesh = null;

    this.buildLayers();
    this.buildAlignmentGuides();
  }

  registerLayer(group, meta) {
    const index = this.layers.length;
    group.userData = {
      type: 'phone-layer',
      layerIndex: index,
      ...meta
    };
    group.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.userData.type = 'phone-layer';
        child.userData.layerIndex = index;
        // 儲存原始自發光以便高亮選取時還原
        if (child.material && child.material.emissive) {
          child.userData.origEmissive = child.material.emissive.clone();
          child.userData.origEmissiveIntensity = child.material.emissiveIntensity ?? 1;
        }
        this.selectableMeshes.push(child);
      }
    });

    this.root.add(group);
    this.layers.push({
      index,
      group,
      closedY: meta.closedY,
      explodedY: meta.explodedY,
      meta
    });
  }

  buildLayers() {
    const W = this.phoneWidth;
    const L = this.phoneLength;
    const R = this.cornerRadius;

    // =========================================================
    // L1: 超瓷晶 OLED 觸控螢幕總成 (最上層)
    // =========================================================
    const layer1 = new THREE.Group();
    const bezelShape = createRoundedRectShape(W, L, R);
    const bezelGeo = new THREE.ExtrudeGeometry(bezelShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 3
    });
    bezelGeo.rotateX(Math.PI / 2);
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x11161f,
      roughness: 0.2,
      metalness: 0.8
    });
    const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
    layer1.add(bezelMesh);

    // OLED 發光面板
    const screenGeo = new THREE.PlaneGeometry(W - 0.18, L - 0.22);
    screenGeo.rotateX(-Math.PI / 2);
    const screenMat = new THREE.MeshStandardMaterial({
      map: this.displaySystem.phoneTexture,
      emissiveMap: this.displaySystem.phoneTexture,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.88,
      roughness: 0.12,
      metalness: 0.1
    });
    const screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenMesh.position.y = 0.022;
    layer1.add(screenMesh);

    // 表面超瓷晶玻璃透明反光層
    const glassGeo = new THREE.PlaneGeometry(W - 0.08, L - 0.1);
    glassGeo.rotateX(-Math.PI / 2);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.16,
      roughness: 0.05,
      transmission: 0.6,
      reflectivity: 0.95
    });
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.position.y = 0.032;
    layer1.add(glassMesh);

    // 底部螢幕驅動柔性排線 (FPC)
    const fpcMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.03, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xd9822b, roughness: 0.4, metalness: 0.65 })
    );
    fpcMesh.position.set(-0.35, -0.055, L / 2 - 0.55);
    layer1.add(fpcMesh);

    this.registerLayer(layer1, {
      id: 'layer-screen',
      code: 'L1',
      name: '超瓷晶 OLED 觸控螢幕',
      sub: 'LTPO 120Hz 柔性面板與觸控總成',
      desc: '採用第二代超瓷晶玻璃防護層與雙層串聯 LTPO OLED 發光結構，支援 1–120Hz 自適應更新率、2000 尼特峰值亮度與動態島光學感測開孔。',
      specs: [
        ['解析度', '2868 × 1320 px'],
        ['更新率', '1–120Hz LTPO'],
        ['峰值亮度', '2000 nits HDR'],
        ['防護材質', '奈米超瓷晶玻璃']
      ],
      closedY: 0.24,
      explodedY: 2.25
    });

    // =========================================================
    // L2: 紫銅均溫散熱板與中框屏蔽罩
    // =========================================================
    const layer2 = new THREE.Group();
    const shieldFrame = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.16, 0.035, L - 0.24),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.38, metalness: 0.85 })
    );
    layer2.add(shieldFrame);

    // 紫銅均溫板 (Vapor Chamber)
    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xc86d44,
      roughness: 0.26,
      metalness: 0.92
    });
    const vcMain = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.05, 2.85), copperMat);
    vcMain.position.set(0.12, 0.02, -0.15);
    layer2.add(vcMain);

    // 散熱微流道肋條
    for (let i = -3; i <= 3; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.062, 0.06), copperMat);
      fin.position.set(0.12, 0.025, -0.15 + i * 0.36);
      layer2.add(fin);
    }

    // 石墨烯散熱膜區塊
    const graphiteMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.045, 1.35),
      new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.55, metalness: 0.45 })
    );
    graphiteMesh.position.set(0, 0.015, 1.65);
    layer2.add(graphiteMesh);

    this.registerLayer(layer2, {
      id: 'layer-vapor',
      code: 'L2',
      name: '紫銅均溫散熱板與中框',
      sub: '真空腔均溫板 + 多層石墨烯散熱膜',
      desc: '透過真空紫銅微流道相變化循環，將 3nm SoC 與 5G 射頻晶片產生的高熱迅速導引至航太鋁金屬內中框，降低高負載遊戲與錄影時的熱降頻。',
      specs: [
        ['散熱面積', '4,850 mm² VC'],
        ['導熱介質', '真空純水微毛細管'],
        ['輔助材質', '航太再生鋁中框'],
        ['熱阻降低', '較上代提升 28%']
      ],
      closedY: 0.15,
      explodedY: 1.48
    });

    // =========================================================
    // L3: 雙層堆疊 3nm 邏輯主機板 (PCB & SoC)
    // =========================================================
    const layer3 = new THREE.Group();
    const pcbMat = new THREE.MeshStandardMaterial({
      map: createPcbTexture(),
      roughness: 0.42,
      metalness: 0.35
    });

    // L 型主機板幾何組合
    const pcbTop = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 2.35), pcbMat);
    pcbTop.position.set(0.45, 0, -0.85);
    layer3.add(pcbTop);

    const pcbSide = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 1.75), pcbMat);
    pcbSide.position.set(0.7, 0, 1.1);
    layer3.add(pcbSide);

    // 核心 A19 Pro 3nm 晶片封裝
    const socMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.07, 0.68),
      new THREE.MeshStandardMaterial({
        map: createChipTopTexture(),
        roughness: 0.25,
        metalness: 0.6
      })
    );
    socMesh.position.set(0.45, 0.075, -0.75);
    layer3.add(socMesh);

    // 晶片運算能量發光邊框
    this.socGlowMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.03, 0.74),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x28a8ea,
        emissiveIntensity: 1.4,
        roughness: 0.2
      })
    );
    this.socGlowMesh.position.set(0.45, 0.05, -0.75);
    layer3.add(this.socGlowMesh);

    // NAND 快閃記憶體與 5G 射頻晶片群
    const subChips = [
      { w: 0.52, d: 0.62, x: 0.45, z: -1.55, color: 0x1e293b },
      { w: 0.44, d: 0.44, x: 0.48, z: -0.02, color: 0x334155 },
      { w: 0.42, d: 0.58, x: 0.7, z: 0.75, color: 0x1f2937 },
      { w: 0.38, d: 0.48, x: 0.7, z: 1.48, color: 0xcbd5e1 }
    ];
    subChips.forEach((c) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(c.w, 0.055, c.d),
        new THREE.MeshStandardMaterial({ color: c.color, roughness: 0.3, metalness: 0.75 })
      );
      m.position.set(c.x, 0.065, c.z);
      layer3.add(m);
    });

    // 金色 BGA 排線連接座與 SMD 微電容陣列
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.25, metalness: 0.95 });
    for (let i = 0; i < 12; i++) {
      const smd = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.14), goldMat);
      smd.position.set(0.02 + (i % 2) * 0.86, 0.06, -1.7 + Math.floor(i / 2) * 0.38);
      layer3.add(smd);
    }

    this.registerLayer(layer3, {
      id: 'layer-pcb',
      code: 'L3',
      name: '雙層堆疊 3nm 邏輯主機板',
      sub: 'A19 Pro SoC · LPDDR5X · 5G 毫米波射頻',
      desc: '採用高密度類載板（SLP）雙層立體堆疊工藝，在極小體積內整合 3 奈米八核心處理器、16 核心神經網路引擎、1TB NVMe 儲存晶片與獨立 5G 射頻收發器。',
      specs: [
        ['製程節點', '台積電 3nm N3E'],
        ['電晶體數', '240 億顆電晶體'],
        ['神經引擎', '38 TOPS AI 算力'],
        ['電路板層數', '20 層雙面立體堆疊']
      ],
      closedY: 0.06,
      explodedY: 0.72
    });

    // =========================================================
    // L4: 潛望式三鏡頭與光達影像系統
    // =========================================================
    const layer4 = new THREE.Group();
    const camHousing = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.22, 1.24),
      new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.32, metalness: 0.85 })
    );
    camHousing.position.set(-0.46, 0, -1.58);
    layer4.add(camHousing);

    this.oisLensGroup = new THREE.Group();
    this.oisLensGroup.position.set(-0.46, 0, -1.58);
    layer4.add(this.oisLensGroup);

    const ringMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.95 });
    const lensGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0c4a6e,
      emissive: 0x082f49,
      emissiveIntensity: 0.5,
      roughness: 0.05,
      metalness: 0.2,
      reflectivity: 1.0
    });

    const lensCoords = [
      [-0.28, -0.3], // 主廣角鏡頭
      [-0.28, 0.32], // 潛望式長焦鏡頭
      [0.28, 0.0]    // 超廣角鏡頭
    ];

    lensCoords.forEach(([lx, lz], idx) => {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.28, 32), ringMat);
      barrel.position.set(lx, 0.08, lz);
      this.oisLensGroup.add(barrel);

      const innerDark = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.29, 28),
        new THREE.MeshStandardMaterial({ color: 0x05080f, roughness: 0.4 })
      );
      innerDark.position.set(lx, 0.082, lz);
      this.oisLensGroup.add(innerDark);

      const glass = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.45), lensGlassMat);
      glass.position.set(lx, 0.15, lz);
      this.oisLensGroup.add(glass);

      // 第二顆潛望鏡內部方形四重反射稜鏡標示
      if (idx === 1) {
        const prism = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.08, 0.16),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.7 })
        );
        prism.position.set(lx, 0.21, lz);
        this.oisLensGroup.add(prism);
      }
    });

    // LiDAR 光達掃描器與雙色溫補光燈
    const lidar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.25, 24),
      new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.2, metalness: 0.8 })
    );
    lidar.position.set(0.28, 0.05, 0.38);
    this.oisLensGroup.add(lidar);

    const flash = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.25, 24),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 0.45 })
    );
    flash.position.set(0.28, 0.05, -0.38);
    this.oisLensGroup.add(flash);

    this.registerLayer(layer4, {
      id: 'layer-camera',
      code: 'L4',
      name: '潛望式三鏡頭與光達模組',
      sub: '48MP 主攝 + 5x 四重反射稜鏡 + LiDAR',
      desc: '搭載第二代感光元件位移式光學防手震（Sensor-Shift OIS），長焦鏡頭採用四重反射稜鏡折疊光路設計，搭配 dToF 光學雷達實現毫秒級夜景對焦與 3D 空間掃描。',
      specs: [
        ['主感光元件', '48MP 1/1.28" CMOS'],
        ['潛望式長焦', '120mm 5x 四重稜鏡'],
        ['防手震系統', '3D 位移每秒 10,000 次'],
        ['深度感測', 'dToF LiDAR 光學雷達']
      ],
      closedY: 0.01,
      explodedY: 0.02
    });

    // =========================================================
    // L5: 矽碳負極電池與 Taptic 線性震動馬達
    // =========================================================
    const layer5 = new THREE.Group();

    const batGeo = new THREE.BoxGeometry(1.32, 0.18, 2.72);
    const batSideMat = new THREE.MeshStandardMaterial({ color: 0x1e242d, roughness: 0.35, metalness: 0.6 });
    const batTopMat = new THREE.MeshStandardMaterial({
      map: createBatteryLabelTexture(),
      roughness: 0.32,
      metalness: 0.35
    });
    const batteryMesh = new THREE.Mesh(batGeo, [
      batSideMat,
      batSideMat,
      batTopMat,
      batSideMat,
      batSideMat,
      batSideMat
    ]);
    batteryMesh.position.set(-0.34, 0, 0.22);
    layer5.add(batteryMesh);

    // 左下角 Taptic Engine 線性震動馬達（可視內部往復配重塊）
    const hapticFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.15, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.85 })
    );
    hapticFrame.position.set(-0.48, 0, 1.94);
    layer5.add(hapticFrame);

    // 線性馬達電磁銅線圈與可動鎢金震動塊
    this.hapticWeightMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.11, 0.38),
      new THREE.MeshStandardMaterial({
        color: 0xf0983e,
        emissive: 0xd97706,
        emissiveIntensity: 0.35,
        roughness: 0.22,
        metalness: 0.92
      })
    );
    this.hapticWeightMesh.position.set(-0.48, 0.04, 1.94);
    layer5.add(this.hapticWeightMesh);

    // 底部揚聲器音腔與 USB-C 尾插控制器
    const speakerMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.15, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45, metalness: 0.65 })
    );
    speakerMesh.position.set(0.55, 0, 1.94);
    layer5.add(speakerMesh);

    const usbcPort = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.1, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.95 })
    );
    usbcPort.position.set(0, -0.02, 2.28);
    layer5.add(usbcPort);

    this.registerLayer(layer5, {
      id: 'layer-battery',
      code: 'L5',
      name: '矽碳負極電池與震動引擎',
      sub: '4685mAh 金屬殼電池 + Taptic 線性馬達',
      desc: '採用高能量密度矽碳負極鋰電芯與不鏽鋼導熱外殼，下方配置超大體積橫向電磁線性馬達（Taptic Engine），點擊右側「測試線性震動馬達」可觀察配重塊高速往復諧振！',
      specs: [
        ['電池容量', '4685 mAh (18.22 Wh)'],
        ['線性馬達', '鎢金配重橫向諧振'],
        ['傳輸介面', 'USB-C 10Gbps Gen2'],
        ['音訊模組', '超線性雙振幅揚聲器']
      ],
      closedY: -0.08,
      explodedY: -0.76
    });

    // =========================================================
    // L6: MagSafe 磁吸無線充電與 NFC 線圈層
    // =========================================================
    const layer6 = new THREE.Group();

    const coilPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 0.92, 0.025, 48),
      new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.5, metalness: 0.4 })
    );
    coilPlate.position.set(0, 0, 0.2);
    layer6.add(coilPlate);

    // 多圈精密紫銅感應繞組
    const coilCopperMat = new THREE.MeshStandardMaterial({
      color: 0xd97736,
      roughness: 0.25,
      metalness: 0.92
    });
    for (let r = 0.28; r <= 0.68; r += 0.1) {
      const torus = new THREE.Mesh(new THREE.TorusGeometry(r, 0.024, 12, 48), coilCopperMat);
      torus.rotation.x = Math.PI / 2;
      torus.position.set(0, 0.02, 0.2);
      layer6.add(torus);
    }

    // 外圍 18 顆釹鐵硼磁鐵環陣列
    const magnetMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.9 });
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      if (Math.abs(angle - Math.PI / 2) < 0.22) continue; // 留出對位缺口
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.2), magnetMat);
      mag.position.set(Math.cos(angle) * 0.84, 0.022, 0.2 + Math.sin(angle) * 0.84);
      mag.rotation.y = -angle;
      layer6.add(mag);
    }

    // 下方縱向對位磁鐵條
    const alignMag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.44), magnetMat);
    alignMag.position.set(0, 0.022, 1.32);
    layer6.add(alignMag);

    // 無線感應電磁能量流動光環
    this.coilEnergyRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.016, 12, 64),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.5,
        transparent: true,
        opacity: 0.8
      })
    );
    this.coilEnergyRing.rotation.x = Math.PI / 2;
    this.coilEnergyRing.position.set(0, 0.04, 0.2);
    layer6.add(this.coilEnergyRing);

    this.registerLayer(layer6, {
      id: 'layer-coil',
      code: 'L6',
      name: 'MagSafe 磁吸無線充電線圈',
      sub: '25W Qi2 奈米晶感應線圈 + 釹鐵硼磁環',
      desc: '由多股高純度無氧銅利茲線精密繞製而成，結合高導磁奈米晶隔磁片與外圈釹鐵硼強力磁鐵陣列，兼顧 25W 高效無線閃充、反向供電與多功能 NFC 感應。',
      specs: [
        ['無線功率', '25W MagSafe / Qi2'],
        ['線圈材質', '多股無氧銅利茲線'],
        ['磁鐵陣列', 'N52H 耐高溫釹鐵硼'],
        ['整合通訊', '13.56MHz NFC + UWB']
      ],
      closedY: -0.17,
      explodedY: -1.52
    });

    // =========================================================
    // L7: 航太五級鈦金屬機身與霧面背蓋 (最底層)
    // =========================================================
    const layer7 = new THREE.Group();

    const outerShape = createRoundedRectShape(W + 0.06, L + 0.06, R + 0.03);
    const innerHole = createRoundedRectShape(W - 0.14, L - 0.14, R - 0.06);
    outerShape.holes.push(innerHole);

    const frameGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 4
    });
    frameGeo.rotateX(Math.PI / 2);

    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0x8e959e,
      roughness: 0.28,
      metalness: 0.94
    });
    const frameMesh = new THREE.Mesh(frameGeo, titaniumMat);
    frameMesh.position.y = 0.14;
    layer7.add(frameMesh);

    // 底部霧面質感鈦灰玻璃背蓋
    const backShape = createRoundedRectShape(W - 0.02, L - 0.02, R);
    const backGeo = new THREE.ExtrudeGeometry(backShape, { depth: 0.05, bevelEnabled: false });
    backGeo.rotateX(Math.PI / 2);
    const backMat = new THREE.MeshStandardMaterial({
      color: 0x3b434f,
      roughness: 0.45,
      metalness: 0.55
    });
    const backMesh = new THREE.Mesh(backGeo, backMat);
    backMesh.position.y = -0.12;
    layer7.add(backMesh);

    // 側邊實體按鍵（電源鍵、動作按鈕、音量鍵）
    const sideBtnMat = new THREE.MeshStandardMaterial({ color: 0xbac2cc, roughness: 0.22, metalness: 0.95 });
    const powerBtn = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.58), sideBtnMat);
    powerBtn.position.set(W / 2 + 0.04, 0.02, -0.65);
    layer7.add(powerBtn);

    const actionBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.08, 0.26),
      new THREE.MeshStandardMaterial({ color: 0xf0983e, roughness: 0.25, metalness: 0.85 })
    );
    actionBtn.position.set(-W / 2 - 0.04, 0.02, -1.25);
    layer7.add(actionBtn);

    const volUp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.42), sideBtnMat);
    volUp.position.set(-W / 2 - 0.04, 0.02, -0.68);
    layer7.add(volUp);

    const volDown = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.42), sideBtnMat);
    volDown.position.set(-W / 2 - 0.04, 0.02, -0.14);
    layer7.add(volDown);

    this.registerLayer(layer7, {
      id: 'layer-chassis',
      code: 'L7',
      name: '航太五級鈦金屬機身背蓋',
      sub: 'Grade 5 鈦金屬 CNC 外框 + 霧面玻璃',
      desc: '外框採用航太工業級 Ti-6Al-4V 五級鈦合金經 CNC 精密銑削、微噴砂與 PVD 物理氣相沉積塗層處理，固態擴散接合內層鋁金屬結構，實現高抗扭剛性與極致輕量化。',
      specs: [
        ['外框合金', 'Grade 5 鈦合金 (Ti-6Al-4V)'],
        ['表面工藝', '微噴砂拉絲 + PVD 鍍膜'],
        ['側邊控制', '電源 / 音量 / 動作按鈕'],
        ['結構強度', '抗彎折剛性提升 42%']
      ],
      closedY: -0.26,
      explodedY: -2.28
    });
  }

  buildAlignmentGuides() {
    // 四角精密立體爆炸對位光學引導虛線
    const corners = [
      [-1.05, -2.25],
      [1.05, -2.25],
      [-1.05, 2.25],
      [1.05, 2.25]
    ];

    const lineMat = new THREE.LineDashedMaterial({
      color: 0x38bdf8,
      dashSize: 0.12,
      gapSize: 0.08,
      transparent: true,
      opacity: 0.55
    });

    corners.forEach(([cx, cz]) => {
      const pts = [new THREE.Vector3(cx, -2.3, cz), new THREE.Vector3(cx, 2.3, cz)];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(geo, lineMat);
      line.computeLineDistances();
      this.root.add(line);
      this.guideLines.push(line);
    });
  }

  setExplodeRatio(ratio) {
    const r = THREE.MathUtils.clamp(ratio, 0, 1);
    this.layers.forEach((layer) => {
      layer.group.position.y = THREE.MathUtils.lerp(layer.closedY, layer.explodedY, r);
    });

    // 當幾乎完全閉合組裝時淡出爆炸輔助引導線
    this.guideLines.forEach((line) => {
      line.visible = r > 0.04;
      line.material.opacity = r * 0.6;
      line.scale.y = 0.15 + r * 0.85;
    });
  }

  highlightLayer(selectedIndex) {
    this.layers.forEach((layer) => {
      const isTarget = layer.index === selectedIndex;
      layer.group.traverse((child) => {
        if (child.isMesh && child.material && child.material.emissive) {
          if (isTarget) {
            child.material.emissive.setHex(0x1d76b8);
            child.material.emissiveIntensity = 0.55;
          } else if (child.userData.origEmissive) {
            child.material.emissive.copy(child.userData.origEmissive);
            child.material.emissiveIntensity = child.userData.origEmissiveIntensity;
          }
        }
      });
    });
  }

  update(elapsed, state) {
    // 1. Taptic Engine 線性震動馬達真實物理感高速往復運動
    if (this.hapticWeightMesh) {
      if (state.hapticActive) {
        this.hapticWeightMesh.position.x = -0.48 + Math.sin(elapsed * 95) * 0.14;
        this.hapticWeightMesh.material.emissiveIntensity = 1.6;
      } else {
        this.hapticWeightMesh.position.x = THREE.MathUtils.lerp(this.hapticWeightMesh.position.x, -0.48, 0.2);
        this.hapticWeightMesh.material.emissiveIntensity = 0.35;
      }
    }

    // 2. 潛望三鏡頭 OIS 感光元件位移微浮動模擬
    if (this.oisLensGroup) {
      this.oisLensGroup.position.x = -0.46 + Math.sin(elapsed * 2.2) * 0.012;
      this.oisLensGroup.position.z = -1.58 + Math.cos(elapsed * 1.8) * 0.012;
    }

    // 3. 無線充電感應光環脈衝
    if (this.coilEnergyRing) {
      const pulse = 0.65 + Math.sin(elapsed * 4) * 0.35;
      this.coilEnergyRing.scale.setScalar(0.96 + Math.sin(elapsed * 3) * 0.05);
      this.coilEnergyRing.material.emissiveIntensity = 1.0 + pulse;
    }

    // 4. 3nm SoC 核心運算脈衝光效
    if (this.socGlowMesh) {
      this.socGlowMesh.material.emissiveIntensity = 0.9 + Math.sin(elapsed * 5) * 0.5;
    }

    // 5. 若開啟中央拆解平台自動旋轉
    if (state.autoRotatePlatform) {
      this.root.rotation.y += 0.005;
    }
  }
}
