import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { LabAudioEngine } from './audio.js';
import { DisplaySystem } from './displays.js';
import { PhoneTeardownModel } from './phoneModel.js';
import { LabEnvironment } from './labEnvironment.js';

// 全景預設基準座標（依裝置螢幕長寬比動態自適應距離）
const BASE_PANORAMA_POS = new THREE.Vector3(-2.6, 7.5, 16.4);
const PANORAMA_TARGET = new THREE.Vector3(0, 2.5, -1.2);

// 預設全機總覽規格資料
const OVERVIEW_INFO = {
  badge: '全機總覽',
  title: '旗艦鈦金屬智慧型手機（立體拆解模型）',
  desc: '包含七層精密微縮幾何結構：超瓷晶 OLED 螢幕、紫銅均溫散熱板、雙層 3nm 邏輯主機板、潛望式三鏡頭模組、矽碳負極電池與線性震動馬達、MagSafe 無線充電線圈及航太鈦金屬機身。',
  specs: [
    ['機身尺寸', '159.9 × 76.7 × 8.25 mm'],
    ['核心製程', '3nm 八核心 SoC'],
    ['結構層數', '7 層獨立幾何總成'],
    ['防塵防水', 'IP68 氣密結構']
  ]
};

class TeardownLabApp {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.worldLabelsEl = document.getElementById('world-labels');

    this.state = {
      explodeRatio: 0.35,
      selectedLayerIndex: -1,
      laserScan: true,
      autoRotatePlatform: false,
      hapticActive: false,
      socTemp: 38.4,
      batPower: 6.85,
      armLoad: 78
    };

    this.audio = new LabAudioEngine();
    this.displays = new DisplaySystem();

    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointerDownPos = new THREE.Vector2();
    this.activeSpeech = null;
    this.worldTagElements = new Map();
    this.deferredInstallPrompt = null;

    this.initScene();
    this.initModels();
    this.initWorldTags();
    this.initUI();
    this.bindEvents();
    this.initPWA();

    // 初始化立體拆解比例為 35%
    this.phoneModel.setExplodeRatio(this.state.explodeRatio);

    // 隱藏載入遮罩並啟動主迴圈
    requestAnimationFrame(() => {
      const overlay = document.getElementById('loading-overlay');
      if (overlay) overlay.classList.add('hidden');
    });

    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  // 依據桌面寬螢幕或手機直立螢幕動態計算最佳全景鏡頭位置
  getResponsivePanoramaPos() {
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    if (aspect < 0.85) {
      // 直立式手機或平板：拉遠鏡頭距離確保完整呈現立體拆解結構與機械手臂
      const zoomOutFactor = THREE.MathUtils.clamp(0.95 / aspect, 1.08, 1.52);
      return new THREE.Vector3(
        BASE_PANORAMA_POS.x * 0.75,
        BASE_PANORAMA_POS.y * (0.95 + zoomOutFactor * 0.12),
        BASE_PANORAMA_POS.z * zoomOutFactor
      );
    }
    return BASE_PANORAMA_POS.clone();
  }

  isCompactViewport() {
    return window.innerWidth <= 860 || (window.innerHeight <= 540 && window.innerWidth < 960);
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b111a);
    this.scene.fog = new THREE.FogExp2(0x0b111a, 0.02);

    this.camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / window.innerHeight,
      0.1,
      110
    );
    this.camera.position.copy(this.getResponsivePanoramaPos());

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // 建立真實金屬光學環境反射貼圖 (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // 多層次實驗室照明系統
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.75);
    this.scene.add(hemiLight);

    const mainDirLight = new THREE.DirectionalLight(0xf8fafc, 1.85);
    mainDirLight.position.set(6, 13, 8);
    mainDirLight.castShadow = true;
    mainDirLight.shadow.mapSize.set(2048, 2048);
    mainDirLight.shadow.camera.near = 1;
    mainDirLight.shadow.camera.far = 35;
    const d = 13;
    mainDirLight.shadow.camera.left = -d;
    mainDirLight.shadow.camera.right = d;
    mainDirLight.shadow.camera.top = d;
    mainDirLight.shadow.camera.bottom = -d;
    mainDirLight.shadow.bias = -0.0005;
    this.scene.add(mainDirLight);

    const rimCyan = new THREE.PointLight(0x38bdf8, 6.5, 18);
    rimCyan.position.set(-5.5, 4.5, -2.5);
    this.scene.add(rimCyan);

    const rimAmber = new THREE.PointLight(0xf0983e, 4.5, 16);
    rimAmber.position.set(5.5, 4.0, 3.5);
    this.scene.add(rimAmber);

    // OrbitControls：支援桌面滑鼠拖曳旋轉 + 滾輪縮放、手機單指旋轉 + 雙指縮放
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(PANORAMA_TARGET);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = true;
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 28.5;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN
    };
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN
    };
    this.controls.update();
  }

  initModels() {
    this.labEnv = new LabEnvironment(this.displays);
    this.scene.add(this.labEnv.root);

    this.phoneModel = new PhoneTeardownModel(this.displays);
    this.scene.add(this.phoneModel.root);
  }

  initWorldTags() {
    // 為場景中的可互動人物與 AGV 建立 3D 空間追蹤浮動標籤
    this.labEnv.entities.forEach((rec, id) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'world-tag';
      el.innerHTML = `<span class="tag-role">${rec.role}</span><strong>${rec.name}</strong>`;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.interactWithEntity(id);
      });
      this.worldLabelsEl.appendChild(el);
      this.worldTagElements.set(id, el);
    });

    // 建立動態對話氣泡 DOM
    this.speechBubbleEl = document.createElement('div');
    this.speechBubbleEl.className = 'speech-bubble';
    this.speechBubbleEl.style.display = 'none';
    this.worldLabelsEl.appendChild(this.speechBubbleEl);
  }

  initUI() {
    const layerListEl = document.getElementById('layer-list');
    this.phoneModel.layers.forEach((layer) => {
      const li = document.createElement('li');
      li.className = 'layer-item';
      li.dataset.index = String(layer.index);
      li.setAttribute('role', 'option');
      li.innerHTML = `
        <div class="layer-item-left">
          <span class="layer-index">${layer.meta.code}</span>
          <div class="layer-info">
            <div class="layer-name">${layer.meta.name}</div>
            <div class="layer-sub">${layer.meta.sub}</div>
          </div>
        </div>
      `;
      li.addEventListener('click', () => {
        this.selectPhoneLayer(layer.index, true);
        if (this.isCompactViewport()) {
          this.setPanelCollapsed('left', true);
        }
      });
      layerListEl.appendChild(li);
    });

    // 在手機或小視窗下預設收合雙側欄，給予單指旋轉與雙指縮放最大視野
    this.applyResponsivePanelDefaults();
  }

  applyResponsivePanelDefaults() {
    if (this.isCompactViewport()) {
      this.setPanelCollapsed('left', true);
      this.setPanelCollapsed('right', true);
    }
  }

  setPanelCollapsed(side, collapsed) {
    const panel = document.getElementById(side === 'left' ? 'left-panel' : 'right-panel');
    const btn = document.getElementById(side === 'left' ? 'btn-toggle-left' : 'btn-toggle-right');
    if (!panel || !btn) return;
    panel.classList.toggle('collapsed', collapsed);
    btn.setAttribute('aria-expanded', String(!collapsed));
    btn.setAttribute('aria-pressed', String(!collapsed));
  }

  initPWA() {
    // 1. 註冊離線快取 Service Worker
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch((err) => {
          console.warn('Service Worker 註冊略過:', err);
        });
      });
    }

    // 2. 處理桌面與手機瀏覽器「安裝 App」提示事件
    const installBtn = document.getElementById('btn-install-pwa');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      if (installBtn) installBtn.hidden = false;
    });

    installBtn?.addEventListener('click', async () => {
      if (!this.deferredInstallPrompt) return;
      this.deferredInstallPrompt.prompt();
      await this.deferredInstallPrompt.userChoice;
      this.deferredInstallPrompt = null;
      installBtn.hidden = true;
    });

    window.addEventListener('appinstalled', () => {
      this.deferredInstallPrompt = null;
      if (installBtn) installBtn.hidden = true;
    });
  }

  bindEvents() {
    // 視窗尺寸與螢幕旋轉自適應 (RWD)
    const handleViewportChange = () => {
      this.camera.aspect = window.innerWidth / Math.max(window.innerHeight, 1);
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', () => {
      setTimeout(handleViewportChange, 120);
    });

    // 3D 畫布點擊拾取（嚴格區分拖曳旋轉與輕觸點擊）
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this.pointerDownPos.set(e.clientX, e.clientY);
    });

    dom.addEventListener('pointerup', (e) => {
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (dist > 6) return;
      this.handleCanvasTap(e.clientX, e.clientY);
    });

    // 音效開關
    const audioBtn = document.getElementById('btn-audio-toggle');
    audioBtn?.addEventListener('click', async () => {
      const active = await this.audio.toggle();
      this.syncAudioUI(active);
    });

    // 回到全景按鈕（頂部與底部雙入口）
    document.getElementById('btn-panorama')?.addEventListener('click', () => this.resetToPanorama());
    document.getElementById('btn-panorama-dock')?.addEventListener('click', () => this.resetToPanorama());

    // 立體拆解滑桿
    const slider = document.getElementById('explode-slider');
    slider?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      this.setExplodeAnimated(val / 100, false);
      this.audio.playSliderTick(val);
    });

    // 全爆炸拆解 / 完整閉合組裝按鈕
    document.getElementById('btn-explode-toggle')?.addEventListener('click', () => {
      this.audio.playExplodeTransition(true);
      this.setExplodeAnimated(1.0, true);
    });

    document.getElementById('btn-assemble')?.addEventListener('click', () => {
      this.audio.playExplodeTransition(false);
      this.setExplodeAnimated(0.0, true);
    });

    // 雷射斷層掃描開關
    const laserBtn = document.getElementById('btn-laser-scan');
    laserBtn?.addEventListener('click', () => {
      this.state.laserScan = !this.state.laserScan;
      laserBtn.setAttribute('aria-pressed', String(this.state.laserScan));
      laserBtn.textContent = `雷射斷層掃描：${this.state.laserScan ? '開' : '關'}`;
      this.audio.playLayerSelect(2);
    });

    // 中央平台自動旋轉開關
    const rotBtn = document.getElementById('btn-auto-rotate');
    rotBtn?.addEventListener('click', () => {
      this.state.autoRotatePlatform = !this.state.autoRotatePlatform;
      rotBtn.setAttribute('aria-pressed', String(this.state.autoRotatePlatform));
      rotBtn.textContent = `平台旋轉：${this.state.autoRotatePlatform ? '開' : '關'}`;
      this.audio.playLayerSelect(4);
    });

    // 切換手機 OLED 螢幕顯示模式
    document.getElementById('btn-phone-screen')?.addEventListener('click', () => {
      const mode = this.displays.cyclePhoneScreenMode();
      const names = ['旗艦鎖屏桌面', '工廠硬體診斷', '3nm 光追壓測'];
      this.audio.playLayerSelect(0);
      this.selectPhoneLayer(0, false);
      document.getElementById('selected-category-badge').textContent = `螢幕模式：${names[mode]}`;
    });

    // 測試線性震動馬達 (Taptic Engine)
    document.getElementById('btn-haptic-test')?.addEventListener('click', async () => {
      await this.audio.ensureActive();
      this.syncAudioUI(this.audio.enabled);
      this.triggerHapticTest();
      if (this.isCompactViewport()) {
        this.setPanelCollapsed('right', true);
      }
    });

    // 左側面板人物與無人車快速按鈕
    document.querySelectorAll('.entity-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const entityId = btn.dataset.entity;
        if (entityId) {
          this.interactWithEntity(entityId);
          if (this.isCompactViewport()) {
            this.setPanelCollapsed('left', true);
          }
        }
      });
    });

    // 兩側面板展開與收合切換
    const leftPanel = document.getElementById('left-panel');
    const rightPanel = document.getElementById('right-panel');
    const btnLeft = document.getElementById('btn-toggle-left');
    const btnRight = document.getElementById('btn-toggle-right');

    btnLeft?.addEventListener('click', () => {
      const willCollapse = !leftPanel.classList.contains('collapsed');
      this.setPanelCollapsed('left', willCollapse);
      if (!willCollapse && this.isCompactViewport()) {
        this.setPanelCollapsed('right', true);
      }
    });

    btnRight?.addEventListener('click', () => {
      const willCollapse = !rightPanel.classList.contains('collapsed');
      this.setPanelCollapsed('right', willCollapse);
      if (!willCollapse && this.isCompactViewport()) {
        this.setPanelCollapsed('left', true);
      }
    });
  }

  syncAudioUI(active) {
    const btn = document.getElementById('btn-audio-toggle');
    const ind = document.getElementById('audio-indicator');
    const lbl = document.getElementById('audio-label');
    if (!btn || !ind || !lbl) return;
    btn.setAttribute('aria-pressed', String(active));
    ind.classList.toggle('active', active);
    lbl.textContent = active ? '音效已開啟' : '啟動音效';
  }

  setExplodeAnimated(targetRatio, smooth = true) {
    const clamped = THREE.MathUtils.clamp(targetRatio, 0, 1);
    if (smooth && window.gsap) {
      window.gsap.to(this.state, {
        explodeRatio: clamped,
        duration: 0.75,
        ease: 'power3.out',
        onUpdate: () => {
          this.phoneModel.setExplodeRatio(this.state.explodeRatio);
          this.updateSliderUI();
        }
      });
    } else {
      this.state.explodeRatio = clamped;
      this.phoneModel.setExplodeRatio(clamped);
      this.updateSliderUI();
    }
  }

  updateSliderUI() {
    const pct = Math.round(this.state.explodeRatio * 100);
    const slider = document.getElementById('explode-slider');
    const txt = document.getElementById('slider-value-text');
    const badge = document.getElementById('explode-percent-badge');
    if (slider) slider.value = String(pct);
    if (txt) txt.textContent = `${pct}%`;
    if (badge) badge.textContent = `拆解 ${pct}%`;
  }

  handleCanvasTap(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );

    this.raycaster.setFromCamera(ndc, this.camera);
    const targets = [...this.phoneModel.selectableMeshes, ...this.labEnv.interactiveMeshes];
    const hits = this.raycaster.intersectObjects(targets, false);

    if (hits.length === 0) {
      // 在小視窗或手機點擊空白 3D 區時自動收合抽屜面板
      if (this.isCompactViewport()) {
        this.setPanelCollapsed('left', true);
        this.setPanelCollapsed('right', true);
      }
      return;
    }

    const hitObj = hits[0].object;
    if (hitObj.userData.type === 'phone-layer') {
      this.selectPhoneLayer(hitObj.userData.layerIndex, true);
    } else if (hitObj.userData.type === 'lab-entity') {
      this.interactWithEntity(hitObj.userData.entityId);
    }
  }

  selectPhoneLayer(layerIndex, moveCamera = true) {
    const layer = this.phoneModel.layers[layerIndex];
    if (!layer) return;

    this.state.selectedLayerIndex = layerIndex;
    this.phoneModel.highlightLayer(layerIndex);
    this.audio.playLayerSelect(layerIndex);

    if (this.state.explodeRatio < 0.3) {
      this.setExplodeAnimated(0.55, true);
    }

    document.querySelectorAll('.layer-item').forEach((el) => {
      el.classList.toggle('active', Number(el.dataset.index) === layerIndex);
    });

    this.updateInspector({
      badge: `結構層 ${layer.meta.code}`,
      title: layer.meta.name,
      desc: layer.meta.desc,
      specs: layer.meta.specs
    });

    if (moveCamera) {
      const targetRatio = Math.max(this.state.explodeRatio, 0.55);
      const localY = THREE.MathUtils.lerp(layer.closedY, layer.explodedY, targetRatio);
      const worldPos = new THREE.Vector3(0, localY, 0).applyMatrix4(this.phoneModel.root.matrixWorld);
      const distMult = this.isCompactViewport() ? 1.32 : 1.0;
      const camDest = new THREE.Vector3(
        worldPos.x + 2.5 * distMult,
        worldPos.y + 1.65 * distMult,
        worldPos.z + 4.3 * distMult
      );
      this.flyCameraTo(camDest, worldPos);
    }
  }

  interactWithEntity(entityId) {
    const rec = this.labEnv.entities.get(entityId);
    if (!rec) return;

    this.audio.playCharacterGreeting(entityId);
    this.labEnv.triggerCharacterWave(entityId);

    this.activeSpeech = {
      entityId,
      until: this.clock.getElapsedTime() + 5.5
    };
    this.speechBubbleEl.innerHTML = `<strong>${rec.role} · ${rec.name}</strong>${rec.speech}`;
    this.speechBubbleEl.style.display = 'block';

    this.updateInspector({
      badge: rec.role,
      title: rec.name,
      desc: rec.desc,
      specs: rec.specs
    });

    if (rec.actionType === 'demo-explode') {
      this.setExplodeAnimated(0.85, true);
    } else if (rec.actionType === 'focus-pcb-cam') {
      this.state.selectedLayerIndex = 2;
      this.phoneModel.highlightLayer(2);
      if (this.state.explodeRatio < 0.5) this.setExplodeAnimated(0.65, true);
    }

    const entityWorldPos = new THREE.Vector3();
    rec.group.getWorldPosition(entityWorldPos);
    const lookTarget = entityWorldPos.clone().add(new THREE.Vector3(0, 1.35, 0));
    const offset = (rec.cameraOffset || new THREE.Vector3(2.2, 2.0, 2.8)).clone();
    if (this.isCompactViewport()) offset.multiplyScalar(1.25);
    const camPos = entityWorldPos.clone().add(offset);
    this.flyCameraTo(camPos, lookTarget);
  }

  triggerHapticTest() {
    this.state.hapticActive = true;
    this.audio.playHapticPulse();
    this.selectPhoneLayer(4, true);

    const oscReadout = document.getElementById('osc-freq-readout');
    if (oscReadout) oscReadout.textContent = '170 Hz · 3.45 Vpp';

    clearTimeout(this.hapticTimeout);
    this.hapticTimeout = setTimeout(() => {
      this.state.hapticActive = false;
      if (oscReadout) oscReadout.textContent = '165 Hz · 0.92 Vpp';
    }, 1800);
  }

  resetToPanorama() {
    this.state.selectedLayerIndex = -1;
    this.phoneModel.highlightLayer(-1);

    document.querySelectorAll('.layer-item').forEach((el) => el.classList.remove('active'));
    this.updateInspector(OVERVIEW_INFO);

    if (this.isCompactViewport()) {
      this.setPanelCollapsed('left', true);
      this.setPanelCollapsed('right', true);
    }

    this.audio.playCameraReset();
    this.flyCameraTo(this.getResponsivePanoramaPos(), PANORAMA_TARGET);
  }

  flyCameraTo(destPos, destTarget) {
    if (!window.gsap) {
      this.camera.position.copy(destPos);
      this.controls.target.copy(destTarget);
      this.controls.update();
      return;
    }

    window.gsap.killTweensOf(this.camera.position);
    window.gsap.killTweensOf(this.controls.target);

    window.gsap.to(this.camera.position, {
      x: destPos.x,
      y: destPos.y,
      z: destPos.z,
      duration: 0.95,
      ease: 'power3.inOut'
    });

    window.gsap.to(this.controls.target, {
      x: destTarget.x,
      y: destTarget.y,
      z: destTarget.z,
      duration: 0.95,
      ease: 'power3.inOut'
    });
  }

  updateInspector({ badge, title, desc, specs }) {
    const badgeEl = document.getElementById('selected-category-badge');
    const titleEl = document.getElementById('inspector-title');
    const descEl = document.getElementById('inspector-desc');
    const specsEl = document.getElementById('inspector-specs');

    if (badgeEl) badgeEl.textContent = badge;
    if (titleEl) titleEl.textContent = title;
    if (descEl) descEl.textContent = desc;
    if (specsEl && Array.isArray(specs)) {
      specsEl.innerHTML = specs
        .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`)
        .join('');
    }
  }

  updateTelemetryReadouts(elapsed) {
    const baseTemp = this.state.hapticActive ? 41.2 : 38.2;
    this.state.socTemp = baseTemp + Math.sin(elapsed * 1.3) * 0.6;
    this.state.batPower = (this.state.hapticActive ? 11.4 : 6.7) + Math.cos(elapsed * 1.9) * 0.45;
    this.state.armLoad = Math.round(
      (this.labEnv.boostTimer > 0 ? 96 : 76) + Math.sin(elapsed * 2.1) * 3
    );

    const tempEl = document.getElementById('val-soc-temp');
    const tempBar = document.getElementById('bar-soc-temp');
    const batEl = document.getElementById('val-bat-power');
    const batBar = document.getElementById('bar-bat-power');
    const armEl = document.getElementById('val-arm-rpm');
    const armBar = document.getElementById('bar-arm-rpm');

    if (tempEl) tempEl.textContent = `${this.state.socTemp.toFixed(1)} °C`;
    if (tempBar) tempBar.style.width = `${Math.min(100, (this.state.socTemp / 65) * 100)}%`;

    if (batEl) batEl.textContent = `${this.state.batPower.toFixed(2)} W`;
    if (batBar) batBar.style.width = `${Math.min(100, (this.state.batPower / 20) * 100)}%`;

    if (armEl) armEl.textContent = `${this.state.armLoad} %`;
    if (armBar) armBar.style.width = `${this.state.armLoad}%`;
  }

  updateWorldLabels(elapsed) {
    const tempV = new THREE.Vector3();
    const halfW = window.innerWidth / 2;
    const halfH = window.innerHeight / 2;
    const minSafeTop = this.isCompactViewport() ? 195 : 168;

    this.labEnv.entities.forEach((rec, id) => {
      const tagEl = this.worldTagElements.get(id);
      if (!tagEl) return;

      rec.anchor.getWorldPosition(tempV);
      tempV.project(this.camera);

      const isBehind = tempV.z > 1;
      if (isBehind) {
        tagEl.style.display = 'none';
        return;
      }

      const x = tempV.x * halfW + halfW;
      const y = -tempV.y * halfH + halfH;
      tagEl.style.display = 'block';
      tagEl.style.left = `${x}px`;
      tagEl.style.top = `${y}px`;

      if (this.activeSpeech && this.activeSpeech.entityId === id) {
        if (elapsed > this.activeSpeech.until) {
          this.speechBubbleEl.style.display = 'none';
          this.activeSpeech = null;
        } else {
          const safeX = THREE.MathUtils.clamp(x, 150, window.innerWidth - 150);
          const safeY = THREE.MathUtils.clamp(y - 32, minSafeTop, window.innerHeight - 135);
          this.speechBubbleEl.style.left = `${safeX}px`;
          this.speechBubbleEl.style.top = `${safeY}px`;
        }
      }
    });
  }

  animate() {
    requestAnimationFrame(this.animate);

    const delta = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    this.controls.update();
    this.phoneModel.update(elapsed, this.state);
    this.labEnv.update(elapsed, delta, this.state);
    this.displays.update(elapsed, this.state);
    this.updateTelemetryReadouts(elapsed);
    this.updateWorldLabels(elapsed);

    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__teardownApp = new TeardownLabApp();
});
