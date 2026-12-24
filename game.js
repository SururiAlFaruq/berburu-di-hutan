(() => {
  "use strict";

  // ===== KONFIGURASI ASET GAMBAR (folder assets/) =====
  const ASSET_PATHS = {
    bgPagi: "assets/bg-pagi.jpeg",
    bgSenja: "assets/bg-senja.jpeg",
    bebek: "assets/bebek.png",
    emas: "assets/burung-emas.png",
    langka: "assets/burung-langka.png",
    bos: "assets/bos-elang.png",
    pemburu: "assets/pemburu.png",
  };

  const images = {};
  for (const [key, src] of Object.entries(ASSET_PATHS)) {
    const img = new Image();
    img.src = src;
    images[key] = img;
  }

  // ===== KONFIGURASI 5 BABAK CERITA =====
  const STAGES = [
    {
      num: 1,
      label: "Babak 1 · Pagi",
      title: "Babak 1: Pagi di Hutan",
      text: "Tembak 8 bebek liar sebelum waktu habis!",
      duration: 32,
      targetKills: 8,
      bg: "bgPagi",
      spawnInterval: 1.25,
      maxBirds: 5,
      speedMin: 120,
      speedMax: 185,
      goldChance: 0.08,
      rareChance: 0.0,
      wind: 0,
      rain: false,
    },
    {
      num: 2,
      label: "Babak 2 · Siang",
      title: "Babak 2: Siang Terik",
      text: "Target 12 burung! Burung Emas +50, hindari Burung Putih!",
      duration: 38,
      targetKills: 12,
      bg: "bgPagi",
      spawnInterval: 1.05,
      maxBirds: 7,
      speedMin: 155,
      speedMax: 235,
      goldChance: 0.14,
      rareChance: 0.18,
      wind: 0,
      rain: false,
    },
    {
      num: 3,
      label: "Babak 3 · Berangin",
      title: "Babak 3: Sore Berangin",
      text: "Angin makin kencang! Sikat 15 burung sebelum senja!",
      duration: 40,
      targetKills: 15,
      bg: "bgSenja",
      spawnInterval: 0.92,
      maxBirds: 8,
      speedMin: 185,
      speedMax: 265,
      goldChance: 0.16,
      rareChance: 0.2,
      wind: 55,
      rain: false,
    },
    {
      num: 4,
      label: "Babak 4 · Hujan",
      title: "Babak 4: Hujan Senja",
      text: "Gerimis turun! Tumbangkan 18 burung sebelum bos muncul!",
      duration: 42,
      targetKills: 18,
      bg: "bgSenja",
      spawnInterval: 0.8,
      maxBirds: 9,
      speedMin: 205,
      speedMax: 295,
      goldChance: 0.18,
      rareChance: 0.22,
      wind: -45,
      rain: true,
    },
    {
      num: 5,
      label: "Babak 5 · Bos",
      title: "Babak 5: Raja Elang",
      text: "Tumbangkan Raja Elang! Tembak juga bulu api yang dilemparnya!",
      duration: 60,
      targetKills: 0,
      bg: "bgSenja",
      spawnInterval: 1.6,
      maxBirds: 5,
      speedMin: 180,
      speedMax: 250,
      goldChance: 0.18,
      rareChance: 0.16,
      wind: 25,
      rain: false,
      hasBoss: true,
    },
  ];

  // ===== MESIN AUDIO (SHOTGUN + BACKSOUND 32-STEP GROOVY) =====
  const SoundFX = {
    ctx: null,
    muted: false,
    bgmTimer: null,
    bgmStep: 0,
    bgmActive: false,

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    },

    toggleMute() {
      this.muted = !this.muted;
      if (this.muted) {
        this.stopBGM();
      } else if (state === "playing") {
        this.startBGM();
      }
      return this.muted;
    },

    tone(freq, type, duration, vol = 0.18, endFreq = null, delay = 0) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    },

    noise(duration, vol = 0.25, cutoff = 1200, filterType = "lowpass", delay = 0) {
      if (this.muted || !this.ctx) return;
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * duration);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(cutoff, this.ctx.currentTime + delay);
      const gain = this.ctx.createGain();
      const now = this.ctx.currentTime + delay;
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + duration + 0.01);
    },

    shoot() {
      this.noise(0.07, 0.48, 3200, "highpass", 0);
      this.noise(0.28, 0.44, 1300, "lowpass", 0);
      this.tone(155, "sawtooth", 0.14, 0.34, 34, 0);
      this.tone(95, "sine", 0.18, 0.3, 28, 0);
      this.noise(0.32, 0.14, 700, "lowpass", 0.09);
      this.tone(2400, "sine", 0.05, 0.05, 1900, 0.34);
      this.tone(2150, "sine", 0.04, 0.035, 1750, 0.42);
    },

    reload() {
      this.noise(0.06, 0.22, 1800, "bandpass", 0);
      this.tone(260, "triangle", 0.06, 0.16, 420, 0);
      this.noise(0.07, 0.26, 2200, "bandpass", 0.14);
      this.tone(480, "triangle", 0.08, 0.2, 740, 0.14);
    },

    hit(combo = 1) {
      const base = 360 + Math.min(combo, 8) * 55;
      this.tone(base, "sine", 0.1, 0.22, base * 1.45);
      this.tone(base * 1.5, "triangle", 0.08, 0.12, base * 2, 0.04);
    },

    golden() {
      this.tone(587, "triangle", 0.12, 0.22, null, 0);
      this.tone(784, "triangle", 0.12, 0.22, null, 0.06);
      this.tone(1046, "sine", 0.24, 0.24, null, 0.12);
    },

    penalty() {
      this.tone(190, "sawtooth", 0.22, 0.2, 95);
      this.tone(150, "square", 0.2, 0.12, 75, 0.08);
    },

    empty() {
      this.tone(620, "square", 0.045, 0.1, 210);
    },

    bossHit() {
      this.noise(0.09, 0.24, 900, "lowpass", 0);
      this.tone(135, "sawtooth", 0.14, 0.24, 52);
    },

    bossAttack() {
      this.tone(480, "sawtooth", 0.18, 0.12, 160);
    },

    bossDefeat() {
      this.noise(0.45, 0.35, 1400, "lowpass", 0);
      this.tone(440, "triangle", 0.16, 0.22, null, 0.1);
      this.tone(554, "triangle", 0.16, 0.22, null, 0.22);
      this.tone(659, "triangle", 0.18, 0.24, null, 0.34);
      this.tone(880, "sine", 0.38, 0.26, null, 0.46);
    },

    stageUp() {
      this.tone(392, "triangle", 0.12, 0.18, null, 0);
      this.tone(523, "triangle", 0.12, 0.18, null, 0.1);
      this.tone(659, "triangle", 0.24, 0.2, null, 0.2);
    },

    gameOver() {
      this.tone(330, "triangle", 0.2, 0.2, 260, 0);
      this.tone(247, "triangle", 0.22, 0.2, 190, 0.2);
      this.tone(175, "sawtooth", 0.35, 0.16, 110, 0.4);
    },

    startBGM() {
      if (this.muted || !this.ctx || this.bgmActive) return;
      this.bgmActive = true;
      this.bgmStep = 0;

      const normalBass = [
        110, 0, 110, 165, 131, 0, 147, 0, 110, 0, 110, 165, 196, 0, 165, 147,
        98, 0, 98, 147, 110, 0, 131, 0, 147, 0, 147, 165, 196, 165, 147, 131,
      ];
      const normalLead = [
        440, 0, 523, 587, 659, 0, 587, 523, 440, 0, 392, 440, 523, 0, 440, 0,
        392, 0, 494, 587, 659, 587, 523, 440, 523, 0, 587, 659, 784, 659, 587, 523,
      ];
      const normalArp = [220, 262, 330, 262, 220, 294, 330, 294, 196, 247, 294, 247, 220, 262, 330, 294];

      const bossBass = [
        98, 98, 0, 98, 117, 0, 131, 98, 98, 98, 0, 147, 131, 117, 98, 0,
        87, 87, 0, 117, 131, 0, 147, 117, 131, 131, 147, 156, 175, 147, 131, 117,
      ];
      const bossLead = [
        392, 466, 523, 0, 587, 0, 622, 587, 523, 0, 466, 523, 587, 0, 392, 0,
        349, 440, 523, 0, 587, 523, 466, 440, 523, 587, 622, 698, 784, 698, 622, 587,
      ];
      const bossArp = [196, 233, 294, 233, 196, 262, 311, 262, 175, 220, 262, 220, 233, 294, 349, 294];

      const tick = () => {
        if (!this.bgmActive || this.muted || state !== "playing") {
          this.bgmTimer = null;
          return;
        }
        const isBoss = Boolean(STAGES[stageIndex] && STAGES[stageIndex].hasBoss);
        const step = this.bgmStep % 32;
        const bassNote = (isBoss ? bossBass : normalBass)[step];
        const leadNote = (isBoss ? bossLead : normalLead)[step];
        const arpNote = (isBoss ? bossArp : normalArp)[step % 16];

        if (step % 4 === 0 || (isBoss && step % 8 === 6) || (!isBoss && step === 22)) {
          this.tone(125, "sine", 0.095, isBoss ? 0.16 : 0.12, 36, 0);
        }
        if (step % 8 === 4 || (isBoss && step % 16 === 14)) {
          this.noise(0.075, isBoss ? 0.11 : 0.075, 1900, "bandpass", 0);
          this.tone(190, "triangle", 0.05, 0.06, 95, 0);
        }
        if (step % 2 === 1) {
          this.noise(0.025, isBoss ? 0.045 : 0.03, 5600, "highpass", 0);
        }
        if (bassNote > 0) {
          this.tone(bassNote, "sawtooth", isBoss ? 0.12 : 0.14, isBoss ? 0.075 : 0.058, bassNote * 0.98, 0);
        }
        if (arpNote > 0) {
          this.tone(arpNote, "square", 0.065, isBoss ? 0.022 : 0.016, null, 0);
        }
        if (leadNote > 0) {
          this.tone(leadNote, "triangle", isBoss ? 0.12 : 0.14, isBoss ? 0.075 : 0.06, null, 0);
        }

        this.bgmStep++;
        const interval = isBoss ? 128 : 162;
        this.bgmTimer = setTimeout(tick, interval);
      };
      tick();
    },

    stopBGM() {
      this.bgmActive = false;
      if (this.bgmTimer) {
        clearTimeout(this.bgmTimer);
        this.bgmTimer = null;
      }
    },
  };

  // ===== ELEMEN DOM =====
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const hud = document.getElementById("hud");
  const bottomHud = document.getElementById("bottomHud");
  const bossHud = document.getElementById("bossHud");
  const bossBarFill = document.getElementById("bossBarFill");
  const storyBanner = document.getElementById("storyBanner");
  const storyTitle = document.getElementById("storyTitle");
  const storyText = document.getElementById("storyText");

  const startScreen = document.getElementById("startScreen");
  const pauseScreen = document.getElementById("pauseScreen");
  const endScreen = document.getElementById("endScreen");

  const scoreDisplay = document.getElementById("scoreDisplay");
  const highScoreDisplay = document.getElementById("highScoreDisplay");
  const startHighScore = document.getElementById("startHighScore");
  const stageDisplay = document.getElementById("stageDisplay");
  const timerDisplay = document.getElementById("timerDisplay");
  const livesDisplay = document.getElementById("livesDisplay");
  const ammoIcons = document.getElementById("ammoIcons");
  const ammoText = document.getElementById("ammoText");
  const comboDisplay = document.getElementById("comboDisplay");
  const reloadBtn = document.getElementById("reloadBtn");
  const muteBtn = document.getElementById("muteBtn");
  const pauseBtn = document.getElementById("pauseBtn");

  const endEyebrow = document.getElementById("endEyebrow");
  const endTitle = document.getElementById("endTitle");
  const endMessage = document.getElementById("endMessage");
  const finalScore = document.getElementById("finalScore");
  const finalHighScore = document.getElementById("finalHighScore");
  const finalHits = document.getElementById("finalHits");
  const finalAccuracy = document.getElementById("finalAccuracy");

  // ===== PENYIMPANAN REKOR LOKAL =====
  const HS_KEY = "pemburu_hutan_highscore_v1";
  let highScore = 0;
  try {
    highScore = parseInt(localStorage.getItem(HS_KEY) || "0", 10) || 0;
  } catch (_) {}

  function saveHighScore(val) {
    if (val > highScore) {
      highScore = val;
      try {
        localStorage.setItem(HS_KEY, String(highScore));
      } catch (_) {}
    }
    highScoreDisplay.textContent = highScore;
    startHighScore.textContent = highScore;
  }
  saveHighScore(highScore);

  // ===== VARIABEL STATE GAME =====
  const MAX_AMMO = 6;
  let width = 1280;
  let height = 720;
  let dpr = 1;
  let state = "start";
  let lastTime = performance.now();
  let rafId = null;

  let score = 0;
  let lives = 3;
  let ammo = MAX_AMMO;
  let isReloading = false;
  let reloadTimer = 0;

  let stageIndex = 0;
  let stageKills = 0;
  let stageTimeLeft = 30;
  let stageTransitionTimer = 0;
  let spawnTimer = 0;
  let storyTimer = 0;
  let lightningTimer = 0;
  let lightningAlpha = 0;

  let combo = 0;
  let comboTimer = 0;
  let shotsFired = 0;
  let shotsHit = 0;
  let shakeTime = 0;
  let shakePower = 0;
  let endReason = "";

  let pointer = { x: 640, y: 240, active: false };
  let hunter = {
    facingRight: true,
    aimTilt: 0,
    recoil: 0,
    flash: 0,
    muzzleX: 0,
    muzzleY: 0,
    reloadDip: 0,
  };

  let birds = [];
  let boss = null;
  let projectiles = [];
  let particles = [];
  let shells = [];
  let tracers = [];
  let floatTexts = [];
  let shotRings = [];
  let rainDrops = [];

  function lockLandscape() {
    const wrap = document.getElementById("game-wrapper");
    if (wrap && wrap.requestFullscreen && !document.fullscreenElement) {
      wrap
        .requestFullscreen()
        .then(() => {
          if (screen.orientation && screen.orientation.lock) {
            screen.orientation.lock("landscape").catch(() => {});
          }
        })
        .catch(() => {});
    } else if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock("landscape").catch(() => {});
    }
  }

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth || document.documentElement.clientWidth || 1280;
    height = window.innerHeight || document.documentElement.clientHeight || 720;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pointer.x = width * 0.5;
    pointer.y = height * 0.35;
    initRain();
  }
  window.addEventListener("resize", resizeCanvas);

  function initRain() {
    rainDrops = [];
    for (let i = 0; i < 90; i++) {
      rainDrops.push({
        x: Math.random() * width,
        y: Math.random() * height,
        len: 12 + Math.random() * 14,
        speed: 480 + Math.random() * 240,
      });
    }
  }

  function getHunterTransform() {
    const size = Math.max(150, Math.min(235, Math.min(width * 0.24, height * 0.38)));
    const baseX = width * 0.5 + (hunter.facingRight ? -size * 0.08 : size * 0.08);
    const baseY = height - size * 0.35;

    const dx = pointer.x - baseX;
    const dy = pointer.y - baseY;
    const absDx = Math.max(40, Math.abs(dx));
    const rawAngle = Math.atan2(dy, absDx);
    const targetTilt = Math.max(-0.42, Math.min(0.32, rawAngle + 0.62));
    hunter.aimTilt += (targetTilt - hunter.aimTilt) * 0.22;

    const rot = hunter.aimTilt - hunter.recoil * 0.14;
    const recoilX = (hunter.facingRight ? -1 : 1) * hunter.recoil * 15;
    const recoilY = hunter.recoil * 13 + hunter.reloadDip * 26;
    const x = baseX + recoilX;
    const y = baseY + recoilY;

    const localMx = size * 0.45;
    const localMy = -size * 0.35;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const rx = localMx * cos - localMy * sin;
    const ry = localMx * sin + localMy * cos;
    const muzzleX = x + (hunter.facingRight ? rx : -rx);
    const muzzleY = y + ry;

    hunter.muzzleX = muzzleX;
    hunter.muzzleY = muzzleY;
    return { x, y, size, rot, muzzleX, muzzleY };
  }

  function updateHud() {
    scoreDisplay.textContent = score;
    highScoreDisplay.textContent = Math.max(highScore, score);
    livesDisplay.textContent = lives > 0 ? "❤️".repeat(lives) : "💀";
    const st = STAGES[stageIndex];
    if (st.hasBoss) {
      stageDisplay.textContent = st.label;
    } else {
      stageDisplay.textContent = `${st.label} · ${stageKills}/${st.targetKills}`;
    }
    timerDisplay.textContent = `${Math.max(0, Math.ceil(stageTimeLeft))}s`;

    ammoIcons.innerHTML = "";
    for (let i = 0; i < MAX_AMMO; i++) {
      const div = document.createElement("div");
      div.className = "bullet-icon" + (i >= ammo ? " empty" : "");
      ammoIcons.appendChild(div);
    }
    ammoText.textContent = isReloading ? "..." : `${ammo} / ${MAX_AMMO}`;
    reloadBtn.classList.toggle("urgent", ammo === 0 && !isReloading);

    if (combo >= 2) {
      comboDisplay.textContent = `COMBO x${combo}`;
      comboDisplay.classList.remove("hidden");
    } else {
      comboDisplay.classList.add("hidden");
    }

    if (boss && boss.alive) {
      bossHud.classList.remove("hidden");
      bossBarFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    } else {
      bossHud.classList.add("hidden");
    }
  }

  function showStory(stage) {
    storyTitle.textContent = stage.title;
    storyText.textContent = stage.text;
    storyBanner.classList.remove("hidden");
    storyTimer = 2.6;
  }

  function triggerShake(power, duration) {
    shakePower = power;
    shakeTime = duration;
  }

  function addFloatText(x, y, text, color = "#f5c542", size = 22) {
    floatTexts.push({ x, y, text, color, size, life: 0.95, vy: -65 });
  }

  function spawnBurst(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 210;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 3 + Math.random() * 5,
        color,
        life: 0.45 + Math.random() * 0.35,
      });
    }
  }

  function spawnSmoke(x, y, count = 8) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 70,
        vy: -55 - Math.random() * 65,
        size: 8 + Math.random() * 10,
        color: "rgba(235, 235, 235, 0.72)",
        life: 0.4 + Math.random() * 0.3,
        isSmoke: true,
      });
    }
  }

  function spawnShellCasing(x, y) {
    const dir = hunter.facingRight ? -1 : 1;
    shells.push({
      x: x + dir * 24,
      y: y + 18,
      vx: dir * (110 + Math.random() * 70),
      vy: -220 - Math.random() * 60,
      rot: Math.random() * Math.PI,
      vrot: dir * (12 + Math.random() * 8),
      life: 0.85,
    });
  }

  function spawnBird() {
    const st = STAGES[stageIndex];
    if (birds.length >= st.maxBirds) return;

    const r = Math.random();
    let type = "bebek";
    if (r < st.goldChance) type = "emas";
    else if (r < st.goldChance + st.rareChance) type = "langka";

    const fromLeft = Math.random() < 0.5;
    const baseSize = Math.max(66, Math.min(108, width * 0.088));
    const size = type === "emas" ? baseSize * 0.92 : type === "langka" ? baseSize * 1.05 : baseSize;
    const speed = st.speedMin + Math.random() * (st.speedMax - st.speedMin) + (type === "emas" ? 75 : 0);
    const yMin = Math.max(85, height * 0.14);
    const yMax = Math.max(yMin + 80, height * 0.54);

    birds.push({
      type,
      x: fromLeft ? -size : width + size,
      y: yMin + Math.random() * (yMax - yMin),
      baseY: 0,
      vx: fromLeft ? speed : -speed,
      size,
      waveAmp: 18 + Math.random() * 24,
      waveFreq: 2.2 + Math.random() * 2.2,
      flapSpeed: type === "emas" ? 13 : 9.5 + Math.random() * 2.5,
      phase: Math.random() * Math.PI * 2,
      age: 0,
      dead: false,
      vy: 0,
    });
    birds[birds.length - 1].baseY = birds[birds.length - 1].y;
  }

  function spawnBoss() {
    const size = Math.max(135, Math.min(220, width * 0.18));
    boss = {
      x: -size,
      y: height * 0.25,
      vx: 195,
      size,
      hp: 14,
      maxHp: 14,
      alive: true,
      flash: 0,
      phase: 0,
      attackTimer: 2.8,
    };
    projectiles = [];
    updateHud();
  }

  function spawnBossProjectile() {
    if (!boss || !boss.alive) return;
    const targetX = width * 0.5 + (Math.random() - 0.5) * 140;
    const targetY = height - 45;
    const dx = targetX - boss.x;
    const dy = targetY - boss.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const speed = boss.hp <= boss.maxHp / 2 ? 255 : 195;

    projectiles.push({
      x: boss.x,
      y: boss.y + boss.size * 0.12,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      radius: 20,
      rot: 0,
    });
    boss.flash = 0.12;
    SoundFX.bossAttack();
  }

  function startStage(index) {
    stageIndex = index;
    stageKills = 0;
    stageTransitionTimer = 0;
    const st = STAGES[stageIndex];
    stageTimeLeft = st.duration;
    spawnTimer = 0.55;
    birds = [];
    projectiles = [];
    if (st.hasBoss) {
      spawnBoss();
    } else {
      boss = null;
    }
    showStory(st);
    updateHud();
  }

  function startGame() {
    SoundFX.unlock();
    lockLandscape();
    resizeCanvas();

    score = 0;
    lives = 3;
    ammo = MAX_AMMO;
    isReloading = false;
    reloadTimer = 0;
    combo = 0;
    comboTimer = 0;
    shotsFired = 0;
    shotsHit = 0;
    endReason = "";
    birds = [];
    boss = null;
    projectiles = [];
    particles = [];
    shells = [];
    tracers = [];
    floatTexts = [];
    shotRings = [];
    hunter.recoil = 0;
    hunter.flash = 0;
    hunter.reloadDip = 0;
    hunter.aimTilt = 0;

    startScreen.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    endScreen.classList.add("hidden");
    hud.classList.remove("hidden");
    bottomHud.classList.remove("hidden");

    state = "playing";
    startStage(0);
    SoundFX.stageUp();
    SoundFX.stopBGM();
    SoundFX.startBGM();
    lastTime = performance.now();
    if (!rafId) rafId = requestAnimationFrame(loop);
  }

  function endGame(victory, reason = "") {
    state = "end";
    SoundFX.stopBGM();
    saveHighScore(score);
    hud.classList.add("hidden");
    bottomHud.classList.add("hidden");
    bossHud.classList.add("hidden");
    storyBanner.classList.add("hidden");

    const acc = shotsFired > 0 ? Math.round((shotsHit / shotsFired) * 100) : 0;
    finalScore.textContent = score;
    finalHighScore.textContent = highScore;
    finalHits.textContent = shotsHit;
    finalAccuracy.textContent = `${acc}%`;

    if (victory) {
      endEyebrow.textContent = "MISI BERHASIL";
      endTitle.textContent = "Hutan Aman! Menang!";
      endMessage.textContent = "Raja Elang berhasil ditumbangkan sebelum matahari tenggelam.";
      SoundFX.bossDefeat();
    } else {
      endEyebrow.textContent = "PERBURUAN BERAKHIR";
      endTitle.textContent = "Game Over";
      endMessage.textContent =
        reason ||
        (lives <= 0
          ? "Nyawa habis! Hati-hati terhadap burung putih & serangan bos."
          : "Waktu habis sebelum target tercapai.");
      SoundFX.gameOver();
    }
    endScreen.classList.remove("hidden");
  }

  function reloadAmmo() {
    if (state !== "playing" || isReloading || ammo === MAX_AMMO) return;
    SoundFX.unlock();
    isReloading = true;
    reloadTimer = 0.48;
    SoundFX.reload();
    updateHud();
  }

  function checkStageQuota() {
    const st = STAGES[stageIndex];
    if (!st.hasBoss && stageTransitionTimer <= 0 && stageKills >= st.targetKills) {
      const bonus = Math.max(0, Math.ceil(stageTimeLeft) * 5);
      score += bonus;
      addFloatText(width * 0.5, height * 0.3, `TARGET TERCAPAI! +${bonus}`, "#4ade80", 26);
      SoundFX.stageUp();
      stageTransitionTimer = 0.9;
    }
  }

  function handleShot(clientX, clientY) {
    if (state !== "playing") return;
    SoundFX.unlock();

    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    pointer.x = x;
    pointer.y = y;
    hunter.facingRight = x >= width * 0.5;

    if (isReloading) return;
    if (ammo <= 0) {
      SoundFX.empty();
      addFloatText(x, y - 16, "PELURU HABIS! RELOAD", "#ef4444", 18);
      return;
    }

    ammo--;
    shotsFired++;

    const h = getHunterTransform();
    hunter.recoil = 1;
    hunter.flash = 0.13;
    spawnSmoke(h.muzzleX, h.muzzleY, 8);
    spawnShellCasing(h.muzzleX, h.muzzleY);
    tracers.push({ x1: h.muzzleX, y1: h.muzzleY, x2: x, y2: y, life: 0.12 });

    SoundFX.shoot();
    shotRings.push({ x, y, r: 8, life: 0.22 });
    triggerShake(6.5, 0.12);

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      if (Math.hypot(x - pr.x, y - pr.y) <= pr.radius + 16) {
        projectiles.splice(i, 1);
        shotsHit++;
        score += 15;
        SoundFX.hit(3);
        spawnBurst(pr.x, pr.y, "#f97316", 14);
        addFloatText(pr.x, pr.y - 16, "TANGKIS! +15", "#38bdf8", 20);
        updateHud();
        return;
      }
    }

    if (boss && boss.alive) {
      if (Math.hypot(x - boss.x, y - boss.y) <= boss.size * 0.46) {
        boss.hp--;
        boss.flash = 0.14;
        shotsHit++;
        score += 20;
        SoundFX.bossHit();
        spawnBurst(x, y, "#ef4444", 16);
        addFloatText(x, y - 24, "HIT BOS! +20", "#fbbf24", 22);
        triggerShake(9, 0.14);

        if (boss.hp <= 0) {
          boss.alive = false;
          projectiles = [];
          score += 250;
          spawnBurst(boss.x, boss.y, "#f59e0b", 40);
          spawnBurst(boss.x, boss.y, "#ef4444", 25);
          updateHud();
          setTimeout(() => endGame(true), 650);
          return;
        }
        updateHud();
        return;
      }
    }

    for (let i = birds.length - 1; i >= 0; i--) {
      const b = birds[i];
      if (b.dead) continue;
      if (Math.hypot(x - b.x, y - b.y) <= b.size * 0.52) {
        b.dead = true;
        b.vy = -120;
        shotsHit++;

        if (b.type === "langka") {
          lives = Math.max(0, lives - 1);
          combo = 0;
          comboTimer = 0;
          SoundFX.penalty();
          spawnBurst(b.x, b.y, "#ffffff", 18);
          addFloatText(b.x, b.y - 20, "BURUNG PUTIH! -1 NYAWA", "#ef4444", 20);
          triggerShake(11, 0.24);
          if (lives <= 0) {
            endReason = "Nyawa habis gara-gara terlalu sering kena burung putih yang dilindungi.";
            updateHud();
            setTimeout(() => endGame(false, endReason), 450);
            return;
          }
        } else if (b.type === "emas") {
          stageKills++;
          combo++;
          comboTimer = 2.6;
          const pts = 50 * Math.min(combo, 4);
          score += pts;
          SoundFX.golden();
          spawnBurst(b.x, b.y, "#fbbf24", 22);
          addFloatText(b.x, b.y - 20, `+${pts} EMAS!`, "#fde047", 24);
          checkStageQuota();
        } else {
          stageKills++;
          combo++;
          comboTimer = 2.4;
          const pts = 10 * Math.min(combo, 4);
          score += pts;
          SoundFX.hit(combo);
          spawnBurst(b.x, b.y, "#84cc16", 14);
          addFloatText(b.x, b.y - 18, combo >= 2 ? `+${pts} x${combo}` : `+${pts}`, "#f5c542", 21);
          checkStageQuota();
        }
        updateHud();
        return;
      }
    }

    combo = 0;
    comboTimer = 0;
    updateHud();
  }

  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.active = e.pointerType === "mouse";
    if (state === "playing") {
      hunter.facingRight = pointer.x >= width * 0.5;
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button === 2) return;
    handleShot(e.clientX, e.clientY);
  });

  canvas.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    reloadAmmo();
  });

  document.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.key === "r" || e.key === "R") {
      e.preventDefault();
      reloadAmmo();
    }
    if (e.key === "p" || e.key === "P" || e.key === "Escape") {
      togglePause();
    }
  });

  reloadBtn.addEventListener("click", reloadAmmo);
  muteBtn.addEventListener("click", () => {
    SoundFX.unlock();
    const muted = SoundFX.toggleMute();
    muteBtn.textContent = muted ? "🔇" : "🔊";
  });

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      SoundFX.stopBGM();
      pauseScreen.classList.remove("hidden");
    } else if (state === "paused") {
      state = "playing";
      pauseScreen.classList.add("hidden");
      SoundFX.startBGM();
      lastTime = performance.now();
    }
  }
  pauseBtn.addEventListener("click", togglePause);
  document.getElementById("resumeBtn").addEventListener("click", togglePause);
  document.getElementById("restartFromPauseBtn").addEventListener("click", startGame);
  document.getElementById("startBtn").addEventListener("click", startGame);
  document.getElementById("playAgainBtn").addEventListener("click", startGame);

  function update(dt) {
    if (state !== "playing") return;
    const st = STAGES[stageIndex];

    hunter.recoil = Math.max(0, hunter.recoil - dt * 6.5);
    hunter.flash = Math.max(0, hunter.flash - dt);
    const targetDip = isReloading ? 1 : 0;
    hunter.reloadDip += (targetDip - hunter.reloadDip) * Math.min(1, dt * 12);

    if (isReloading) {
      reloadTimer -= dt;
      if (reloadTimer <= 0) {
        isReloading = false;
        ammo = MAX_AMMO;
        updateHud();
      }
    }

    if (storyTimer > 0) {
      storyTimer -= dt;
      if (storyTimer <= 0) storyBanner.classList.add("hidden");
    }

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        combo = 0;
        updateHud();
      }
    }

    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

    if (stageTransitionTimer > 0) {
      stageTransitionTimer -= dt;
      if (stageTransitionTimer <= 0 && stageIndex < STAGES.length - 1) {
        startStage(stageIndex + 1);
      }
      return;
    }

    stageTimeLeft -= dt;
    if (stageTimeLeft <= 0) {
      if (st.hasBoss && boss && boss.alive) {
        endGame(false, "Matahari sudah tenggelam sebelum Raja Elang tumbang.");
        return;
      }
      if (!st.hasBoss && stageKills < st.targetKills) {
        endGame(false, `Target Babak ${st.num} kurang! Baru dapat ${stageKills}/${st.targetKills} burung.`);
        return;
      }
      if (stageIndex < STAGES.length - 1) {
        startStage(stageIndex + 1);
        SoundFX.stageUp();
      }
    }

    if (st.rain) {
      for (const drop of rainDrops) {
        drop.y += drop.speed * dt;
        drop.x += st.wind * 1.4 * dt;
        if (drop.y > height) {
          drop.y = -20;
          drop.x = Math.random() * width;
        }
        if (drop.x < 0) drop.x = width;
        if (drop.x > width) drop.x = 0;
      }
      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        lightningTimer = 4 + Math.random() * 6;
        lightningAlpha = 0.45;
      }
      if (lightningAlpha > 0) lightningAlpha = Math.max(0, lightningAlpha - dt * 1.6);
    } else {
      lightningAlpha = 0;
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnBird();
      spawnTimer = st.spawnInterval * (0.8 + Math.random() * 0.4);
    }

    for (let i = birds.length - 1; i >= 0; i--) {
      const b = birds[i];
      b.age += dt;
      if (b.dead) {
        b.vy += 680 * dt;
        b.y += b.vy * dt;
        b.x += b.vx * 0.25 * dt;
        if (b.y > height + b.size) birds.splice(i, 1);
      } else {
        b.x += (b.vx + st.wind * 0.35) * dt;
        b.y = b.baseY + Math.sin(b.age * b.waveFreq + b.phase) * b.waveAmp;
        if (b.x < -b.size * 1.6 || b.x > width + b.size * 1.6) {
          birds.splice(i, 1);
        }
      }
    }

    if (boss && boss.alive) {
      boss.phase += dt * 1.9;
      boss.x += boss.vx * dt;
      boss.y = height * 0.24 + Math.sin(boss.phase) * (height * 0.11);
      const margin = boss.size * 0.48;
      if (boss.x > width - margin && boss.vx > 0) boss.vx = -Math.abs(boss.vx);
      if (boss.x < margin && boss.vx < 0) boss.vx = Math.abs(boss.vx);
      if (boss.flash > 0) boss.flash = Math.max(0, boss.flash - dt);

      boss.attackTimer -= dt;
      if (boss.attackTimer <= 0) {
        spawnBossProjectile();
        boss.attackTimer = boss.hp <= boss.maxHp / 2 ? 2.1 : 3.2;
      }
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.rot += dt * 9;
      if (pr.y >= height - 35) {
        projectiles.splice(i, 1);
        lives = Math.max(0, lives - 1);
        combo = 0;
        SoundFX.penalty();
        triggerShake(12, 0.25);
        addFloatText(pr.x, height - 90, "KENA SERANGAN BOS! -1", "#ef4444", 20);
        updateHud();
        if (lives <= 0) {
          endGame(false, "Kamu kalah kena serangan bulu api Raja Elang.");
          return;
        }
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.isSmoke) p.size += dt * 18;
      else p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i];
      s.life -= dt;
      s.vy += 760 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vrot * dt;
      if (s.life <= 0 || s.y > height + 30) shells.splice(i, 1);
    }

    for (let i = tracers.length - 1; i >= 0; i--) {
      tracers[i].life -= dt;
      if (tracers[i].life <= 0) tracers.splice(i, 1);
    }

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const f = floatTexts[i];
      f.life -= dt;
      f.y += f.vy * dt;
      if (f.life <= 0) floatTexts.splice(i, 1);
    }

    for (let i = shotRings.length - 1; i >= 0; i--) {
      const r = shotRings[i];
      r.life -= dt;
      r.r += 110 * dt;
      if (r.life <= 0) shotRings.splice(i, 1);
    }

    timerDisplay.textContent = `${Math.max(0, Math.ceil(stageTimeLeft))}s`;
  }

  function drawBackground(imgKey) {
    const img = images[imgKey];
    if (img && img.complete && img.naturalWidth > 0) {
      const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, imgKey === "bgSenja" ? "#4c1d95" : "#38bdf8");
      grad.addColorStop(1, imgKey === "bgSenja" ? "#ea580c" : "#15803d");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }
  }

  function drawBirdSprite(img, x, y, size, facingRight, tilt = 0, fallbackColor = "#f59e0b", flapVal = 0) {
    ctx.save();
    ctx.translate(x, y);
    if (!facingRight) ctx.scale(-1, 1);
    if (tilt) ctx.rotate(tilt);

    const scaleX = 1 - flapVal * 0.06;
    const scaleY = 1 + flapVal * 0.14;
    ctx.scale(scaleX, scaleY);

    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
    } else {
      ctx.fillStyle = fallbackColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.36, size * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHunter() {
    if (state !== "playing" && state !== "paused") return;
    const h = getHunterTransform();
    const img = images.pemburu;

    ctx.save();
    ctx.translate(h.x, h.y);
    if (!hunter.facingRight) ctx.scale(-1, 1);
    ctx.rotate(h.rot);

    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -h.size / 2, -h.size / 2, h.size, h.size);
    }
    ctx.restore();

    if (hunter.flash > 0) {
      const ratio = hunter.flash / 0.13;
      const r = 34 * ratio + 12;
      ctx.save();
      ctx.translate(h.muzzleX, h.muzzleY);
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
      grad.addColorStop(0, "rgba(255, 255, 240, 0.98)");
      grad.addColorStop(0.45, "rgba(251, 191, 36, 0.9)");
      grad.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 248, 196, 0.9)";
      ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6 + 0.3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * r * 1.15, Math.sin(ang) * r * 1.15);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      ctx.translate(
        (Math.random() - 0.5) * shakePower * 2,
        (Math.random() - 0.5) * shakePower * 2
      );
    }

    const st = STAGES[stageIndex];
    drawBackground(state === "start" ? "bgPagi" : st.bg);

    for (const b of birds) {
      const sprite = b.type === "emas" ? images.emas : b.type === "langka" ? images.langka : images.bebek;
      const color = b.type === "emas" ? "#facc15" : b.type === "langka" ? "#ffffff" : "#65a30d";
      const tilt = b.dead ? Math.PI * 0.45 : Math.sin(b.age * b.waveFreq + b.phase) * 0.08;
      const flapVal = b.dead ? 0 : Math.sin(b.age * b.flapSpeed + b.phase);
      drawBirdSprite(sprite, b.x, b.y, b.size, b.vx >= 0, tilt, color, flapVal);
    }

    if (boss && boss.alive) {
      ctx.save();
      if (boss.flash > 0) ctx.filter = "brightness(2.2) saturate(1.4)";
      const bossFlap = Math.sin(boss.phase * 3.4);
      drawBirdSprite(images.bos, boss.x, boss.y, boss.size, boss.vx >= 0, Math.sin(boss.phase) * 0.06, "#991b1b", bossFlap);
      ctx.restore();
    }

    for (const pr of projectiles) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(pr.rot);
      const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, pr.radius + 10);
      glow.addColorStop(0, "rgba(254, 240, 138, 0.95)");
      glow.addColorStop(0.5, "rgba(239, 68, 68, 0.85)");
      glow.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius + 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#450a0a";
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (const t of tracers) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 240, 175, ${Math.max(0, t.life * 8)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(t.x1, t.y1);
      ctx.lineTo(t.x2, t.y2);
      ctx.stroke();
      ctx.restore();
    }

    if (state === "playing" && st.rain) {
      ctx.strokeStyle = "rgba(219, 234, 254, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (const drop of rainDrops) {
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - 4, drop.y + drop.len);
      }
      ctx.stroke();

      if (lightningAlpha > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${lightningAlpha})`;
        ctx.fillRect(0, 0, width, height);
      }
    }

    drawHunter();

    for (const s of shells) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = "#b91c1c";
      ctx.fillRect(-5, -2.5, 7, 5);
      ctx.fillStyle = "#f5c542";
      ctx.fillRect(2, -2.5, 3, 5);
      ctx.restore();
    }

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.5));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const r of shotRings) {
      ctx.strokeStyle = `rgba(255, 244, 196, ${Math.max(0, r.life * 4)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const f of floatTexts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.4));
      ctx.font = `900 ${f.size}px "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(0,0,0,0.75)";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    if (state === "playing" && pointer.active) {
      ctx.save();
      ctx.translate(pointer.x, pointer.y);
      ctx.strokeStyle = ammo === 0 ? "#ef4444" : "#f5c542";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.moveTo(-25, 0);
      ctx.lineTo(-9, 0);
      ctx.moveTo(9, 0);
      ctx.lineTo(25, 0);
      ctx.moveTo(0, -25);
      ctx.lineTo(0, -9);
      ctx.moveTo(0, 9);
      ctx.lineTo(0, 25);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function loop(now) {
    try {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      update(dt);
      render();
    } catch (_) {}
    rafId = requestAnimationFrame(loop);
  }

  // Langsung jalankan canvas tanpa nunggu event "load"
  resizeCanvas();
  if (rafId) cancelAnimationFrame(rafId);
  lastTime = performance.now();
  rafId = requestAnimationFrame(loop);
})();
