(() => {
'use strict';

const ROWS = 5, COLS = 9;
const CW = 78, CH = 84, BX = 118, BY = 92;
const W = 960, H = 556;
const ARMOR_BYPASS = ['冰缓', '溅射', '爆裂'];
const SAVE_KEY = 'tide-garden-save-v1';

const Sound = {
  ctx:null, last:{}, unlocked:false,
  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  ready() {
    if (!S.meta.sound || !(S.meta.volume > 0) || !this.unlocked) return false;
    this.init();
    return !!this.ctx;
  },
  throttle(key, gap) {
    const now = performance.now();
    if (this.last[key] && now - this.last[key] < gap * 1000) return false;
    this.last[key] = now;
    return true;
  },
  tone(freq, dur, type, vol, endFreq, delay) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + (delay || 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    const v = (vol || 0.08) * S.meta.volume;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(v, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  },
  noise(dur, vol, cutoff) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = cutoff || 1200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime((vol || 0.1) * S.meta.volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt); filt.connect(gain); gain.connect(this.ctx.destination);
    src.start(t);
  },
  play(name) {
    switch (name) {
      case 'plant':
        this.tone(340, 0.10, 'sine', 0.14, 560);
        this.tone(180, 0.13, 'triangle', 0.07, 120, 0.02);
        break;
      case 'dew':
        if (!this.throttle('dew', 0.25)) break;
        this.tone(880, 0.12, 'sine', 0.055, 1320);
        break;
      case 'shoot':
        if (!this.throttle('shoot', 0.14)) break;
        this.tone(620, 0.055, 'triangle', 0.035, 420);
        break;
      case 'hit':
        if (!this.throttle('hit', 0.08)) break;
        this.tone(210, 0.05, 'square', 0.02, 130);
        this.noise(0.03, 0.018, 1400);
        break;
      case 'slow':
        if (!this.throttle('slow', 0.2)) break;
        this.tone(1180, 0.14, 'sine', 0.05, 1580);
        break;
      case 'explode':
        this.noise(0.36, 0.18, 700);
        this.tone(115, 0.30, 'sawtooth', 0.10, 45);
        break;
      case 'graft':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.09, f * 1.01, i * 0.075));
        break;
      case 'resonance':
        [1318, 1568, 2093].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.07, f, 0.28 + i * 0.06));
        break;
      case 'plantDie':
        this.tone(300, 0.22, 'sawtooth', 0.07, 110);
        this.noise(0.10, 0.05, 800);
        break;
      case 'enemyDie':
        if (!this.throttle('enemyDie', 0.07)) break;
        this.tone(420, 0.09, 'sine', 0.05, 660);
        break;
      case 'damage':
        this.tone(165, 0.30, 'sawtooth', 0.12, 85);
        this.noise(0.14, 0.07, 420);
        break;
      case 'shield':
        this.noise(0.22, 0.12, 2200);
        [784, 1047, 1318].forEach((f, i) => this.tone(f, 0.2, 'sine', 0.08, f, i * 0.05));
        break;
      case 'waveStart':
        this.tone(392, 0.18, 'triangle', 0.09, 392);
        this.tone(523, 0.28, 'triangle', 0.09, 523, 0.16);
        break;
      case 'waveClear':
        [523, 659, 784].forEach((f, i) => this.tone(f, 0.20, 'sine', 0.08, f, i * 0.10));
        break;
      case 'victory':
        [523, 659, 784, 1047, 1318].forEach((f, i) => this.tone(f, 0.30, 'triangle', 0.10, f, i * 0.13));
        break;
      case 'defeat':
        [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.34, 'sawtooth', 0.07, f * 0.98, i * 0.16));
        break;
      case 'treasure':
        [784, 1047, 1318].forEach((f, i) => this.tone(f, 0.18, 'sine', 0.07, f * 1.02, i * 0.06));
        break;
      case 'coin':
        this.tone(988, 0.10, 'sine', 0.08, 988);
        this.tone(1319, 0.16, 'sine', 0.07, 1319, 0.07);
        break;
      case 'shovel':
        this.noise(0.09, 0.06, 900);
        this.tone(240, 0.09, 'triangle', 0.05, 150);
        break;
      case 'levelup':
        [659, 880, 1175].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.08, f * 1.02, i * 0.06));
        break;
      case 'pickup':
        if (!this.throttle('pickup', 0.05)) break;
        this.tone(1047, 0.07, 'sine', 0.05, 1568);
        break;
      case 'chest':
        [523, 659, 784, 1047, 1318].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.09, f, i * 0.08));
        break;
      case 'elite':
        this.tone(196, 0.35, 'sawtooth', 0.08, 150);
        this.tone(294, 0.30, 'square', 0.04, 220, 0.12);
        break;
      case 'roar':
        this.tone(110, 0.65, 'sawtooth', 0.14, 55);
        this.noise(0.5, 0.12, 500);
        break;
      case 'ui':
        this.tone(700, 0.035, 'sine', 0.03, 900);
        break;
    }
  }
};

const PLANTS = {
  dew:   { name:'露珠草', cost:50,  hp:180, tag:'产出', color:'#57c48b', desc:'每 8 秒产 22 露水',        unlock:0 },
  bean:  { name:'豆藤',   cost:75,  hp:200, tag:'连射', color:'#4c9fe0', dmg:20, rate:0.9, desc:'直线 20 伤 / 0.9 秒', unlock:0 },
  frost: { name:'霜莓',   cost:100, hp:190, tag:'冰缓', color:'#5fd0dc', dmg:12, rate:1.2, desc:'12 伤 + 减速 30%', unlock:0 },
  stone: { name:'石莲',   cost:50,  hp:450, tag:'护壁', color:'#d6a259', thorns:5, desc:'阻挡，反伤 5', unlock:0 },
  thorn: { name:'荆棘环', cost:125, hp:210, tag:'溅射', color:'#c47cd4', dmg:15, rate:1.25, splash:15, desc:'命中溅射相邻格 15 伤', unlock:300 },
  lamp:  { name:'光灯塔', cost:100, hp:180, tag:'增幅', color:'#ebc94e', aura:0.20, desc:'同行攻速 +20%', unlock:300 },
  bomb:  { name:'盐爆菇', cost:125, hp:120, tag:'爆裂', color:'#e37761', desc:'一次性 3×3 范围 120 伤', unlock:450 },
  vine:  { name:'蔓引',   cost:100, hp:200, tag:'牵引', color:'#89bf62', desc:'每 6 秒拉回最前敌人 1 格', unlock:400 }
};
const PKEYS = Object.keys(PLANTS);
const TAG_COLOR = {
  '产出':'#57c48b', '连射':'#4c9fe0', '冰缓':'#5fd0dc', '护壁':'#d6a259',
  '溅射':'#c47cd4', '增幅':'#ebc94e', '爆裂':'#e37761', '牵引':'#89bf62'
};

const ENEMIES = {
  salt:  { name:'盐粒怪',   hp:90,   speed:22, dmg:16, rate:1.0, coin:4 },
  shell: { name:'壳蟹',     hp:220,  speed:16, dmg:22, rate:1.1, armor:0.6, coin:8 },
  eel:   { name:'换道鳗',   hp:130,  speed:26, dmg:18, rate:1.0, switch:true, coin:9 },
  root:  { name:'蚀根者',   hp:170,  speed:20, dmg:24, rate:1.0, preferGraft:true, coin:12 },
  titan: { name:'潮汐巨像', hp:1400, speed:11, dmg:55, rate:1.4, boss:true, coin:60 }
};

const WAVES = [
  { list:['salt','salt','salt'], interval:2.4, label:'试探' },
  { list:['salt','salt','salt','salt','salt'], interval:2.0, label:'盐粒潮' },
  { list:['salt','salt','shell','salt','salt','salt','salt'], interval:1.9, label:'硬壳出现' },
  { list:['salt','salt','shell','eel','salt','shell','salt','salt','eel'], interval:1.8, label:'涨潮 · 最右列封锁', tide:'high' },
  { list:['salt','shell','eel','salt','root','salt','shell','eel','salt','salt'], interval:1.7, label:'蚀根者' },
  { list:['salt','salt','shell','shell','root','eel','salt','root','shell','salt','root','salt'], interval:1.5, label:'双重压力' },
  { list:['salt','eel','root','salt','shell','eel','root','shell','salt','eel','root','shell','eel','salt'], interval:1.4, label:'霜雾 · 嫁接体免疫', tide:'frost' },
  { list:['salt','shell','shell','eel','root','salt','eel','root','shell','root','salt','salt','root','eel','shell'], interval:1.3, label:'潮线逼近' },
  { list:['salt','salt','shell','root','eel','shell','root','salt','eel','shell','root','salt','eel','root','shell','salt'], interval:1.2, label:'决战前夜' },
  { list:['titan','salt','shell','root','eel','salt','shell','root','shell','eel','root','salt','shell','root','salt','eel'], interval:1.4, label:'退潮 · 潮汐巨像', tide:'surge' }
];

const TREASURES = [
  { id:'twin', name:'双生花种', desc:'本局首次嫁接不消耗接穗。' },
  { id:'ward', name:'盐晶护符', desc:'每行第一株植物免疫一次伤害。' },
  { id:'greedy', name:'贪潮铃', desc:'露水产出 +25%。', warn:'代价：每波随机封锁 1 格 8 秒。' },
  { id:'compass', name:'潮汐罗盘', desc:'接穗上限 +1，并预览来袭行。' },
  { id:'moonleaf', name:'月辉叶', desc:'嫁接体攻击频率 +15%。' },
  { id:'backflow', name:'逆流种', desc:'战斗中铲除植物返还全额露水（每波 1 次）。' },
  { id:'deeproot', name:'深根契约', desc:'接穗上限 +1。', warn:'代价：露水自动回复 −2/秒。' },
  { id:'icebox', name:'冰晶匣', desc:'冰缓持续时间延长至 3.5 秒。' },
  { id:'ember', name:'爆裂余烬', desc:'爆裂伤害 +30%。', warn:'代价：爆裂冷却 +2 秒。' },
  { id:'sanctuary', name:'月心庇护', desc:'月心花恢复 1 点生命；已满则改为 +80 金币。' }
];

const AFFIXES = [
  { id:'armor', name:'铁甲', wave:3, color:'#7d96a8', desc:'额外减伤 30%' },
  { id:'swift', name:'疾行', wave:4, color:'#e3a24b', desc:'移速 +30%' },
  { id:'regen', name:'再生', wave:5, color:'#5cb87a', desc:'每秒回血 2%' },
  { id:'split', name:'分裂', wave:6, color:'#b97ad0', desc:'死亡分裂小怪' },
  { id:'spike', name:'反刺', wave:8, color:'#d96452', desc:'受击反弹 6 伤' }
];
const TECHS = [
  { id:'dewStart', name:'丰沛晨露', desc:'每级起始露水 +30', max:5, base:150, step:120 },
  { id:'graftStart', name:'丰饶接穗', desc:'起始与每波接穗 +1', max:2, base:400, step:500 },
  { id:'baseLv', name:'月辉育苗', desc:'新种植物初始等级 +1', max:3, base:500, step:450 },
  { id:'hpStart', name:'月心加固', desc:'月心花生命上限 +1', max:2, base:600, step:700 }
];
const THEMES = [
  { id:'dawn',  name:'晨曦花园', cost:0,  sky:'#dcefe9', lawnA:'#cbe5c8', lawnB:'#bcdcb9', sea:'#a7d7dd', grid:'#a9cfa9' },
  { id:'moon',  name:'月夜花园', cost:10, sky:'#cdd8ec', lawnA:'#bfd5cf', lawnB:'#afc9c2', sea:'#9dbdd8', grid:'#9dbbb4' },
  { id:'abyss', name:'深海花园', cost:20, sky:'#c8e5ea', lawnA:'#b9dfd2', lawnB:'#a8d4c6', sea:'#86c6d2', grid:'#9ac9ba' }
];

const $ = id => document.getElementById(id);
const cvs = $('game'), ctx = cvs.getContext('2d');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const cx = c => BX + c * CW + CW / 2;
const cy = r => BY + r * CH + CH / 2;

function loadMeta() {
  const base = { coins:600, diamonds:0, unlocked:['dew','bean','frost','stone'], bestWave:0, discovered:[], theme:'dawn', free5:false, free10:false, sound:true, volume:0.6, techs:{}, chests:0, noHitWaves:0 };
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    return Object.assign(base, raw);
  } catch (e) { return base; }
}
function saveMeta() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S.meta)); } catch (e) {}
}

const S = {
  phase:'start', wave:0, dew:150, grafts:2, graftCap:2, hp:3,
  plants:[], enemies:[], bullets:[], particles:[], floats:[], drops:[], corpses:[],
  shards:0, shake:0, waveDamage:0, noHitStreak:0, chestChoices:[],
  mode:'plant', selected:null, graftMain:null, hover:null,
  time:0, paused:false, spawnQueue:[], spawnTimer:0, interTimer:0,
  tide:{ blockCol:-1, frost:false, surgeRow:-1, surgeTimer:0, surgeCd:0, greedyCol:-1, greedyTimer:0 },
  treasures:[], treasureChoices:[], freeGraft:false, saltWard:false,
  moonleaf:false, backflowUsed:false, greedy:false, compass:false, deeproot:false,
  icebox:false, ember:false, allPlants:false,
  meta:loadMeta(), log:[], uid:1, tut:0
};

const TUT_TEXT = [
  '第 1 步 / 6：点右侧「1. 露珠草」卡片选中它',
  '第 2 步 / 6：点左边草坪任意空格，把露珠草种下去',
  '第 3 步 / 6：点右侧「2. 豆藤」卡片',
  '第 4 步 / 6：把豆藤种在露珠草的上下左右相邻格',
  '第 5 步 / 6：等 3 秒 → 点「嫁接 (G)」→ 先点豆藤，再点露珠草',
  '第 6 步 / 6：嫁接完成！点左下「开始第 1 波」放潮蚀者进来'
];

function log(msg) {
  S.log.unshift(msg);
  if (S.log.length > 20) S.log.pop();
  $('log').innerHTML = S.log.slice(0, 7).map(x => '<div>' + x + '</div>').join('');
}
function info(html) { $('info').innerHTML = html; }
function floatText(x, y, text, color) {
  S.floats.push({ x, y, text, color:color || '#1f3430', life:0.9, vy:-26 });
}
function burst(x, y, color, n) {
  for (let i = 0; i < (n || 7); i++) {
    const a = Math.random() * Math.PI * 2, sp = rand(30, 95);
    S.particles.push({ x, y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp, r:rand(2,4.5), color, life:rand(0.3,0.7) });
  }
}
function traitsOf(p) {
  const main = PLANTS[p.type].tag;
  return p.graftTag ? [main, p.graftTag] : [main];
}
function hasTrait(p, tag) { return traitsOf(p).includes(tag); }
function resonanceOf(p) { return p.graftTag && p.graftTag === PLANTS[p.type].tag ? p.graftTag : null; }
function isGraft(p) { return !!p.graftTag; }
function plantAt(r, c) { return S.plants.find(p => p.r === r && p.c === c && p.hp > 0); }
function selectedTheme() { return THEMES.find(t => t.id === S.meta.theme) || THEMES[0]; }

function isBlocked(r, c) {
  if (S.tide.blockCol === c || S.tide.greedyCol === c) return true;
  if (S.tide.surgeRow === r && S.tide.surgeTimer > 0) return true;
  return false;
}

const techLv = id => S.meta.techs[id] || 0;

function newRun() {
  S.phase = 'prep';
  S.wave = 0;
  S.dew = 150 + techLv('dewStart') * 30;
  S.graftCap = 2 + techLv('graftStart');
  S.grafts = S.graftCap;
  S.hp = 3 + techLv('hpStart');
  S.maxHp = S.hp;
  S.shards = 0; S.shake = 0; S.waveDamage = 0; S.noHitStreak = 0; S.bonusGrafts = 0;
  S.plants = []; S.enemies = []; S.bullets = []; S.particles = []; S.floats = [];
  S.drops = []; S.corpses = [];
  S.spawnQueue = []; S.spawnTimer = 0; S.interTimer = 0;
  S.tide = { blockCol:-1, frost:false, surgeRow:-1, surgeTimer:0, surgeCd:0, greedyCol:-1, greedyTimer:0 };
  S.treasures = []; S.treasureChoices = []; S.chestChoices = []; S.freeGraft = false; S.saltWard = false;
  S.moonleaf = false; S.backflowUsed = false; S.greedy = false; S.compass = false;
  S.deeproot = false; S.icebox = false; S.ember = false;
  S.mode = 'plant'; S.selected = null; S.graftMain = null; S.paused = false;
  S.freeRemoveUsed = false; S.backflow = false;
  S.tut = 0;
  S.log = [];
  $('ov-end').hidden = true; $('ov-treasure').hidden = true; $('ov-chest').hidden = true;
  $('btn-wave').disabled = false;
  $('btn-wave').textContent = '开始第 1 波';
  log('新的一局开始：击杀可拾取金币/星辉，植物会随战斗升级，敌人每波也变强。');
  setMode('plant');
  renderUI();
}

function plantLevelUp(p) {
  p.lv = (p.lv || 1) + 1;
  const gain = 0.18;
  p.maxHp = Math.round(p.maxHp * (1 + gain));
  p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * gain));
  if (p.maxShield > 0) { p.maxShield = Math.round(p.maxShield * 1.12); p.shield = Math.min(p.maxShield, p.shield + 30); }
  p.levelGlow = 1.0;
  burst(cx(p.c), cy(p.r), '#f0cf5a', 18);
  floatText(cx(p.c), cy(p.r) - 28, 'Lv.' + p.lv + ' 升级！', '#d9922c');
  Sound.play('levelup');
  log(PLANTS[p.type].name + (isGraft(p) ? '·' + p.graftTag : '') + ' 升至 Lv.' + p.lv);
}

function gainPlantXp(p, amount) {
  p.xp = (p.xp || 0) + amount;
  const need = 24 + (p.lv - 1) * 20;
  if (p.xp >= need && p.lv < 5) { p.xp -= need; plantLevelUp(p); }
}

function addPlant(type, r, c) {
  const def = PLANTS[type];
  if (plantAt(r, c)) return false;
  if (isBlocked(r, c)) { info('此格被潮水封锁，无法种植。'); return false; }
  if (S.dew < def.cost) { info('露水不足，需要 ' + def.cost + '。'); return false; }
  S.dew -= def.cost;
  const startLv = 1 + techLv('baseLv');
  const hp0 = Math.round(def.hp * (1 + 0.18 * (startLv - 1)));
  const p = {
    id:S.uid++, type, r, c, hp:hp0, maxHp:hp0, lv:startLv, xp:0, levelGlow:0,
    graftTag:null, age:0, shield:0, maxShield:0, saltWard:false,
    shootCd:0.3, prodCd:def.tag==='产出'?8:0, pullCd:6, bombCd:0.5,
    recoil:0, flash:0, blink:rand(1,4), charge:0, squash:0
  };
  if (S.saltWard && !S.plants.some(q => q.r === r)) p.saltWard = true;
  S.plants.push(p);
  Sound.play('plant');
  burst(cx(c), cy(r), def.color, 6);
  if (S.tut === 1 && type === 'dew') S.tut = 2;
  else if (S.tut === 3 && type === 'bean') {
    const adj = S.plants.some(q => q !== p && Math.abs(q.r - p.r) + Math.abs(q.c - p.c) === 1);
    if (adj) { S.tut = 4; info('两株已相邻！等 3 秒后点「嫁接 (G)」把它们合成一株。'); }
    else info('豆藤要种在露珠草的上下左右紧挨着的一格，才能嫁接哦。');
  } else info('<strong>' + def.name + '</strong> 已种下。种下 3 秒后可作为嫁接材料。');
  renderUI();
  return true;
}

function removePlant(p, refund) {
  const idx = S.plants.indexOf(p);
  if (idx < 0) return;
  if (refund) S.dew += refund;
  burst(cx(p.c), cy(p.r), '#9ab8ad', 9);
  S.plants.splice(idx, 1);
  if (S.graftMain === p) S.graftMain = null;
}

function doGraft(main, donor) {
  if (!main || !donor || main === donor) return false;
  if (main.age < 3 || donor.age < 3) { info('两株植物都需种下至少 3 秒才能嫁接。'); return false; }
  if (isGraft(main) || isGraft(donor)) { info('嫁接体不能再次嫁接，请选两株基础植物。'); return false; }
  if (Math.abs(main.r - donor.r) + Math.abs(main.c - donor.c) !== 1) { info('只能嫁接上下左右相邻的两株。'); return false; }
  if (S.graftsUsed >= 2) { info('本波嫁接次数已用完（上限 2 次）。'); return false; }
  const free = S.freeGraft;
  if (!free && S.grafts <= 0) { info('接穗不足，等下一波补满。'); return false; }
  if (free) S.freeGraft = false; else S.grafts--;
  S.graftsUsed++;
  const tag = PLANTS[donor.type].tag;
  main.graftTag = tag;
  main.hp = Math.max(main.hp, PLANTS[main.type].hp * 0.7);
  main.maxHp = Math.max(main.maxHp, main.hp);
  if (tag === '护壁') { main.shield = Math.round(180 * (1 + 0.18 * (main.lv - 1))); main.maxShield = main.shield; }
  if (donor.saltWard) main.saltWard = true;
  gainPlantXp(main, 12 + (donor.lv - 1) * 6);
  main.levelGlow = 0.8;
  removePlant(donor, 0);
  const key = [PLANTS[main.type].tag, tag].sort().join('+');
  if (!S.meta.discovered.includes(key)) {
    S.meta.discovered.push(key);
    saveMeta();
    log('新组合收录：' + PLANTS[main.type].tag + ' + ' + tag + '（图鉴 ' + S.meta.discovered.length + '/36）');
  }
  const res = resonanceOf(main);
  Sound.play('graft');
  if (res) Sound.play('resonance');
  burst(cx(main.c), cy(main.r), TAG_COLOR[tag], 14);
  floatText(cx(main.c), cy(main.r) - 20, res ? '共鸣 · ' + res : PLANTS[main.type].name + '·' + tag, TAG_COLOR[tag]);
  info('<strong>' + PLANTS[main.type].name + ' + ' + tag + '</strong> 嫁接成功。' + (res ? '触发同名共鸣：行为升级。' : '已获得附加特性：' + tag + '。'));
  log('嫁接：' + PLANTS[main.type].name + ' + ' + tag + (res ? '（共鸣）' : ''));
  S.graftMain = null;
  if (S.tut === 4) { S.tut = 5; info('嫁接成功！现在点左下角「开始第 1 波」，看它自动发射冰弹打怪。'); }
  setMode('plant');
  renderUI();
  return true;
}

function startWave(n) {
  S.wave = n;
  const w = WAVES[n - 1];
  S.phase = 'playing';
  S.graftCap = 2 + techLv('graftStart') + (S.compass ? 1 : 0) + (S.deeproot ? 1 : 0) + S.bonusGrafts;
  S.bonusGrafts = 0;
  S.grafts = S.graftCap;
  S.graftsUsed = 0;
  S.backflowUsed = false;
  S.waveDamage = 0;
  S.tide.blockCol = (w.tide === 'high') ? 8 : -1;
  S.tide.frost = (w.tide === 'frost');
  S.tide.surgeRow = -1; S.tide.surgeTimer = 0;
  S.tide.surgeCd = (w.tide === 'surge') ? 18 : 0;
  if (S.greedy) { S.tide.greedyCol = Math.floor(Math.random() * COLS); S.tide.greedyTimer = 8; }
  S.spawnQueue = w.list.map(type => ({ type, r:Math.floor(Math.random() * ROWS) }));
  if (S.compass) {
    S.spawnQueue.forEach((q, i) => { if (i < 5) q.r = (q.r + i) % ROWS; });
  }
  S.spawnTimer = 0.6;
  Sound.play('waveStart');
  if (n === 1 && S.tut === 5) S.tut = 6;
  $('ov-treasure').hidden = true;
  log('第 ' + n + ' 波 · 威胁 Lv.' + n + ' · ' + w.label + '（敌人属性随波次提升，接穗 ' + S.grafts + '）');
  if (w.tide === 'high') log('提示：涨潮封锁最右一列，本波不可在该列种植。');
  if (w.tide === 'frost') log('提示：霜雾使普通植物攻速 −35%，嫁接体免疫。');
  if (w.tide === 'surge') log('提示：每 18 秒随机一行涌浪；巨像护盾需两种不同嫁接特性同时命中。');
  $('btn-wave').textContent = '第 ' + n + ' 波进行中';
  $('btn-wave').disabled = true;
  renderUI();
}

function endWave() {
  const bonus = 25 + S.wave * 4;
  S.meta.coins += bonus;
  S.shards += 1 + Math.floor(S.wave / 3);
  if (S.wave >= S.meta.bestWave) S.meta.bestWave = S.wave;
  if (S.wave === 5 && !S.meta.free5) { S.meta.free5 = true; S.meta.diamonds += 10; log('首次通过第 5 波，获得 10 钻石'); }
  if (S.wave === 10 && !S.meta.free10) { S.meta.free10 = true; S.meta.diamonds += 10; log('首次通过第 10 波，获得 10 钻石'); }
  let extra = '金币 +' + bonus + '，星辉 +' + (1 + Math.floor(S.wave / 3));
  if (S.waveDamage === 0) {
    S.noHitStreak++;
    const nh = 30 + S.wave * 5;
    S.meta.coins += nh; S.shards += 2;
    S.meta.noHitWaves = (S.meta.noHitWaves || 0) + 1;
    extra += '｜无伤奖励 +' + nh + ' 金币 +2 星辉（连胜 ' + S.noHitStreak + '）';
    log('无伤通过第 ' + S.wave + ' 波！额外获得 ' + nh + ' 金币与 2 星辉');
  } else S.noHitStreak = 0;
  saveMeta();
  Sound.play('waveClear');
  if (S.wave >= 10) { showEnd(true); return; }
  S.phase = 'intermission';
  S.interTimer = 12;
  $('btn-wave').disabled = false;
  $('btn-wave').textContent = '开始第 ' + (S.wave + 1) + ' 波';
  log('第 ' + S.wave + ' 波清场：' + extra + '。休整 12 秒。');
  if (S.wave % 3 === 0 || S.noHitStreak >= 3) {
    showChest(S.wave % 3 === 0 ? (S.wave >= 6 ? '史诗' : '稀有') : '稀有');
  } else if (S.treasures.length < 4) {
    showTreasures();
  }
  renderUI();
}

function showChest(quality) {
  const mult = quality === '史诗' ? 2 : 1;
  S.chestChoices = [
    { name:'金币袋', desc:'+' + (70 * mult) + ' 金币，+' + (2 * mult) + ' 星辉', apply:() => { S.meta.coins += 70 * mult; S.shards += 2 * mult; } },
    { name:'月辉宝珠', desc:'+' + (3 * mult) + ' 星辉，全场植物 +1 级', apply:() => { S.shards += 3 * mult; S.plants.forEach(p => { if (p.lv < 5) gainPlantXp(p, 999); }); } },
    { name:'潮汐秘匣', desc:'+' + (quality === '史诗' ? 3 : 1) + ' 钻石，+' + (40 * mult) + ' 金币', apply:() => { S.meta.diamonds += (quality === '史诗' ? 3 : 1); S.meta.coins += 40 * mult; } }
  ];
  $('chest-title').textContent = '开启' + quality + '宝箱 · 三选一';
  $('chest-choices').innerHTML = S.chestChoices.map((c, i) =>
    '<button class="choice" data-ci="' + i + '"><div class="cn">' + c.name + '</div><div class="cd">' + c.desc + '</div></button>'
  ).join('');
  $('chest-choices').querySelectorAll('[data-ci]').forEach(b => b.onclick = () => {
    const c = S.chestChoices[+b.dataset.ci];
    c.apply(); saveMeta();
    Sound.play('chest');
    burst(400, 260, '#f0cf5a', 28);
    log('开启' + quality + '宝箱：' + c.name);
    $('ov-chest').hidden = true;
    if (S.treasures.length < 4) showTreasures();
    renderUI();
  });
  Sound.play('chest');
  $('ov-chest').hidden = false;
}

function showTreasures() {
  const box = $('treasure-choices');
  box.innerHTML = S.treasureChoices.map((t, i) =>
    '<button class="choice" data-ti="' + i + '"><div class="cn">' + t.name + '</div><div class="cd">' + t.desc + '</div>' +
    (t.warn ? '<div class="cw">' + t.warn + '</div>' : '') + '</button>'
  ).join('');
  box.querySelectorAll('[data-ti]').forEach(b => b.onclick = () => pickTreasure(S.treasureChoices[+b.dataset.ti]));
  $('treasure-sub').textContent = '第 ' + (S.wave + 1) + ' 波前休整 · 已持有 ' + S.treasures.length + '/4 件宝物';
  $('ov-treasure').hidden = false;
}

function pickTreasure(t) {
  if (!t) { S.dew += 30; log('跳过宝物，换取 30 露水'); }
  else {
    S.treasures.push(t);
    if (t.id === 'twin') S.freeGraft = true;
    if (t.id === 'ward') {
      S.saltWard = true;
      for (let r = 0; r < ROWS; r++) {
        const first = S.plants.filter(p => p.r === r).sort((a,b) => a.c - b.c)[0];
        if (first) first.saltWard = true;
      }
    }
    if (t.id === 'greedy') S.greedy = true;
    if (t.id === 'compass') S.compass = true;
    if (t.id === 'moonleaf') S.moonleaf = true;
    if (t.id === 'backflow') S.backflow = true;
    if (t.id === 'deeproot') S.deeproot = true;
    if (t.id === 'icebox') S.icebox = true;
    if (t.id === 'ember') S.ember = true;
    if (t.id === 'sanctuary') {
      if (S.hp < 3) S.hp++;
      else { S.meta.coins += 80; saveMeta(); }
    }
    log('获得宝物：' + t.name);
  }
  Sound.play('treasure');
  $('ov-treasure').hidden = true;
  renderUI();
}

function showEnd(win) {
  S.phase = win ? 'victory' : 'defeat';
  $('end-title').textContent = win ? '守住了月心花 · 胜利' : '月心花凋零 · 失败';
  $('end-body').innerHTML =
    '抵达波次：<strong>' + S.wave + ' / 10</strong>　|　本局宝物：<strong>' + S.treasures.map(t => t.name).join('、') + '</strong><br>' +
    '组合图鉴：<strong>' + S.meta.discovered.length + ' / 36</strong>　|　累计金币：<strong>' + S.meta.coins + '</strong>　|　钻石：<strong>' + S.meta.diamonds + '</strong>';
  Sound.play(win ? 'victory' : 'defeat');
  $('ov-end').hidden = false;
  $('btn-wave').disabled = true;
  renderUI();
}

function damagePlant(p, amount, enemy) {
  if (p.saltWard) {
    p.saltWard = false;
    floatText(cx(p.c), cy(p.r) - 18, '护符抵挡', '#d9922c');
    return;
  }
  let dmg = amount;
  if (p.shield > 0) {
    const absorb = Math.min(p.shield, dmg);
    p.shield -= absorb;
    dmg -= absorb;
  }
  p.hp -= dmg;
  p.flash = 0.16;
  p.squash = 1;
  const def = PLANTS[p.type];
  if (enemy && def.thorns) damageEnemy(enemy, def.thorns, ['护壁'], false);
  if (p.hp <= 0) {
    log(def.name + (isGraft(p) ? '·' + p.graftTag : '') + ' 被潮蚀者摧毁');
    Sound.play('plantDie');
    removePlant(p, 0);
  }
}

function damageEnemy(e, dmg, tags, graftTag, source) {
  if (e.hp <= 0) return;
  const bypass = tags && tags.some(t => ARMOR_BYPASS.includes(t));
  const def = ENEMIES[e.type];
  const armor = (def.armor || 0) + (e.affix === 'armor' && !bypass ? 0.3 : 0);
  const final = bypass ? dmg : dmg * (1 - armor);
  e.hp -= final;
  e.flash = 0.12;
  e.stagger = 0.18;
  Sound.play(tags && tags.includes('冰缓') ? 'slow' : 'hit');
  floatText(e.x, e.y - 22, String(Math.round(final)), bypass ? '#2a9d8f' : '#1f3430');
  if (e.boss && e.shieldUp && graftTag) {
    e.tagHits[graftTag] = S.time;
    const recent = Object.keys(e.tagHits).filter(k => S.time - e.tagHits[k] < 1.5);
    if (recent.length >= 2) {
      e.shieldUp = false;
      S.shake = 8;
      Sound.play('shield');
      burst(e.x, e.y, '#5fd0dc', 24);
      floatText(e.x, e.y - 45, '护盾破碎！', '#d96452');
      log('两种不同嫁接特性同时命中，潮汐巨像护盾破碎！');
    }
  }
  if (e.affix === 'spike' && source && source.hp > 0) damagePlant(source, 6, null);
  if (source && source.lv) gainPlantXp(source, Math.max(2, Math.round(final / 6)));
  if (e.hp <= 0) {
    killEnemy(e);
  }
}

function spawnDrop(x, y, type, val) {
  S.drops.push({ x, y, type, val, vy:rand(-55,-25), vx:rand(-18,18), life:3.2, age:0 });
}

function killEnemy(e) {
  const def = ENEMIES[e.type];
  S.corpses.push({ x:e.x, y:e.y, type:e.type, angle:0, life:1.2, affix:e.affix });
  burst(e.x, e.y, e.boss ? '#d9922c' : '#7fb3a8', e.boss ? 30 : 10);
  S.meta.coins += def.coin;
  spawnDrop(e.x, e.y, 'coin', Math.max(3, Math.round(def.coin * 0.6)));
  if (Math.random() < 0.55 || e.boss) spawnDrop(e.x + 8, e.y - 6, 'dew', e.boss ? 60 : 12);
  if (e.affix || e.boss || Math.random() < 0.18) spawnDrop(e.x - 8, e.y + 4, 'shard', e.boss ? 6 : 1);
  if (e.affix === 'split' && !e.boss) {
    for (let k = 0; k < 2; k++) {
      const child = { id:S.uid++, type:'salt', r:e.r, targetR:e.r, y:cy(e.r), x:e.x + k * 16,
        hp:Math.round(40 * (1 + 0.22 * (S.wave - 1))), maxHp:Math.round(40 * (1 + 0.22 * (S.wave - 1))),
        slow:0, slowTimer:0, freeze:0, atkCd:0.5, flash:0, step:rand(0,6), switched:true,
        affix:null, lv:S.wave, phase:0, bite:0, stagger:0,
        dmg:ENEMIES.salt.dmg * (1 + 0.12 * (S.wave - 1)),
        speed:ENEMIES.salt.speed * (1 + 0.03 * (S.wave - 1)) };
      S.enemies.push(child);
    }
  }
  const idx = S.enemies.indexOf(e);
  if (idx >= 0) S.enemies.splice(idx, 1);
  Sound.play('enemyDie');
  if (e.boss) { S.shake = 14; log('潮汐巨像被击溃！'); }
  saveMeta();
}

function collectDrops(dt) {
  for (let i = S.drops.length - 1; i >= 0; i--) {
    const d = S.drops[i];
    d.age += dt;
    d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 130 * dt;
    if (d.y > BY + ROWS * CH - 8) { d.y = BY + ROWS * CH - 8; d.vy = 0; d.vx = 0; }
    if (d.age > 2.8) collectDrop(d);
  }
}
function collectDrop(d) {
  const i = S.drops.indexOf(d);
  if (i < 0) return;
  S.drops.splice(i, 1);
  if (d.type === 'coin') S.meta.coins += d.val;
  else if (d.type === 'dew') S.dew += d.val;
  else if (d.type === 'shard') S.shards += d.val;
  floatText(d.x, d.y - 10, '+' + d.val + (d.type === 'coin' ? ' 金币' : d.type === 'dew' ? ' 露水' : ' 星辉'),
    d.type === 'coin' ? '#d9922c' : d.type === 'dew' ? '#2a9d8f' : '#7a63c9');
  Sound.play('pickup');
  saveMeta();
}

function fireBullet(p, dmg, tags, graftTag, extra) {
  const res = resonanceOf(p);
  const b = {
    x:cx(p.c) + 24, y:cy(p.r) - 4, r:p.r, vx:290,
    dmg, tags:tags.slice(), graftTag:graftTag || null,
    pierce:(res === '连射' ? 2 : 1), hit:[],
    splash:tags.includes('溅射') ? (res === '溅射' ? 24 : 15) : 0,
    splashRange:(res === '溅射' ? 2 : 1),
    slow:tags.includes('冰缓') ? (res === '冰缓' ? 0.55 : 0.3) : 0,
    freeze:(res === '冰缓' ? 0.8 : 0),
    color:TAG_COLOR[graftTag || PLANTS[p.type].tag],
    owner:p, life:2.5
  };
  if (extra) Object.assign(b, extra);
  S.bullets.push(b);
  p.recoil = 7;
  Sound.play('shoot');
}

function shootDamage(p) {
  const def = PLANTS[p.type];
  const base = def.dmg || (p.graftTag && ['冰缓','溅射','增幅','牵引','连射'].includes(p.graftTag) ? 12 : 0);
  return base ? Math.round(base * (1 + 0.25 * ((p.lv || 1) - 1))) : 0;
}
function shootRate(p) {
  return (PLANTS[p.type].rate || 1.15) / (1 + 0.08 * ((p.lv || 1) - 1));
}

function updatePlants(dt) {
  for (const p of S.plants) {
    p.age += dt;
    p.recoil = Math.max(0, p.recoil - dt * 40);
    p.flash = Math.max(0, p.flash - dt);
    p.levelGlow = Math.max(0, (p.levelGlow || 0) - dt);
    p.squash = Math.max(0, (p.squash || 0) - dt * 4);
    p.blink -= dt;
    if (p.blink < -0.12) p.blink = rand(2.2, 5.5);
    const res = resonanceOf(p);
    const tags = traitsOf(p);
    if (res === '护壁' && p.maxShield > 0) p.shield = Math.min(p.maxShield, p.shield + 8 * dt);

    let rate = 1;
    for (const q of S.plants) {
      if (q !== p && q.r === p.r && hasTrait(q, '增幅')) rate += (resonanceOf(q) === '增幅' ? 0.35 : PLANTS[q.type].aura || 0.2);
    }
    if (S.tide.frost && !isGraft(p)) rate *= 0.65;
    if (S.moonleaf && isGraft(p)) rate *= 1.15;
    if (S.hp === 1) rate *= 1.35;
    p.charge = clamp(1 - p.shootCd / Math.max(0.2, shootRate(p)), 0, 1);

    const dmg = shootDamage(p);
    if (dmg > 0) {
      p.shootCd -= dt * rate;
      const target = S.enemies.find(e => e.r === p.r && e.x > cx(p.c) - 10 && e.hp > 0);
      if (target && p.shootCd <= 0) {
        fireBullet(p, dmg, tags, p.graftTag);
        p.shootCd = shootRate(p);
      }
    }

    if (tags.includes('产出')) {
      p.prodCd -= dt;
      if (p.prodCd <= 0) {
        const amt = Math.round((res === '产出' ? 30 : 22) * (1 + 0.18 * ((p.lv || 1) - 1)) * (S.greedy ? 1.25 : 1));
        S.dew += amt;
        Sound.play('dew');
        floatText(cx(p.c), cy(p.r) - 18, '+' + amt + ' 露水', '#2a9d8f');
        burst(cx(p.c), cy(p.r), '#8de0b2', 5);
        p.prodCd = res === '产出' ? 6 : 8;
        if (res === '产出') fireBullet(p, 12, ['连射'], '连射');
      }
    }

    if (tags.includes('牵引')) {
      p.pullCd -= dt;
      if (p.pullCd <= 0) {
        const front = S.enemies.filter(e => e.r === p.r && e.x > cx(p.c)).sort((a,b) => a.x - b.x)[0];
        if (front) {
          const steps = res === '牵引' ? 2 : 1;
          front.x = Math.max(BX + 20, front.x - steps * CW * 0.72);
          burst(front.x, front.y, '#89bf62', 6);
          if (res === '牵引') damageEnemy(front, 20, tags, p.graftTag, p);
          p.pullCd = 6;
        }
      }
    }

    if (tags.includes('爆裂')) {
      p.bombCd -= dt;
      const near = S.enemies.some(e => e.x > cx(p.c) - 40 && e.x < cx(p.c) + 130 && Math.abs(e.r - p.r) <= 1);
      if (near && p.bombCd <= 0) {
        const dmg = Math.round((res === '爆裂' ? 160 : 120) * (S.ember ? 1.3 : 1));
        const span = res === '爆裂' ? 2 : 1;
        S.enemies.slice().forEach(e => {
          if (Math.abs(e.r - p.r) <= span && Math.abs(e.x - cx(p.c)) <= (span + 0.6) * CW) {
            damageEnemy(e, dmg, tags, p.graftTag, p);
          }
        });
        S.shake = 6;
        Sound.play('explode');
        burst(cx(p.c), cy(p.r), '#e37761', 26);
        floatText(cx(p.c), cy(p.r) - 25, '爆裂', '#d96452');
        if (p.type === 'bomb') { removePlant(p, 0); continue; }
        p.bombCd = 6 + (S.ember ? 2 : 0);
      }
    }
  }
}

function updateBullets(dt) {
  for (let i = S.bullets.length - 1; i >= 0; i--) {
    const b = S.bullets[i];
    b.x += b.vx * dt;
    b.life -= dt;
    let consumed = false;
    for (const e of S.enemies) {
      if (e.hp <= 0 || b.hit.includes(e.id)) continue;
      if (Math.abs(e.y - b.y) < 26 && Math.abs(e.x - b.x) < (e.boss ? 34 : 18)) {
        b.hit.push(e.id);
        if (b.slow > 0) {
          e.slow = b.slow;
          e.slowTimer = S.icebox ? 3.5 : 2;
          if (b.freeze > 0) e.freeze = b.freeze;
        }
        damageEnemy(e, b.dmg, b.tags, b.graftTag, b.owner);
        if (b.splash > 0) {
          S.enemies.slice().forEach(o => {
            if (o !== e && o.hp > 0 && Math.abs(o.r - e.r) <= b.splashRange && Math.abs(o.x - e.x) < CW * (b.splashRange + 0.4)) {
              damageEnemy(o, b.splash, b.tags, b.graftTag, b.owner);
            }
          });
          burst(e.x, e.y, b.color, 8);
        }
        if (b.pierce <= b.hit.length) { consumed = true; break; }
      }
    }
    if (consumed || b.life <= 0 || b.x > W + 30) S.bullets.splice(i, 1);
  }
}

function spawnEnemy(type, r) {
  const def = ENEMIES[type];
  let row = r;
  if (type === 'root') {
    const counts = Array(ROWS).fill(0);
    S.plants.forEach(p => { if (isGraft(p)) counts[p.r] += 2; });
    const max = Math.max(...counts);
    if (max > 0) row = counts.indexOf(max);
  }
  const elv = Math.max(1, S.wave);
  const hp = Math.round(def.hp * (1 + 0.20 * (elv - 1)));
  const pool = AFFIXES.filter(a => elv >= a.wave);
  const affix = (!def.boss && pool.length && Math.random() < Math.min(0.55, 0.12 + elv * 0.045))
    ? pool[Math.floor(Math.random() * pool.length)] : null;
  if (affix) { Sound.play('elite'); log('精英出现：' + def.name + '「' + affix.name + '」'); }
  if (def.boss) Sound.play('roar');
  S.enemies.push({
    id:S.uid++, type, r:row, targetR:row, y:cy(row), x:W - 40 + rand(0, 26),
    hp, maxHp:hp, lv:elv, affix:affix ? affix.id : null,
    dmg:def.dmg * (1 + 0.12 * (elv - 1)),
    speed:def.speed * (1 + 0.03 * (elv - 1)) * (affix && affix.id === 'swift' ? 1.3 : 1),
    slow:0, slowTimer:0, freeze:0, stagger:0, bite:0,
    atkCd:0.4, flash:0, step:S.uid * 0.7, switched:false,
    shieldUp:!!def.boss, tagHits:{}, phase:0
  });
}

function updateEnemies(dt) {
  for (const e of S.enemies.slice()) {
    const def = ENEMIES[e.type];
    e.flash = Math.max(0, e.flash - dt);
    e.stagger = Math.max(0, (e.stagger || 0) - dt);
    e.bite = Math.max(0, (e.bite || 0) - dt * 3);
    if (e.slowTimer > 0) { e.slowTimer -= dt; if (e.slowTimer <= 0) e.slow = 0; }
    if (e.affix === 'regen') e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.02 * dt);
    if (e.freeze > 0) { e.freeze -= dt; continue; }

    if (def.boss) {
      const ratio = e.hp / e.maxHp;
      const nextPhase = ratio < 0.35 ? 2 : ratio < 0.7 ? 1 : 0;
      if (nextPhase > e.phase) {
        e.phase = nextPhase;
        S.shake = 9;
        Sound.play('roar');
        for (let k = 0; k < 3; k++) spawnEnemy('salt', (e.r + k + 1) % ROWS);
        burst(e.x, e.y, '#d96452', 18);
        floatText(e.x, e.y - 50, '狂暴阶段 ' + (e.phase + 1), '#d96452');
        log('潮汐巨像进入第 ' + (e.phase + 1) + ' 阶段，召唤盐粒怪！');
      }
    }

    let speed = (e.speed || def.speed) * (1 - e.slow) * (1 + (e.phase || 0) * 0.22)
      * (e.stagger > 0 ? 0.3 : 1)
      * (S.tide.surgeRow === e.r && S.tide.surgeTimer > 0 ? 1.2 : 1);

    if (def.switch && !e.switched && e.x < BX + COLS * CW - 3 * CW) {
      e.switched = true;
      const counts = Array(ROWS).fill(0);
      S.plants.forEach(p => counts[p.r]++);
      counts[e.r] += 1;
      const min = Math.min(...counts);
      const candidates = counts.map((v,i) => v === min ? i : -1).filter(i => i >= 0);
      e.targetR = candidates[Math.floor(Math.random() * candidates.length)];
      log('换道鳗切入第 ' + (e.targetR + 1) + ' 行');
    }
    e.y += (cy(e.targetR) - e.y) * Math.min(1, dt * 4);
    if (Math.abs(e.y - cy(e.targetR)) < 1) e.r = e.targetR;

    const blocker = S.plants.filter(p => p.r === e.r)
      .map(p => ({ p, px:cx(p.c) }))
      .filter(o => e.x <= o.px + 26 && e.x >= o.px - CW * 0.55)
      .sort((a,b) => b.px - a.px)[0];

    if (blocker) {
      e.atkCd -= dt;
      if (e.atkCd <= 0) {
        const mult = def.preferGraft && isGraft(blocker.p) ? 1.6 : 1;
        damagePlant(blocker.p, (e.dmg || def.dmg) * mult, e);
        e.bite = 1;
        e.atkCd = def.rate;
      }
    } else {
      e.x -= speed * dt;
      e.step += dt * (e.slow > 0 ? 5 : 9);
    }

    if (e.x <= BX - 10) {
      S.hp--;
      S.waveDamage++;
      S.shake = 7;
      Sound.play('damage');
      floatText(62, cy(2), '-1 生命', '#d96452');
      burst(76, cy(e.r), '#d96452', 12);
      log(def.name + ' 突破防线，月心花 −1');
      const idx = S.enemies.indexOf(e);
      if (idx >= 0) S.enemies.splice(idx, 1);
      if (S.hp <= 0) { showEnd(false); return; }
    }
  }
}

function updateWaves(dt) {
  if (S.phase === 'playing' && S.wave >= 1) {
    if (S.spawnQueue.length) {
      S.spawnTimer -= dt;
      if (S.spawnTimer <= 0) {
        const next = S.spawnQueue.shift();
        spawnEnemy(next.type, next.r);
        S.spawnTimer = WAVES[S.wave - 1].interval;
      }
    } else if (S.enemies.length === 0) {
      endWave();
      return;
    }
    if (S.tide.surgeCd > 0) {
      S.tide.surgeCd -= dt;
      if (S.tide.surgeCd <= 0) {
        S.tide.surgeRow = Math.floor(Math.random() * ROWS);
        S.tide.surgeTimer = 5;
        S.tide.surgeCd = 18;
        log('退潮涌浪：第 ' + (S.tide.surgeRow + 1) + ' 行植物持续受损！');
      }
    }
    if (S.tide.surgeTimer > 0) {
      S.tide.surgeTimer -= dt;
      for (const p of S.plants.slice()) {
        if (p.r === S.tide.surgeRow) damagePlant(p, 9 * dt, null);
      }
      if (S.tide.surgeTimer <= 0) S.tide.surgeRow = -1;
    }
    if (S.tide.greedyTimer > 0) {
      S.tide.greedyTimer -= dt;
      if (S.tide.greedyTimer <= 0) S.tide.greedyCol = -1;
    }
  } else if (S.phase === 'intermission') {
    if ($('ov-treasure').hidden) S.interTimer -= dt;
    if (S.interTimer <= 0) startWave(S.wave + 1);
  }
}

function update(dt) {
  if (S.paused || S.phase === 'start' || S.phase === 'victory' || S.phase === 'defeat') return;
  S.time += dt;
  const autoDew = Math.max(3, 5 - (S.deeproot ? 2 : 0));
  if (S.phase === 'playing' || S.phase === 'intermission') S.dew += autoDew * dt;
  S.shake = Math.max(0, S.shake - dt * 28);
  updatePlants(dt);
  updateBullets(dt);
  updateEnemies(dt);
  collectDrops(dt);
  for (let i = S.corpses.length - 1; i >= 0; i--) {
    S.corpses[i].life -= dt;
    S.corpses[i].angle = Math.min(1.3, S.corpses[i].angle + dt * 4);
    if (S.corpses[i].life <= 0) S.corpses.splice(i, 1);
  }
  if (S.phase === 'playing' || S.phase === 'intermission') updateWaves(dt);
  for (let i = S.particles.length - 1; i >= 0; i--) {
    const q = S.particles[i];
    q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt;
    if (q.life <= 0) S.particles.splice(i, 1);
  }
  for (let i = S.floats.length - 1; i >= 0; i--) {
    const f = S.floats[i];
    f.y += f.vy * dt; f.life -= dt;
    if (f.life <= 0) S.floats.splice(i, 1);
  }
  renderUI();
}

/* ---------------- rendering ---------------- */

function drawBackground() {
  const th = selectedTheme();
  ctx.fillStyle = th.sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = th.sea;
  ctx.fillRect(BX + COLS * CW, 0, W - (BX + COLS * CW), H);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? th.lawnA : th.lawnB;
      ctx.fillRect(BX + c * CW, BY + r * CH, CW, CH);
    }
  }
  ctx.strokeStyle = th.grid;
  ctx.lineWidth = 1;
  for (let c = 0; c <= COLS; c++) {
    ctx.beginPath(); ctx.moveTo(BX + c * CW, BY); ctx.lineTo(BX + c * CW, BY + ROWS * CH); ctx.stroke();
  }
  for (let r = 0; r <= ROWS; r++) {
    ctx.beginPath(); ctx.moveTo(BX, BY + r * CH); ctx.lineTo(BX + COLS * CW, BY + r * CH); ctx.stroke();
  }
  for (let i = 0; i < 14; i++) {
    const px = BX + COLS * CW + 6 + ((i * 37 + S.time * (8 + i % 4) * 3) % 110);
    const py = (BY + 380 - ((i * 53 + S.time * (14 + i % 3) * 4) % 420));
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.arc(px, py, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 10; i++) {
    const mx = BX + ((i * 97 + S.time * 9) % (COLS * CW));
    const my = BY + ((i * 71 + Math.sin(S.time + i) * 18 + 420) % (ROWS * CH));
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(mx, my, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#eaf3f0';
  ctx.fillRect(0, BY, BX - 6, ROWS * CH);
  ctx.strokeStyle = '#c6d9d2';
  ctx.strokeRect(0.5, BY + 0.5, BX - 6.5, ROWS * CH - 1);

  const sway = Math.sin(S.time * 2.2) * 4;
  const fy = BY + ROWS * CH / 2 + sway;
  ctx.save();
  ctx.translate(58, fy);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + S.time * 0.12;
    ctx.fillStyle = i % 2 ? '#f5d98a' : '#f0c76b';
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * 22, Math.sin(a) * 22, 16, 9, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e6a955';
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff4d6';
  ctx.beginPath(); ctx.arc(-4, -4, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#38554e';
  ctx.font = '600 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('月心花', 58, BY + ROWS * CH / 2 + 48);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < S.hp ? '#d96452' : '#d6e2dd';
    ctx.beginPath(); ctx.arc(44 + i * 14, BY + ROWS * CH / 2 + 60, 5, 0, Math.PI * 2); ctx.fill();
  }

  ctx.fillStyle = '#54746d';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('潮蚀者入口 →', BX + COLS * CW + 18, BY + 18);

  const drawFlood = (col, label) => {
    if (col < 0) return;
    const x = BX + col * CW;
    ctx.fillStyle = 'rgba(70, 156, 196, 0.30)';
    ctx.fillRect(x, BY, CW, ROWS * CH);
    ctx.strokeStyle = 'rgba(45, 130, 175, 0.65)';
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 5; k++) {
      const yy = BY + 18 + k * CH;
      ctx.beginPath();
      for (let xx = x; xx <= x + CW; xx += 6) {
        const y = yy + Math.sin(xx * 0.08 + S.time * 3 + k) * 3;
        if (xx === x) ctx.moveTo(xx, y); else ctx.lineTo(xx, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#1e6a8a';
    ctx.font = '600 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + CW / 2, BY + ROWS * CH / 2);
  };
  drawFlood(S.tide.blockCol, '涨潮封锁');
  drawFlood(S.tide.greedyCol, '贪潮封锁');
  if (S.tide.surgeRow >= 0 && S.tide.surgeTimer > 0) {
    const y = BY + S.tide.surgeRow * CH;
    ctx.fillStyle = 'rgba(80, 175, 210, 0.32)';
    ctx.fillRect(BX, y, COLS * CW, CH);
    ctx.strokeStyle = '#3b9fc4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = BX; x <= BX + COLS * CW; x += 8) {
      const yy = y + 10 + Math.sin(x * 0.05 - S.time * 7) * 5;
      if (x === BX) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  if (S.tide.frost) {
    ctx.fillStyle = 'rgba(190, 225, 245, 0.28)';
    ctx.fillRect(BX, BY, COLS * CW, ROWS * CH);
    ctx.fillStyle = '#2f6c8a';
    ctx.font = '600 12px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('霜雾：普通植物攻速 −35%', BX + COLS * CW - 10, BY + 18);
  }

  ctx.fillStyle = '#e6efeb';
  ctx.fillRect(0, BY + ROWS * CH + 6, W, H - BY - ROWS * CH - 6);
  ctx.fillStyle = '#5c7a72';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  const tips = S.treasures.map(t => '【' + t.name + '】').join(' ');
  ctx.fillText(tips || '点击击杀掉落的金币/露水/星辉可立即拾取 · 植物击杀会自动升级', 16, BY + ROWS * CH + 26);
  if (S.hp === 1 && (S.phase === 'playing' || S.phase === 'intermission')) {
    ctx.fillStyle = '#d96452';
    ctx.textAlign = 'right';
    ctx.fillText('月辉庇护：全军攻速 +35%', W - 16, BY + ROWS * CH + 26);
    ctx.textAlign = 'left';
  }
  if (S.phase === 'intermission') {
    ctx.fillStyle = '#1f9c8f';
    ctx.fillText('休整期 ' + Math.ceil(S.interTimer) + 's：可免费铲除 1 株并布阵，随后开始下一波', 16, BY + ROWS * CH + 44);
  }
}

function drawFace(ox, oy, blink, mouthOpen, angry) {
  const ey = oy - 2;
  if (blink) {
    ctx.strokeStyle = '#203a34'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(ox - 7, ey); ctx.lineTo(ox - 2, ey);
    ctx.moveTo(ox + 2, ey); ctx.lineTo(ox + 7, ey); ctx.stroke();
  } else {
    ctx.fillStyle = '#203a34';
    ctx.beginPath(); ctx.arc(ox - 4.5, ey, 2.6, 0, Math.PI * 2); ctx.arc(ox + 4.5, ey, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ox - 5.2, ey - 0.9, 1, 0, Math.PI * 2); ctx.arc(ox + 3.8, ey - 0.9, 1, 0, Math.PI * 2); ctx.fill();
  }
  if (angry) {
    ctx.strokeStyle = '#203a34'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(ox - 9, ey - 6); ctx.lineTo(ox - 2, ey - 4);
    ctx.moveTo(ox + 9, ey - 6); ctx.lineTo(ox + 2, ey - 4); ctx.stroke();
  }
  if (mouthOpen > 0.15) {
    ctx.fillStyle = '#4a2c28';
    ctx.beginPath(); ctx.ellipse(ox, oy + 7, 3 + mouthOpen * 2, 2 + mouthOpen * 3, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = '#203a34'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(ox, oy + 4, 4, 0.15, Math.PI - 0.15); ctx.stroke();
  }
}

function drawPlant(p) {
  const def = PLANTS[p.type];
  const lv = p.lv || 1;
  const sway = Math.sin(S.time * 2.6 + p.r * 0.8 + p.c) * 2.5;
  const bob = Math.sin(S.time * 3.4 + p.c) * 2;
  const x = cx(p.c) - p.recoil + sway * 0.4;
  const y = cy(p.r) + bob;
  const grow = clamp(0.62 + (p.age || 3) / 3 * 0.38, 0.62, 1) * (1 + 0.055 * (lv - 1));
  const charge = (p.charge || 0) > 0.72 ? 1 + (p.charge - 0.72) * 0.45 : 1;
  const squash = 1 - (p.squash || 0) * 0.14;
  const col = p.flash > 0 ? '#ffffff' : def.color;

  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(30, 70, 55, 0.12)';
  ctx.beginPath(); ctx.ellipse(0, 25, 22 * grow, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.scale(grow * charge * squash, grow / charge * squash);

  const leafWave = Math.sin(S.time * 4 + p.c) * 3;
  ctx.strokeStyle = '#3f7d5c'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 24); ctx.quadraticCurveTo(-5, 10, 0, -2); ctx.stroke();
  ctx.fillStyle = '#5aa66f';
  ctx.beginPath(); ctx.ellipse(-11, 13, 9, 4.5, -0.5 + leafWave * 0.03, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(11, 15, 9, 4.5, 0.5 - leafWave * 0.03, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < lv - 1; i++) {
    const a = -0.9 + i * 0.45;
    ctx.fillStyle = '#73bb7f';
    ctx.beginPath(); ctx.ellipse(-14 + i * 4, 6 - i * 3, 6, 3, a, 0, Math.PI * 2); ctx.fill();
  }

  ctx.fillStyle = col;
  ctx.strokeStyle = 'rgba(30,60,50,0.45)';
  ctx.lineWidth = 1.3;
  const mouth = charge > 1 ? 0.7 : 0;
  switch (p.type) {
    case 'dew': {
      ctx.beginPath(); ctx.ellipse(-2, -2, 17, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b7ecd0';
      ctx.beginPath(); ctx.ellipse(-12, -12, 7, 4, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8bd8f5';
      const drip = Math.sin(S.time * 3 + p.c) * 2;
      ctx.beginPath(); ctx.moveTo(2, -22 + drip); ctx.quadraticCurveTo(8, -14 + drip, 2, -12 + drip);
      ctx.quadraticCurveTo(-4, -14 + drip, 2, -22 + drip); ctx.fill();
      drawFace(-2, -3, p.blink < 0, mouth, false);
      break;
    }
    case 'bean': {
      ctx.beginPath(); ctx.arc(-4, -3, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.roundRect(5, -10, 17, 13, 5); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(23, -3.5, 6 + (charge - 1) * 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2c5b46';
      ctx.beginPath(); ctx.arc(25, -3.5, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3f7d5c'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-14, 4); ctx.quadraticCurveTo(-24, -2 + leafWave, -22, -10 + leafWave); ctx.stroke();
      drawFace(-5, -5, p.blink < 0, mouth, false);
      break;
    }
    case 'frost': {
      for (const [ox, oy, rr] of [[-11,2,10],[9,3,10],[-1,-10,12]]) {
        ctx.beginPath(); ctx.arc(ox, oy, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.strokeStyle = '#e6fbff'; ctx.lineWidth = 1.2;
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + S.time * 0.4;
        ctx.beginPath(); ctx.moveTo(-1, -10); ctx.lineTo(-1 + Math.cos(a) * 15, -10 + Math.sin(a) * 15); ctx.stroke();
      }
      drawFace(-1, -9, p.blink < 0, mouth, false);
      break;
    }
    case 'stone': {
      ctx.beginPath(); ctx.moveTo(-21, 16); ctx.lineTo(-18, -10); ctx.lineTo(0, -22); ctx.lineTo(18, -10); ctx.lineTo(21, 16); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f6dfba';
      ctx.beginPath(); ctx.moveTo(-13, 12); ctx.lineTo(0, -2); ctx.lineTo(13, 12); ctx.closePath(); ctx.fill();
      if (lv >= 3) { ctx.strokeStyle = '#8b6b45'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(-4, -4); ctx.lineTo(-8, 2); ctx.stroke(); }
      drawFace(0, 4, p.blink < 0, mouth, true);
      break;
    }
    case 'thorn': {
      ctx.save(); ctx.rotate(S.time * 0.6);
      ctx.strokeStyle = '#8c529a'; ctx.lineWidth = 3.5;
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); ctx.lineTo(Math.cos(a) * 23, Math.sin(a) * 23); ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, -2, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      drawFace(0, -3, p.blink < 0, mouth, true);
      break;
    }
    case 'lamp': {
      ctx.fillStyle = '#b58f38'; ctx.fillRect(-10, -14, 20, 30);
      const glow = 8 + Math.sin(S.time * 4) * 1.5;
      ctx.fillStyle = '#fff3bd'; ctx.beginPath(); ctx.arc(0, -2, glow, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e8c84f'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, -2, 14 + Math.sin(S.time * 4) * 2, 0, Math.PI * 2); ctx.stroke();
      drawFace(0, -3, p.blink < 0, mouth, false);
      break;
    }
    case 'bomb': {
      const puff = 1 + (charge - 1) * 0.5;
      ctx.fillStyle = '#f7e5d8'; ctx.beginPath(); ctx.ellipse(0, 12, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(0, 2, 16 * puff, 14 * puff, 0, Math.PI, 0); ctx.lineTo(16 * puff, 12); ctx.lineTo(-16 * puff, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff3e6';
      ctx.beginPath(); ctx.arc(-7, -7, 3, 0, Math.PI * 2); ctx.arc(6, -9, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a4e3f'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.quadraticCurveTo(3, -20, 7, -18 + Math.sin(S.time * 9) * 1.5); ctx.stroke();
      drawFace(0, 3, p.blink < 0, mouth, true);
      break;
    }
    case 'vine': {
      ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, -2, 13, -0.5 + leafWave * 0.04, Math.PI * 1.5); ctx.stroke();
      ctx.fillStyle = '#d7efc6';
      ctx.beginPath(); ctx.arc(16 + Math.sin(S.time * 3) * 2, -10, 6, 0, Math.PI * 2); ctx.fill();
      drawFace(-2, -3, p.blink < 0, mouth, false);
      break;
    }
  }

  if (lv >= 4) {
    ctx.fillStyle = '#f0cf5a'; ctx.strokeStyle = '#b88b2c'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-8, -25); ctx.lineTo(-5, -32); ctx.lineTo(0, -27); ctx.lineTo(5, -32); ctx.lineTo(8, -25); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  if (lv >= 5) {
    ctx.strokeStyle = '#f0cf5a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -4, 29, S.time * 1.2, S.time * 1.2 + Math.PI * 1.3); ctx.stroke();
  }
  if (p.shield > 0) {
    ctx.strokeStyle = '#d6a259'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, -2, 26, 0, Math.PI * 2); ctx.stroke();
  }
  if (resonanceOf(p)) {
    ctx.strokeStyle = TAG_COLOR[resonanceOf(p)]; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -2, 29, 0.3, Math.PI * 1.7); ctx.stroke();
  }
  if (p.saltWard) {
    ctx.strokeStyle = '#d9922c'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, -2, 32, 0, Math.PI * 2); ctx.stroke();
  }
  if (p.levelGlow > 0) {
    ctx.globalAlpha = p.levelGlow * 0.8;
    ctx.strokeStyle = '#f0cf5a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -2, 22 + (1 - p.levelGlow) * 30, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (p.graftTag) {
    ctx.fillStyle = TAG_COLOR[p.graftTag];
    ctx.beginPath(); ctx.arc(22, -20, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '600 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(p.graftTag[0], 22, -20);
  }
  ctx.restore();

  ctx.fillStyle = '#b88b2c';
  ctx.font = '600 10px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('Lv.' + lv, cx(p.c) - 30, cy(p.r) + 30);
  if ((p.age || 3) < 3) {
    ctx.fillStyle = '#54746d'; ctx.textAlign = 'center';
    ctx.fillText('生长 ' + Math.ceil(3 - p.age) + 's', cx(p.c), cy(p.r) - 33);
  }
  if (p.hp < p.maxHp || p.shield > 0) {
    const bw = 46, bx = cx(p.c) - bw / 2, by = cy(p.r) - 34;
    ctx.fillStyle = '#dce6e2'; ctx.fillRect(bx, by, bw, 4);
    ctx.fillStyle = '#3fa37d'; ctx.fillRect(bx, by, bw * clamp(p.hp / p.maxHp, 0, 1), 4);
    if (p.maxShield > 0) {
      ctx.fillStyle = '#d6a259';
      ctx.fillRect(bx, by - 4, bw * clamp(p.shield / p.maxShield, 0, 1), 3);
    }
  }
}

function drawEnemyBody(type, fill, e, bite) {
  const step = e.step || 0;
  const arm = Math.sin(step) * 6;
  const leg = Math.sin(step) * 6;
  ctx.strokeStyle = '#4d5d58'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(-9 + leg, 24); ctx.moveTo(6, 12); ctx.lineTo(9 - leg, 24); ctx.stroke();

  const eyes = (ox, oy, angry, glow) => {
    ctx.fillStyle = glow || '#203a34';
    ctx.beginPath(); ctx.arc(ox - 5, oy, 2.8, 0, Math.PI * 2); ctx.arc(ox + 5, oy, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ox - 5.6, oy - 0.9, 1, 0, Math.PI * 2); ctx.arc(ox + 4.4, oy - 0.9, 1, 0, Math.PI * 2); ctx.fill();
    if (angry) {
      ctx.strokeStyle = '#203a34'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(ox - 10, oy - 6); ctx.lineTo(ox - 2, oy - 4);
      ctx.moveTo(ox + 10, oy - 6); ctx.lineTo(ox + 2, oy - 4); ctx.stroke();
    }
  };
  const mouth = (ox, oy) => {
    if (bite > 0.1) {
      ctx.fillStyle = '#402324';
      ctx.beginPath(); ctx.ellipse(ox, oy, 5, 3 + bite * 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(ox - 3, oy - 2); ctx.lineTo(ox - 1, oy + 1); ctx.lineTo(ox + 1, oy - 2);
      ctx.moveTo(ox + 1, oy - 2); ctx.lineTo(ox + 3, oy + 1); ctx.lineTo(ox + 5, oy - 2); ctx.fill();
    } else {
      ctx.strokeStyle = '#3a2e2a'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(ox - 5, oy); ctx.quadraticCurveTo(ox, oy + 3, ox + 5, oy); ctx.stroke();
    }
  };

  if (type === 'salt') {
    ctx.strokeStyle = '#8a7d6b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-20 - arm, 5 + arm * 0.4);
    ctx.moveTo(12, 0); ctx.lineTo(19 + arm, 3 - arm * 0.4); ctx.stroke();
    ctx.fillStyle = fill || '#c8b49a';
    ctx.beginPath(); ctx.ellipse(0, -1, 14, 17, -0.06, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,60,55,0.45)'; ctx.stroke();
    ctx.fillStyle = '#e6d9c3';
    ctx.beginPath(); ctx.moveTo(-6, -17); ctx.lineTo(-2, -24); ctx.lineTo(3, -17); ctx.closePath(); ctx.fill();
    eyes(0, -6, false); mouth(0, 3);
  } else if (type === 'shell') {
    ctx.strokeStyle = '#4d5d58'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-12, 10); ctx.lineTo(-20 + leg, 22); ctx.moveTo(12, 10); ctx.lineTo(20 - leg, 22); ctx.stroke();
    ctx.fillStyle = fill || '#7d96a8';
    ctx.beginPath(); ctx.ellipse(2, 0, 18, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fill || '#4c687a';
    ctx.beginPath(); ctx.ellipse(-17, -4 + arm * 0.3, 9, 11, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-20, -10); ctx.lineTo(-27, -15 + arm * 0.4); ctx.lineTo(-23, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d5e3ea'; ctx.beginPath(); ctx.arc(-17, -7, 3, 0, Math.PI * 2); ctx.fill();
    eyes(5, -6, true); mouth(6, 4);
  } else if (type === 'eel') {
    ctx.strokeStyle = fill || '#69a9b0'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    const wag = Math.sin(step * 1.3) * 7;
    ctx.beginPath(); ctx.moveTo(18, -2); ctx.quadraticCurveTo(30, -2 + wag, 38, 2 + wag); ctx.stroke();
    ctx.fillStyle = fill || '#69a9b0';
    ctx.beginPath(); ctx.ellipse(-2, -2, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,70,70,0.4)'; ctx.stroke();
    ctx.fillStyle = '#a8dbe0';
    ctx.beginPath(); ctx.moveTo(-4, -11); ctx.lineTo(4, -19 + wag * 0.3); ctx.lineTo(7, -9); ctx.closePath(); ctx.fill();
    eyes(-12, -5, true); mouth(-16, 2);
  } else if (type === 'root') {
    ctx.strokeStyle = '#6b5048'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(-22 + arm, 12 + arm * 0.3);
    ctx.moveTo(12, 4); ctx.lineTo(22 - arm, 12 - arm * 0.3); ctx.stroke();
    ctx.fillStyle = fill || '#8b6c62';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5, rr = i % 2 ? 12 : 20;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr - 2);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr - 2);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,30,28,0.45)'; ctx.stroke();
    eyes(0, -6, true, '#f4d98d'); mouth(0, 5);
  } else {
    const phase = e.phase || 0;
    ctx.strokeStyle = '#335261'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    const slam = e.bite > 0 ? 10 : arm;
    ctx.beginPath(); ctx.moveTo(-26, -8); ctx.lineTo(-40, 12 + slam);
    ctx.moveTo(26, -8); ctx.lineTo(40, 12 - slam); ctx.stroke();
    ctx.fillStyle = fill || '#4c6f80';
    ctx.beginPath(); ctx.roundRect(-30, -32, 60, 56, 12); ctx.fill();
    ctx.strokeStyle = '#2a4552'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#6f9aab';
    ctx.beginPath(); ctx.arc(0, -28, 14, Math.PI, 0); ctx.fill();
    if (phase >= 1) {
      ctx.strokeStyle = '#e37761'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-16, -20); ctx.lineTo(-8, -8); ctx.lineTo(-14, 2);
      ctx.moveTo(14, -18); ctx.lineTo(9, -6); ctx.stroke();
    }
    eyes(0, -12, true, phase >= 2 ? '#ff8a5b' : '#f3d489');
    mouth(0, 4);
    if (e.shieldUp) {
      ctx.strokeStyle = '#5fd0dc'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -3, 43, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#1e6a8a'; ctx.font = '600 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('需两种嫁接特性破盾', 0, -52);
    }
  }
}

function drawEnemy(e) {
  const bounce = e.freeze > 0 ? 0 : Math.abs(Math.sin(e.step)) * 3;
  const y = e.y - bounce;
  const fill = e.flash > 0 ? '#ffffff' : e.freeze > 0 ? '#b8ecf5' : e.slow > 0 ? '#9fd2db' : null;
  const stagger = (e.stagger || 0) > 0 ? 4 : 0;
  ctx.save();
  ctx.translate(e.x + stagger, y);
  ctx.fillStyle = 'rgba(25, 55, 45, 0.12)';
  ctx.beginPath(); ctx.ellipse(0, 25, e.boss ? 36 : 18, 5, 0, 0, Math.PI * 2); ctx.fill();
  if (e.affix === 'swift') {
    ctx.strokeStyle = 'rgba(227, 162, 75, 0.7)'; ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const ox = 24 + k * 8;
      ctx.beginPath(); ctx.moveTo(ox, -8 + k * 6); ctx.lineTo(ox + 10, -8 + k * 6); ctx.stroke();
    }
  }
  if (e.affix === 'regen') {
    ctx.strokeStyle = 'rgba(92, 184, 122, 0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 22 + Math.sin(S.time * 4) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  drawEnemyBody(e.type, fill, e, e.bite || 0);
  ctx.restore();

  if (e.affix) {
    const a = AFFIXES.find(x => x.id === e.affix);
    if (a) {
      ctx.fillStyle = a.color;
      ctx.beginPath(); ctx.moveTo(e.x - 8, y - (e.boss ? 55 : 32)); ctx.lineTo(e.x, y - (e.boss ? 64 : 41));
      ctx.lineTo(e.x + 8, y - (e.boss ? 55 : 32)); ctx.lineTo(e.x, y - (e.boss ? 46 : 23)); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '600 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(a.name[0], e.x, y - (e.boss ? 55 : 32));
    }
  }
  const bw = e.boss ? 68 : 36, bx = e.x - bw / 2, by = y - (e.boss ? 42 : 26);
  ctx.fillStyle = '#dce6e2'; ctx.fillRect(bx, by, bw, 4);
  ctx.fillStyle = e.boss ? '#d9922c' : '#d96452';
  ctx.fillRect(bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), 4);
  ctx.fillStyle = '#54746d'; ctx.font = '10px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('Lv.' + (e.lv || 1), bx, by - 3);
}

function drawCorpses() {
  for (const c of S.corpses) {
    ctx.save();
    ctx.globalAlpha = clamp(c.life / 1.2, 0, 1) * 0.7;
    ctx.translate(c.x, c.y + c.angle * 12);
    ctx.rotate(-c.angle);
    drawEnemyBody(c.type, '#9fb2ac', { step:0, phase:0, shieldUp:false }, 0);
    ctx.restore();
  }
}

function drawDrops() {
  for (const d of S.drops) {
    const color = d.type === 'coin' ? '#e3ad45' : d.type === 'dew' ? '#4cc39a' : '#8e73d6';
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.globalAlpha = d.age > 2.3 ? (2.8 - d.age) / 0.5 : 1;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 0, 7 + Math.sin(S.time * 8 + d.x) * 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '600 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(d.type === 'coin' ? '金' : d.type === 'dew' ? '露' : '星', 0, 0);
    ctx.restore();
  }
}

function drawBullets() {
  for (const b of S.bullets) {
    ctx.strokeStyle = b.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(b.x - 14, b.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.slow > 0 ? 5.5 : 4.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawEffects() {
  for (const q of S.particles) {
    ctx.globalAlpha = clamp(q.life * 1.5, 0, 1);
    ctx.fillStyle = q.color;
    ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = '600 11px sans-serif';
  for (const f of S.floats) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawOverlays() {
  if (S.hover && S.mode === 'plant' && S.selected && S.phase !== 'start') {
    const { r, c } = S.hover;
    if (!plantAt(r, c) && !isBlocked(r, c)) {
      ctx.globalAlpha = 0.45;
      const ghost = { type:S.selected, r, c, lv:1, age:5, graftTag:null, recoil:0, flash:0, shield:0, maxShield:0, saltWard:false, blink:1, charge:0, squash:0, levelGlow:0 };
      drawPlant(ghost);
      ctx.globalAlpha = 1;
    }
  }
  if (S.graftMain && S.mode === 'graft') {
    const m = S.graftMain;
    ctx.strokeStyle = '#1f9c8f'; ctx.lineWidth = 2;
    ctx.strokeRect(BX + m.c * CW + 3, BY + m.r * CH + 3, CW - 6, CH - 6);
    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const r = m.r + dr, c = m.c + dc;
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) continue;
      const d = plantAt(r, c);
      if (d && !isGraft(d) && d.age >= 3) {
        ctx.strokeStyle = '#d9922c'; ctx.lineWidth = 2;
        ctx.strokeRect(BX + c * CW + 3, BY + r * CH + 3, CW - 6, CH - 6);
      }
    }
  }
  if (S.mode === 'graft' && !S.graftMain) {
    ctx.fillStyle = 'rgba(31, 156, 143, 0.9)';
    ctx.font = '600 13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('嫁接模式：先点主体植物，再点相邻植物', BX + COLS * CW / 2, BY - 18);
  }
  if (S.mode === 'shovel') {
    ctx.fillStyle = 'rgba(217, 100, 82, 0.9)';
    ctx.font = '600 13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('铲除模式：点击要移除的植物', BX + COLS * CW / 2, BY - 18);
  }
}

function drawTutorial() {
  if (S.tut >= 6 || S.phase === 'start') return;
  const x = BX, y = 16, w = COLS * CW, h = 46;
  ctx.fillStyle = '#1b6e64';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(TUT_TEXT[S.tut], x + 16, y + 29);
  ctx.fillStyle = '#bfe3dc';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('点此横幅跳过引导', x + w - 14, y + 29);
  if (S.tut === 1) {
    ctx.strokeStyle = '#e0a83c'; ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(BX + 2, BY + 2, COLS * CW - 4, ROWS * CH - 4);
    ctx.setLineDash([]);
  }
}

function render() {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (S.shake > 0) ctx.translate(rand(-S.shake, S.shake), rand(-S.shake, S.shake) * 0.6);
  drawBackground();
  drawCorpses();
  for (const p of S.plants) drawPlant(p);
  for (const e of S.enemies) drawEnemy(e);
  drawBullets();
  drawDrops();
  drawEffects();
  drawOverlays();
  drawTutorial();
  ctx.restore();
}

function renderUI() {
  $('s-dew').textContent = Math.floor(S.dew);
  $('s-graft').textContent = S.grafts + '/' + S.graftCap;
  $('s-hp').textContent = S.hp + '/3';
  $('s-wave').textContent = S.wave + '/10';
  $('s-coin').textContent = S.meta.coins;
  $('s-shard').textContent = S.shards;
  $('s-dia').textContent = S.meta.diamonds;
  $('combo-count').textContent = '图鉴 ' + S.meta.discovered.length + '/36 · 威胁 Lv.' + Math.max(1, S.wave);
  const total = S.spawnQueue.length + S.enemies.length;
  const done = WAVES[Math.max(0, S.wave - 1)].list.length;
  $('wave-progress').style.width = (S.phase === 'playing' ? clamp((done - total) / done * 100, 0, 100) : 0) + '%';
  const phaseNames = { start:'准备开始', prep:'准备布阵', playing:'战斗中', intermission:'休整期', victory:'胜利', defeat:'失败' };
  $('phase-text').textContent = phaseNames[S.phase] + (S.paused ? ' · 已暂停' : '');
  $('btn-pause').textContent = S.paused ? '继续' : '暂停';
  const list = $('plant-list');
  const sig = [S.selected, S.mode, S.allPlants, S.meta.coins, S.tut, S.meta.unlocked.join(',')].join('|');
  if (sig !== renderUI.lastSig) {
    renderUI.lastSig = sig;
    list.innerHTML = PKEYS.map((k, i) => {
      const d = PLANTS[k];
      const unlocked = S.allPlants || S.meta.unlocked.includes(k);
      const focus = (S.tut === 0 && k === 'dew') || (S.tut === 2 && k === 'bean');
      return '<button class="pcard ' + (S.selected === k && S.mode === 'plant' ? 'selected ' : '') + (focus ? 'tut-focus ' : '') + (!unlocked ? 'locked' : '') + '" data-p="' + k + '">' +
        '<div class="top"><span class="nm">' + (i+1) + '. ' + d.name + '</span><span class="cost">' + (unlocked ? d.cost + ' 露水' : d.unlock + ' 金币') + '</span></div>' +
        '<div class="desc">' + d.desc + '</div><span class="tag">' + d.tag + (unlocked ? '' : ' · 点击解锁') + '</span></button>';
    }).join('');
    list.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
      const k = b.dataset.p, d = PLANTS[k];
      if (!S.allPlants && !S.meta.unlocked.includes(k)) {
        if (S.meta.coins >= d.unlock) {
        S.meta.coins -= d.unlock; S.meta.unlocked.push(k); saveMeta();
        Sound.play('coin');
        log('解锁植物：' + d.name);
          S.selected = k; setMode('plant');
        } else { info('解锁 ' + d.name + ' 需要 ' + d.unlock + ' 金币，当前 ' + S.meta.coins + '。'); }
      } else {
        S.selected = k; setMode('plant');
        info('已选中 <strong>' + d.name + '</strong>（' + d.tag + '）。现在点左边草坪的空格就能种下。');
        if (S.tut === 0 && k === 'dew') S.tut = 1;
        else if (S.tut === 2 && k === 'bean') S.tut = 3;
      }
      renderUI();
    });
  }
  list.querySelectorAll('[data-p]').forEach(b => {
    const d = PLANTS[b.dataset.p];
    const unlocked = S.allPlants || S.meta.unlocked.includes(b.dataset.p);
    b.classList.toggle('poor', unlocked && S.dew < d.cost);
  });

  const previewNo = S.phase === 'prep' ? 1 : (S.phase === 'intermission' ? S.wave + 1 : S.wave);
  const w = WAVES[clamp(previewNo, 1, 10) - 1];
  if (S.phase === 'playing') {
    $('wave-preview').innerHTML = '<strong>第 ' + S.wave + ' 波 · ' + w.label + '</strong><br>剩余 ' + (S.spawnQueue.length + S.enemies.length) + ' 只潮蚀者';
  } else {
    const counts = {};
    w.list.forEach(t => counts[t] = (counts[t] || 0) + 1);
    const desc = Object.keys(counts).map(t => ENEMIES[t].name + '×' + counts[t]).join('、');
    $('wave-preview').innerHTML = '<strong>第 ' + previewNo + ' 波 · ' + w.label + '</strong><br>' + desc;
  }
  $('treasure-list').textContent = S.treasures.length ? '宝物：' + S.treasures.map(t => t.name).join(' · ') : '';
  const canShop = S.phase === 'prep' || S.phase === 'intermission';
  $('buy-level').disabled = !canShop || S.shards < 2 || S.meta.coins < 40;
  $('buy-hp').disabled = !canShop || S.meta.coins < 60 || S.hp >= S.maxHp;
  $('buy-graft').disabled = !canShop || S.meta.coins < 30;
  $('buy-shard').disabled = !canShop || S.meta.coins < 50;
}

function renderTech() {
  $('tech-grid').innerHTML = TECHS.map(t => {
    const lv = techLv(t.id), cost = t.base + t.step * lv;
    const maxed = lv >= t.max;
    return '<div class="choice"><div class="cn">' + t.name + ' <span class="hint">Lv.' + lv + '/' + t.max + '</span></div>' +
      '<div class="cd">' + t.desc + '</div>' +
      '<div class="actions" style="margin-top:8px"><button data-tech="' + t.id + '" ' + (maxed || S.meta.coins < cost ? 'disabled' : '') + '>' +
      (maxed ? '已满级' : '升级 · ' + cost + ' 金币') + '</button></div></div>';
  }).join('');
  $('tech-grid').querySelectorAll('[data-tech]').forEach(b => b.onclick = () => {
    const t = TECHS.find(x => x.id === b.dataset.tech);
    const lv = techLv(t.id), cost = t.base + t.step * lv;
    if (lv >= t.max || S.meta.coins < cost) return;
    S.meta.coins -= cost;
    S.meta.techs[t.id] = lv + 1;
    saveMeta();
    Sound.play('coin');
    log('月辉科技：' + t.name + ' Lv.' + (lv + 1));
    renderTech(); renderUI();
  });
}

const RESONANCE_DESC = {
  '连射':'穿透 2 个目标', '冰缓':'命中冻结 0.8 秒', '护壁':'护壁缓慢自愈',
  '产出':'产露水并额外发射', '溅射':'溅射范围扩至 2 格', '增幅':'同行攻速 +35% 且自身开火',
  '爆裂':'5 格大爆炸 160 伤', '牵引':'拉回 2 格并附加 20 伤'
};

function renderCodex() {
  const items = [];
  for (let i = 0; i < PKEYS.length; i++) {
    for (let j = i; j < PKEYS.length; j++) {
      const a = PKEYS[i], b = PKEYS[j], ta = PLANTS[a].tag, tb = PLANTS[b].tag;
      const key = [ta, tb].sort().join('+');
      const found = S.meta.discovered.includes(key);
      const title = found ? (ta === tb ? ta + ' × 共鸣' : PLANTS[a].name + ' + ' + tb) : '???';
      const desc = found ? (ta === tb ? RESONANCE_DESC[ta] : '主体 ' + PLANTS[a].name + ' + 附加「' + tb + '」特性') : '未发现 · 试试嫁接相邻两株';
      items.push('<div class="choice ' + (found ? '' : 'unknown') + '"><div class="cn">' +
        (found ? '<span style="color:' + TAG_COLOR[tb] + '">● </span>' : '') + title +
        '</div><div class="cd">' + desc + '</div></div>');
    }
  }
  $('codex-grid').innerHTML = items.join('');
  $('codex-count').textContent = '已发现 ' + S.meta.discovered.length + ' / 36';
}

function setMode(m) {
  S.mode = m;
  if (m !== 'graft') S.graftMain = null;
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b.dataset.mode === m));
  if (m === 'graft') info('嫁接模式：点击主体植物 → 点击上下左右相邻的另一株（各需种下 ≥3 秒，消耗 1 接穗）。');
  if (m === 'shovel') info('铲除模式：休整期免费 1 次；战斗中普通植物 10 露水、嫁接体 25 露水。');
  if (m === 'inspect') info('查看模式：点击任意植物查看其特性与共鸣效果。');
}

function cellFromEvent(ev) {
  const rect = cvs.getBoundingClientRect();
  const x = (ev.clientX - rect.left) * (W / rect.width);
  const y = (ev.clientY - rect.top) * (H / rect.height);
  const c = Math.floor((x - BX) / CW), r = Math.floor((y - BY) / CH);
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
  return { r, c };
}

cvs.addEventListener('mousemove', ev => { S.hover = cellFromEvent(ev); });
cvs.addEventListener('mouseleave', () => { S.hover = null; });
cvs.addEventListener('click', ev => {
  if (S.paused || S.phase === 'start' || S.phase === 'victory' || S.phase === 'defeat') return;
  const rect = cvs.getBoundingClientRect();
  const px = (ev.clientX - rect.left) * (W / rect.width);
  const py = (ev.clientY - rect.top) * (H / rect.height);
  const drop = S.drops.find(d => Math.hypot(d.x - px, d.y - py) < 26);
  if (drop) { collectDrop(drop); return; }
  if (py < BY && S.tut < 6) {
    S.tut = 6;
    info('已跳过新手引导。选右侧植物卡片 → 点草坪空格种植；按 G 嫁接。');
    renderUI();
    return;
  }
  const cell = cellFromEvent(ev);
  if (!cell) return;
  const p = plantAt(cell.r, cell.c);
  if (S.mode === 'plant') {
    if (p) { inspectPlant(p); return; }
    if (!S.selected) { info('先在右侧选择一株植物。'); return; }
    addPlant(S.selected, cell.r, cell.c);
  } else if (S.mode === 'graft') {
    if (!p) { info('请点击一株已种植的植物。'); return; }
    if (!S.graftMain) {
      if (isGraft(p)) { info('嫁接体不能再次作为材料。'); return; }
      if (p.age < 3) { info('这株植物还需 ' + Math.ceil(3 - p.age) + ' 秒才能嫁接。'); return; }
      S.graftMain = p;
      info('已选主体：<strong>' + PLANTS[p.type].name + '</strong>。现在点击相邻的一株作为接穗（提供特性）。');
    } else {
      if (S.graftMain === p) { S.graftMain = null; info('已取消主体选择。'); return; }
      doGraft(S.graftMain, p);
    }
  } else if (S.mode === 'shovel') {
    if (!p) return;
    let refund = 0;
    if (S.phase === 'intermission') {
      if (S.freeRemoveUsed) { info('休整期免费铲除已用，战斗中铲除需花费露水。'); return; }
      S.freeRemoveUsed = true; refund = 0;
    } else if (S.backflow && !S.backflowUsed) {
      S.backflowUsed = true; refund = PLANTS[p.type].cost + (isGraft(p) ? 25 : 0);
    } else {
      const cost = isGraft(p) ? 25 : 10;
      if (S.dew < cost) { info('铲除需要 ' + cost + ' 露水。'); return; }
      S.dew -= cost;
    }
    removePlant(p, refund);
    Sound.play('shovel');
    log('铲除 ' + PLANTS[p.type].name + (refund ? '，返还 ' + refund + ' 露水' : ''));
    info('已铲除植物。');
    renderUI();
  } else if (S.mode === 'inspect') {
    if (p) inspectPlant(p); else info('点击一株植物查看信息。');
  }
});

function inspectPlant(p) {
  const def = PLANTS[p.type];
  const t = traitsOf(p);
  const res = resonanceOf(p);
  let html = '<strong>' + def.name + (isGraft(p) ? ' · 嫁接体' : '') + ' Lv.' + (p.lv || 1) + '</strong>　HP ' + Math.ceil(p.hp) + '/' + p.maxHp +
    '　经验 ' + Math.floor(p.xp || 0) + '/' + (24 + ((p.lv || 1) - 1) * 20);
  if (p.shield > 0) html += '　护壁 ' + Math.ceil(p.shield);
  html += '<br>特性：' + t.map(x => '<span class="badge">' + x + '</span>').join('');
  if (res) html += '<br><strong>共鸣升级：' + res + '</strong>（行为变化，非数值翻倍）';
  else if (isGraft(p)) html += '<br>接穗特性附加于主体；同种嫁接可触发共鸣。';
  if (p.saltWard) html += '<br>盐晶护符：免疫一次伤害。';
  info(html);
}

function renderThemes() {
  $('theme-grid').innerHTML = THEMES.map(t => {
    const owned = t.cost === 0 || S.meta.theme === t.id || S.meta.diamonds >= t.cost;
    const active = S.meta.theme === t.id;
    return '<button class="themebtn ' + (active ? 'active' : '') + '" data-th="' + t.id + '">' +
      '<div style="font-weight:600">' + t.name + '</div>' +
      '<div class="hint">' + (active ? '使用中' : t.cost === 0 ? '默认' : owned ? '点击切换 · ' + t.cost + ' 钻石' : '需 ' + t.cost + ' 钻石') + '</div></button>';
  }).join('');
  $('theme-grid').querySelectorAll('[data-th]').forEach(b => b.onclick = () => {
    const t = THEMES.find(x => x.id === b.dataset.th);
    if (t.cost > 0 && S.meta.theme !== t.id && !S.meta.ownedThemes?.includes(t.id)) {
      if (S.meta.diamonds < t.cost) { info('钻石不足，需要 ' + t.cost + '。'); return; }
      S.meta.diamonds -= t.cost;
      S.meta.ownedThemes = (S.meta.ownedThemes || []).concat(t.id);
    }
    S.meta.theme = t.id; saveMeta(); renderThemes(); renderUI();
  });
}

$('btn-sound').onclick = () => {
  S.meta.sound = !S.meta.sound;
  saveMeta();
  $('btn-sound').textContent = '音效：' + (S.meta.sound ? '开' : '关');
  Sound.play('ui');
};
$('btn-sound').textContent = '音效：' + (S.meta.sound ? '开' : '关');
$('vol').value = Math.round(S.meta.volume * 100);
$('vol').oninput = ev => {
  S.meta.volume = +ev.target.value / 100;
  saveMeta();
};
$('vol').onchange = () => Sound.play('ui');
document.addEventListener('pointerdown', () => { Sound.unlocked = true; Sound.init(); }, { once:true });
document.addEventListener('keydown', () => { Sound.unlocked = true; Sound.init(); }, { once:true });
document.addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (b && b.id !== 'btn-sound') Sound.play('ui');
});

document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
$('btn-pause').onclick = () => { if (S.phase === 'playing' || S.phase === 'intermission') { S.paused = !S.paused; renderUI(); } };
$('btn-restart').onclick = () => { newRun(); };
  $('btn-wave').onclick = () => { if (S.phase === 'intermission' || S.phase === 'prep') startWave(S.wave + 1); };
$('btn-skip').onclick = () => { if (S.phase === 'intermission' || S.phase === 'prep') startWave(S.wave + 1); };
$('btn-start').onclick = () => { $('ov-start').hidden = true; newRun(); };
$('btn-start-all').onclick = () => { S.allPlants = true; $('chk-allplants').checked = true; $('ov-start').hidden = true; newRun(); };
$('chk-allplants').onchange = ev => { S.allPlants = ev.target.checked; renderUI(); };
$('btn-again').onclick = () => { newRun(); };
$('btn-help').onclick = () => { $('ov-help').hidden = false; };
$('btn-help-close').onclick = () => { $('ov-help').hidden = true; };
$('btn-themes').onclick = () => { renderThemes(); $('ov-themes').hidden = false; };
$('btn-themes-close').onclick = () => { $('ov-themes').hidden = true; };
$('btn-codex').onclick = () => { renderCodex(); $('ov-codex').hidden = false; };
$('btn-codex-close').onclick = () => { $('ov-codex').hidden = true; };
$('btn-tech').onclick = () => { renderTech(); $('ov-tech').hidden = false; };
$('btn-tech-close').onclick = () => { $('ov-tech').hidden = true; };

$('buy-level').onclick = () => {
  if (S.phase !== 'prep' && S.phase !== 'intermission') return;
  if (S.shards < 2 || S.meta.coins < 40) return;
  S.shards -= 2; S.meta.coins -= 40; saveMeta();
  S.plants.forEach(p => { if (p.lv < 5) gainPlantXp(p, 999); else p.hp = p.maxHp; });
  Sound.play('levelup');
  info('全场植物提升 1 级并恢复生命。');
  renderUI();
};
$('buy-hp').onclick = () => {
  if (S.phase !== 'prep' && S.phase !== 'intermission') return;
  if (S.meta.coins < 60 || S.hp >= S.maxHp) return;
  S.meta.coins -= 60; S.hp++; saveMeta();
  Sound.play('coin');
  info('月心花恢复 1 点生命。'); renderUI();
};
$('buy-graft').onclick = () => {
  if (S.phase !== 'prep' && S.phase !== 'intermission') return;
  if (S.meta.coins < 30) return;
  S.meta.coins -= 30; S.bonusGrafts++; saveMeta();
  Sound.play('coin');
  info('下一波接穗 +1。'); renderUI();
};
$('buy-shard').onclick = () => {
  if (S.phase !== 'prep' && S.phase !== 'intermission') return;
  if (S.meta.coins < 50) return;
  S.meta.coins -= 50; S.shards++; saveMeta();
  Sound.play('pickup'); renderUI();
};
$('btn-treasure-skip').onclick = () => pickTreasure(null);

window.addEventListener('keydown', ev => {
  if (ev.target.tagName === 'INPUT') return;
  const k = ev.key.toLowerCase();
  if (k >= '1' && k <= '8') { S.selected = PKEYS[+k - 1]; setMode('plant'); renderUI(); }
  else if (k === 'g') setMode('graft');
  else if (k === 'x') setMode('shovel');
  else if (k === ' ') { ev.preventDefault(); $('btn-pause').click(); }
});

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}
if (new URLSearchParams(location.search).get('autostart') === '1') {
  $('ov-start').hidden = true;
  newRun();
}

if (new URLSearchParams(location.search).get('demo') === '1') {
  S.allPlants = true;
  $('chk-allplants').checked = true;
  $('ov-start').hidden = true;
  newRun();
  S.tut = 6;
  S.dew = 1000;
  addPlant('dew', 0, 0);
  addPlant('bean', 1, 1);
  addPlant('frost', 1, 2);
  addPlant('stone', 2, 3);
  addPlant('thorn', 3, 2);
  addPlant('vine', 3, 3);
  S.plants.forEach(p => { p.age = 5; });
  const bean = S.plants.find(p => p.type === 'bean');
  const frost = S.plants.find(p => p.type === 'frost');
  doGraft(bean, frost);
  startWave(1);
  const steps = +new URLSearchParams(location.search).get('step') || 0;
  for (let i = 0; i < Math.min(8000, steps); i++) {
    if (!$('ov-treasure').hidden) pickTreasure(S.treasureChoices[0]);
    if (S.phase === 'intermission' && S.interTimer < 11.5) startWave(S.wave + 1);
    if (S.phase === 'victory' || S.phase === 'defeat') break;
    update(0.05);
  }
}

window.__TIDE = { S, update, addPlant, doGraft, removePlant, startWave, pickTreasure, setMode, PLANTS, WAVES, newRun };

renderUI();
requestAnimationFrame(loop);
})();
