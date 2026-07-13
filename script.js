import * as THREE from 'three';
import { Renderer } from './engine/renderer.js';
import { Physics } from './engine/physics.js';
import { World } from './engine/world.js';
import { AudioEngine } from './engine/audio.js';
import { Player } from './game/player.js';
import { WeaponSystem } from './game/weapons.js';
import { EnemyManager } from './game/enemies.js';
import { ItemManager } from './game/items.js';
import { StoryMode } from './modes/story.js';
import { EternalMode } from './modes/eternal.js';
import { HUD } from './ui/hud.js';
import { Menu } from './ui/menu.js';

class Game {
  constructor() {
    this.running = false;
    this.paused = false;
    this.mode = null;
    this.sensitivity = 1.5;
    this.achievements = {};
    this.unlockedLevels = 1;
    this.saveKey = 'blockops_save';
    this.autoSaveTimer = 0;
    this.input = {
      forward: false, backward: false, left: false, right: false,
      sprinting: false, jump: false, crouch: false, fire: false,
      interact: false, flashlight: false, reload: false
    };
    this.touchState = {
      left: { active: false, dx: 0, dy: 0, id: null, startX: 0, startY: 0 },
      right: { active: false, dx: 0, dy: 0, id: null, startX: 0, startY: 0 }
    };
    this.footstepTimer = 0;
    this.storyMode = null;
    this.eternalMode = null;
  }

  async init() {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) { console.error('No canvas'); return; }

    const fill = document.getElementById('loadingFill');
    if (fill) fill.style.width = '20%';

    this.renderer = new Renderer(canvas);
    this.physics = new Physics();
    if (fill) fill.style.width = '40%';

    this.world = new World(this.renderer.scene, this.physics);
    this.audio = new AudioEngine();
    if (fill) fill.style.width = '60%';

    this.player = new Player();
    this.weaponSystem = new WeaponSystem();
    this.enemyManager = new EnemyManager(this.renderer.scene, this.physics);
    this.itemManager = new ItemManager(this.renderer.scene, this.physics);
    if (fill) fill.style.width = '80%';

    this.hud = new HUD();
    this.menu = new Menu(this);

    this.weaponSystem.initWeapons();
    this.renderer.addToScene(this.player.mesh);

    this.setupInput();
    this.loadGame();

    if (fill) fill.style.width = '100%';

    const hasSave = !!this._getSaveData();
    this.menu.showMainMenu(hasSave);

    setTimeout(() => {
      const ls = document.getElementById('loadingScreen');
      if (ls) ls.style.display = 'none';
    }, 500);

    this._lastTime = performance.now();
    this._loop();
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    const now = performance.now();
    const dt = Math.min((now - this._lastTime) / 1000, 0.05);
    this._lastTime = now;

    if (this.running && !this.paused) {
      this.update(dt);
    }

    this.renderer.update(dt);
    this.renderer.render();
  }

  update(dt) {
    const p = this.player;
    if (p.isDead) {
      this.hud.showDamageOverlay();
    }

    const lookX = (this.touchState.right.dx || 0) * this.sensitivity;
    const lookY = (this.touchState.right.dy || 0) * this.sensitivity;
    this.touchState.right.dx = 0;
    this.touchState.right.dy = 0;

    const playerInput = {
      forward: this.input.forward,
      backward: this.input.backward,
      left: this.input.left,
      right: this.input.right,
      sprinting: this.input.sprinting,
      jump: this.input.jump,
      crouch: this.input.crouch,
      lookX: lookX,
      lookY: lookY
    };

    p.update(dt, playerInput, this.physics, this.world.wallMeshes, this.world.floorY);

    this.renderer.camera.position.copy(p.getCameraPosition());
    this.renderer.camera.rotation.order = 'YXZ';
    this.renderer.camera.rotation.x = p.rotation.x;
    this.renderer.camera.rotation.y = p.rotation.y;

    if (this.renderer.shakeDuration > 0) {
      this.renderer.camera.position.add(this.renderer.shakeOffset);
    }

    if (this.input.fire && !p.isDead) {
      const dmgMult = p.getDamageMultiplier();
      const aimDir = p.getAimDirection();
      const result = this.weaponSystem.fire(p.position, aimDir, this.physics, this.renderer.scene, this.renderer, this.audio, dmgMult);
      if (result) {
        const arr = Array.isArray(result) ? result : (result.type ? [result] : result);
        if (arr && arr.length) this._processWeaponHits(arr);
      }
    }

    this.weaponSystem.update(dt, p.getReloadSpeedMultiplier());
    this.weaponSystem.updateProjectiles(dt, this.renderer.scene, this.physics, this.enemyManager, this.audio);

    const playerPos = new THREE.Vector3(p.position.x, p.position.y - 0.5, p.position.z);
    const obstacles = [...this.world.wallMeshes, ...this.world.furniture];

    const enemyResults = this.enemyManager.update(dt, playerPos, this.physics, obstacles, this.audio, p);
    for (const er of enemyResults) {
      if (!p.isDead) {
        p.takeDamage(er.damage, 'physical');
        this.hud.showDamageOverlay();
        this.audio?.playDamage();
        this.renderer.shakeCamera(0.1, 0.1);
      }
    }

    this.world.update(dt);

    this.itemManager.update(dt);
    this.itemManager.checkPickup(p.position, 1.5, p, this.weaponSystem, this.audio);

    if (this.mode === 'story' && this.storyMode) {
      this.storyMode.update(dt);
      this.hud.updateBossBar(this.storyMode.boss);
    }

    if (this.mode === 'eternal' && this.eternalMode) {
      this.eternalMode.update(dt);
    }

    this.footstepTimer -= dt;
    const isMoving = (this.input.forward || this.input.backward || this.input.left || this.input.right) && p.onGround;
    if (isMoving && this.footstepTimer <= 0) {
      this.footstepTimer = 0.35;
      this.audio?.playFootstep();
    }

    this.hud.update(this);
    this.hud.updateMinimap(p, this.enemyManager, this.world);

    this.autoSaveTimer += dt;
    if (this.autoSaveTimer > 30) {
      this.autoSaveTimer = 0;
      this.saveGame();
    }
  }

  _processWeaponHits(hits) {
    if (!hits) return;
    const arr = Array.isArray(hits) ? hits : [hits];
    for (const hit of arr) {
      if (!hit.object) continue;
      let hitEnemy = null;

      for (const enemy of this.enemyManager.enemies) {
        if (!enemy.alive) continue;
        if (enemy.mesh === hit.object || enemy.mesh.children?.includes(hit.object)) {
          hitEnemy = enemy;
          break;
        }
        let parent = hit.object.parent;
        while (parent) {
          if (parent === enemy.mesh) {
            hitEnemy = enemy;
            break;
          }
          parent = parent.parent;
        }
        if (hitEnemy) break;
      }

      if (!hitEnemy && this.storyMode?.boss?.alive) {
        const boss = this.storyMode.boss;
        if (boss.mesh === hit.object || hit.object.parent === boss.mesh) {
          if (hit.damage) {
            boss.takeDamage(hit.damage);
            this.audio?.playHit();
          }
          continue;
        }
        let parent = hit.object.parent;
        while (parent) {
          if (parent === boss.mesh) {
            if (hit.damage) {
              boss.takeDamage(hit.damage);
              this.audio?.playHit();
            }
            hitEnemy = null;
            break;
          }
          parent = parent.parent;
        }
        if (hitEnemy === null && parent === undefined) continue;
      }

      if (hitEnemy && hit.damage) {
        hitEnemy.takeDamage(hit.damage);
        this.audio?.playHit();
        if (!hitEnemy.alive) {
          this.player.kills++;
          this.player.addXP(hitEnemy.xp);
          this.audio?.playEnemyDeath();
          if (hitEnemy.loot) {
            const lootPos = hitEnemy.mesh.position.clone();
            this.itemManager.spawnLootTable(lootPos, hitEnemy.loot);
          }
        }
      }
    }
  }

  setupInput() {
    document.addEventListener('keydown', e => {
      switch (e.code) {
        case 'KeyW': case 'ArrowUp': this.input.forward = true; break;
        case 'KeyS': case 'ArrowDown': this.input.backward = true; break;
        case 'KeyA': case 'ArrowLeft': this.input.left = true; break;
        case 'KeyD': case 'ArrowRight': this.input.right = true; break;
        case 'Space': this.input.jump = true; break;
        case 'ShiftLeft': this.input.sprinting = true; break;
        case 'KeyC': this.input.crouch = !this.input.crouch; break;
        case 'KeyF': this.toggleFlashlight(); break;
        case 'KeyE': this.interact(); break;
        case 'KeyR': this.weaponSystem.startReload(); break;
        case 'Tab': e.preventDefault(); this.menu.showScreen('inventory'); this.menu._renderInventory(); break;
        case 'Escape': this.togglePause(); break;
        case 'KeyQ': this.weaponSystem.prevWeapon(); break;
        case 'KeyX': if (this.mode === 'eternal') this.eternalMode?.nextBlock(); break;
        case 'KeyZ': if (this.mode === 'eternal') this.eternalMode?.prevBlock(); break;
        case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': case 'Digit5':
        case 'Digit6': case 'Digit7': case 'Digit8': case 'Digit9': case 'Digit0': {
          const idx = parseInt(e.code.replace('Digit', '')) || 10;
          const keys = Array.from(this.weaponSystem.unlockedWeapons);
          if (idx <= keys.length) this.weaponSystem.switchWeapon(keys[idx - 1]);
          break;
        }
      }
    });
    document.addEventListener('keyup', e => {
      switch (e.code) {
        case 'KeyW': case 'ArrowUp': this.input.forward = false; break;
        case 'KeyS': case 'ArrowDown': this.input.backward = false; break;
        case 'KeyA': case 'ArrowLeft': this.input.left = false; break;
        case 'KeyD': case 'ArrowRight': this.input.right = false; break;
        case 'Space': this.input.jump = false; break;
        case 'ShiftLeft': this.input.sprinting = false; break;
      }
    });

    this._setupJoystick('leftJoystick', 'leftKnob', 'left');
    this._setupJoystick('rightJoystick', 'rightKnob', 'right');

    const leftKnob = document.getElementById('leftKnob');
    const rightKnob = document.getElementById('rightKnob');

    document.addEventListener('pointermove', e => {
      if (this.touchState.left.active && e.pointerId === this.touchState.left.id) {
        this._updateJoystick(e.clientX, e.clientY, 'left', leftKnob, 50);
      }
      if (this.touchState.right.active && e.pointerId === this.touchState.right.id) {
        this._updateJoystick(e.clientX, e.clientY, 'right', rightKnob, 50);
      }
    });

    document.addEventListener('pointerup', e => {
      if (e.pointerId === this.touchState.left.id) this._resetJoystick('left', leftKnob);
      if (e.pointerId === this.touchState.right.id) this._resetJoystick('right', rightKnob);
    });
    document.addEventListener('pointercancel', e => {
      if (e.pointerId === this.touchState.left.id) this._resetJoystick('left', leftKnob);
      if (e.pointerId === this.touchState.right.id) this._resetJoystick('right', rightKnob);
    });

    const setupBtn = (id, prop) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.input[prop] = true; });
      el.addEventListener('pointerup', e => { e.preventDefault(); this.input[prop] = false; });
      el.addEventListener('pointercancel', e => { this.input[prop] = false; });
      el.addEventListener('pointerleave', e => { this.input[prop] = false; });
    };

    setupBtn('fireBtn', 'fire');
    setupBtn('jumpBtn', 'jump');

    document.getElementById('interactBtn')?.addEventListener('pointerdown', e => { e.preventDefault(); this.interact(); });
    document.getElementById('flashlightBtn')?.addEventListener('pointerdown', e => { e.preventDefault(); this.toggleFlashlight(); });
    document.getElementById('reloadBtn')?.addEventListener('pointerdown', e => { e.preventDefault(); this.weaponSystem.startReload(); });
    document.getElementById('weaponSwitchBtn')?.addEventListener('pointerdown', e => { e.preventDefault(); this.weaponSystem.nextWeapon(); });
    document.getElementById('crouchBtn')?.addEventListener('pointerdown', e => { e.preventDefault(); this.input.crouch = !this.input.crouch; });
    document.getElementById('pauseBtn')?.addEventListener('pointerdown', e => { e.preventDefault(); this.togglePause(); });

    document.getElementById('placeBtn')?.addEventListener('pointerdown', e => { e.preventDefault(); if (this.mode === 'eternal') this.eternalMode?.placeBlock(); });
    document.getElementById('breakBtn')?.addEventListener('pointerdown', e => { e.preventDefault(); if (this.mode === 'eternal') this.eternalMode?.breakBlock(); });

    document.addEventListener('pointerdown', () => this.audio?.resume(), { once: true });
  }

  _setupJoystick(joyId, knobId, side) {
    const joy = document.getElementById(joyId);
    const knob = document.getElementById(knobId);
    if (!joy || !knob) return;

    const maxOffset = 50;

    joy.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      this.touchState[side].active = true;
      this.touchState[side].id = e.pointerId;
      const rect = joy.getBoundingClientRect();
      this.touchState[side].startX = rect.left + rect.width / 2;
      this.touchState[side].startY = rect.top + rect.height / 2;
      this._updateJoystick(e.clientX, e.clientY, side, knob, maxOffset);
    });
  }

  _updateJoystick(cx, cy, side, knob, maxOffset) {
    const ts = this.touchState[side];
    if (!ts.active) return;
    const dx = cx - ts.startX;
    const dy = cy - ts.startY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const clamped = Math.min(dist, maxOffset);
    const angle = Math.atan2(dy, dx);
    const cxc = Math.cos(angle) * clamped;
    const cyc = Math.sin(angle) * clamped;

    knob.style.transform = `translate(calc(-50% + ${cxc}px), calc(-50% + ${cyc}px))`;

    ts.dx = cxc / maxOffset;
    ts.dy = cyc / maxOffset;

    if (side === 'left') {
      this.input.forward = ts.dy < -0.2;
      this.input.backward = ts.dy > 0.2;
      this.input.left = ts.dx < -0.2;
      this.input.right = ts.dx > 0.2;
    }
  }

  _resetJoystick(side, knob) {
    this.touchState[side].active = false;
    this.touchState[side].id = null;
    this.touchState[side].dx = 0;
    this.touchState[side].dy = 0;
    if (knob) knob.style.transform = 'translate(-50%, -50%)';
    if (side === 'left') {
      this.input.forward = false;
      this.input.backward = false;
      this.input.left = false;
      this.input.right = false;
    }
  }

  toggleFlashlight() {
    this.renderer.toggleFlashlight();
  }

  interact() {
    if (this.storyMode && this.storyMode.inDialogue) {
      this.storyMode.advanceDialogue();
      return;
    }
    const doorIdx = this.world.findNearestDoor(this.player.position);
    if (doorIdx >= 0) {
      this.world.toggleDoor(doorIdx);
      this.audio?.playDoor();
      return;
    }
    this.itemManager.checkPickup(this.player.position, 2.5, this.player, this.weaponSystem, this.audio);
  }

  togglePause() {
    if (!this.running) return;
    this.paused = !this.paused;
    if (this.paused) {
      this.menu.showPause();
    } else {
      this.menu.hideAll();
    }
  }

  startStory() {
    this.audio?.init();
    this.audio?.resume();
    this.mode = 'story';
    this.storyMode = new StoryMode(this);
    const saveData = this._getSaveData();
    if (saveData?.story) this.storyMode.deserialize(saveData.story);
    this.running = true;
    this.paused = false;
    this.menu.hideAll();
    this.hud.show(true);
    this.hud.showControls(true);
    this.storyMode.startLevel(this.storyMode.currentLevel || 0);
    if (saveData?.weapons) this.weaponSystem.deserialize(saveData.weapons);
    if (saveData?.player) this.player.deserialize(saveData.player);
    this.saveGame();
  }

  startEternal() {
    this.audio?.init();
    this.audio?.resume();
    this.mode = 'eternal';
    this.eternalMode = new EternalMode(this);
    const saveData = this._getSaveData();
    if (saveData?.eternal) this.eternalMode.deserialize(saveData.eternal);
    this.running = true;
    this.paused = false;
    this.menu.hideAll();
    this.hud.show(true);
    this.hud.showControls(true);
    this.eternalMode.start();
    if (saveData?.weapons) this.weaponSystem.deserialize(saveData.weapons);
    if (saveData?.player) this.player.deserialize(saveData.player);
    this.weaponSystem.unlockWeapon('ak');
    this.weaponSystem.unlockWeapon('shotgun');
    this.weaponSystem.unlockWeapon('rocket');
    this.saveGame();
  }

  continueGame() {
    const data = this._getSaveData();
    if (!data) return;
    if (data.mode === 'story') this.startStory();
    else if (data.mode === 'eternal') this.startEternal();
    else this.startEternal();
  }

  resumeGame() {
    this.paused = false;
    this.menu.hideAll();
  }

  quitToMenu() {
    this.running = false;
    this.paused = false;
    this.mode = null;
    this.world.clear();
    this.enemyManager.clearEnemies();
    this.itemManager.clear();
    if (this.storyMode?.boss) { this.storyMode.boss.removeFromScene(); this.storyMode.boss = null; }
    this.hud.show(false);
    this.hud.showControls(false);
    this.hud.updateBossBar(null);
    this.saveGame();
    this.menu.showMainMenu(true);
  }

  showMenu() {
    this.quitToMenu();
  }

  showNotification(text) {
    this.hud.showNotification(text);
  }

  saveGame() {
    try {
      const data = {
        mode: this.mode,
        player: this.player.serialize(),
        weapons: this.weaponSystem.serialize(),
        story: this.storyMode?.serialize(),
        eternal: this.eternalMode?.serialize(),
        achievements: this.achievements,
        unlockedLevels: this.unlockedLevels,
        settings: {
          sensitivity: this.sensitivity,
          quality: document.getElementById('quality')?.value || 'medium'
        },
        timestamp: Date.now()
      };
      localStorage.setItem(this.saveKey, JSON.stringify(data));
    } catch (e) {
      console.warn('Save failed:', e);
    }
  }

  loadGame() {
    try {
      const raw = localStorage.getItem(this.saveKey);
      if (raw) {
        const data = JSON.parse(raw);
        this.achievements = data.achievements || {};
        this.unlockedLevels = data.unlockedLevels || 1;
        if (data.settings) {
          this.sensitivity = data.settings.sensitivity || 0.8;
        }
      }
    } catch (e) {
      console.warn('Load failed:', e);
    }
  }

  _getSaveData() {
    try {
      const raw = localStorage.getItem(this.saveKey);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }
}

const game = new Game();
document.addEventListener('DOMContentLoaded', () => game.init());
