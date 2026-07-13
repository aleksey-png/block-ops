export class Menu {
  constructor(game) {
    this.game = game;
    this.currentScreen = 'main';
    this.setupListeners();
  }

  setupListeners() {
    const $ = id => document.getElementById(id);

    $('btnStory')?.addEventListener('click', () => this.game.startStory());
    $('btnEternal')?.addEventListener('click', () => this.game.startEternal());
    $('btnContinue')?.addEventListener('click', () => this.game.continueGame());
    $('btnSettings')?.addEventListener('click', () => this.showScreen('settings'));
    $('btnAchievements')?.addEventListener('click', () => { this._renderAchievements(); this.showScreen('achievements'); });
    $('btnSettingsBack')?.addEventListener('click', () => this.showScreen('main'));
    $('btnAchBack')?.addEventListener('click', () => this.showScreen('main'));
    $('btnResume')?.addEventListener('click', () => this.game.resumeGame());
    $('btnPauseSettings')?.addEventListener('click', () => this.showScreen('settingsInGame'));
    $('btnInventory')?.addEventListener('click', () => { this._renderInventory(); this.showScreen('inventory'); });
    $('btnSkills')?.addEventListener('click', () => { this._renderSkills(); this.showScreen('skills'); });
    $('btnQuit')?.addEventListener('click', () => this.game.quitToMenu());
    $('btnInvBack')?.addEventListener('click', () => this.showScreen('pause'));
    $('btnSkillsBack')?.addEventListener('click', () => this.showScreen('pause'));

    $('volMaster')?.addEventListener('input', e => this.game.audio?.setMasterVolume(e.target.value / 100));
    $('volSFX')?.addEventListener('input', e => this.game.audio?.setSFXVolume(e.target.value / 100));
    $('volMusic')?.addEventListener('input', e => this.game.audio?.setMusicVolume(e.target.value / 100));
    $('sensitivity')?.addEventListener('input', e => { this.game.sensitivity = parseInt(e.target.value) / 10; });
    $('quality')?.addEventListener('change', e => this.game.renderer?.setQuality(e.target.value));

    $('dialogueBox')?.addEventListener('pointerdown', () => {
      if (this.game.storyMode) this.game.storyMode.advanceDialogue();
    });
  }

  showScreen(name) {
    const screens = ['mainMenu', 'settingsMenu', 'achievementsMenu', 'pauseMenu', 'inventoryScreen', 'skillsScreen'];
    screens.forEach(s => {
      const el = document.getElementById(s);
      if (el) el.style.display = 'none';
    });

    this.currentScreen = name;
    switch (name) {
      case 'main':
        document.getElementById('mainMenu').style.display = 'flex';
        break;
      case 'settings':
      case 'settingsInGame':
        document.getElementById('settingsMenu').style.display = 'flex';
        break;
      case 'achievements':
        document.getElementById('achievementsMenu').style.display = 'flex';
        break;
      case 'pause':
        document.getElementById('pauseMenu').style.display = 'flex';
        break;
      case 'inventory':
        document.getElementById('inventoryScreen').style.display = 'flex';
        break;
      case 'skills':
        document.getElementById('skillsScreen').style.display = 'flex';
        break;
    }
  }

  showMainMenu(hasSave) {
    this.showScreen('main');
    const btn = document.getElementById('btnContinue');
    if (btn) btn.style.display = hasSave ? 'block' : 'none';
  }

  showPause() {
    this.showScreen('pause');
  }

  hideAll() {
    const screens = ['mainMenu', 'settingsMenu', 'achievementsMenu', 'pauseMenu', 'inventoryScreen', 'skillsScreen'];
    screens.forEach(s => {
      const el = document.getElementById(s);
      if (el) el.style.display = 'none';
    });
  }

  _renderInventory() {
    if (!this.game.weaponSystem || !this.game.player) return;
    const weapons = document.getElementById('invWeapons');
    const armor = document.getElementById('invArmor');
    const ammo = document.getElementById('invAmmo');

    if (weapons) {
      weapons.innerHTML = '';
      const ws = this.game.weaponSystem;
      for (const [key, w] of Object.entries(ws.weapons)) {
        if (!ws.unlockedWeapons.has(key)) continue;
        const slot = document.createElement('div');
        slot.className = 'inv-slot' + (key === ws.currentWeaponKey ? ' equipped' : '');
        slot.innerHTML = `<span>${w.icon}</span><span class="slot-count">${w.currentAmmo}</span>`;
        slot.addEventListener('click', () => { ws.switchWeapon(key); this._renderInventory(); });
        weapons.appendChild(slot);
      }
    }

    if (armor) {
      armor.innerHTML = '';
      const slots = { light: 'Лёгкая', heavy: 'Тяжёлая', shield: 'Щит', bio: 'Био', exo: 'Экзо' };
      for (const [slot, name] of Object.entries(slots)) {
        const el = document.createElement('div');
        const equipped = this.game.player.armorSlots[slot];
        el.className = 'inv-slot' + (equipped ? ' equipped' : '');
        el.innerHTML = `<span style="font-size:8px">${name}</span><span class="slot-count">${equipped ? 'ON' : '--'}</span>`;
        armor.appendChild(el);
      }
    }

    if (ammo) {
      ammo.innerHTML = '';
      const ammoTypes = ['pistol_ammo', 'shotgun_ammo', 'ak_ammo', 'sniper_ammo', 'plasma_ammo', 'rocket_ammo'];
      for (const at of ammoTypes) {
        const wKey = at.replace('_ammo', '');
        const w = this.game.weaponSystem.weapons[wKey];
        if (!w) continue;
        const el = document.createElement('div');
        el.className = 'inv-slot';
        el.innerHTML = `<span style="font-size:8px">${w.name.slice(0,6)}</span><span class="slot-count">${w.reserveAmmo}</span>`;
        ammo.appendChild(el);
      }
    }
  }

  _renderSkills() {
    if (!this.game.player) return;
    const p = this.game.player;
    document.getElementById('skillLevel').textContent = p.level;
    document.getElementById('skillPoints').textContent = p.skillPoints;
    document.getElementById('skillXP').textContent = p.xp;
    document.getElementById('skillXPNext').textContent = p.xpToNext;

    const list = document.getElementById('skillsList');
    if (!list) return;
    list.innerHTML = '';

    const defs = [
      { key: 'maxHealth', name: 'Здоровье', desc: '+10 макс. HP', icon: '❤️' },
      { key: 'speed', name: 'Скорость', desc: '+0.5 к скорости', icon: '🏃' },
      { key: 'damage', name: 'Урон', desc: '+10% к урону', icon: '⚔️' },
      { key: 'reloadSpeed', name: 'Перезарядка', desc: '+8% скорость', icon: '🔄' },
      { key: 'stamina', name: 'Выносливость', desc: '+10 стамины', icon: '💨' },
      { key: 'armor', name: 'Броня', desc: '+5 к защите', icon: '🛡️' }
    ];

    for (const def of defs) {
      const el = document.createElement('div');
      el.className = 'skill-item';
      el.innerHTML = `
        <div class="skill-name">${def.icon} ${def.name}</div>
        <div class="skill-level">${p.skills[def.key]}</div>
        <div class="skill-desc">${def.desc}</div>
      `;
      el.addEventListener('click', () => {
        if (p.upgradeSkill(def.key)) {
          this._renderSkills();
        }
      });
      list.appendChild(el);
    }
  }

  _renderAchievements() {
    const list = document.getElementById('achievementsList');
    if (!list) return;
    list.innerHTML = '';

    const allAch = [
      { key: 'builder_100', icon: '🏗️', name: 'Строитель', desc: 'Поставь 100 блоков' },
      { key: 'demolisher_100', icon: '💥', name: 'Разрушитель', desc: 'Сломай 100 блоков' },
      { key: 'explorer', icon: '🧭', name: 'Исследователь', desc: 'Пройди 500м' },
      { key: 'kill_100', icon: '💀', name: 'Убийца', desc: 'Убей 100 врагов' },
      { key: 'level_10', icon: '⭐', name: 'Ветеран', desc: 'Достигни 10 уровня' },
      { key: 'story_complete', icon: '🏆', name: 'Победитель', desc: 'Пройди сюжет' }
    ];

    const savedAch = this.game.achievements || {};

    for (const ach of allAch) {
      const unlocked = savedAch[ach.key] || false;
      const el = document.createElement('div');
      el.className = 'ach-item' + (unlocked ? ' unlocked' : '');
      el.innerHTML = `<span class="ach-icon">${unlocked ? ach.icon : '🔒'}</span><span>${ach.name}</span><span style="font-size:8px;color:#666">${ach.desc}</span>`;
      list.appendChild(el);
    }
  }
}
