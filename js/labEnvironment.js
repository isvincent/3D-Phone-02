import * as THREE from 'three';

// 建立無塵室防靜電精密網格與 AGV 導引軌跡地板貼圖
function createCleanroomFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#101722';
  ctx.fillRect(0, 0, 1024, 1024);

  // 細網格
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 1024; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  // 主結構分區線
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 1024; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  // 中央安全作業圓環與 AGV 巡航軌道標線
  ctx.strokeStyle = 'rgba(240, 152, 62, 0.45)';
  ctx.lineWidth = 5;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.arc(512, 512, 165, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)';
  ctx.lineWidth = 4;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(512, 512, 295, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class LabEnvironment {
  constructor(displaySystem) {
    this.displaySystem = displaySystem;
    this.root = new THREE.Group();

    this.interactiveMeshes = [];
    this.entities = new Map(); // id -> entity object (含 anchor 供浮動標籤與運鏡定位)

    this.robotArms = [];
    this.fans = [];
    this.serverLeds = [];
    this.laserGantry = null;
    this.laserSheet = null;
    this.agv = null;
    this.boostTimer = 0;

    this.buildArchitecture();
    this.buildPedestalAndScanner();
    this.buildDisplaysAndWorkstations();
    this.buildRoboticArms();
    this.buildAgvRover();
    this.buildCharacters();
  }

  registerEntity(id, group, info) {
    const anchor = new THREE.Object3D();
    anchor.position.set(0, info.labelHeight || 2.2, 0);
    group.add(anchor);

    const record = {
      id,
      group,
      anchor,
      ...info
    };
    this.entities.set(id, record);

    group.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.userData.type = 'lab-entity';
        child.userData.entityId = id;
        this.interactiveMeshes.push(child);
      }
    });

    return record;
  }

  buildArchitecture() {
    // 1. 無塵室防靜電地板 (34 x 34 單位)
    const floorGeo = new THREE.PlaneGeometry(34, 34);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: createCleanroomFloorTexture(),
      roughness: 0.35,
      metalness: 0.25
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    this.root.add(floor);

    // 2. 建築後牆與左右側帷幕立柱結構
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x151e2b,
      roughness: 0.6,
      metalness: 0.3
    });
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x243244,
      roughness: 0.35,
      metalness: 0.75
    });

    // 後方主背景建築牆
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(34, 11, 0.5), wallMat);
    backWall.position.set(0, 5.5, -13.5);
    backWall.receiveShadow = true;
    this.root.add(backWall);

    // 左右兩側半開放實驗室玻璃隔間與建築立柱
    [-14.5, 14.5].forEach((xSide) => {
      const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 26), wallMat);
      lowerWall.position.set(xSide, 1.1, -0.5);
      this.root.add(lowerWall);

      const glassPane = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 5.8, 24),
        new THREE.MeshPhysicalMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.14,
          roughness: 0.1,
          metalness: 0.1
        })
      );
      glassPane.position.set(xSide, 5.1, -0.5);
      this.root.add(glassPane);

      for (let z = -12; z <= 10; z += 5.5) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 11, 0.65), pillarMat);
        col.position.set(xSide, 5.5, z);
        col.castShadow = true;
        this.root.add(col);
      }
    });

    // 後牆左側：無塵室氣閘安全門 (Cleanroom Airlock Door)
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.4, 0.35), pillarMat);
    doorFrame.position.set(-10.2, 2.2, -13.2);
    this.root.add(doorFrame);

    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 4.0, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.7 })
    );
    doorPanel.position.set(-10.2, 2.0, -13.18);
    this.root.add(doorPanel);

    const doorSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.24, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x0d9488, emissiveIntensity: 1.2 })
    );
    doorSign.position.set(-10.2, 4.2, -13.15);
    this.root.add(doorSign);

    // 後牆右側：兩座大型無塵室正壓換氣渦輪風扇（持續旋轉）
    [9.2, 11.8].forEach((fx) => {
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.4, 32), pillarMat);
      housing.rotation.x = Math.PI / 2;
      housing.position.set(fx, 7.6, -13.2);
      this.root.add(housing);

      const fanGroup = new THREE.Group();
      fanGroup.position.set(fx, 7.6, -13.0);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });
      for (let b = 0; b < 6; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.88, 0.04), bladeMat);
        const ang = (b / 6) * Math.PI * 2;
        blade.position.set(Math.cos(ang) * 0.42, Math.sin(ang) * 0.42, 0);
        blade.rotation.z = ang + 0.3;
        fanGroup.add(blade);
      }
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.14, 20),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.8 })
      );
      hub.rotation.x = Math.PI / 2;
      fanGroup.add(hub);
      this.root.add(fanGroup);
      this.fans.push(fanGroup);
    });

    // 頂部天花板無影燈光學桁架 (Overhead Lighting Truss)
    for (let z = -9; z <= 6; z += 5) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(28, 0.28, 0.32), pillarMat);
      beam.position.set(0, 10.2, z);
      this.root.add(beam);

      const lightStrip = new THREE.Mesh(
        new THREE.BoxGeometry(10, 0.08, 0.45),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 1.3 })
      );
      lightStrip.position.set(0, 10.02, z);
      this.root.add(lightStrip);
    }
  }

  buildPedestalAndScanner() {
    // 中央精密光學防震升降拆解主圓台
    const pedGroup = new THREE.Group();

    const baseTier1 = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.5, 0.22, 64),
      new THREE.MeshStandardMaterial({ color: 0x1a2433, roughness: 0.35, metalness: 0.8 })
    );
    baseTier1.position.y = 0.11;
    baseTier1.receiveShadow = true;
    pedGroup.add(baseTier1);

    const baseTier2 = new THREE.Mesh(
      new THREE.CylinderGeometry(3.35, 3.6, 0.28, 64),
      new THREE.MeshStandardMaterial({ color: 0x253346, roughness: 0.28, metalness: 0.88 })
    );
    baseTier2.position.y = 0.36;
    baseTier2.receiveShadow = true;
    pedGroup.add(baseTier2);

    // 平台發光刻度環
    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.48, 0.035, 16, 80),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x28a8ea, emissiveIntensity: 1.5 })
    );
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.24;
    pedGroup.add(glowRing);

    // 中央承載透明光學防護立柱
    const coreColumn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.58, 1.35, 32),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, metalness: 0.9 })
    );
    coreColumn.position.y = 1.05;
    pedGroup.add(coreColumn);

    this.root.add(pedGroup);

    // 雷射斷層掃描龍門架（沿 Z 軸來回移動掃描手機結構層）
    this.laserGantry = new THREE.Group();
    const archMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.25, metalness: 0.9 });

    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.6, 0.18), archMat);
    leftPost.position.set(-2.35, 2.75, 0);
    this.laserGantry.add(leftPost);

    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.6, 0.18), archMat);
    rightPost.position.set(2.35, 2.75, 0);
    this.laserGantry.add(rightPost);

    const topCross = new THREE.Mesh(new THREE.BoxGeometry(4.84, 0.16, 0.22), archMat);
    topCross.position.set(0, 5.05, 0);
    this.laserGantry.add(topCross);

    const emitterBar = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.08, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x2dd4bf, emissiveIntensity: 1.8 })
    );
    emitterBar.position.set(0, 4.95, 0);
    this.laserGantry.add(emitterBar);

    // 雷射掃描半透明光平面
    this.laserSheet = new THREE.Mesh(
      new THREE.PlaneGeometry(3.5, 4.4),
      new THREE.MeshBasicMaterial({
        color: 0x2dd4bf,
        transparent: true,
        opacity: 0.13,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    this.laserSheet.position.set(0, 2.75, 0);
    this.laserGantry.add(this.laserSheet);

    this.root.add(this.laserGantry);
  }

  buildDisplaysAndWorkstations() {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.85 });

    // 1. 後方中央巨型主監控牆 (Main Wall Display)
    const mainScreenGroup = new THREE.Group();
    mainScreenGroup.position.set(0, 5.8, -13.1);

    const mainBacking = new THREE.Mesh(new THREE.BoxGeometry(11.4, 5.6, 0.25), frameMat);
    mainScreenGroup.add(mainBacking);

    const mainScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(11.0, 5.25),
      new THREE.MeshStandardMaterial({
        map: this.displaySystem.mainWallTexture,
        emissiveMap: this.displaySystem.mainWallTexture,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.85,
        roughness: 0.2
      })
    );
    mainScreen.position.z = 0.14;
    mainScreenGroup.add(mainScreen);
    this.root.add(mainScreenGroup);

    // 2. 左側：FLIR 紅外線熱成像監控大螢幕 + 光學顯微檢測桌
    const leftStation = new THREE.Group();
    leftStation.position.set(-7.6, 0, -4.8);
    leftStation.rotation.y = 0.52;

    const desk = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.92, 1.4), frameMat);
    desk.position.y = 0.46;
    desk.castShadow = true;
    leftStation.add(desk);

    // 桌上精密光學顯微鏡道具
    const scopeBase = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.65), frameMat);
    scopeBase.position.set(-0.7, 0.96, 0);
    leftStation.add(scopeBase);
    const scopeArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 0.68, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.8 })
    );
    scopeArm.position.set(-0.7, 1.3, -0.1);
    leftStation.add(scopeArm);

    // 熱成像立式大顯示器
    const thermalFrame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.55, 0.16), frameMat);
    thermalFrame.position.set(0.2, 2.65, -0.45);
    leftStation.add(thermalFrame);

    const thermalPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 2.35),
      new THREE.MeshStandardMaterial({
        map: this.displaySystem.thermalTexture,
        emissiveMap: this.displaySystem.thermalTexture,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.9
      })
    );
    thermalPanel.position.set(0.2, 2.65, -0.36);
    leftStation.add(thermalPanel);
    this.root.add(leftStation);

    // 3. 右側：5G 射頻與電池頻譜工作站 + 高密度伺服器機櫃群
    const rightStation = new THREE.Group();
    rightStation.position.set(7.6, 0, -4.8);
    rightStation.rotation.y = -0.52;

    const deskR = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.92, 1.4), frameMat);
    deskR.position.y = 0.46;
    deskR.castShadow = true;
    rightStation.add(deskR);

    const rfFrame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.55, 0.16), frameMat);
    rfFrame.position.set(-0.2, 2.65, -0.45);
    rightStation.add(rfFrame);

    const rfPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 2.35),
      new THREE.MeshStandardMaterial({
        map: this.displaySystem.rfTexture,
        emissiveMap: this.displaySystem.rfTexture,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.9
      })
    );
    rfPanel.position.set(-0.2, 2.65, -0.36);
    rightStation.add(rfPanel);
    this.root.add(rightStation);

    // 實驗室右後方 3 座運算伺服器機櫃（帶動態閃爍狀態燈）
    for (let r = 0; r < 3; r++) {
      const rack = new THREE.Group();
      rack.position.set(6.2 + r * 1.55, 1.85, -11.4);
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 3.7, 1.2),
        new THREE.MeshStandardMaterial({ color: 0x141c27, roughness: 0.4, metalness: 0.8 })
      );
      body.castShadow = true;
      rack.add(body);

      for (let row = 0; row < 6; row++) {
        const led = new THREE.Mesh(
          new THREE.BoxGeometry(0.85, 0.06, 0.04),
          new THREE.MeshStandardMaterial({
            color: row % 2 === 0 ? 0x38bdf8 : 0x2dd4bf,
            emissive: row % 2 === 0 ? 0x28a8ea : 0x14b8a6,
            emissiveIntensity: 1.2
          })
        );
        led.position.set(0, 1.2 - row * 0.45, 0.61);
        rack.add(led);
        this.serverLeds.push(led);
      }
      this.root.add(rack);
    }
  }

  buildRoboticArms() {
    // 兩座六軸精密光學檢測機械手臂，位於中央圓台左右側持續協同檢測
    const armConfigs = [
      { x: -4.2, z: -2.1, phase: 0 },
      { x: 4.2, z: -2.1, phase: Math.PI }
    ];

    const metalOrange = new THREE.MeshStandardMaterial({ color: 0xe07c24, roughness: 0.3, metalness: 0.78 });
    const darkJoint = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.9 });

    armConfigs.forEach((cfg, idx) => {
      const rootArm = new THREE.Group();
      rootArm.position.set(cfg.x, 0, cfg.z);

      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.9, 28), darkJoint);
      pedestal.position.y = 0.45;
      rootArm.add(pedestal);

      const yawBase = new THREE.Group();
      yawBase.position.y = 0.95;
      rootArm.add(yawBase);

      const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.4, 24), metalOrange);
      yawBase.add(turret);

      const lowerArmPivot = new THREE.Group();
      lowerArmPivot.position.y = 0.22;
      yawBase.add(lowerArmPivot);

      const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.85, 0.28), metalOrange);
      lowerArm.position.y = 0.9;
      lowerArmPivot.add(lowerArm);

      const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 20), darkJoint);
      elbowJoint.position.y = 1.85;
      lowerArmPivot.add(elbowJoint);

      const upperArmPivot = new THREE.Group();
      upperArmPivot.position.y = 1.85;
      lowerArmPivot.add(upperArmPivot);

      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 0.22), metalOrange);
      upperArm.position.y = 0.75;
      upperArmPivot.add(upperArm);

      // 末端光學雷射檢測探頭
      const probeHead = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.14, 0.38, 20),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.2 })
      );
      probeHead.position.y = 1.62;
      upperArmPivot.add(probeHead);

      this.root.add(rootArm);
      this.robotArms.push({
        rootArm,
        yawBase,
        lowerArmPivot,
        upperArmPivot,
        phase: cfg.phase,
        side: idx === 0 ? 1 : -1
      });
    });
  }

  buildAgvRover() {
    // 沿實驗室環形導引軌道自動行駛的智慧無人搬運車 (AGV)
    const agvGroup = new THREE.Group();

    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.34, 1.85),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.82 })
    );
    chassis.position.y = 0.28;
    agvGroup.add(chassis);

    const bumperStrip = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.08, 1.9),
      new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x14b8a6, emissiveIntensity: 1.3 })
    );
    bumperStrip.position.y = 0.22;
    agvGroup.add(bumperStrip);

    // 上方承載的透明晶圓與晶片傳送盒 (FOUP Pod)
    const foupPod = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.76, 0.92),
      new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        roughness: 0.2,
        metalness: 0.2,
        transparent: true,
        opacity: 0.85
      })
    );
    foupPod.position.set(0, 0.83, -0.1);
    agvGroup.add(foupPod);

    // 旋轉光達避障圓頂
    const lidarDome = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.18, 20),
      new THREE.MeshStandardMaterial({ color: 0xf0983e, emissive: 0xd97706, emissiveIntensity: 1.2 })
    );
    lidarDome.position.set(0, 0.54, 0.68);
    agvGroup.add(lidarDome);

    // 四顆車輪
    const wheels = [];
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
    [
      [-0.68, 0.58],
      [0.68, 0.58],
      [-0.68, -0.58],
      [0.68, -0.58]
    ].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 20), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.18, wz);
      agvGroup.add(wheel);
      wheels.push(wheel);
    });

    this.root.add(agvGroup);

    const entity = this.registerEntity('agv-bot', agvGroup, {
      role: '智慧無人車',
      name: 'AGV 晶圓物流車 #04',
      labelHeight: 1.55,
      speech: '【AGV #04 回報】正沿無塵室磁軌運送 3nm 封裝載板，雷射避障感測正常，點擊可切換待命或巡航！',
      desc: '配備 dToF 360° 光學避障雷達與防震氣墊懸吊的無塵室自動導引搬運車（AGV），負責在晶片貼片區與手機組裝檢測台之間無塵傳遞核心零組件。',
      specs: [
        ['導航精度', '±2.0 mm SLAM 光達'],
        ['載重能力', '120 kg 防震平台'],
        ['潔淨等級', 'ISO Class 3 無微粒'],
        ['續航電力', '48V 磷酸鐵鋰快充']
      ],
      cameraOffset: new THREE.Vector3(2.8, 2.2, 3.2)
    });

    this.agv = {
      group: agvGroup,
      bumperStrip,
      lidarDome,
      wheels,
      angle: 0.6,
      radius: 8.6,
      pausedUntil: 0,
      entity
    };
  }

  createCharacterModel(suitColor, accentColor) {
    // 建構具關節動畫的立體研發人員角色模型
    const charGroup = new THREE.Group();

    const suitMat = new THREE.MeshStandardMaterial({ color: suitColor, roughness: 0.48, metalness: 0.1 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29d, roughness: 0.55 });
    const visorMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.55,
      roughness: 0.15,
      metalness: 0.8
    });

    // 雙腿與無塵鞋
    [-0.14, 0.14].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.68, 8, 16), pantsMat);
      leg.position.set(lx, 0.48, 0);
      charGroup.add(leg);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.32), suitMat);
      boot.position.set(lx, 0.06, 0.05);
      charGroup.add(boot);
    });

    // 軀幹實驗袍
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.62, 10, 20), suitMat);
    torso.position.y = 1.22;
    charGroup.add(torso);

    // 胸前發光識別證
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.03), visorMat);
    badge.position.set(0.11, 1.36, 0.23);
    charGroup.add(badge);

    // 頭部與智慧光學護目鏡
    const headGroup = new THREE.Group();
    headGroup.position.y = 1.82;
    charGroup.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 24), skinMat);
    headGroup.add(head);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
      suitMat
    );
    cap.position.y = 0.02;
    headGroup.add(cap);

    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.14), visorMat);
    goggles.position.set(0, 0.02, 0.14);
    headGroup.add(goggles);

    // 右手臂（可揮手互動）
    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(-0.31, 1.46, 0);
    charGroup.add(rightArmPivot);

    const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.5, 8, 12), suitMat);
    rightArm.position.y = -0.26;
    rightArmPivot.add(rightArm);

    // 左手臂（手持發光工程檢測平板）
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(0.31, 1.46, 0);
    leftArmPivot.rotation.x = -0.65;
    charGroup.add(leftArmPivot);

    const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.5, 8, 12), suitMat);
    leftArm.position.y = -0.26;
    leftArmPivot.add(leftArm);

    const tablet = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.02, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.9 })
    );
    tablet.position.set(-0.06, -0.52, 0.14);
    tablet.rotation.x = 0.4;
    leftArmPivot.add(tablet);

    return {
      charGroup,
      torso,
      headGroup,
      rightArmPivot,
      leftArmPivot
    };
  }

  buildCharacters() {
    // 1. 首席結構工程師：林博士（位於拆解主台左前方前景，確保全景中央直接可見）
    const lead = this.createCharacterModel(0xf1f5f9, 0x38bdf8);
    lead.charGroup.position.set(-2.15, 0, 3.85);
    lead.charGroup.rotation.y = 0.52;
    this.root.add(lead.charGroup);

    const leadRec = this.registerEntity('eng-lead', lead.charGroup, {
      role: '首席結構工程師',
      name: '林博士',
      labelHeight: 2.25,
      parts: lead,
      actionType: 'demo-explode',
      speech: '歡迎來到手機立體拆解實驗室！我已為您展開七層核心結構，您可以拖曳旋轉或點擊任一層查看微米級機構設計。',
      desc: '主持旗艦智慧型手機機構堆疊與公差分析，負責五級鈦金屬機身、紫銅均溫板與雙層主機板的空間最佳化配置。',
      specs: [
        ['專長領域', '精密機構與公差模擬'],
        ['負責模組', '全機 7 層立體堆疊'],
        ['結構公差', '±0.015 mm 雷射校準'],
        ['目前作業', '立體爆炸行程動態驗證']
      ],
      cameraOffset: new THREE.Vector3(2.2, 1.8, 2.8)
    });
    leadRec.baseRotY = -0.72;

    // 2. 光學與晶片檢測員：陳工程師（位於左側熱成像與顯微檢測台旁）
    const optics = this.createCharacterModel(0xe2e8f0, 0xf0983e);
    optics.charGroup.position.set(-5.6, 0, -3.5);
    optics.charGroup.rotation.y = 0.78;
    this.root.add(optics.charGroup);

    const opticsRec = this.registerEntity('eng-optics', optics.charGroup, {
      role: '光學與晶片檢測員',
      name: '陳工程師',
      labelHeight: 2.25,
      parts: optics,
      actionType: 'focus-pcb-cam',
      speech: '紅外線熱成像顯示 3nm SoC 滿載核心溫度控制在 38.6°C，四重反射潛望長焦鏡組光軸對準率達 99.98%！',
      desc: '負責潛望式三鏡頭 MTF 光學解析度測試、OIS 防手震微動補償校準，以及雙層 3nm 邏輯主機板紅外線熱分佈監控。',
      specs: [
        ['專長領域', '計算光學與熱流分析'],
        ['負責模組', 'L3 主機板 / L4 潛望鏡'],
        ['光軸精度', '0.5 微米主動式對準'],
        ['目前作業', 'FLIR 熱成像即時監測']
      ],
      cameraOffset: new THREE.Vector3(2.4, 1.8, 2.6)
    });
    opticsRec.baseRotY = 0.78;

    // 3. 自動化設備技術員：張技師（位於右側射頻工作站與六軸機械手臂旁）
    const tech = this.createCharacterModel(0xdbeafe, 0x2dd4bf);
    tech.charGroup.position.set(5.8, 0, -3.2);
    tech.charGroup.rotation.y = -0.82;
    this.root.add(tech.charGroup);

    const techRec = this.registerEntity('eng-tech', tech.charGroup, {
      role: '自動化設備技師',
      name: '張技師',
      labelHeight: 2.25,
      parts: tech,
      actionType: 'boost-machines',
      speech: '收到指令！已將兩座六軸光學檢測機械手臂與無塵室換氣渦輪切換至「高速精密掃描模式」運轉 6 秒！',
      desc: '維護實驗室六軸機械手臂、雷射斷層掃描龍門架與 AGV 無人搬運車隊，確保自動化非破壞檢測系統全天候高速運轉。',
      specs: [
        ['專長領域', '六軸機械臂與自動化'],
        ['負責設備', '雙機械臂 / 雷射龍門架'],
        ['重現精度', '±0.02 mm 高速伺服'],
        ['目前作業', '全速協同雷射巡檢']
      ],
      cameraOffset: new THREE.Vector3(-2.4, 1.8, 2.6)
    });
    techRec.baseRotY = -0.82;
  }

  triggerCharacterWave(entityId) {
    const rec = this.entities.get(entityId);
    if (!rec) return;

    if (entityId === 'agv-bot' && this.agv) {
      // 點擊 AGV 小車：暫停 4 秒並閃爍琥珀色禮讓燈
      const now = performance.now() / 1000;
      this.agv.pausedUntil = now + 4.0;
      this.agv.bumperStrip.material.color.setHex(0xf0983e);
      this.agv.bumperStrip.material.emissive.setHex(0xd97706);
      return;
    }

    if (rec.parts && window.gsap) {
      const { rightArmPivot, headGroup } = rec.parts;
      window.gsap.killTweensOf(rightArmPivot.rotation);
      window.gsap.killTweensOf(headGroup.rotation);

      const tl = window.gsap.timeline();
      tl.to(rightArmPivot.rotation, { x: -2.35, z: -0.35, duration: 0.28, ease: 'power2.out' })
        .to(rightArmPivot.rotation, { z: -0.75, duration: 0.18, yoyo: true, repeat: 3, ease: 'sine.inOut' })
        .to(rightArmPivot.rotation, { x: 0, z: 0, duration: 0.35, ease: 'power2.inOut' });

      window.gsap.fromTo(
        headGroup.rotation,
        { y: -0.25 },
        { y: 0.25, duration: 0.35, yoyo: true, repeat: 1, onComplete: () => { headGroup.rotation.y = 0; } }
      );
    }

    if (rec.actionType === 'boost-machines') {
      this.boostTimer = 6.0;
    }
  }

  update(elapsed, delta, state) {
    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - delta);
    }
    const speedMult = this.boostTimer > 0 ? 2.6 : 1.0;

    // 1. 無塵室大型渦輪風扇旋轉
    this.fans.forEach((fan, idx) => {
      fan.rotation.z += delta * 4.5 * speedMult * (idx % 2 === 0 ? 1 : -1);
    });

    // 2. 兩座六軸機械手臂平滑協同檢測運動
    this.robotArms.forEach((arm) => {
      const t = elapsed * 1.15 * speedMult + arm.phase;
      arm.yawBase.rotation.y = arm.side * 0.45 + Math.sin(t) * 0.42;
      arm.lowerArmPivot.rotation.z = -arm.side * (0.28 + Math.sin(t * 1.3) * 0.14);
      arm.upperArmPivot.rotation.z = -arm.side * (0.62 + Math.cos(t * 1.3) * 0.22);
    });

    // 3. 雷射斷層掃描龍門架前後移動
    if (this.laserGantry && this.laserSheet) {
      this.laserGantry.visible = true;
      this.laserSheet.visible = state.laserScan;
      if (state.laserScan) {
        this.laserGantry.position.z = Math.sin(elapsed * 1.1 * speedMult) * 2.55;
        this.laserSheet.material.opacity = 0.1 + Math.abs(Math.sin(elapsed * 4)) * 0.08;
      } else {
        this.laserGantry.position.z = THREE.MathUtils.lerp(this.laserGantry.position.z, -2.8, 0.06);
      }
    }

    // 4. AGV 智慧無人搬運車沿環形磁軌自動巡航
    if (this.agv) {
      const isPaused = elapsed < this.agv.pausedUntil;
      if (!isPaused) {
        this.agv.angle += delta * 0.28 * speedMult;
        this.agv.bumperStrip.material.color.setHex(0x2dd4bf);
        this.agv.bumperStrip.material.emissive.setHex(0x14b8a6);
        this.agv.wheels.forEach((w) => {
          w.rotation.x += delta * 5.0 * speedMult;
        });
      }
      const ax = Math.cos(this.agv.angle) * this.agv.radius;
      const az = Math.sin(this.agv.angle) * this.agv.radius;
      this.agv.group.position.set(ax, 0, az);
      // 車頭朝向切線行駛方向
      this.agv.group.rotation.y = -this.agv.angle;
      this.agv.lidarDome.rotation.y += delta * 8.0;
    }

    // 5. 伺服器機櫃 LED 隨機呼吸閃爍
    this.serverLeds.forEach((led, i) => {
      led.material.emissiveIntensity = 0.5 + Math.abs(Math.sin(elapsed * 4.5 + i * 1.7)) * 1.1;
    });

    // 6. 實驗室 3 位工程師自然呼吸與操作平板微動作
    let idx = 0;
    this.entities.forEach((rec) => {
      if (rec.parts) {
        const phase = elapsed * 2.0 + idx * 1.5;
        rec.parts.torso.position.y = 1.22 + Math.sin(phase) * 0.015;
        rec.parts.leftArmPivot.rotation.x = -0.65 + Math.sin(phase * 1.4) * 0.06;
        idx++;
      }
    });
  }
}
