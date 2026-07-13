import * as THREE from 'three';

const ITEM_TYPES = {
  health_kit: { name: 'Аптечка', color: 0xff4444, glow: 0xff2222, type: 'consumable', effect: { heal: 25 } },
  health_large: { name: 'Большая аптечка', color: 0xff2222, glow: 0xff0000, type: 'consumable', effect: { heal: 50 } },
  xp_orb: { name: 'XP сфера', color: 0x44ff44, glow: 0x22ff22, type: 'consumable', effect: { xp: 15 } },
  grenade: { name: 'Граната', color: 0x88aa22, glow: 0x66cc00, type: 'consumable', effect: { grenade: 1 } },

  armor_light: { name: 'Кевларовый жилет', color: 0x4488cc, glow: 0x2266ee, type: 'armor', slot: 'light' },
  armor_heavy: { name: 'Бронежилет', color: 0x666666, glow: 0x888888, type: 'armor', slot: 'heavy' },
  armor_shield: { name: 'Энерго-щит', color: 0x22ccff, glow: 0x00aaff, type: 'armor', slot: 'shield' },
  armor_bio: { name: 'Био-костюм', color: 0x22cc44, glow: 0x00ff44, type: 'armor', slot: 'bio' },
  armor_exo: { name: 'Экзоскелет', color: 0xcc8822, glow: 0xffaa00, type: 'armor', slot: 'exo' },

  pistol_ammo: { name: 'Патроны пистолета', color: 0xddaa44, glow: 0xffcc00, type: 'ammo', ammoType: 'pistol_ammo' },
  shotgun_ammo: { name: 'Патроны дробовика', color: 0xdd8822, glow: 0xff9900, type: 'ammo', ammoType: 'shotgun_ammo' },
  ak_ammo: { name: 'Патроны АК', color: 0x998844, glow: 0xbbaa66, type: 'ammo', ammoType: 'ak_ammo' },
  sniper_ammo: { name: 'Патроны снайпера', color: 0x884488, glow: 0xaa66aa, type: 'ammo', ammoType: 'sniper_ammo' },
  plasma_ammo: { name: 'Плазменные заряды', color: 0x00ccff, glow: 0x00eeff, type: 'ammo', ammoType: 'plasma_ammo' },
  rocket_ammo: { name: 'Ракеты', color: 0xff6600, glow: 0xff8800, type: 'ammo', ammoType: 'rocket_ammo' },
  minigun_ammo: { name: 'Патроны минигана', color: 0xddcc44, glow: 0xffee66, type: 'ammo', ammoType: 'minigun_ammo' },
  crossbow_ammo: { name: 'Болты', color: 0xaa8844, glow: 0xccaa66, type: 'ammo', ammoType: 'crossbow_ammo' },
  grenade_ammo: { name: 'Гранаты (подствольник)', color: 0x88aa44, glow: 0xaacc66, type: 'ammo', ammoType: 'grenade_ammo' },
  electroshock_ammo: { name: 'Заряды шокера', color: 0x4488ff, glow: 0x66aaff, type: 'ammo', ammoType: 'electroshock_ammo' },
  throwing_knife_ammo: { name: 'Метательные ножи', color: 0xaaaaaa, glow: 0xcccccc, type: 'ammo', ammoType: 'throwing_knife_ammo' },

  keycard_red: { name: 'Красная ключ-карта', color: 0xff2222, glow: 0xff0000, type: 'keycard', key: 'red' },
  keycard_blue: { name: 'Синяя ключ-карта', color: 0x2222ff, glow: 0x0000ff, type: 'keycard', key: 'blue' },
  keycard_green: { name: 'Зелёная ключ-карта', color: 0x22ff22, glow: 0x00ff00, type: 'keycard', key: 'green' },

  secret_document: { name: 'Секретный документ', color: 0xdddddd, glow: 0xffffff, type: 'special' },

  flashlight_upgrade: { name: 'Улучшение фонарика', color: 0xffffaa, glow: 0xffffcc, type: 'consumable', effect: { flashlightUpgrade: true } },

  weapon_pistol: { name: 'Пистолет', color: 0x555555, glow: 0x777777, type: 'weapon', weaponKey: 'pistol' },
  weapon_shotgun: { name: 'Дробовик', color: 0x664422, glow: 0x886644, type: 'weapon', weaponKey: 'shotgun' },
  weapon_ak: { name: 'АК-47', color: 0x554433, glow: 0x776655, type: 'weapon', weaponKey: 'ak' },
  weapon_sniper: { name: 'Снайперская', color: 0x445544, glow: 0x667766, type: 'weapon', weaponKey: 'sniper' },
  weapon_plasma: { name: 'Плазменная', color: 0x0088aa, glow: 0x00aacc, type: 'weapon', weaponKey: 'plasma' },
  weapon_rocket: { name: 'Ракетница', color: 0xaa4400, glow: 0xcc6600, type: 'weapon', weaponKey: 'rocket' },
  weapon_minigun: { name: 'Миниган', color: 0x666666, glow: 0x888888, type: 'weapon', weaponKey: 'minigun' },
  weapon_crossbow: { name: 'Арбалет', color: 0x664400, glow: 0x886600, type: 'weapon', weaponKey: 'crossbow' },
  weapon_grenade_launcher: { name: 'Гранатомёт', color: 0x556633, glow: 0x778844, type: 'weapon', weaponKey: 'grenade_launcher' },
  weapon_electroshock: { name: 'Электрошокер', color: 0x2244aa, glow: 0x4466cc, type: 'weapon', weaponKey: 'electroshock' },
  weapon_throwing_knife: { name: 'Метательные ножи', color: 0x999999, glow: 0xbbbbbb, type: 'weapon', weaponKey: 'throwing_knife' }
};

class Item {
  constructor(type, position, scene) {
    this.type = type;
    this.def = ITEM_TYPES[type];
    this.position = position.clone();
    this.alive = true;
    this.bobOffset = Math.random() * Math.PI * 2;
    this.mesh = this._createMesh();
    this.mesh.position.copy(position);
    scene.add(this.mesh);
  }

  _createMesh() {
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(0.4, 0.4, 0.4);
    const mat = new THREE.MeshLambertMaterial({ color: this.def.color });
    const box = new THREE.Mesh(geo, mat);
    box.position.y = 0.5;
    group.add(box);

    const glowGeo = new THREE.SphereGeometry(0.35, 6, 6);
    const glowMat = new THREE.MeshBasicMaterial({
      color: this.def.glow,
      transparent: true,
      opacity: 0.2
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.position.y = 0.5;
    group.add(glow);

    return group;
  }

  update(dt) {
    if (!this.alive) return;
    this.mesh.position.y = this.position.y + 0.5 + Math.sin(Date.now() * 0.003 + this.bobOffset) * 0.1;
    this.mesh.rotation.y += dt * 1.5;
  }

  applyToPlayer(player, weaponSystem, audio) {
    if (!this.alive) return false;
    this.alive = false;

    switch (this.def.type) {
      case 'consumable':
        if (this.def.effect.heal) player.heal(this.def.effect.heal);
        if (this.def.effect.xp) player.addXP(this.def.effect.xp);
        if (this.def.effect.flashlightUpgrade) {
          if (audio) audio.playPickup();
          return true;
        }
        break;
      case 'armor':
        player.equipArmor(this.def.slot, this.def.name);
        break;
      case 'ammo':
        if (weaponSystem) weaponSystem.addAmmo(this.def.ammoType, 1);
        break;
      case 'keycard':
        break;
      case 'weapon':
        if (weaponSystem) weaponSystem.unlockWeapon(this.def.weaponKey);
        break;
      case 'special':
        break;
    }

    if (audio) audio.playPickup();
    return true;
  }

  removeFromScene(scene) {
    scene.remove(this.mesh);
    this.mesh.traverse(child => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
  }
}

export class ItemManager {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.items = [];
  }

  spawnItem(type, position) {
    if (!ITEM_TYPES[type]) return null;
    const item = new Item(type, position, this.scene);
    this.items.push(item);
    return item;
  }

  spawnRandom(position) {
    const types = Object.keys(ITEM_TYPES);
    const type = types[Math.floor(Math.random() * types.length)];
    return this.spawnItem(type, position);
  }

  spawnLootTable(position, lootTable) {
    if (!lootTable || lootTable.length === 0) return;
    const type = lootTable[Math.floor(Math.random() * lootTable.length)];
    this.spawnItem(type, position);
  }

  checkPickup(playerPos, radius, player, weaponSystem, audio) {
    let picked = false;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      if (!item.alive) continue;
      const dist = item.mesh.position.distanceTo(playerPos);
      if (dist < radius) {
        if (item.applyToPlayer(player, weaponSystem, audio)) {
          item.removeFromScene(this.scene);
          this.items.splice(i, 1);
          picked = true;
        }
      }
    }
    return picked;
  }

  update(dt) {
    for (const item of this.items) {
      item.update(dt);
    }
  }

  clear() {
    for (const item of this.items) {
      item.removeFromScene(this.scene);
    }
    this.items = [];
  }

  getItems() {
    return this.items;
  }
}

export { ITEM_TYPES, Item };
