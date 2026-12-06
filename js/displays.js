import * as THREE from 'three';

// 負責繪製 3D 場景內各式儀表板顯示器與 2D HUD 即時示波器
export class DisplaySystem {
  constructor() {
    // 1. 實驗室後方巨型主監控牆 (1024 x 512)
    this.mainWallCanvas = document.createElement('canvas');
    this.mainWallCanvas.width = 1024;
    this.mainWallCanvas.height = 512;
    this.mainWallCtx = this.mainWallCanvas.getContext('2d');
    this.mainWallTexture = new THREE.CanvasTexture(this.mainWallCanvas);
    this.mainWallTexture.colorSpace = THREE.SRGBColorSpace;

    // 2. 左側紅外線熱成像顯示器 (512 x 384)
    this.thermalCanvas = document.createElement('canvas');
    this.thermalCanvas.width = 512;
    this.thermalCanvas.height = 384;
    this.thermalCtx = this.thermalCanvas.getContext('2d');
    this.thermalTexture = new THREE.CanvasTexture(this.thermalCanvas);
    this.thermalTexture.colorSpace = THREE.SRGBColorSpace;

    // 3. 右側射頻與電池電化學顯示器 (512 x 384)
    this.rfCanvas = document.createElement('canvas');
    this.rfCanvas.width = 512;
    this.rfCanvas.height = 384;
    this.rfCtx = this.rfCanvas.getContext('2d');
    this.rfTexture = new THREE.CanvasTexture(this.rfCanvas);
    this.rfTexture.colorSpace = THREE.SRGBColorSpace;

    // 4. 手機本體 OLED 觸控螢幕 (512 x 1024)
    this.phoneCanvas = document.createElement('canvas');
    this.phoneCanvas.width = 512;
    this.phoneCanvas.height = 1024;
    this.phoneCtx = this.phoneCanvas.getContext('2d');
    this.phoneTexture = new THREE.CanvasTexture(this.phoneCanvas);
    this.phoneTexture.colorSpace = THREE.SRGBColorSpace;

    // 5. 瀏覽器右側 HUD 2D 示波器
    this.hudCanvas = document.getElementById('hud-oscilloscope');
    this.hudCtx = this.hudCanvas ? this.hudCanvas.getContext('2d') : null;

    this.phoneScreenMode = 0; // 0: 旗艦鎖屏桌面, 1: 工程硬體診斷, 2: SoC 光追算力測試
    this.lastDrawTime = 0;
  }

  cyclePhoneScreenMode() {
    this.phoneScreenMode = (this.phoneScreenMode + 1) % 3;
    return this.phoneScreenMode;
  }

  update(elapsed, state) {
    // 2D 示波器每幀繪製保持 60fps 絲滑度
    this.drawHudOscilloscope(elapsed, state);

    // 3D 場景內的大尺寸 Canvas Texture 控制在約 20fps 更新以兼顧極致效能與動態感
    if (elapsed - this.lastDrawTime < 0.05) return;
    this.lastDrawTime = elapsed;

    this.drawMainWall(elapsed, state);
    this.drawThermalScreen(elapsed, state);
    this.drawRfScreen(elapsed, state);
    this.drawPhoneScreen(elapsed, state);

    this.mainWallTexture.needsUpdate = true;
    this.thermalTexture.needsUpdate = true;
    this.rfTexture.needsUpdate = true;
    this.phoneTexture.needsUpdate = true;
  }

  drawMainWall(t, state) {
    const ctx = this.mainWallCtx;
    const w = 1024;
    const h = 512;

    // 深藍黑背景與精密網格
    ctx.fillStyle = '#07111d';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(40, 168, 234, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // 頂部標題橫幅
    ctx.fillStyle = '#0f2338';
    ctx.fillRect(0, 0, w, 58);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 56, w, 2);

    ctx.fillStyle = '#eef4fb';
    ctx.font = 'bold 24px "Noto Sans TC", sans-serif';
    ctx.fillText('光電結構拆解主監控牆 · 智慧型手機立體工程分析系統', 28, 38);

    ctx.fillStyle = '#2dd4bf';
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    ctx.fillText(`CLEANROOM ISO-4 | 拆解率: ${Math.round(state.explodeRatio * 100)}%`, 640, 37);

    // 左區：7 層結構即時高度分佈圖
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.strokeRect(26, 80, 310, 404);
    ctx.fillStyle = '#9fb2c8';
    ctx.font = 'bold 17px "Noto Sans TC", sans-serif';
    ctx.fillText('七層立體結構軸向間距監測', 44, 112);

    const layerNames = [
      'L1 超瓷晶 OLED 螢幕',
      'L2 紫銅均溫散熱板',
      'L3 雙層 3nm 邏輯主板',
      'L4 潛望式三鏡頭模組',
      'L5 矽碳電池與震動引擎',
      'L6 MagSafe 無線充電層',
      'L7 航太鈦金屬機身背蓋'
    ];

    layerNames.forEach((name, idx) => {
      const y = 148 + idx * 46;
      const isSelected = state.selectedLayerIndex === idx;
      ctx.fillStyle = isSelected ? 'rgba(40, 168, 234, 0.35)' : 'rgba(20, 35, 54, 0.85)';
      ctx.fillRect(42, y - 22, 278, 34);
      if (isSelected) {
        ctx.strokeStyle = '#38bdf8';
        ctx.strokeRect(42, y - 22, 278, 34);
      }
      ctx.fillStyle = isSelected ? '#ffffff' : '#cbd5e1';
      ctx.font = '15px "Noto Sans TC", sans-serif';
      ctx.fillText(name, 54, y);

      const offsetMm = ((3 - idx) * state.explodeRatio * 26).toFixed(1);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '13px "JetBrains Mono", monospace';
      ctx.fillText(`${offsetMm > 0 ? '+' : ''}${offsetMm}mm`, 245, y);
    });

    // 中區：拆解環形儀表與 8 核心負載柱狀圖
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.strokeRect(356, 80, 330, 404);
    ctx.fillStyle = '#9fb2c8';
    ctx.font = 'bold 17px "Noto Sans TC", sans-serif';
    ctx.fillText('3nm 八核心叢集頻率與散熱效率', 374, 112);

    // 圓弧儀表
    const cx = 521;
    const cy = 220;
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#16283e';
    ctx.beginPath();
    ctx.arc(cx, cy, 70, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = state.hapticActive ? '#f0983e' : '#28a8ea';
    ctx.beginPath();
    ctx.arc(cx, cy, 70, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (0.25 + state.explodeRatio * 0.75));
    ctx.stroke();
    ctx.lineWidth = 1;

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px "JetBrains Mono", monospace';
    ctx.fillText(`${Math.round(state.explodeRatio * 100)}%`, cx, cy + 8);
    ctx.font = '13px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#9fb2c8';
    ctx.fillText('立體爆炸行程', cx, cy + 32);
    ctx.textAlign = 'left';

    // 8 核心動態柱狀圖
    for (let i = 0; i < 8; i++) {
      const barH = 40 + Math.abs(Math.sin(t * 2.4 + i * 0.8)) * 95;
      const bx = 382 + i * 35;
      const by = 456 - barH;
      ctx.fillStyle = i < 2 ? '#f0983e' : '#2dd4bf';
      ctx.fillRect(bx, by, 22, barH);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(`C${i}`, bx + 3, 474);
    }

    // 右區：光學雷射掃描波形與環境指標
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.strokeRect(706, 80, 292, 404);
    ctx.fillStyle = '#9fb2c8';
    ctx.font = 'bold 17px "Noto Sans TC", sans-serif';
    ctx.fillText('光學防手震與雷射干涉監測', 724, 112);

    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 0; x < 256; x += 4) {
      const y = 205 + Math.sin(x * 0.05 + t * 5) * 32 * Math.cos(x * 0.02 - t * 2);
      if (x === 0) ctx.moveTo(724 + x, y);
      else ctx.lineTo(724 + x, y);
    }
    ctx.stroke();
    ctx.lineWidth = 1;

    const metrics = [
      ['SoC 核心結溫', `${state.socTemp.toFixed(1)} °C`],
      ['電池端電壓', '4.38 V / 4685 mAh'],
      ['潛望長焦焦距', '120 mm (5x 光學)'],
      ['雷射掃描狀態', state.laserScan ? '連續掃描中' : '待機'],
      ['線性馬達狀態', state.hapticActive ? '諧振測試中!' : '正常待命']
    ];
    metrics.forEach(([k, v], idx) => {
      const my = 295 + idx * 36;
      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px "Noto Sans TC", sans-serif';
      ctx.fillText(k, 724, my);
      ctx.fillStyle = '#eef4fb';
      ctx.font = 'bold 14px "JetBrains Mono", monospace';
      ctx.fillText(v, 848, my);
    });
  }

  drawThermalScreen(t, state) {
    const ctx = this.thermalCtx;
    const w = 512;
    const h = 384;

    ctx.fillStyle = '#090918';
    ctx.fillRect(0, 0, w, h);

    // 繪製紅外線熱成像熱點分佈
    const hotX = 240 + Math.sin(t * 1.3) * 18;
    const hotY = 175 + Math.cos(t * 1.7) * 14;
    const radius = state.hapticActive ? 165 : 135;

    const grad = ctx.createRadialGradient(hotX, hotY, 12, hotX, hotY, radius);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.22, '#ffeb3b');
    grad.addColorStop(0.5, '#ff5722');
    grad.addColorStop(0.78, '#7b1fa2');
    grad.addColorStop(1, 'rgba(13, 27, 62, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(20, 40, w - 40, h - 60);

    // 第二熱源（電池區）
    const grad2 = ctx.createRadialGradient(270, 275, 8, 270, 275, 95);
    grad2.addColorStop(0, '#ff9800');
    grad2.addColorStop(0.55, '#d81b60');
    grad2.addColorStop(1, 'rgba(13, 27, 62, 0)');
    ctx.fillStyle = grad2;
    ctx.fillRect(20, 40, w - 40, h - 60);

    // 手機輪廓線與十字測溫標記
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(180, 62, 152, 286);

    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(hotX - 16, hotY);
    ctx.lineTo(hotX + 16, hotY);
    ctx.moveTo(hotX, hotY - 16);
    ctx.lineTo(hotX, hotY + 16);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px "Noto Sans TC", sans-serif';
    ctx.fillText('FLIR 紅外線熱成像儀 · 主板熱分佈', 18, 30);
    ctx.font = 'bold 15px "JetBrains Mono", monospace';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`MAX: ${state.socTemp.toFixed(1)}°C`, hotX + 20, hotY - 6);
  }

  drawRfScreen(t, state) {
    const ctx = this.rfCtx;
    const w = 512;
    const h = 384;

    ctx.fillStyle = '#061218';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#2dd4bf';
    ctx.font = 'bold 16px "Noto Sans TC", sans-serif';
    ctx.fillText('5G 毫米波天線陣列 & 電池阻抗頻譜儀', 18, 30);

    // 繪製頻譜分析柱
    for (let i = 0; i < 28; i++) {
      const amp = Math.abs(Math.sin(t * 3.5 + i * 0.45) * Math.cos(t * 1.2 - i * 0.2)) * 160 + 20;
      const x = 22 + i * 17;
      ctx.fillStyle = amp > 130 ? '#f0983e' : '#28a8ea';
      ctx.fillRect(x, 235 - amp, 11, amp);
    }

    // 下方李沙育相位軌跡與電流讀數
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)';
    ctx.strokeRect(20, 252, 472, 112);

    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const p = (i / 120) * Math.PI * 2;
      const lx = 95 + Math.sin(p * 3 + t * 3) * 52;
      const ly = 308 + Math.cos(p * 2 + t * 2) * 40;
      if (i === 0) ctx.moveTo(lx, ly);
      else ctx.lineTo(lx, ly);
    }
    ctx.stroke();

    ctx.fillStyle = '#eef4fb';
    ctx.font = '14px "JetBrains Mono", monospace';
    ctx.fillText(`RF BAND: n258 (26 GHz)`, 185, 286);
    ctx.fillText(`SAR 峰值: 0.84 W/kg (合格)`, 185, 314);
    ctx.fillText(`無線充電線圈效率: ${(91.4 + Math.sin(t) * 0.8).toFixed(1)}%`, 185, 342);
  }

  drawPhoneScreen(t, state) {
    const ctx = this.phoneCtx;
    const w = 512;
    const h = 1024;

    if (this.phoneScreenMode === 0) {
      // 模式 0：旗艦流體光影鎖屏桌面
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#0c1e38');
      bg.addColorStop(0.5, '#133b5c');
      bg.addColorStop(1, '#091322');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 動態流體光球
      const orbX = 256 + Math.sin(t * 1.4) * 90;
      const orbY = 540 + Math.cos(t * 1.1) * 80;
      const orb = ctx.createRadialGradient(orbX, orbY, 20, orbX, orbY, 240);
      orb.addColorStop(0, 'rgba(56, 189, 248, 0.78)');
      orb.addColorStop(0.5, 'rgba(45, 212, 191, 0.35)');
      orb.addColorStop(1, 'rgba(12, 30, 56, 0)');
      ctx.fillStyle = orb;
      ctx.fillRect(0, 0, w, h);

      // 狀態列與動態島
      ctx.fillStyle = '#05070b';
      ctx.beginPath();
      ctx.roundRect(166, 28, 180, 44, 22);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px "JetBrains Mono", monospace';
      ctx.fillText('5G', 48, 56);
      ctx.fillText('94%', 414, 56);

      // 大時鐘
      ctx.textAlign = 'center';
      ctx.font = 'bold 108px "JetBrains Mono", monospace';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText('19:50', 256, 230);
      ctx.font = '26px "Noto Sans TC", sans-serif';
      ctx.fillStyle = '#bae6fd';
      ctx.fillText('12月6日 星期日 · 結構檢測連線中', 256, 280);

      // 即時硬體小工具卡片
      ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
      ctx.beginPath();
      ctx.roundRect(44, 680, 424, 190, 28);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 22px "Noto Sans TC", sans-serif';
      ctx.fillText('硬體遙測即時狀態', 76, 728);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '20px "Noto Sans TC", sans-serif';
      ctx.fillText(`SoC 溫度：${state.socTemp.toFixed(1)} °C   |   OLED 120Hz`, 76, 774);
      ctx.fillText(`立體拆解行程：${Math.round(state.explodeRatio * 100)}%`, 76, 818);
    } else if (this.phoneScreenMode === 1) {
      // 模式 1：工廠工程診斷網格畫面
      ctx.fillStyle = '#060c14';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)';
      ctx.lineWidth = 2;
      for (let x = 32; x < w; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 90);
        ctx.lineTo(x, h - 60);
        ctx.stroke();
      }
      for (let y = 90; y < h - 60; y += 64) {
        ctx.beginPath();
        ctx.moveTo(32, y);
        ctx.lineTo(w - 32, y);
        ctx.stroke();
      }

      // 觸控掃描線
      const scanY = 120 + ((t * 180) % 780);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.fillRect(32, scanY, w - 64, 12);

      // 陀螺儀水平儀圓環
      ctx.strokeStyle = '#f0983e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(256, 480, 120, 0, Math.PI * 2);
      ctx.stroke();

      const gx = 256 + Math.sin(t * 2) * 55;
      const gy = 480 + Math.cos(t * 2.3) * 55;
      ctx.fillStyle = '#f0983e';
      ctx.beginPath();
      ctx.arc(gx, gy, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#2dd4bf';
      ctx.font = 'bold 28px "Noto Sans TC", sans-serif';
      ctx.fillText('FACTORY DIAGNOSTIC MODE', 256, 68);
      ctx.fillStyle = '#ffffff';
      ctx.font = '22px "JetBrains Mono", monospace';
      ctx.fillText('TOUCH DIGITIZER & GYRO PASS', 256, 930);
      ctx.textAlign = 'left';
    } else {
      // 模式 2：GPU / NPU 算力光柵壓測畫面
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 16; i++) {
        const y = 120 + i * 50;
        const barW = 140 + Math.abs(Math.sin(t * 3 + i * 0.5)) * 290;
        ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#a855f7';
        ctx.fillRect(48, y, barW, 28);
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 30px "Noto Sans TC", sans-serif';
      ctx.fillText('3nm GPU 光線追蹤壓力測試', 256, 76);
      ctx.font = 'bold 26px "JetBrains Mono", monospace';
      ctx.fillStyle = '#fde047';
      ctx.fillText('119.8 FPS · 38 TOPS NPU', 256, 956);
      ctx.textAlign = 'left';
    }
  }

  drawHudOscilloscope(t, state) {
    if (!this.hudCtx || !this.hudCanvas) return;
    const ctx = this.hudCtx;
    const w = this.hudCanvas.width;
    const h = this.hudCanvas.height;

    ctx.fillStyle = '#060b12';
    ctx.fillRect(0, 0, w, h);

    // 細緻背景格線
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 30) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    // 動態雙通道波形（啟動線性馬達測試時振幅增強並轉為琥珀色）
    const amp = state.hapticActive ? 31 : 18;
    const speed = state.hapticActive ? 16 : 6;
    ctx.strokeStyle = state.hapticActive ? '#f0983e' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x < w; x += 2) {
      const wave =
        Math.sin(x * 0.055 + t * speed) * amp * (0.65 + 0.35 * Math.sin(x * 0.018 - t * 2.5));
      const y = h / 2 + wave;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}
