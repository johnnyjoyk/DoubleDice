(() => {
  "use strict";

  const FALLBACK_INI = `
[Game]
max_waves = 20
starting_gold = 120
starting_diamond = 0
skill_purchase_cost = 50
upgrade_cost_start = 20
upgrade_cost_step = 5
item_draw_cost = 3

[Battlefield]
canvas_width = 1280
canvas_height = 560
ground_y = 430
player_x = 120
player_y = 390
barricade_x = 300
barricade_width = 36
barricade_height = 180

[Barricade]
max_hp = 2400
base_defense = 2
defense_upgrade_value = 1.6
defense_decay_per_wave = 0.07

[Player]
base_damage = 24
base_attack_rate = 2.0
projectile_speed = 730
projectile_radius = 4

[Tower]
base_damage = 14
base_attack_rate = 1.3
upgrade_value = 6
upgrade_decay_per_wave = 0.09
projectile_speed = 620

[Waves]
start_delay = 2.0
intermission = 4.0
base_normal = 6
normal_per_wave = 1.8
base_tank = 0
tank_per_wave = 0.35
base_swarm = 2
swarm_per_wave = 1.4
spawn_interval = 0.8
swarm_group_size = 3
enemy_hp_scale_per_wave = 0.22
enemy_damage_scale_per_wave = 0.13
enemy_speed_scale_per_wave = 0.02

[EnemyNormal]
hp = 110
speed = 45
damage = 16
attack_rate = 0.9
size = 1.0
gold = 8
color = #ff6f61

[EnemyTank]
hp = 340
speed = 24
damage = 30
attack_rate = 0.7
size = 2.0
gold = 20
color = #9c6bff

[EnemySwarm]
hp = 36
speed = 90
damage = 8
attack_rate = 1.4
size = 0.8
gold = 4
color = #ffe066

[Skills]
starting_pool = 1,2,3
slot_cooldown_1 = 6
slot_cooldown_2 = 5
slot_cooldown_3 = 5
slot_cooldown_4 = 10
slot_cooldown_5 = 14
grenade_damage = 140
grenade_radius = 90
damage_up_per_use = 0.10
attack_speed_up_per_use = 0.08
ice_duration = 8
ice_slow = 0.45
ice_slow_duration = 1.4
judgment_percent = 0.30
judgment_bonus_per_level = 0.05
judgment_target_count = 5
skill_level_power_step = 0.25
bet_double_reward = 5
double_reward_1_to_5 = 3
double_reward_6 = 7

[Items]
legendary_attack_mult = 0.25
legendary_speed_mult = 0.15
epic_tower_mult = 0.20
rare_wall_hp_mult = 0.15
common_speed_mult = 0.08
`;

  const SKILLS = {
    1: { name: "수류탄", description: "범위 폭발" },
    2: { name: "심판의 창", description: "최대 HP 적 5명 현재 HP 비례 피해" },
    3: { name: "얼음 공격", description: "일정 시간 빙결 탄환" },
    4: { name: "공격력 증가", description: "기본 공격력 영구 증가" },
    5: { name: "공격속도 증가", description: "기본 공격속도 영구 증가" },
    6: { name: "꽝", description: "아무것도 없음" },
  };
  const FIXED_QUICK_SLOTS = [1, 2, 3];
  const DICE_SKILL_ORDER = [1, 2, 3, 4, 5];

  const ITEM_BET_SLOTS = [
    { id: "legendary", label: "2 or 12", numbers: [2, 12], gradeLabel: "최상급" },
    { id: "epic", label: "3 or 11", numbers: [3, 11], gradeLabel: "상급" },
    { id: "rare", label: "5 or 9", numbers: [5, 9], gradeLabel: "중급" },
    { id: "common", label: "6 or 7 or 8", numbers: [6, 7, 8], gradeLabel: "일반" },
  ];

  const ITEM_POOLS = {
    legendary: [
      {
        name: "성창 연쇄코어",
        text: "영웅 공격력+공속 상승",
        effect: (state, cfg) => {
          state.modifiers.damageMult *= 1 + cfg.items.legendaryAttackMult;
          state.modifiers.speedMult *= 1 + cfg.items.legendarySpeedMult;
        },
      },
      {
        name: "태양 반응기",
        text: "영웅 공격력+공속 상승",
        effect: (state, cfg) => {
          state.modifiers.damageMult *= 1 + cfg.items.legendaryAttackMult;
          state.modifiers.speedMult *= 1 + cfg.items.legendarySpeedMult;
        },
      },
    ],
    epic: [
      {
        name: "강화 탄약통",
        text: "보조 타워 공격력 상승",
        effect: (state, cfg) => {
          state.modifiers.towerMult *= 1 + cfg.items.epicTowerMult;
        },
      },
      {
        name: "정밀 포탑 렌즈",
        text: "보조 타워 공격력 상승",
        effect: (state, cfg) => {
          state.modifiers.towerMult *= 1 + cfg.items.epicTowerMult;
        },
      },
    ],
    rare: [
      {
        name: "합금 보강재",
        text: "성벽 최대 HP 상승 + 회복",
        effect: (state, cfg) => {
          const beforeMax = state.barricade.maxHp;
          state.modifiers.wallHpMult *= 1 + cfg.items.rareWallHpMult;
          state.barricade.maxHp = cfg.barricade.maxHp * state.modifiers.wallHpMult;
          state.barricade.hp = Math.min(state.barricade.maxHp, state.barricade.hp + (state.barricade.maxHp - beforeMax));
        },
      },
      {
        name: "내구 장갑판",
        text: "성벽 최대 HP 상승 + 회복",
        effect: (state, cfg) => {
          const beforeMax = state.barricade.maxHp;
          state.modifiers.wallHpMult *= 1 + cfg.items.rareWallHpMult;
          state.barricade.maxHp = cfg.barricade.maxHp * state.modifiers.wallHpMult;
          state.barricade.hp = Math.min(state.barricade.maxHp, state.barricade.hp + (state.barricade.maxHp - beforeMax));
        },
      },
    ],
    common: [
      {
        name: "전투 자극제",
        text: "영웅 공격속도 상승",
        effect: (state, cfg) => {
          state.modifiers.speedMult *= 1 + cfg.items.commonSpeedMult;
        },
      },
      {
        name: "냉각 회로",
        text: "영웅 공격속도 상승",
        effect: (state, cfg) => {
          state.modifiers.speedMult *= 1 + cfg.items.commonSpeedMult;
        },
      },
    ],
  };

  const ui = {};
  let cfg;
  let state;
  let lastTimestamp = 0;

  window.addEventListener("DOMContentLoaded", bootstrap);

  async function bootstrap() {
    cacheUi();
    bindStaticEvents();

    const iniText = await loadIniText();
    cfg = buildConfig(parseIni(iniText));

    setupCanvas();
    initShopUi();
    startNewRun();

    requestAnimationFrame(gameLoop);
  }

  function cacheUi() {
    ui.canvas = document.getElementById("gameCanvas");
    ui.ctx = ui.canvas.getContext("2d");

    ui.waveText = document.getElementById("waveText");
    ui.goldText = document.getElementById("goldText");
    ui.diamondText = document.getElementById("diamondText");
    ui.barricadeText = document.getElementById("barricadeText");
    ui.attackDamageText = document.getElementById("attackDamageText");
    ui.attackSpeedText = document.getElementById("attackSpeedText");
    ui.towerDamageText = document.getElementById("towerDamageText");
    ui.wallDefenseText = document.getElementById("wallDefenseText");
    ui.stateText = document.getElementById("stateText");

    ui.restartBtn = document.getElementById("restartBtn");
    ui.diceGuide = document.getElementById("diceGuide");
    ui.quickSlots = document.getElementById("quickSlots");
    ui.leftItemInventory = document.getElementById("leftItemInventory");
    ui.diceFaceStats = document.getElementById("diceFaceStats");
    ui.doubleStats = document.getElementById("doubleStats");

    ui.skillBetSelect = document.getElementById("skillBetSelect");
    ui.buySkillBtn = document.getElementById("buySkillBtn");
    ui.skillRollResult = document.getElementById("skillRollResult");

    ui.upgradeCostText = document.getElementById("upgradeCostText");
    ui.upgradeTowerBtn = document.getElementById("upgradeTowerBtn");
    ui.upgradeWallBtn = document.getElementById("upgradeWallBtn");
    ui.upgradeCrisisBtn = document.getElementById("upgradeCrisisBtn");

    ui.itemBetOptions = document.getElementById("itemBetOptions");
    ui.drawItemBtn = document.getElementById("drawItemBtn");
    ui.itemRollResult = document.getElementById("itemRollResult");

    ui.logList = document.getElementById("logList");
    ui.resultOverlay = document.getElementById("resultOverlay");
  }

  function bindStaticEvents() {
    ui.restartBtn.addEventListener("click", startNewRun);
    ui.buySkillBtn.addEventListener("click", purchaseSkillByDice);

    ui.upgradeTowerBtn.addEventListener("click", () => buyUpgrade("tower"));
    ui.upgradeWallBtn.addEventListener("click", () => buyUpgrade("wall"));
    ui.upgradeCrisisBtn.addEventListener("click", () => buyUpgrade("crisis"));

    ui.drawItemBtn.addEventListener("click", drawItemByDice);

    ui.quickSlots.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-slot-index]");
      if (!btn) {
        return;
      }
      const slotIndex = Number.parseInt(btn.dataset.slotIndex, 10);
      tryUseQuickSlot(slotIndex);
    });

    ui.skillRollResult.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-dice-choice]");
      if (!btn) {
        return;
      }
      const value = Number.parseInt(btn.dataset.diceChoice, 10);
      resolvePurchasedSkill(value);
    });

    ui.itemBetOptions.addEventListener("change", (event) => {
      const radio = event.target;
      if (!(radio instanceof HTMLInputElement)) {
        return;
      }
      if (radio.name !== "itemBetSlot") {
        return;
      }
      state.selectedItemBet = radio.value;
    });

    window.addEventListener("keydown", (event) => {
      if (!state || state.gameOver || state.victory) {
        return;
      }
      const activeTag = document.activeElement ? document.activeElement.tagName : "";
      if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") {
        return;
      }

      const keyNumber = Number.parseInt(event.key, 10);
      if (Number.isInteger(keyNumber) && keyNumber >= 1 && keyNumber <= 3) {
        tryUseQuickSlot(keyNumber - 1);
      }
    });
  }

  function initShopUi() {
    const options = [];
    for (let i = 1; i <= 5; i += 1) {
      options.push(`<option value="${i}">${i}</option>`);
    }
    ui.skillBetSelect.innerHTML = options.join("");

    state = {
      selectedItemBet: "common",
      itemEntries: {},
      pendingSkillRoll: null,
      doubleStats: createEmptyDoubleStats(),
      diceFaceCounts: createEmptyDiceFaceCounts(),
      skillInventory: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    };

    renderDiceGuide();
    renderItemBetOptions();
    renderSkillRollResult();
    renderLeftItemInventory();
    renderDiceFaceStats();
    renderDoubleStats();
  }

  function setupCanvas() {
    ui.canvas.width = cfg.battlefield.canvasWidth;
    ui.canvas.height = cfg.battlefield.canvasHeight;
  }

  function startNewRun() {
    state = createInitialState();

    ui.resultOverlay.classList.add("hidden");
    ui.resultOverlay.textContent = "";
    ui.itemRollResult.textContent = "";

    renderDiceGuide();
    renderQuickSlots();
    renderItemBetOptions();
    renderSkillRollResult();
    renderLeftItemInventory();
    renderDiceFaceStats();
    renderDoubleStats();
    renderLogs();
    updateHudAndButtons();

    pushLog("게임 시작: 20웨이브 디펜스를 준비합니다.");
  }

  function createInitialState() {
    const skillInventory = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const skillLevels = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 };

    return {
      time: 0,
      gameOver: false,
      victory: false,
      wave: 1,
      intermissionTimer: cfg.waves.startDelay,
      waveQueue: null,
      waveElapsed: 0,
      enemies: [],
      projectiles: [],
      effects: [],
      enemyIdCounter: 1,
      pendingSkillRoll: null,
      selectedItemBet: "common",
      resources: {
        gold: cfg.game.startingGold,
        diamond: cfg.game.startingDiamond,
      },
      upgradeCost: cfg.game.upgradeCostStart,
      upgrades: {
        tower: 0,
        wall: 0,
      },
      modifiers: {
        damageMult: 1,
        speedMult: 1,
        towerMult: 1,
        wallHpMult: 1,
      },
      buffs: {
        crisisUntil: 0,
        iceUntil: 0,
      },
      quickSlots: [...FIXED_QUICK_SLOTS],
      quickSlotCooldowns: [0, 0, 0],
      quickSlotCharges: [0, 0, 0],
      quickSlotTotalAcquired: [0, 0, 0],
      skillInventory,
      skillLevels,
      itemEntries: {},
      doubleStats: createEmptyDoubleStats(),
      diceFaceCounts: createEmptyDiceFaceCounts(),
      logs: [],
      barricade: {
        maxHp: cfg.barricade.maxHp,
        hp: cfg.barricade.maxHp,
      },
      playerAttackCooldown: 0,
      towerAttackCooldown: 0,
    };
  }

  function gameLoop(timestamp) {
    if (!state) {
      requestAnimationFrame(gameLoop);
      return;
    }

    if (!lastTimestamp) {
      lastTimestamp = timestamp;
    }

    const dt = Math.min(0.05, Math.max(0, (timestamp - lastTimestamp) / 1000));
    lastTimestamp = timestamp;

    update(dt);
    renderBattlefield();
    updateHudAndButtons();

    requestAnimationFrame(gameLoop);
  }

  function update(dt) {
    if (state.gameOver || state.victory) {
      return;
    }

    state.time += dt;

    for (let i = 0; i < state.quickSlotCooldowns.length; i += 1) {
      state.quickSlotCooldowns[i] = Math.max(0, state.quickSlotCooldowns[i] - dt);
    }

    updateWaveFlow(dt);
    updatePlayerAttack(dt);
    updateTowerAttack(dt);
    updateProjectiles(dt);
    updateEnemies(dt);
    updateEffects(dt);
    compactEnemies();

    if (state.barricade.hp <= 0 && !state.gameOver) {
      endRun(false);
    }

    if (!state.victory && !state.gameOver && state.wave > cfg.game.maxWaves && !state.waveQueue && state.enemies.length === 0) {
      endRun(true);
    }
  }

  function updateWaveFlow(dt) {
    if (state.waveQueue) {
      state.waveElapsed += dt;
      while (state.waveQueue.index < state.waveQueue.events.length) {
        const event = state.waveQueue.events[state.waveQueue.index];
        if (event.time > state.waveElapsed) {
          break;
        }

        for (let i = 0; i < event.count; i += 1) {
          spawnEnemy(event.type, state.waveQueue.waveNumber);
        }

        state.waveQueue.index += 1;
      }

      if (state.waveQueue.index >= state.waveQueue.events.length && state.enemies.length === 0) {
        finishWave();
      }
      return;
    }

    if (state.wave > cfg.game.maxWaves) {
      return;
    }

    state.intermissionTimer = Math.max(0, state.intermissionTimer - dt);
    if (state.intermissionTimer <= 0) {
      startWave(state.wave);
    }
  }

  function startWave(waveNumber) {
    const plan = buildWavePlan(waveNumber);
    state.waveQueue = {
      waveNumber,
      events: plan,
      index: 0,
    };
    state.waveElapsed = 0;

    pushLog(`웨이브 ${waveNumber} 시작 (일반 ${plan.meta.normal}, 대형 ${plan.meta.tank}, 무리 ${plan.meta.swarm})`);
  }

  function finishWave() {
    const clearedWave = state.wave;
    state.waveQueue = null;
    state.waveElapsed = 0;

    if (state.wave >= cfg.game.maxWaves) {
      state.wave = cfg.game.maxWaves + 1;
      pushLog("마지막 웨이브를 정리했습니다.");
      return;
    }

    state.wave += 1;
    state.intermissionTimer = cfg.waves.intermission;
    pushLog(`웨이브 ${clearedWave} 클리어. 다음 웨이브 준비`);
  }

  function buildWavePlan(waveNumber) {
    const normalCount = Math.max(1, Math.floor(cfg.waves.baseNormal + cfg.waves.normalPerWave * (waveNumber - 1)));
    const tankCount = Math.max(0, Math.floor(cfg.waves.baseTank + cfg.waves.tankPerWave * (waveNumber - 1)));
    const swarmCount = Math.max(0, Math.floor(cfg.waves.baseSwarm + cfg.waves.swarmPerWave * (waveNumber - 1)));

    const deck = [];
    for (let i = 0; i < normalCount; i += 1) {
      deck.push("normal");
    }
    for (let i = 0; i < tankCount; i += 1) {
      deck.push("tank");
    }
    shuffleInPlace(deck);

    const events = [];
    for (let i = 0; i < deck.length; i += 1) {
      const jitter = (Math.random() * 0.5 - 0.25) * cfg.waves.spawnInterval;
      events.push({
        time: Math.max(0, i * cfg.waves.spawnInterval + jitter),
        type: deck[i],
        count: 1,
      });
    }

    const waveDuration = Math.max(cfg.waves.spawnInterval, deck.length * cfg.waves.spawnInterval);
    let swarmRemaining = swarmCount;

    while (swarmRemaining > 0) {
      const groupCount = Math.min(cfg.waves.swarmGroupSize, swarmRemaining);
      const spawnTime = Math.random() * waveDuration;
      events.push({
        time: spawnTime,
        type: "swarm",
        count: groupCount,
      });
      swarmRemaining -= groupCount;
    }

    events.sort((a, b) => a.time - b.time);
    events.meta = {
      normal: normalCount,
      tank: tankCount,
      swarm: swarmCount,
    };
    return events;
  }

  function spawnEnemy(type, waveNumber) {
    const base = cfg.enemies[type];
    if (!base) {
      return;
    }

    const waveIndex = Math.max(0, waveNumber - 1);
    const hpScale = 1 + waveIndex * cfg.waves.enemyHpScalePerWave;
    const damageScale = 1 + waveIndex * cfg.waves.enemyDamageScalePerWave;
    const speedScale = 1 + waveIndex * cfg.waves.enemySpeedScalePerWave;

    const radius = 16 * base.size;
    const groundY = cfg.battlefield.groundY;

    state.enemies.push({
      id: state.enemyIdCounter,
      type,
      x: cfg.battlefield.canvasWidth + 50 + Math.random() * 130,
      y: groundY,
      radius,
      color: base.color,
      maxHp: base.hp * hpScale,
      hp: base.hp * hpScale,
      speed: base.speed * speedScale,
      damage: base.damage * damageScale,
      attackRate: base.attackRate,
      attackCooldown: Math.random() * 0.4,
      frozenUntil: 0,
      gold: base.gold,
      dead: false,
    });

    state.enemyIdCounter += 1;
  }

  function updatePlayerAttack(dt) {
    state.playerAttackCooldown -= dt;
    if (state.playerAttackCooldown > 0) {
      return;
    }

    const target = pickFrontEnemy();
    if (!target) {
      return;
    }

    state.playerAttackCooldown = 1 / Math.max(0.1, getPlayerAttackRate());

    state.projectiles.push({
      source: "player",
      x: cfg.battlefield.playerX + 22,
      y: cfg.battlefield.playerY - 58,
      targetId: target.id,
      speed: cfg.player.projectileSpeed,
      damage: getPlayerDamage(),
      radius: cfg.player.projectileRadius,
      color: state.time < state.buffs.iceUntil ? "#8ad9ff" : "#ffd166",
      iceOnHit: state.time < state.buffs.iceUntil,
      life: 2.5,
    });
  }

  function updateTowerAttack(dt) {
    state.towerAttackCooldown -= dt;
    if (state.towerAttackCooldown > 0) {
      return;
    }

    const target = pickFrontEnemy();
    if (!target) {
      return;
    }

    state.towerAttackCooldown = 1 / Math.max(0.1, cfg.tower.baseAttackRate);

    state.projectiles.push({
      source: "tower",
      x: cfg.battlefield.barricadeX - 26,
      y: cfg.battlefield.groundY - 76,
      targetId: target.id,
      speed: cfg.tower.projectileSpeed,
      damage: getTowerDamage(),
      radius: 3,
      color: "#ff9f4d",
      iceOnHit: false,
      life: 2.2,
    });
  }

  function updateProjectiles(dt) {
    for (let i = state.projectiles.length - 1; i >= 0; i -= 1) {
      const projectile = state.projectiles[i];
      projectile.life -= dt;
      if (projectile.life <= 0) {
        state.projectiles.splice(i, 1);
        continue;
      }

      const target = findEnemyById(projectile.targetId);
      if (!target || target.dead) {
        projectile.x += projectile.speed * dt;
        if (projectile.x > cfg.battlefield.canvasWidth + 50) {
          state.projectiles.splice(i, 1);
        }
        continue;
      }

      const targetY = target.y - target.radius * 0.55;
      const dx = target.x - projectile.x;
      const dy = targetY - projectile.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 0.0001) {
        continue;
      }

      const step = projectile.speed * dt;
      const moveRatio = Math.min(1, step / distance);
      projectile.x += dx * moveRatio;
      projectile.y += dy * moveRatio;

      if (distance <= target.radius + projectile.radius + 2) {
        if (projectile.iceOnHit) {
          const slowDuration = cfg.skills.iceSlowDuration * (1 + (state.skillLevels[3] - 1) * 0.12);
          target.frozenUntil = Math.max(target.frozenUntil, state.time + slowDuration);
        }
        damageEnemy(target, projectile.damage);
        state.projectiles.splice(i, 1);
      }
    }
  }

  function updateEnemies(dt) {
    const blockX = cfg.battlefield.barricadeX + cfg.battlefield.barricadeWidth * 0.5;

    for (let i = 0; i < state.enemies.length; i += 1) {
      const enemy = state.enemies[i];
      if (enemy.dead) {
        continue;
      }

      const stopX = blockX + enemy.radius * 0.65;
      if (enemy.x > stopX) {
        let speed = enemy.speed;
        if (enemy.frozenUntil > state.time) {
          speed *= Math.max(0.15, 1 - getIceSlowAmount());
        }
        enemy.x -= speed * dt;
        continue;
      }

      enemy.x = stopX;
      enemy.attackCooldown -= dt;

      if (enemy.attackCooldown <= 0) {
        enemy.attackCooldown += 1 / Math.max(0.1, enemy.attackRate);
        const defense = getEffectiveWallDefense();
        const damage = Math.max(1, enemy.damage - defense);
        state.barricade.hp = Math.max(0, state.barricade.hp - damage);

        state.effects.push({
          type: "hit",
          x: cfg.battlefield.barricadeX + cfg.battlefield.barricadeWidth * 0.5,
          y: cfg.battlefield.groundY - cfg.battlefield.barricadeHeight * 0.5,
          life: 0.14,
          maxLife: 0.14,
        });
      }
    }
  }

  function updateEffects(dt) {
    for (let i = state.effects.length - 1; i >= 0; i -= 1) {
      state.effects[i].life -= dt;
      if (state.effects[i].life <= 0) {
        state.effects.splice(i, 1);
      }
    }
  }

  function compactEnemies() {
    state.enemies = state.enemies.filter((enemy) => !enemy.dead);
  }

  function damageEnemy(enemy, damage) {
    if (enemy.dead) {
      return;
    }

    enemy.hp -= damage;

    if (enemy.hp > 0) {
      return;
    }

    enemy.dead = true;
    state.resources.gold += enemy.gold;

    state.effects.push({
      type: "burst",
      x: enemy.x,
      y: enemy.y - enemy.radius * 0.45,
      life: 0.25,
      maxLife: 0.25,
      radius: enemy.radius * 1.8,
    });
  }

  function endRun(isVictory) {
    if (state.gameOver || state.victory) {
      return;
    }

    if (isVictory) {
      state.victory = true;
      pushLog("승리! 20웨이브를 모두 버텼습니다.");
      ui.resultOverlay.textContent = "VICTORY";
    } else {
      state.gameOver = true;
      pushLog("패배... 바리케이트가 파괴되었습니다.");
      ui.resultOverlay.textContent = "GAME OVER";
    }

    ui.resultOverlay.classList.remove("hidden");
  }

  function pickFrontEnemy() {
    let picked = null;
    for (let i = 0; i < state.enemies.length; i += 1) {
      const enemy = state.enemies[i];
      if (!isEnemyTargetable(enemy)) {
        continue;
      }
      if (!picked || enemy.x < picked.x) {
        picked = enemy;
      }
    }
    return picked;
  }

  function findEnemyById(id) {
    for (let i = 0; i < state.enemies.length; i += 1) {
      if (state.enemies[i].id === id) {
        return state.enemies[i];
      }
    }
    return null;
  }

  function isEnemyTargetable(enemy) {
    if (!enemy || enemy.dead) {
      return false;
    }

    return enemy.x - enemy.radius <= cfg.battlefield.canvasWidth;
  }

  function tryUseQuickSlot(slotIndex) {
    if (state.gameOver || state.victory) {
      return;
    }
    if (slotIndex < 0 || slotIndex >= state.quickSlots.length) {
      return;
    }
    if (isPassiveSkill(state.quickSlots[slotIndex])) {
      return;
    }
    if (state.quickSlotCharges[slotIndex] <= 0) {
      return;
    }
    if (state.quickSlotCooldowns[slotIndex] > 0) {
      return;
    }

    const skillId = state.quickSlots[slotIndex];
    const casted = executeSkill(skillId);
    if (!casted) {
      return;
    }

    state.quickSlotCharges[slotIndex] -= 1;
    state.quickSlotCooldowns[slotIndex] = getSkillCooldown(skillId);
    renderQuickSlots();
  }

  function executeSkill(skillId) {
    switch (skillId) {
      case 1:
        return castGrenade();
      case 2:
        return castJudgmentSpear();
      case 3:
        return castIceAttack();
      default:
        return false;
    }
  }

  function castGrenade() {
    const center = pickFrontEnemy();
    if (!center) {
      pushLog("수류탄 사용 실패: 대상이 없습니다.");
      return false;
    }

    const scale = getSkillPowerScale(1);
    const radius = cfg.skills.grenadeRadius * (1 + (state.skillLevels[1] - 1) * 0.1);
    const damage = cfg.skills.grenadeDamage * scale;

    let hitCount = 0;
    for (let i = 0; i < state.enemies.length; i += 1) {
      const enemy = state.enemies[i];
      if (enemy.dead) {
        continue;
      }

      const ex = enemy.x - center.x;
      const ey = (enemy.y - enemy.radius * 0.55) - (center.y - center.radius * 0.55);
      const dist = Math.hypot(ex, ey);
      if (dist <= radius) {
        damageEnemy(enemy, damage);
        hitCount += 1;
      }
    }

    state.effects.push({
      type: "explosion",
      x: center.x,
      y: center.y - center.radius * 0.55,
      life: 0.35,
      maxLife: 0.35,
      radius,
    });

    pushLog(`[슬롯] 수류탄 사용: ${hitCount}명 타격`);
    return true;
  }

  function castDamageUp() {
    const gain = cfg.skills.damageUpPerUse * getSkillPowerScale(4);
    state.modifiers.damageMult += gain;
    pushLog(`[획득 적용] 기본 공격력 +${Math.round(gain * 100)}%`);
    return true;
  }

  function castAttackSpeedUp() {
    const gain = cfg.skills.attackSpeedUpPerUse * getSkillPowerScale(5);
    state.modifiers.speedMult += gain;
    pushLog(`[획득 적용] 기본 공격속도 +${Math.round(gain * 100)}%`);
    return true;
  }

  function castIceAttack() {
    const duration = cfg.skills.iceDuration * (1 + (state.skillLevels[3] - 1) * 0.12);
    state.buffs.iceUntil = Math.max(state.buffs.iceUntil, state.time + duration);
    pushLog(`[슬롯] 얼음 공격 활성화 (${duration.toFixed(1)}초)`);
    return true;
  }

  function castJudgmentSpear() {
    const aliveEnemies = state.enemies.filter((enemy) => isEnemyTargetable(enemy));
    if (aliveEnemies.length === 0) {
      pushLog("심판의 창 사용 실패: 대상이 없습니다.");
      return false;
    }

    const targetCount = Math.max(1, Math.floor(cfg.skills.judgmentTargetCount));
    aliveEnemies.sort((a, b) => b.hp - a.hp);

    const targets = aliveEnemies.slice(0, targetCount);
    const percent = Math.min(0.95, cfg.skills.judgmentPercent + (state.skillLevels[2] - 1) * cfg.skills.judgmentBonusPerLevel);

    for (let i = 0; i < targets.length; i += 1) {
      const enemy = targets[i];
      const damage = enemy.hp * percent;
      damageEnemy(enemy, damage);
      state.effects.push({
        type: "spear",
        x1: cfg.battlefield.playerX + 14,
        y1: cfg.battlefield.playerY - 84,
        x2: enemy.x,
        y2: enemy.y - enemy.radius * 0.6,
        life: 0.18,
        maxLife: 0.18,
      });
    }

    pushLog(`[슬롯] 심판의 창: ${targets.length}명에게 현재 HP ${(percent * 100).toFixed(0)}% 피해`);
    return true;
  }

  function purchaseSkillByDice() {
    if (state.gameOver || state.victory) {
      return;
    }
    if (state.pendingSkillRoll) {
      pushLog("먼저 굴린 주사위 결과를 선택해주세요.");
      return;
    }
    if (state.resources.gold < cfg.game.skillPurchaseCost) {
      pushLog("골드 부족: 스킬 구매 실패");
      return;
    }

    state.resources.gold -= cfg.game.skillPurchaseCost;

    const dieA = rollDie();
    const dieB = rollDie();
    const bet = Number.parseInt(ui.skillBetSelect.value, 10) || 1;
    recordDiceRoll(dieA, dieB);

    state.pendingSkillRoll = {
      dieA,
      dieB,
      bet,
    };

    renderSkillRollResult();
  }

  function resolvePurchasedSkill(chosenNumber) {
    if (!state.pendingSkillRoll) {
      return;
    }

    const { dieA, dieB, bet } = state.pendingSkillRoll;
    const isDouble = dieA === dieB;
    const betAppeared = dieA === bet || dieB === bet;
    const selectedBetNumber = chosenNumber === bet && betAppeared;
    const betDoubleHit = isDouble && dieA === bet && dieB === bet;

    if (isDouble) {
      if (dieA >= 1 && dieA <= 5) {
        state.doubleStats.doubleByFace[dieA] += 1;
      } else if (dieA === 6) {
        state.doubleStats.bustDouble += 1;
      }

      if (betDoubleHit && bet >= 1 && bet <= 5) {
        state.doubleStats.betSuccessByFace[bet] += 1;
      }
    }

    if (chosenNumber >= 1 && chosenNumber <= 5) {
      const amount = selectedBetNumber ? 2 : 1;
      grantSkillCopies(chosenNumber, amount);

      if (selectedBetNumber) {
        pushLog(`베팅 숫자 ${bet} 선택 적중: ${SKILLS[chosenNumber].name} ${amount}개 획득`);
      } else {
        pushLog(`스킬 획득: ${SKILLS[chosenNumber].name} ${amount}개`);
      }
    } else {
      pushLog("꽝: 스킬 획득 실패");
    }

    if (betDoubleHit) {
      state.resources.diamond += cfg.skills.doubleReward1To5;
      state.resources.diamond += cfg.skills.betDoubleReward;
      state.skillLevels[bet] += 1;
      pushLog(`베팅 더블 적중: 다이아 +${cfg.skills.doubleReward1To5 + cfg.skills.betDoubleReward}, ${SKILLS[bet].name} 레벨 업 (Lv.${state.skillLevels[bet]})`);
    } else if (isDouble) {
      if (dieA >= 1 && dieA <= 5) {
        state.resources.diamond += cfg.skills.doubleReward1To5;
        pushLog(`더블 ${dieA}: 다이아 +${cfg.skills.doubleReward1To5}`);
      } else if (dieA === 6) {
        state.resources.diamond += cfg.skills.doubleReward6;
        pushLog(`더블 6: 다이아 +${cfg.skills.doubleReward6}`);
      }
    }

    state.pendingSkillRoll = null;
    renderDiceGuide();
    renderQuickSlots();
    renderDoubleStats();
    renderSkillRollResult();
  }

  function grantSkillCopies(skillId, amount) {
    const gain = Math.max(0, Math.floor(amount));
    if (gain <= 0 || skillId < 1 || skillId > 5) {
      return;
    }

    state.skillInventory[skillId] += gain;

    for (let i = 0; i < state.quickSlots.length; i += 1) {
      if (state.quickSlots[i] !== skillId) {
        continue;
      }

      state.quickSlotTotalAcquired[i] += gain;
      if (isPassiveSkill(skillId)) {
        continue;
      }
      state.quickSlotCharges[i] += gain;
    }

    if (skillId === 4) {
      for (let i = 0; i < gain; i += 1) {
        castDamageUp();
      }
    } else if (skillId === 5) {
      for (let i = 0; i < gain; i += 1) {
        castAttackSpeedUp();
      }
    }
  }

  function drawItemByDice() {
    if (state.gameOver || state.victory) {
      return;
    }
    if (state.resources.diamond < cfg.game.itemDrawCost) {
      pushLog("다이아 부족: 아이템 뽑기 실패");
      return;
    }

    const slot = ITEM_BET_SLOTS.find((entry) => entry.id === state.selectedItemBet) || ITEM_BET_SLOTS[3];

    state.resources.diamond -= cfg.game.itemDrawCost;

    const dieA = rollDie();
    const dieB = rollDie();
    const sum = dieA + dieB;
    recordDiceRoll(dieA, dieB);

    if (slot.numbers.includes(sum)) {
      const pool = ITEM_POOLS[slot.id];
      const picked = pool[Math.floor(Math.random() * pool.length)];

      picked.effect(state, cfg);

      const inventoryKey = picked.name;
      if (!state.itemEntries[inventoryKey]) {
        state.itemEntries[inventoryKey] = {
          name: picked.name,
          effectText: picked.text,
          grade: slot.gradeLabel,
          count: 0,
        };
      }
      state.itemEntries[inventoryKey].count += 1;

      ui.itemRollResult.textContent = `주사위 ${dieA}+${dieB}=${sum} 적중! ${picked.name} 획득`;
      pushLog(`아이템 획득: ${picked.name} (${slot.gradeLabel})`);
      renderLeftItemInventory();
    } else {
      ui.itemRollResult.textContent = `주사위 ${dieA}+${dieB}=${sum} 빗나감`;
      pushLog(`아이템 뽑기 실패: 합 ${sum}`);
    }
  }

  function buyUpgrade(type) {
    if (state.gameOver || state.victory) {
      return;
    }
    if (state.resources.gold < state.upgradeCost) {
      pushLog("골드 부족: 업그레이드 실패");
      return;
    }

    const paidCost = state.upgradeCost;
    state.resources.gold -= paidCost;
    state.upgradeCost += cfg.game.upgradeCostStep;

    if (type === "tower") {
      const before = getTowerDamage();
      state.upgrades.tower += 1;
      const after = getTowerDamage();
      const delta = after - before;
      pushLog(`보조 타워 강화 Lv.${state.upgrades.tower}`);
      window.alert(`보조 타워 공격력 상승\n${before.toFixed(1)} -> ${after.toFixed(1)} (+${delta.toFixed(1)})`);
      return;
    }

    if (type === "wall") {
      const before = getEffectiveWallDefense();
      state.upgrades.wall += 1;
      const after = getEffectiveWallDefense();
      const delta = after - before;
      pushLog(`성벽 방어 강화 Lv.${state.upgrades.wall}`);
      window.alert(`성벽 방어력 상승\n${before.toFixed(1)} -> ${after.toFixed(1)} (+${delta.toFixed(1)})`);
      return;
    }

    if (type === "crisis") {
      if (state.buffs.crisisUntil > state.time) {
        state.buffs.crisisUntil += 10;
      } else {
        state.buffs.crisisUntil = state.time + 10;
      }
      pushLog("위기탈출 발동: 10초 동안 공격력/공속 2배");
      return;
    }

    state.resources.gold += paidCost;
    state.upgradeCost -= cfg.game.upgradeCostStep;
  }

  function renderBattlefield() {
    const ctx = ui.ctx;
    const width = cfg.battlefield.canvasWidth;
    const height = cfg.battlefield.canvasHeight;
    const groundY = cfg.battlefield.groundY;

    ctx.clearRect(0, 0, width, height);

    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#4d7bac");
    sky.addColorStop(0.55, "#2e4c70");
    sky.addColorStop(1, "#182f4f");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#244a3b";
    ctx.fillRect(0, groundY, width, height - groundY);

    ctx.strokeStyle = "#7cbf6b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY + 1);
    ctx.lineTo(width, groundY + 1);
    ctx.stroke();

    drawPlayer(ctx);
    drawTower(ctx);
    drawBarricade(ctx);
    drawEnemies(ctx);
    drawProjectiles(ctx);
    drawEffects(ctx);
    drawBattleTexts(ctx);
  }

  function drawPlayer(ctx) {
    const x = cfg.battlefield.playerX;
    const y = cfg.battlefield.playerY;

    ctx.fillStyle = "#3bd0ff";
    ctx.fillRect(x - 14, y - 58, 28, 58);

    ctx.fillStyle = "#a7edff";
    ctx.fillRect(x - 8, y - 76, 16, 16);

    if (state.buffs.crisisUntil > state.time) {
      const alpha = 0.35 + Math.sin(state.time * 12) * 0.15;
      ctx.strokeStyle = `rgba(255, 100, 100, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y - 44, 26, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (state.buffs.iceUntil > state.time) {
      const alpha = 0.3 + Math.sin(state.time * 9) * 0.1;
      ctx.strokeStyle = `rgba(138, 217, 255, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y - 44, 20, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawTower(ctx) {
    const x = cfg.battlefield.barricadeX - 26;
    const y = cfg.battlefield.groundY - 86;

    ctx.fillStyle = "#d09f6d";
    ctx.fillRect(x - 14, y, 28, 86);

    ctx.fillStyle = "#efc18d";
    ctx.fillRect(x - 19, y - 10, 38, 16);
  }

  function drawBarricade(ctx) {
    const x = cfg.battlefield.barricadeX;
    const y = cfg.battlefield.groundY - cfg.battlefield.barricadeHeight;
    const w = cfg.battlefield.barricadeWidth;
    const h = cfg.battlefield.barricadeHeight;

    ctx.fillStyle = "#896443";
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = "#5f4226";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const ly = y + 16 + i * 36;
      ctx.beginPath();
      ctx.moveTo(x + 4, ly);
      ctx.lineTo(x + w - 4, ly);
      ctx.stroke();
    }

    const hpRatio = clamp01(state.barricade.hp / state.barricade.maxHp);
    const barW = 140;
    const barH = 10;
    const barX = x - 50;
    const barY = y - 18;

    ctx.fillStyle = "#0e1b2b";
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = hpRatio > 0.4 ? "#68d66f" : "#e37272";
    ctx.fillRect(barX, barY, barW * hpRatio, barH);
    ctx.strokeStyle = "#c8daff";
    ctx.strokeRect(barX, barY, barW, barH);
  }

  function drawEnemies(ctx) {
    for (let i = 0; i < state.enemies.length; i += 1) {
      const enemy = state.enemies[i];
      if (enemy.dead) {
        continue;
      }

      const bodyY = enemy.y - enemy.radius;
      ctx.fillStyle = enemy.color;

      if (enemy.type === "tank") {
        ctx.fillRect(enemy.x - enemy.radius, bodyY - enemy.radius * 0.4, enemy.radius * 2, enemy.radius * 1.9);
      } else if (enemy.type === "swarm") {
        ctx.beginPath();
        ctx.moveTo(enemy.x, bodyY - enemy.radius * 0.4);
        ctx.lineTo(enemy.x + enemy.radius, bodyY + enemy.radius * 1.3);
        ctx.lineTo(enemy.x - enemy.radius, bodyY + enemy.radius * 1.3);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(enemy.x, bodyY + enemy.radius * 0.45, enemy.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (enemy.frozenUntil > state.time) {
        ctx.strokeStyle = "#9de4ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(enemy.x, bodyY + enemy.radius * 0.45, enemy.radius + 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      const hpRatio = clamp01(enemy.hp / enemy.maxHp);
      const hw = enemy.radius * 2.1;
      const hh = 4;
      const hx = enemy.x - hw * 0.5;
      const hy = bodyY - 10;

      ctx.fillStyle = "#122436";
      ctx.fillRect(hx, hy, hw, hh);
      ctx.fillStyle = "#73d87a";
      ctx.fillRect(hx, hy, hw * hpRatio, hh);
    }
  }

  function drawProjectiles(ctx) {
    for (let i = 0; i < state.projectiles.length; i += 1) {
      const projectile = state.projectiles[i];
      ctx.fillStyle = projectile.color;
      ctx.beginPath();
      ctx.arc(projectile.x, projectile.y, projectile.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawEffects(ctx) {
    for (let i = 0; i < state.effects.length; i += 1) {
      const effect = state.effects[i];
      const t = 1 - effect.life / effect.maxLife;

      if (effect.type === "explosion") {
        ctx.strokeStyle = `rgba(255, 166, 77, ${(1 - t).toFixed(3)})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.radius * t, 0, Math.PI * 2);
        ctx.stroke();
      } else if (effect.type === "spear") {
        ctx.strokeStyle = `rgba(240, 240, 255, ${(1 - t).toFixed(3)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(effect.x1, effect.y1);
        ctx.lineTo(effect.x2, effect.y2);
        ctx.stroke();
      } else if (effect.type === "burst") {
        ctx.fillStyle = `rgba(255, 215, 105, ${(1 - t).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.radius * t, 0, Math.PI * 2);
        ctx.fill();
      } else if (effect.type === "hit") {
        ctx.fillStyle = `rgba(255, 95, 95, ${(1 - t).toFixed(3)})`;
        ctx.fillRect(effect.x - 12 * t, effect.y - 12 * t, 24 * t, 24 * t);
      }
    }
  }

  function drawBattleTexts(ctx) {
    ctx.fillStyle = "#e9f2ff";
    ctx.font = "15px sans-serif";

    const activeTexts = [];
    if (state.buffs.crisisUntil > state.time) {
      activeTexts.push(`위기탈출 ${Math.max(0, state.buffs.crisisUntil - state.time).toFixed(1)}s`);
    }
    if (state.buffs.iceUntil > state.time) {
      activeTexts.push(`얼음공격 ${Math.max(0, state.buffs.iceUntil - state.time).toFixed(1)}s`);
    }

    if (activeTexts.length > 0) {
      ctx.fillText(activeTexts.join(" | "), 20, 30);
    }
  }

  function updateHudAndButtons() {
    const waveLabel = Math.min(state.wave, cfg.game.maxWaves);
    ui.waveText.textContent = `${waveLabel} / ${cfg.game.maxWaves}`;
    ui.goldText.textContent = Math.floor(state.resources.gold).toString();
    ui.diamondText.textContent = Math.floor(state.resources.diamond).toString();
    ui.barricadeText.textContent = `${Math.ceil(state.barricade.hp)} / ${Math.ceil(state.barricade.maxHp)}`;
    ui.attackDamageText.textContent = getPlayerDamage().toFixed(1);
    ui.attackSpeedText.textContent = `${getPlayerAttackRate().toFixed(2)} /s`;
    ui.towerDamageText.textContent = getTowerDamage().toFixed(1);
    ui.wallDefenseText.textContent = getEffectiveWallDefense().toFixed(1);

    ui.stateText.textContent = computeRunStateText();

    ui.buySkillBtn.textContent = `스킬 구매 (${cfg.game.skillPurchaseCost}G)`;
    ui.upgradeCostText.textContent = `현재 비용: ${state.upgradeCost}G`;
    ui.drawItemBtn.textContent = `아이템 뽑기 (${cfg.game.itemDrawCost}D)`;

    const locked = state.gameOver || state.victory;

    ui.buySkillBtn.disabled = locked || !!state.pendingSkillRoll || state.resources.gold < cfg.game.skillPurchaseCost;

    const upgradeLocked = locked || state.resources.gold < state.upgradeCost;
    ui.upgradeTowerBtn.disabled = upgradeLocked;
    ui.upgradeWallBtn.disabled = upgradeLocked;
    ui.upgradeCrisisBtn.disabled = upgradeLocked;

    ui.drawItemBtn.disabled = locked || state.resources.diamond < cfg.game.itemDrawCost;

    const slotButtons = ui.quickSlots.querySelectorAll("button[data-slot-index]");
    for (let i = 0; i < slotButtons.length; i += 1) {
      const button = slotButtons[i];
      const slotIndex = Number.parseInt(button.dataset.slotIndex, 10);
      const skillId = state.quickSlots[slotIndex];
      if (isPassiveSkill(skillId)) {
        button.disabled = true;
        button.textContent = "자동 적용";
        continue;
      }
      const cooldown = state.quickSlotCooldowns[slotIndex];
      const charges = state.quickSlotCharges[slotIndex] || 0;
      const disabled = locked || cooldown > 0 || charges <= 0;
      button.disabled = disabled;

      if (cooldown > 0) {
        button.textContent = `쿨 ${cooldown.toFixed(1)}s`;
      } else if (charges <= 0) {
        button.textContent = "획득 필요";
      } else {
        button.textContent = "사용";
      }
    }
  }

  function computeRunStateText() {
    if (state.gameOver) {
      return "패배";
    }
    if (state.victory) {
      return "승리";
    }

    if (state.waveQueue) {
      return `웨이브 ${state.waveQueue.waveNumber} 진행중`;
    }

    if (state.wave > cfg.game.maxWaves) {
      return "정리중";
    }

    return `다음 웨이브 ${state.intermissionTimer.toFixed(1)}s`;
  }

  function renderDiceGuide() {
    if (!ui.diceGuide) {
      return;
    }

    const chunks = [];
    for (let i = 0; i < DICE_SKILL_ORDER.length; i += 1) {
      const skillId = DICE_SKILL_ORDER[i];
      const skill = SKILLS[skillId];
      const acquired = state.skillInventory?.[skillId] || 0;

      let slotText = "";
      if (skillId === 1) {
        slotText = "(슬롯 1)";
      } else if (skillId === 2) {
        slotText = "(슬롯 2)";
      } else if (skillId === 3) {
        slotText = "(슬롯 3)";
      } else if (skillId === 4) {
        slotText = "(패시브)";
      } else if (skillId === 5) {
        slotText = "(패시브)";
      }

      chunks.push(`
        <div class="dice-guide-row">
          <span class="dice-num">${skillId}</span>
          <span>${skill.name} ${slotText}</span>
          <span>누적 ${acquired}</span>
        </div>
      `);
    }

    ui.diceGuide.innerHTML = chunks.join("");
  }

  function renderDiceFaceStats() {
    if (!ui.diceFaceStats) {
      return;
    }

    const counts = state.diceFaceCounts || createEmptyDiceFaceCounts();
    const chunks = [];
    for (let face = 1; face <= 6; face += 1) {
      chunks.push(`<div class="dice-face-chip">${face}: ${counts[face]}회</div>`);
    }
    ui.diceFaceStats.innerHTML = chunks.join("");
  }

  function renderDoubleStats() {
    if (!ui.doubleStats) {
      return;
    }

    const stats = state.doubleStats || createEmptyDoubleStats();

    const doubleRows = [];
    for (let face = 1; face <= 5; face += 1) {
      doubleRows.push(`<div>더블 ${face}: ${stats.doubleByFace[face]}회</div>`);
    }

    const betRows = [];
    for (let face = 1; face <= 5; face += 1) {
      betRows.push(`<div>베팅 성공 더블 ${face}: ${stats.betSuccessByFace[face]}회</div>`);
    }

    ui.doubleStats.innerHTML = `
      <div class="double-stats-title">더블 통계</div>
      ${doubleRows.join("")}
      <div>꽝 더블(6,6): ${stats.bustDouble}회</div>
      <div class="double-stats-title">베팅 성공 더블 통계</div>
      ${betRows.join("")}
    `;
  }

  function recordDiceRoll(dieA, dieB) {
    if (!state || !state.diceFaceCounts) {
      return;
    }

    if (dieA >= 1 && dieA <= 6) {
      state.diceFaceCounts[dieA] += 1;
    }
    if (dieB >= 1 && dieB <= 6) {
      state.diceFaceCounts[dieB] += 1;
    }

    renderDiceFaceStats();
  }

  function createEmptyDiceFaceCounts() {
    return {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
      6: 0,
    };
  }

  function createEmptyDoubleStats() {
    return {
      doubleByFace: {
        1: 0,
        2: 0,
        3: 0,
        4: 0,
        5: 0,
      },
      bustDouble: 0,
      betSuccessByFace: {
        1: 0,
        2: 0,
        3: 0,
        4: 0,
        5: 0,
      },
    };
  }

  function renderQuickSlots() {
    const chunks = [];

    for (let i = 0; i < state.quickSlots.length; i += 1) {
      const skillId = state.quickSlots[i];
      const skill = SKILLS[skillId] || { name: "알수없음", description: "" };
      const cooldown = state.quickSlotCooldowns[i];
      const level = state.skillLevels[skillId] || 1;
      const charges = state.quickSlotCharges[i] || 0;
      const total = state.quickSlotTotalAcquired[i] || 0;
      const passive = isPassiveSkill(skillId);
      const buttonLabel = passive ? "자동 적용" : cooldown > 0 ? `쿨 ${cooldown.toFixed(1)}s` : charges > 0 ? "사용" : "획득 필요";

      chunks.push(`
        <div class="quick-slot">
          <div class="quick-slot-title">${i + 1}번 슬롯</div>
          <div>${skill.name} (Lv.${level})</div>
          <div class="slot-count">${passive ? `누적 획득 ${total}개` : `보유 ${charges}개 / 누적 ${total}개`}</div>
          <div class="slot-count">${skill.description}</div>
          <button class="btn" type="button" data-slot-index="${i}" ${passive ? "disabled" : ""}>${buttonLabel}</button>
        </div>
      `);
    }

    ui.quickSlots.innerHTML = chunks.join("");
  }

  function renderSkillRollResult() {
    if (!state.pendingSkillRoll) {
      ui.skillRollResult.textContent = "주사위를 굴리면 여기서 선택 결과가 표시됩니다.";
      return;
    }

    const { dieA, dieB, bet } = state.pendingSkillRoll;
    ui.skillRollResult.innerHTML = `
      <div>베팅 숫자: ${bet}</div>
      <div>주사위 결과: [${dieA}] [${dieB}]</div>
      <div class="column-buttons">
        <button class="btn" type="button" data-dice-choice="${dieA}">${dieA}번 선택</button>
        <button class="btn" type="button" data-dice-choice="${dieB}">${dieB}번 선택</button>
      </div>
    `;
  }

  function renderItemBetOptions() {
    const chunks = [];

    for (let i = 0; i < ITEM_BET_SLOTS.length; i += 1) {
      const slot = ITEM_BET_SLOTS[i];
      const checked = slot.id === state.selectedItemBet ? "checked" : "";
      chunks.push(`
        <label class="item-bet-option">
          <input type="radio" name="itemBetSlot" value="${slot.id}" ${checked} />
          <span>${slot.label} (${slot.gradeLabel})</span>
        </label>
      `);
    }

    ui.itemBetOptions.innerHTML = chunks.join("");
  }

  function renderLeftItemInventory() {
    const entries = Object.values(state.itemEntries || {});
    if (entries.length === 0) {
      ui.leftItemInventory.innerHTML = "<div class=\"left-item-card\"><div class=\"left-item-effect\">아직 획득한 아이템이 없습니다.</div></div>";
      return;
    }

    entries.sort((a, b) => b.count - a.count);

    const chunks = [];
    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      const countBadge = entry.count > 1 ? `<span class=\"left-item-stack\">x${entry.count}</span>` : "";
      chunks.push(`
        <div class="left-item-card">
          <div class="left-item-name">${entry.name} [${entry.grade}]</div>
          <div class="left-item-effect">${entry.effectText}</div>
          ${countBadge}
        </div>
      `);
    }

    ui.leftItemInventory.innerHTML = chunks.join("");
  }

  function pushLog(message) {
    const stamp = state.time.toFixed(1).padStart(5, "0");
    state.logs.unshift(`[${stamp}] ${message}`);
    if (state.logs.length > 80) {
      state.logs.length = 80;
    }
    renderLogs();
  }

  function renderLogs() {
    if (!state || !state.logs) {
      ui.logList.innerHTML = "";
      return;
    }

    const rows = [];
    for (let i = 0; i < Math.min(40, state.logs.length); i += 1) {
      rows.push(`<li>${escapeHtml(state.logs[i])}</li>`);
    }
    ui.logList.innerHTML = rows.join("");
  }

  function getPlayerDamage() {
    const crisis = state.buffs.crisisUntil > state.time ? 2 : 1;
    return cfg.player.baseDamage * state.modifiers.damageMult * crisis;
  }

  function getPlayerAttackRate() {
    const crisis = state.buffs.crisisUntil > state.time ? 2 : 1;
    return cfg.player.baseAttackRate * state.modifiers.speedMult * crisis;
  }

  function getTowerDamage() {
    const waveIndex = getCurrentWaveIndex();
    const decay = 1 / (1 + (waveIndex - 1) * cfg.tower.upgradeDecayPerWave);
    const bonus = state.upgrades.tower * cfg.tower.upgradeValue * decay;
    return (cfg.tower.baseDamage + bonus) * state.modifiers.towerMult;
  }

  function getEffectiveWallDefense() {
    const waveIndex = getCurrentWaveIndex();
    const decay = 1 / (1 + (waveIndex - 1) * cfg.barricade.defenseDecayPerWave);
    return cfg.barricade.baseDefense + state.upgrades.wall * cfg.barricade.defenseUpgradeValue * decay;
  }

  function getCurrentWaveIndex() {
    if (state.waveQueue) {
      return Math.max(1, state.waveQueue.waveNumber);
    }
    return Math.max(1, Math.min(state.wave, cfg.game.maxWaves));
  }

  function getSkillCooldown(skillId) {
    return cfg.skills.slotCooldownBySkill[skillId] || 6;
  }

  function getSkillPowerScale(skillId) {
    const level = state.skillLevels[skillId] || 1;
    return 1 + (level - 1) * cfg.skills.skillLevelPowerStep;
  }

  function isPassiveSkill(skillId) {
    return skillId === 4 || skillId === 5;
  }

  function getIceSlowAmount() {
    const level = state.skillLevels[3] || 1;
    return Math.min(0.85, cfg.skills.iceSlow * (1 + (level - 1) * 0.08));
  }

  function pickStartingSkills(pool) {
    const resolvedPool = [...pool];
    if (resolvedPool.length === 0) {
      resolvedPool.push(1, 4, 5);
    }

    shuffleInPlace(resolvedPool);

    const picked = [];
    for (let i = 0; i < resolvedPool.length && picked.length < 3; i += 1) {
      if (!picked.includes(resolvedPool[i])) {
        picked.push(resolvedPool[i]);
      }
    }

    while (picked.length < 3) {
      picked.push(resolvedPool[Math.floor(Math.random() * resolvedPool.length)]);
    }

    return picked;
  }

  function parseIni(iniText) {
    const data = {};
    let section = "global";
    data[section] = {};

    const lines = iniText.split(/\r?\n/);

    for (let i = 0; i < lines.length; i += 1) {
      const raw = lines[i].trim();
      if (!raw || raw.startsWith(";") || raw.startsWith("#")) {
        continue;
      }

      if (raw.startsWith("[") && raw.endsWith("]")) {
        section = raw.slice(1, -1).trim();
        if (!data[section]) {
          data[section] = {};
        }
        continue;
      }

      const sep = raw.indexOf("=");
      if (sep < 0) {
        continue;
      }

      const key = raw.slice(0, sep).trim();
      const value = raw.slice(sep + 1).trim();
      if (!data[section]) {
        data[section] = {};
      }
      data[section][key] = value;
    }

    return data;
  }

  async function loadIniText() {
    try {
      const response = await fetch("./balance.ini", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.text();
    } catch (error) {
      console.warn("balance.ini load failed, fallback config is used", error);
      return FALLBACK_INI;
    }
  }

  function buildConfig(ini) {
    const number = (section, key, fallback) => {
      const text = ini?.[section]?.[key];
      if (text === undefined) {
        return fallback;
      }
      const parsed = Number(text);
      return Number.isFinite(parsed) ? parsed : fallback;
    };

    const string = (section, key, fallback) => {
      const text = ini?.[section]?.[key];
      if (text === undefined) {
        return fallback;
      }
      return String(text);
    };

    const intList = (section, key, fallback) => {
      const text = ini?.[section]?.[key];
      if (!text) {
        return [...fallback];
      }
      const chunks = String(text).split(",");
      const numbers = [];
      for (let i = 0; i < chunks.length; i += 1) {
        const n = Number(chunks[i].trim());
        if (Number.isInteger(n)) {
          numbers.push(n);
        }
      }
      return numbers.length > 0 ? numbers : [...fallback];
    };

    return {
      game: {
        maxWaves: number("Game", "max_waves", 20),
        startingGold: number("Game", "starting_gold", 120),
        startingDiamond: number("Game", "starting_diamond", 0),
        skillPurchaseCost: number("Game", "skill_purchase_cost", 50),
        upgradeCostStart: number("Game", "upgrade_cost_start", 20),
        upgradeCostStep: number("Game", "upgrade_cost_step", 5),
        itemDrawCost: number("Game", "item_draw_cost", 3),
      },
      battlefield: {
        canvasWidth: number("Battlefield", "canvas_width", 1280),
        canvasHeight: number("Battlefield", "canvas_height", 560),
        groundY: number("Battlefield", "ground_y", 430),
        playerX: number("Battlefield", "player_x", 120),
        playerY: number("Battlefield", "player_y", 390),
        barricadeX: number("Battlefield", "barricade_x", 300),
        barricadeWidth: number("Battlefield", "barricade_width", 36),
        barricadeHeight: number("Battlefield", "barricade_height", 180),
      },
      barricade: {
        maxHp: number("Barricade", "max_hp", 2400),
        baseDefense: number("Barricade", "base_defense", 2),
        defenseUpgradeValue: number("Barricade", "defense_upgrade_value", 1.6),
        defenseDecayPerWave: number("Barricade", "defense_decay_per_wave", 0.07),
      },
      player: {
        baseDamage: number("Player", "base_damage", 24),
        baseAttackRate: number("Player", "base_attack_rate", 2.0),
        projectileSpeed: number("Player", "projectile_speed", 730),
        projectileRadius: number("Player", "projectile_radius", 4),
      },
      tower: {
        baseDamage: number("Tower", "base_damage", 14),
        baseAttackRate: number("Tower", "base_attack_rate", 1.3),
        upgradeValue: number("Tower", "upgrade_value", 6),
        upgradeDecayPerWave: number("Tower", "upgrade_decay_per_wave", 0.09),
        projectileSpeed: number("Tower", "projectile_speed", 620),
      },
      waves: {
        startDelay: number("Waves", "start_delay", 2.0),
        intermission: number("Waves", "intermission", 4.0),
        baseNormal: number("Waves", "base_normal", 6),
        normalPerWave: number("Waves", "normal_per_wave", 1.8),
        baseTank: number("Waves", "base_tank", 0),
        tankPerWave: number("Waves", "tank_per_wave", 0.35),
        baseSwarm: number("Waves", "base_swarm", 2),
        swarmPerWave: number("Waves", "swarm_per_wave", 1.4),
        spawnInterval: number("Waves", "spawn_interval", 0.8),
        swarmGroupSize: number("Waves", "swarm_group_size", 3),
        enemyHpScalePerWave: number("Waves", "enemy_hp_scale_per_wave", 0.22),
        enemyDamageScalePerWave: number("Waves", "enemy_damage_scale_per_wave", 0.13),
        enemySpeedScalePerWave: number("Waves", "enemy_speed_scale_per_wave", 0.02),
      },
      enemies: {
        normal: {
          hp: number("EnemyNormal", "hp", 110),
          speed: number("EnemyNormal", "speed", 45),
          damage: number("EnemyNormal", "damage", 16),
          attackRate: number("EnemyNormal", "attack_rate", 0.9),
          size: number("EnemyNormal", "size", 1),
          gold: number("EnemyNormal", "gold", 8),
          color: string("EnemyNormal", "color", "#ff6f61"),
        },
        tank: {
          hp: number("EnemyTank", "hp", 340),
          speed: number("EnemyTank", "speed", 24),
          damage: number("EnemyTank", "damage", 30),
          attackRate: number("EnemyTank", "attack_rate", 0.7),
          size: number("EnemyTank", "size", 2),
          gold: number("EnemyTank", "gold", 20),
          color: string("EnemyTank", "color", "#9c6bff"),
        },
        swarm: {
          hp: number("EnemySwarm", "hp", 36),
          speed: number("EnemySwarm", "speed", 90),
          damage: number("EnemySwarm", "damage", 8),
          attackRate: number("EnemySwarm", "attack_rate", 1.4),
          size: number("EnemySwarm", "size", 0.8),
          gold: number("EnemySwarm", "gold", 4),
          color: string("EnemySwarm", "color", "#ffe066"),
        },
      },
      skills: {
        startingPool: intList("Skills", "starting_pool", [1, 2, 3]),
        slotCooldownBySkill: {
          1: number("Skills", "slot_cooldown_1", 6),
          2: number("Skills", "slot_cooldown_2", 5),
          3: number("Skills", "slot_cooldown_3", 5),
          4: number("Skills", "slot_cooldown_4", 10),
          5: number("Skills", "slot_cooldown_5", 14),
        },
        grenadeDamage: number("Skills", "grenade_damage", 140),
        grenadeRadius: number("Skills", "grenade_radius", 90),
        damageUpPerUse: number("Skills", "damage_up_per_use", 0.1),
        attackSpeedUpPerUse: number("Skills", "attack_speed_up_per_use", 0.08),
        iceDuration: number("Skills", "ice_duration", 8),
        iceSlow: number("Skills", "ice_slow", 0.45),
        iceSlowDuration: number("Skills", "ice_slow_duration", 1.4),
        judgmentPercent: number("Skills", "judgment_percent", 0.30),
        judgmentBonusPerLevel: number("Skills", "judgment_bonus_per_level", 0.05),
        judgmentTargetCount: number("Skills", "judgment_target_count", 5),
        skillLevelPowerStep: number("Skills", "skill_level_power_step", 0.25),
        betDoubleReward: number("Skills", "bet_double_reward", 5),
        doubleReward1To5: number("Skills", "double_reward_1_to_5", 3),
        doubleReward6: number("Skills", "double_reward_6", 7),
      },
      items: {
        legendaryAttackMult: number("Items", "legendary_attack_mult", 0.25),
        legendarySpeedMult: number("Items", "legendary_speed_mult", 0.15),
        epicTowerMult: number("Items", "epic_tower_mult", 0.20),
        rareWallHpMult: number("Items", "rare_wall_hp_mult", 0.15),
        commonSpeedMult: number("Items", "common_speed_mult", 0.08),
      },
    };
  }

  function rollDie() {
    return 1 + Math.floor(Math.random() * 6);
  }

  function clamp01(value) {
    if (value <= 0) {
      return 0;
    }
    if (value >= 1) {
      return 1;
    }
    return value;
  }

  function escapeHtml(text) {
    return text
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function shuffleInPlace(array) {
    for (let i = array.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = array[i];
      array[i] = array[j];
      array[j] = temp;
    }
  }
})();
