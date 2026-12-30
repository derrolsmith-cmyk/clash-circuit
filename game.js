const screens = {
  menu: document.querySelector("#menu-screen"),
  match: document.querySelector("#match-screen"),
  upgrade: document.querySelector("#upgrade-screen"),
  results: document.querySelector("#results-screen"),
};

const enemySeeds = [
  { id: "kira", name: "KIRA", x: 18, y: 28, color: "pink", role: "melee" },
  { id: "byte", name: "BYTE", x: 72, y: 22, color: "blue", role: "ranged" },
  { id: "rush", name: "RUSH", x: 77, y: 67, color: "orange", role: "chaser" },
  { id: "mint", name: "MINT", x: 23, y: 73, color: "green", role: "pulse" },
];

const state = {
  screen: "menu",
  seconds: 45,
  score: 1280,
  energy: 72,
  health: 100,
  combo: 3,
  charge: 0,
  overdrive: false,
  attackCooldown: 0,
  build: "Volt Rush",
  match: 4,
  shield: 0,
  timer: null,
  combatTimer: null,
  player: { x: 50, y: 52 },
  enemies: [],
  pickups: [],
};

const $ = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];

function resetEnemies() {
  state.enemies = enemySeeds.map((enemy) => ({ ...enemy, hp: 5, maxHp: 5, attackCooldown: 1, alive: true }));
}

function resetPickups() {
  state.pickups = [
    { id: "a", x: 39, y: 28, collected: false },
    { id: "b", x: 63, y: 47, collected: false },
    { id: "c", x: 30, y: 67, collected: false },
  ];
}

function show(screen) {
  state.screen = screen;
  Object.entries(screens).forEach(([name, element]) => element.classList.toggle("active", name === screen));
  if (screen === "match") {
    startClock();
    startCombat();
  } else {
    stopClock();
    stopCombat();
  }
  if (screen !== "match") $(".upgrade-alert").classList.add("hidden");
}

function render() {
  $("[data-timer]").textContent = `00:${String(state.seconds).padStart(2, "0")}`;
  $("[data-score]").textContent = state.score.toLocaleString();
  $("[data-energy]").textContent = `${state.energy}%`;
  $("[data-energy-bar]").style.width = `${state.energy}%`;
  $("[data-health]").textContent = `${state.health}%`;
  $("[data-health-bar]").style.width = `${state.health}%`;
  $("[data-combo]").textContent = state.combo;
  $("[data-charge]").textContent = `${state.charge} / 3${state.overdrive ? " · READY" : ""}`;
  $("[data-build]").textContent = state.build;
  $("[data-final-score]").textContent = state.score.toLocaleString();
  $("[data-final-combo]").textContent = state.combo + 2;
  $("[data-final-build]").textContent = state.build;
  $("[data-match-number]").textContent = String(state.match).padStart(2, "0");
  const defeated = state.enemies.filter((enemy) => !enemy.alive).length;
  $("[data-rivals]").textContent = `${state.enemies.filter((enemy) => enemy.alive).length}`;
  $("[data-final-rivals]").textContent = `${defeated} / ${state.enemies.length}`;

  const player = $("#player");
  player.style.left = `${state.player.x}%`;
  player.style.top = `${state.player.y}%`;
  state.enemies.forEach((enemy) => {
    const element = document.querySelector(`[data-enemy-id="${enemy.id}"]`);
    if (!element) return;
    element.style.left = `${enemy.x}%`;
    element.style.top = `${enemy.y}%`;
    element.classList.toggle("defeated", !enemy.alive);
    element.querySelector(".bot-health").style.setProperty("--health", `${Math.max(0, enemy.hp) / enemy.maxHp * 100}%`);
  });
  state.pickups.forEach((pickup) => {
    const element = document.querySelector(`[data-pickup-id="${pickup.id}"]`);
    if (!element) return;
    element.classList.toggle("collected", pickup.collected);
  });
}

function resetRun() {
  state.seconds = 45;
  state.score = 1280;
  state.energy = 72;
  state.health = 100;
  state.combo = 3;
  state.charge = 0;
  state.overdrive = false;
  state.attackCooldown = 0;
  state.shield = 0;
  state.match += 1;
  state.player = { x: 50, y: 52 };
  resetEnemies();
  resetPickups();
  $("[data-result-kicker]").textContent = "RUN COMPLETE";
  $("[data-result-title]").innerHTML = "That was<br /><em>clean.</em>";
  $("[data-result-note]").textContent = "+24 RANK POINTS";
  $(".upgrade-alert").classList.add("hidden");
  show("match");
  render();
  toast("Drag to move · Strike to attack");
}

function startClock() {
  stopClock();
  state.timer = window.setInterval(() => {
    state.seconds -= 1;
    state.score += 6;
    state.energy = Math.min(100, state.energy + 3);
    if (state.seconds === 30 || state.seconds === 15) {
      $(".upgrade-alert").classList.remove("hidden");
      toast("Choose an upgrade when you are ready", "good");
    }
    if (state.seconds <= 0) finish(false, "The circuit keeps moving.");
    render();
  }, 1000);
}

function stopClock() {
  if (state.timer) window.clearInterval(state.timer);
  state.timer = null;
}

function startCombat() {
  stopCombat();
  state.combatTimer = window.setInterval(combatTick, 260);
}

function stopCombat() {
  if (state.combatTimer) window.clearInterval(state.combatTimer);
  state.combatTimer = null;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function combatTick() {
  if (state.screen !== "match") return;
  state.attackCooldown = Math.max(0, state.attackCooldown - 0.26);
  state.pickups.forEach((pickup) => {
    if (!pickup.collected && distance(state.player, pickup) < 9) {
      pickup.collected = true;
      state.charge += 1;
      state.energy = Math.min(100, state.energy + 18);
      state.score += 140;
      state.combo += 1;
      toast(state.charge === 3 ? "Overdrive charged — next Strike hits twice" : `Core pickup ${state.charge} / 3`, "good");
      if (state.charge === 3) state.overdrive = true;
    }
  });
  let damaged = false;
  state.enemies.forEach((enemy) => {
    if (!enemy.alive) return;
    const dx = state.player.x - enemy.x;
    const dy = state.player.y - enemy.y;
    const gap = Math.hypot(dx, dy) || 1;
    const moveDistance = enemy.role === "chaser" ? 1.85 : enemy.role === "ranged" ? 0.82 : 1.22;
    const preferredGap = enemy.role === "ranged" ? 30 : 12;
    if (gap > preferredGap) {
      enemy.x = clamp(enemy.x + (dx / gap) * moveDistance, 9, 91);
      enemy.y = clamp(enemy.y + (dy / gap) * moveDistance, 15, 84);
    } else if (enemy.role === "ranged" && gap < 20) {
      enemy.x = clamp(enemy.x - (dx / gap) * 1.1, 9, 91);
      enemy.y = clamp(enemy.y - (dy / gap) * 1.1, 15, 84);
    }
    enemy.attackCooldown -= 0.26;
    const attackRange = enemy.role === "ranged" ? 38 : enemy.role === "pulse" ? 24 : 14;
    if (gap < attackRange && enemy.attackCooldown <= 0) {
      enemy.attackCooldown = enemy.role === "ranged" ? 2.1 : enemy.role === "pulse" ? 2.8 : 1.5;
      if (state.shield > 0) {
        state.shield = 0;
        toast(`${enemy.name} hit your guard`, "good");
      } else {
        state.health = Math.max(0, state.health - (enemy.role === "ranged" ? 5 : enemy.role === "pulse" ? 4 : 8));
        damaged = true;
      }
    }
  });
  if (damaged) toast("Rival hit — move or guard", "bad");
  if (state.health <= 0) finish(false, "The rivals took the round.");
  render();
}

function nearestEnemy() {
  return state.enemies.filter((enemy) => enemy.alive).sort((a, b) => distance(state.player, a) - distance(state.player, b))[0];
}

function strike() {
  const enemy = nearestEnemy();
  if (!enemy) return finish(true, "+60 RANK POINTS");
  const gap = distance(state.player, enemy);
  if (gap > 27) {
    toast("Move closer to strike", "bad");
    return;
  }
  if (state.attackCooldown > 0) {
    toast(`Strike recharging ${state.attackCooldown.toFixed(1)}s`, "bad");
    return;
  }
  state.attackCooldown = 0.72;
  const damage = state.overdrive ? 2 : 1;
  enemy.hp -= damage;
  state.score += 95;
  state.combo += 1;
  if (state.overdrive) state.overdrive = false;
  toast(enemy.hp > 0 ? `${enemy.name} tagged · ${enemy.hp} HP left` : `${enemy.name} knocked out!`, "good");
  if (enemy.hp <= 0) {
    enemy.alive = false;
    state.score += 240;
    state.energy = Math.min(100, state.energy + 14);
  }
  if (state.enemies.every((rival) => !rival.alive)) finish(true, "+60 RANK POINTS");
  render();
}

function dash() {
  if (state.energy < 25) return toast("Not enough energy", "bad");
  state.energy -= 25;
  state.score += 180;
  state.combo += 1;
  const enemy = nearestEnemy();
  if (enemy) {
    const dx = state.player.x - enemy.x;
    const dy = state.player.y - enemy.y;
    const gap = Math.hypot(dx, dy) || 1;
    state.player.x = clamp(state.player.x + (dx / gap) * 13, 10, 90);
    state.player.y = clamp(state.player.y + (dy / gap) * 13, 16, 82);
    if (gap < 20 && enemy.alive) {
      enemy.hp -= 1;
      enemy.attackCooldown = 2;
      state.score += 70;
      toast(`${enemy.name} disrupted`, "good");
      if (enemy.hp <= 0) {
        enemy.alive = false;
        state.score += 220;
      }
    }
  }
  $(".arena").classList.add("arena-burst");
  window.setTimeout(() => $(".arena").classList.remove("arena-burst"), 420);
  if (state.enemies.every((rival) => !rival.alive)) return finish(true, "+60 RANK POINTS");
  toast("Dash chain!", "good");
  render();
}

function guard() {
  state.shield = 1;
  state.energy = Math.max(0, state.energy - 10);
  toast("Prism guard primed", "good");
  render();
}

function finish(won, note) {
  if (state.screen !== "match") return;
  stopClock();
  stopCombat();
  $("[data-result-kicker]").textContent = won ? "VICTORY RUN" : "RUN COMPLETE";
  $("[data-result-title]").innerHTML = won ? "That was<br /><em>clean.</em>" : "Keep<br /><em>moving.</em>";
  $("[data-result-note]").textContent = won ? note : note || "Run it back to climb.";
  show("results");
  render();
}

function toast(message, type = "") {
  const element = $("[data-toast]");
  element.textContent = message;
  element.className = `combat-toast ${type ? `toast-${type}` : ""}`;
  window.clearTimeout(toast.timeout);
  toast.timeout = window.setTimeout(() => { element.textContent = "Drag to move · Strike to attack"; element.className = "combat-toast"; }, 1800);
}

function setPlayerPosition(clientX, clientY) {
  const arena = $("#arena");
  const rect = arena.getBoundingClientRect();
  state.player.x = clamp(((clientX - rect.left) / rect.width) * 100, 10, 90);
  state.player.y = clamp(((clientY - rect.top) / rect.height) * 100, 16, 82);
  render();
}

function openModal(kind) {
  const title = $("#modal-title");
  const copy = $("[data-modal-copy]");
  const content = {
    howto: ["Make your<br /><em>play.</em>", "Drag Nova through the arena. Strike nearby rivals, dash through danger, and pick an upgrade when the circuit lights up."],
    loadout: ["Your<br /><em>loadout.</em>", `Current build: ${state.build}. Upgrade paths are earned during a run and stay local to this preview.`],
    ranked: ["Climb the<br /><em>ladder.</em>", "Ranked runs are short, score-driven circuits. Knock out rivals quickly to chase the top score."],
    profile: ["Nova's<br /><em>profile.</em>", "Sprint class · Gold League · Season 04. Your preview stats reset when the page refreshes."],
  }[kind] || ["Make your<br /><em>play.</em>", "Drag Nova through the arena and build your combo."];
  title.innerHTML = content[0];
  copy.textContent = content[1];
  $("#info-modal").classList.remove("hidden");
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (target) {
    const action = target.dataset.action;
    if (action === "start") resetRun();
    if (action === "start-modal") { $("#info-modal").classList.add("hidden"); resetRun(); }
    if (action === "dash") dash();
    if (action === "strike") strike();
    if (action === "shield") guard();
    if (action === "upgrade") show("upgrade");
    if (action === "match") show("match");
    if (action === "menu") show("menu");
    if (action === "howto" || action === "loadout" || action === "ranked" || action === "profile") openModal(action);
    if (action === "close-modal") $("#info-modal").classList.add("hidden");
  }
  const card = event.target.closest("[data-upgrade]");
  if (card) {
    state.build = card.dataset.upgrade;
    state.score += 320;
    $(".upgrade-alert").classList.add("hidden");
    show("match");
    render();
    toast(`${state.build} equipped`, "good");
  }
});

$("#arena").addEventListener("pointermove", (event) => { if (event.buttons) setPlayerPosition(event.clientX, event.clientY); });
$("#arena").addEventListener("pointerdown", (event) => setPlayerPosition(event.clientX, event.clientY));
document.addEventListener("keydown", (event) => {
  if (state.screen !== "match") return;
  const step = 4;
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") state.player.x = clamp(state.player.x - step, 10, 90);
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") state.player.x = clamp(state.player.x + step, 10, 90);
  if (event.key === "ArrowUp" || event.key.toLowerCase() === "w") state.player.y = clamp(state.player.y - step, 16, 82);
  if (event.key === "ArrowDown" || event.key.toLowerCase() === "s") state.player.y = clamp(state.player.y + step, 16, 82);
  if (event.key === " ") dash();
  if (event.key.toLowerCase() === "f") strike();
  render();
});

resetEnemies();
resetPickups();
render();
