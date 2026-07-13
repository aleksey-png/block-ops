import * as THREE from 'three';
import { BLOCK_TYPES } from '../engine/world.js';

export class EternalMode {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.selectedBlock = 0;
    this.dayTime = 0.5;
    this.daySpeed = 0.005;
    this.chunks = new Map();
    this.chunkSize = 10;
    this.renderDist = 3;
    this.stats = { blocksPlaced: 0, blocksBroken: 0, distance: 0 };
    this.achievements = {
      builder_100: { name: 'Строитель', desc: 'Поставь 100 блоков', unlocked: false },
      demolisher_100: { name: 'Разрушитель', desc: 'Сломай 100 блоков', unlocked: false },
      explorer: { name: 'Исследователь', desc: 'Пройди 500м', unlocked: false }
    };
    this.enemies = [];
    this.spawnTimer = 0;
  }

  start() {
    this.active = true;
    this.game.world.clear();
    this.game.enemyManager.clearEnemies();
    this.game.itemManager.clear();

    this.game.player.position.set(0, 20, 0);
    this.game.player.health = this.game.player.maxHealth;
    this.game.player.isDead = false;

    this._generateTerrain();
    this.game.renderer.setFogColor(0x88aacc);

    const placeBtn = document.getElementById('placeBtn');
    const breakBtn = document.getElementById('breakBtn');
    if (placeBtn) placeBtn.style.display = 'flex';
    if (breakBtn) breakBtn.style.display = 'flex';
  }

  stop() {
    this.active = false;
    const placeBtn = document.getElementById('placeBtn');
    const breakBtn = document.getElementById('breakBtn');
    if (placeBtn) placeBtn.style.display = 'none';
    if (breakBtn) breakBtn.style.display = 'none';
  }

  _generateTerrain() {
    const wh = 3.5;
    this.game.world.floorY = [];
    for (let f = 0; f < 7; f++) {
      this.game.world.floorY.push(f * wh - wh);
    }
    this.game.world.generateBuilding();
  }

  nextBlock() {
    this.selectedBlock = (this.selectedBlock + 1) % this.game.world.getBlockTypeCount();
    const name = BLOCK_TYPES[this.game.world.getBlockType(this.selectedBlock)]?.name || '?';
    this.game.showNotification(`Блок: ${name}`);
  }

  prevBlock() {
    this.selectedBlock = (this.selectedBlock - 1 + this.game.world.getBlockTypeCount()) % this.game.world.getBlockTypeCount();
    const name = BLOCK_TYPES[this.game.world.getBlockType(this.selectedBlock)]?.name || '?';
    this.game.showNotification(`Блок: ${name}`);
  }

  placeBlock() {
    const dir = this.game.player.getAimDirection();
    const pos = this.game.player.position.clone();
    const placePos = pos.clone().add(dir.clone().multiplyScalar(2));
    placePos.x = Math.floor(placePos.x) + 0.5;
    placePos.z = Math.floor(placePos.z) + 0.5;

    const blockType = this.game.world.getBlockType(this.selectedBlock);
    const mesh = this.game.world.placeBlock(placePos, blockType);
    if (mesh) {
      this.stats.blocksPlaced++;
      this._checkAchievements();
    }
  }

  breakBlock() {
    const dir = this.game.player.getAimDirection();
    const pos = this.game.player.position.clone();
    const breakPos = pos.clone().add(dir.clone().multiplyScalar(3));

    if (this.game.world.breakBlock(breakPos)) {
      this.stats.blocksBroken++;
      this._checkAchievements();
    }
  }

  _checkAchievements() {
    if (this.stats.blocksPlaced >= 100 && !this.achievements.builder_100.unlocked) {
      this.achievements.builder_100.unlocked = true;
      this.game.showNotification('Достижение: Строитель!');
    }
    if (this.stats.blocksBroken >= 100 && !this.achievements.demolisher_100.unlocked) {
      this.achievements.demolisher_100.unlocked = true;
      this.game.showNotification('Достижение: Разрушитель!');
    }
    if (this.stats.distance >= 500 && !this.achievements.explorer.unlocked) {
      this.achievements.explorer.unlocked = true;
      this.game.showNotification('Достижение: Исследователь!');
    }
  }

  update(dt) {
    if (!this.active) return;

    this.dayTime += this.daySpeed * dt;
    if (this.dayTime > 1) this.dayTime -= 1;

    const nightFactor = Math.max(0, Math.sin(this.dayTime * Math.PI * 2) * -1);
    const skyColor = new THREE.Color().setHSL(0.58, 0.3, 0.2 + (1 - nightFactor) * 0.5);
    this.game.renderer.setFogColor(skyColor);
    this.game.renderer.scene.fog.density = 0.04 + nightFactor * 0.04;

    this.stats.distance += this.game.player.speed * dt * 0.1;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 15 + Math.random() * 15;
      this._spawnEnemy();
    }

    this._checkAchievements();
  }

  _spawnEnemy() {
    if (this.game.enemyManager.enemies.length >= 15) return;
    const types = ['zombie', 'zombie_fast', 'zombie_heavy', 'soldier'];
    const type = types[Math.floor(Math.random() * types.length)];
    const angle = Math.random() * Math.PI * 2;
    const dist = 15 + Math.random() * 15;
    const pos = this.game.player.position.clone().add(new THREE.Vector3(
      Math.cos(angle) * dist,
      0,
      Math.sin(angle) * dist
    ));
    this.game.enemyManager.spawnEnemy(type, pos);
  }

  getAchievements() {
    return Object.values(this.achievements);
  }

  serialize() {
    return {
      stats: { ...this.stats },
      selectedBlock: this.selectedBlock,
      achievements: Object.fromEntries(
        Object.entries(this.achievements).map(([k, v]) => [k, v.unlocked])
      )
    };
  }

  deserialize(data) {
    if (!data) return;
    if (data.stats) this.stats = { ...data.stats };
    if (data.selectedBlock !== undefined) this.selectedBlock = data.selectedBlock;
    if (data.achievements) {
      for (const [k, v] of Object.entries(data.achievements)) {
        if (this.achievements[k]) this.achievements[k].unlocked = v;
      }
    }
  }
}
