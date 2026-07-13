import * as THREE from 'three';
import { Boss } from '../game/bosses.js';

const LEVELS = [
  { id: 1, title: 'ПРОБУЖДЕНИЕ', floor: 0, enemies: [{ type: 'zombie', count: 5 }], objective: 'kill_all', dialogue: [{ speaker: '???', text: 'Приходи в себя... Ты в подвале здания. Встань и найди оружие.' }, { speaker: '???', text: 'Зомби бродят по коридорам. Будь осторожен.' }], loot: ['weapon_pistol', 'pistol_ammo'] },
  { id: 2, title: 'ПЕРВЫЙ ЭТАЖ', floor: 1, enemies: [{ type: 'zombie', count: 6 }, { type: 'soldier', count: 1 }], objective: 'kill_all', dialogue: [{ speaker: 'Радио', text: 'Это база. Ты на первом этаже. Продвигайся вверх.' }], loot: ['weapon_shotgun', 'shotgun_ammo', 'health_kit'] },
  { id: 3, title: 'ТЁМНЫЕ КОРИДОРЫ', floor: 2, enemies: [{ type: 'zombie', count: 6 }, { type: 'zombie_fast', count: 3 }], objective: 'kill_all', dialogue: [{ speaker: 'Радио', text: 'Этот этаж тёмный. Используй фонарик.' }], loot: ['flashlight_upgrade', 'ak_ammo', 'health_kit'] },
  { id: 4, title: 'АРСЕНАЛ', floor: 3, enemies: [{ type: 'soldier', count: 4 }, { type: 'soldier_elite', count: 1 }], objective: 'kill_all', dialogue: [{ speaker: 'Радио', text: 'На этом этаже был военный склад. Найди снайперку.' }], loot: ['weapon_sniper', 'sniper_ammo', 'keycard_red', 'armor_light'] },
  { id: 5, title: 'ЛАБОРАТОРИЯ', floor: 4, enemies: [{ type: 'zombie_mutant', count: 3 }, { type: 'scientist_zombie', count: 4 }], objective: 'kill_all', dialogue: [{ speaker: 'Радио', text: 'Лаборатория... Здесь создавали этих мутантов. Будь осторожен.' }], loot: ['weapon_plasma', 'plasma_ammo', 'armor_bio', 'secret_document'] },
  { id: 6, title: 'КРЫША', floor: 5, enemies: [{ type: 'zombie', count: 8 }, { type: 'soldier_elite', count: 2 }], objective: 'kill_all', dialogue: [{ speaker: 'Радио', text: 'Почти наверху. Найди экзоскелет для финальной битвы.' }], loot: ['weapon_minigun', 'minigun_ammo', 'armor_exo'] },
  { id: 7, title: 'СВЕЖИЙ ВОЗДУХ', floor: 6, enemies: [{ type: 'zombie_flying', count: 4 }, { type: 'zombie', count: 6 }], objective: 'kill_all', dialogue: [{ speaker: 'Радио', text: 'Чердак... Но выхода нет. Нужно спуститься обратно.' }], loot: ['weapon_rocket', 'rocket_ammo', 'health_large'] },
  { id: 8, title: 'ПОДЗЕМЕЛЬЕ', floor: 0, enemies: [{ type: 'zombie_heavy', count: 4 }, { type: 'zombie_mutant', count: 2 }, { type: 'soldier', count: 2 }], objective: 'kill_all', dialogue: [{ speaker: 'Радио', text: 'Глубже под зданием есть тайные бункеры. Исследуй их.' }], loot: ['weapon_grenade_launcher', 'grenade_ammo', 'armor_heavy'] },
  { id: 9, title: 'ЗАСАДА', floor: 1, enemies: [{ type: 'soldier', count: 6 }, { type: 'sniper_enemy', count: 2 }], objective: 'kill_all', dialogue: [{ speaker: '??', text: 'Мы знаем что ты там. Сдавайся!' }, { speaker: 'Радио', text: 'Не сдавайся! Это ловушка. Прорывайся!' }], loot: ['weapon_crossbow', 'crossbow_ammo', 'armor_shield', 'health_large'] },
  { id: 10, title: 'ЭВАКУАЦИЯ', floor: 1, enemies: [{ type: 'zombie', count: 10 }, { type: 'zombie_heavy', count: 3 }, { type: 'soldier', count: 2 }], objective: 'kill_all', dialogue: [{ speaker: 'Радио', text: 'Вернулись на первый этаж. Эвакуация через главный вход.' }], loot: ['weapon_electroshock', 'electroshock_ammo', 'health_large', 'health_kit'] },
  { id: 11, title: 'ПРЕДАТЕЛЬСТВО', floor: 1, enemies: [{ type: 'soldier', count: 5 }, { type: 'sniper_enemy', count: 2 }, { type: 'soldier_elite', count: 1 }], objective: 'kill_all', dialogue: [{ speaker: '??', text: 'Ты думал мы на твоей стороне? Ты — крыса в лабиринте.' }, { speaker: 'Радио', text: 'Предали... Неважно. Живи дальше. Убивай всех.' }], loot: ['weapon_throwing_knife', 'throwing_knife_ammo', 'health_large'] },
  { id: 12, title: 'ОДИН', floor: -1, enemies: [{ type: 'zombie', count: 12 }, { type: 'zombie_mutant', count: 3 }, { type: 'zombie_heavy', count: 2 }], objective: 'kill_all', dialogue: [{ speaker: 'Радио', text: 'Один против армии мертвецов. Как обычно.' }], loot: ['health_large', 'health_large', 'ak_ammo', 'sniper_ammo'] },
  { id: 13, title: 'СЕРДЦЕ ЗАРАЗЫ', floor: 0, enemies: [{ type: 'zombie_mutant', count: 5 }, { type: 'zombie_heavy', count: 4 }, { type: 'boss_guard', count: 2 }], objective: 'kill_all', dialogue: [{ speaker: 'Радио', text: 'Это оно. Источник заразы в глубине бункера. Приготовься.' }], loot: ['weapon_rocket', 'rocket_ammo', 'health_large', 'health_large', 'armor_heavy'] },
  { id: 14, title: 'ФИНАЛЬНЫЙ БОЙ', floor: 0, enemies: [], objective: 'boss_defeated', dialogue: [{ speaker: '???', text: 'Я — ОМЕГА. Конец всему.' }, { speaker: 'Радио', text: 'Это босс! Уничтожь его! Это конец!' }], loot: ['health_large', 'health_large'], boss: true },
  { id: 15, title: 'РАССВЕТ', floor: 6, enemies: [], objective: 'none', dialogue: [{ speaker: 'Радио', text: 'Ты сделал это. Ты выжил. Свет возвращается...' }, { speaker: '', text: 'БЛОК-OPS: КОНЕЦ. Спасибо за игру!' }], loot: [] }
];

export class StoryMode {
  constructor(game) {
    this.game = game;
    this.currentLevel = 0;
    this.levelActive = false;
    this.dialogue = [];
    this.dialogueIndex = 0;
    this.inDialogue = false;
    this.boss = null;
    this.objectiveComplete = false;
  }

  startLevel(index) {
    if (index < 0 || index >= LEVELS.length) return;
    this.currentLevel = index;
    const level = LEVELS[index];
    this.levelActive = true;
    this.objectiveComplete = false;

    this.game.world.clear();
    this.game.enemyManager.clearEnemies();
    this.game.itemManager.clear();
    if (this.boss) {
      this.boss.removeFromScene();
      this.boss = null;
    }

    this.game.world.generateBuilding();

    const spawnFloor = level.floor;
    const spawnY = this.game.world.floorY[Math.max(0, Math.min(spawnFloor, this.game.world.floorY.length - 1))];
    this.game.player.position.set(0, spawnY + 1.7, 0);
    this.game.player.health = this.game.player.maxHealth;
    this.game.player.isDead = false;

    if (level.enemies && level.enemies.length > 0) {
      const positions = [];
      for (const eg of level.enemies) {
        for (let i = 0; i < eg.count; i++) {
          const pos = new THREE.Vector3(
            (Math.random() - 0.5) * 20,
            spawnY + 1.7,
            (Math.random() - 0.5) * 15
          );
          this.game.enemyManager.spawnEnemy(eg.type, pos);
        }
      }
    }

    if (level.loot) {
      for (const lootType of level.loot) {
        const pos = new THREE.Vector3(
          (Math.random() - 0.5) * 10,
          spawnY + 1,
          (Math.random() - 0.5) * 8
        );
        this.game.itemManager.spawnItem(lootType, pos);
      }
    }

    if (level.boss) {
      const bossPos = new THREE.Vector3(0, spawnY + 1, 10);
      this.boss = new Boss(this.game.renderer.scene, bossPos);
    }

    if (level.dialogue && level.dialogue.length > 0) {
      this.dialogue = level.dialogue;
      this.dialogueIndex = 0;
      this.showDialogue();
    }
  }

  showDialogue() {
    if (this.dialogueIndex >= this.dialogue.length) {
      this.hideDialogue();
      return;
    }
    this.inDialogue = true;
    const d = this.dialogue[this.dialogueIndex];
    const box = document.getElementById('dialogueBox');
    const speaker = document.getElementById('dialogueSpeaker');
    const text = document.getElementById('dialogueText');
    if (box && speaker && text) {
      box.style.display = 'block';
      speaker.textContent = d.speaker || '';
      text.textContent = d.text;
    }
  }

  hideDialogue() {
    this.inDialogue = false;
    const box = document.getElementById('dialogueBox');
    if (box) box.style.display = 'none';
  }

  advanceDialogue() {
    if (!this.inDialogue) return;
    this.dialogueIndex++;
    if (this.dialogueIndex >= this.dialogue.length) {
      this.hideDialogue();
    } else {
      this.showDialogue();
    }
  }

  update(dt) {
    if (!this.levelActive) return;
    if (this.inDialogue) return;

    const level = LEVELS[this.currentLevel];

    if (level.objective === 'kill_all' && this.game.enemyManager.getAliveCount() === 0) {
      this.completeLevel();
    }

    if (level.objective === 'boss_defeated' && this.boss && !this.boss.alive) {
      this.completeLevel();
    }

    if (this.boss && this.boss.alive) {
      const result = this.boss.update(dt, this.game.player.position, this.game.audio, this.game.enemyManager);
      if (result === 'dead') {
        this.game.player.addXP(200);
        this.objectiveComplete = true;
      } else if (result && result.type === 'spit') {
        for (const proj of result.projectiles) {
          this.game.enemyManager._spawnProjectile({
            position: proj.position,
            direction: proj.direction,
            damage: proj.damage,
            speed: proj.speed
          });
        }
      } else if (result && result.type === 'summon') {
        for (let i = 0; i < result.count; i++) {
          const pos = this.game.player.position.clone().add(
            new THREE.Vector3((Math.random() - 0.5) * 10, 0, (Math.random() - 0.5) * 10)
          );
          this.game.enemyManager.spawnEnemy('zombie_mutant', pos);
        }
      }
    }

    if (this.game.player.isDead) {
      this.levelActive = false;
      setTimeout(() => {
        this.startLevel(this.currentLevel);
      }, 2000);
    }
  }

  completeLevel() {
    if (this.objectiveComplete) return;
    this.objectiveComplete = true;
    this.levelActive = false;

    if (this.game.audio) this.game.audio.playLevelComplete();

    this.game.showNotification('УРОВень ПРОЙДЕН!');

    if (this.currentLevel + 1 < LEVELS.length) {
      this.game.unlockedLevels = Math.max(this.game.unlockedLevels || 0, this.currentLevel + 2);
    }

    setTimeout(() => {
      if (this.currentLevel + 1 < LEVELS.length) {
        this.startLevel(this.currentLevel + 1);
      } else {
        this.game.showNotification('ПОБЕДА! Титры...');
        this.game.showMenu();
      }
    }, 3000);
  }

  getCurrentLevelInfo() {
    if (this.currentLevel < LEVELS.length) {
      const l = LEVELS[this.currentLevel];
      return { title: l.title, number: l.id, total: LEVELS.length };
    }
    return null;
  }

  serialize() {
    return {
      currentLevel: this.currentLevel,
      unlockedLevels: this.game.unlockedLevels || 0
    };
  }

  deserialize(data) {
    if (!data) return;
    this.currentLevel = data.currentLevel || 0;
    this.game.unlockedLevels = data.unlockedLevels || 0;
  }
}


