import * as THREE from 'three';

const WEAPONS = {
  knife: { name: 'Кастет', type: 'melee', damage: 15, fireRate: 0.4, magSize: Infinity, reserveAmmo: Infinity, range: 2, spread: 0, auto: false, icon: '👊' },
  pistol: { name: 'Пистолет', type: 'hitscan', damage: 18, fireRate: 0.25, magSize: 15, reserveAmmo: 120, range: 50, spread: 0.02, auto: false, icon: '🔫' },
  shotgun: { name: 'Дробовик', type: 'hitscan', damage: 8, pellets: 8, fireRate: 0.8, magSize: 8, reserveAmmo: 64, range: 20, spread: 0.1, auto: false, icon: '💥' },
  ak: { name: 'АК-47', type: 'hitscan', damage: 15, fireRate: 0.1, magSize: 30, reserveAmmo: 240, range: 50, spread: 0.04, auto: true, icon: '🔫' },
  sniper: { name: 'Снайпер', type: 'hitscan', damage: 80, fireRate: 1.5, magSize: 5, reserveAmmo: 40, range: 100, spread: 0.005, auto: false, zoom: 3, icon: '🎯' },
  plasma: { name: 'Плазма', type: 'projectile', damage: 25, fireRate: 0.3, magSize: 20, reserveAmmo: 160, range: 40, spread: 0.02, auto: true, projSpeed: 30, projColor: 0x00ffff, icon: '⚡' },
  rocket: { name: 'Ракетница', type: 'projectile', damage: 60, fireRate: 2.0, magSize: 1, reserveAmmo: 24, range: 40, spread: 0, auto: false, projSpeed: 15, projColor: 0xff8800, explosive: true, explosionRadius: 6, icon: '🚀' },
  minigun: { name: 'Миниган', type: 'hitscan', damage: 10, fireRate: 0.05, magSize: 100, reserveAmmo: 500, range: 40, spread: 0.06, auto: true, spinUp: 0.5, icon: '⚙️' },
  crossbow: { name: 'Арбалет', type: 'projectile', damage: 45, fireRate: 1.2, magSize: 1, reserveAmmo: 60, range: 50, spread: 0, auto: false, projSpeed: 25, projColor: 0xaa6600, icon: '🏹' },
  grenade_launcher: { name: 'Гранатомёт', type: 'projectile', damage: 40, fireRate: 1.5, magSize: 1, reserveAmmo: 30, range: 30, spread: 0, auto: false, projSpeed: 12, projColor: 0x88aa00, explosive: true, explosionRadius: 5, gravity: true, icon: '💣' },
  electroshock: { name: 'Электрошокер', type: 'beam', damage: 12, fireRate: 0.3, magSize: 50, reserveAmmo: 200, range: 4, auto: true, chainRange: 3, icon: '⚡' },
  throwing_knife: { name: 'Мет. ножи', type: 'projectile', damage: 35, fireRate: 0.6, magSize: 8, reserveAmmo: 40, range: 25, spread: 0.01, auto: false, projSpeed: 20, projColor: 0xcccccc, silent: true, icon: '🔪' }
};

const AMMO_TYPES = {
  pistol_ammo: { weapon: 'pistol', amount: 15 },
  shotgun_ammo: { weapon: 'shotgun', amount: 8 },
  ak_ammo: { weapon: 'ak', amount: 30 },
  sniper_ammo: { weapon: 'sniper', amount: 5 },
  plasma_ammo: { weapon: 'plasma', amount: 20 },
  rocket_ammo: { weapon: 'rocket', amount: 2 },
  minigun_ammo: { weapon: 'minigun', amount: 50 },
  crossbow_ammo: { weapon: 'crossbow', amount: 5 },
  grenade_ammo: { weapon: 'grenade_launcher', amount: 3 },
  electroshock_ammo: { weapon: 'electroshock', amount: 25 },
  throwing_knife_ammo: { weapon: 'throwing_knife', amount: 5 }
};

export class WeaponSystem {
  constructor() {
    this.weapons = {};
    this.currentWeapon = null;
    this.currentWeaponKey = null;
    this.fireTimer = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.projectiles = [];
    this.beamLine = null;
    this.beamLife = 0;
    this.spinUpTimer = 0;
    this.spinning = false;
    this.zoomed = false;
    this.unlockedWeapons = new Set(['pistol', 'knife']);
  }

  initWeapons() {
    for (const [key, w] of Object.entries(WEAPONS)) {
      this.weapons[key] = {
        ...w,
        currentAmmo: w.magSize,
        reserveAmmo: w.reserveAmmo
      };
    }
    this.currentWeaponKey = 'pistol';
    this.currentWeapon = this.weapons.pistol;
  }

  switchWeapon(key) {
    if (!this.weapons[key] || !this.unlockedWeapons.has(key)) return false;
    if (this.reloading) this.cancelReload();
    this.currentWeaponKey = key;
    this.currentWeapon = this.weapons[key];
    this.fireTimer = 0;
    this.spinUpTimer = 0;
    this.spinning = false;
    this.zoomed = false;
    return true;
  }

  nextWeapon() {
    const unlocked = Array.from(this.unlockedWeapons);
    const idx = unlocked.indexOf(this.currentWeaponKey);
    const next = unlocked[(idx + 1) % unlocked.length];
    this.switchWeapon(next);
  }

  prevWeapon() {
    const unlocked = Array.from(this.unlockedWeapons);
    const idx = unlocked.indexOf(this.currentWeaponKey);
    const prev = unlocked[(idx - 1 + unlocked.length) % unlocked.length];
    this.switchWeapon(prev);
  }

  unlockWeapon(key) {
    if (WEAPONS[key]) {
      this.unlockedWeapons.add(key);
      if (!this.weapons[key].currentAmmo && !this.weapons[key].reserveAmmo) {
        this.weapons[key].currentAmmo = this.weapons[key].magSize;
        this.weapons[key].reserveAmmo = WEAPONS[key].reserveAmmo;
      }
    }
  }

  canFire() {
    return this.fireTimer <= 0 && !this.reloading && this.currentWeapon.currentAmmo > 0;
  }

  fire(playerPos, aimDir, physics, scene, renderer, audio, damageMult = 1) {
    if (!this.canFire()) {
      if (this.currentWeapon.currentAmmo <= 0 && this.currentWeapon.reserveAmmo > 0) {
        this.startReload();
      }
      return null;
    }

    const w = this.currentWeapon;
    this.fireTimer = w.fireRate;
    w.currentAmmo--;

    if (w.spinUp) {
      this.spinning = true;
    }

    if (audio) audio.playShot(w.name === 'Мет. ножи' ? 'throwing_knife' : this.currentWeaponKey);

    const muzzlePos = playerPos.clone().add(aimDir.clone().multiplyScalar(0.8));
    if (renderer) renderer.addMuzzleFlash(muzzlePos);

    switch (w.type) {
      case 'hitscan': return this._fireHitscan(playerPos, aimDir, w, physics, scene, renderer, audio, damageMult);
      case 'projectile': return this._fireProjectile(playerPos, aimDir, w, scene, physics);
      case 'melee': return this._fireMelee(playerPos, aimDir, w, physics, damageMult);
      case 'beam': return this._fireBeam(playerPos, aimDir, w, scene, physics, damageMult);
    }
    return null;
  }

  _fireHitscan(origin, dir, w, physics, scene, renderer, audio, damageMult) {
    const pellets = w.pellets || 1;
    const results = [];

    for (let p = 0; p < pellets; p++) {
      const spread = new THREE.Vector3(
        (Math.random() - 0.5) * w.spread,
        (Math.random() - 0.5) * w.spread,
        0
      );
      const fireDir = dir.clone().add(spread).normalize();
      const hits = physics.raycastAll(origin, fireDir, w.range);

      if (hits.length > 0) {
        const hit = hits[0];
        results.push({ point: hit.point, normal: hit.face?.normal, object: hit.object, damage: w.damage * damageMult });
        if (renderer) renderer.addMuzzleFlash(hit.point, 0xff4400);
      } else {
        const end = origin.clone().add(fireDir.clone().multiplyScalar(w.range));
        results.push({ point: end, damage: 0 });
      }
    }
    return results;
  }

  _fireProjectile(origin, dir, w, scene, physics) {
    const geo = new THREE.SphereGeometry(0.1, 4, 4);
    const mat = new THREE.MeshBasicMaterial({ color: w.projColor });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(origin);
    scene.add(mesh);

    const proj = {
      mesh,
      velocity: dir.clone().multiplyScalar(w.projSpeed),
      damage: w.damage,
      life: 3,
      explosive: w.explosive || false,
      explosionRadius: w.explosionRadius || 0,
      gravity: w.gravity || false
    };
    this.projectiles.push(proj);
    return proj;
  }

  _fireMelee(origin, dir, w, physics, damageMult) {
    const hit = physics.raycast(origin, dir, w.range, []);
    const allTargets = [...physics.colliders];
    const result = physics.raycast(origin, dir, w.range, allTargets);
    if (result) {
      return [{ point: result.point, object: result.object, damage: w.damage * damageMult }];
    }
    return null;
  }

  _fireBeam(origin, dir, w, scene, physics, damageMult) {
    const hit = physics.raycast(origin, dir, w.range, [...physics.colliders]);

    if (this.beamLine) {
      scene.remove(this.beamLine);
      this.beamLine.geometry.dispose();
    }

    const end = hit ? hit.point : origin.clone().add(dir.clone().multiplyScalar(w.range));
    const points = [origin, end];
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const lineMat = new THREE.LineBasicMaterial({ color: 0x44aaff, linewidth: 2 });
    this.beamLine = new THREE.Line(geo, lineMat);
    scene.add(this.beamLine);
    this.beamLife = 0.1;

    if (hit) {
      return [{ point: hit.point, object: hit.object, damage: w.damage * damageMult }];
    }
    return null;
  }

  startReload() {
    if (this.reloading) return;
    const w = this.currentWeapon;
    if (w.reserveAmmo <= 0 || w.currentAmmo === w.magSize) return;
    this.reloading = true;
    this.reloadTimer = 1.5;
  }

  cancelReload() {
    this.reloading = false;
    this.reloadTimer = 0;
  }

  finishReload() {
    const w = this.currentWeapon;
    const needed = w.magSize - w.currentAmmo;
    const available = Math.min(needed, w.reserveAmmo);
    w.currentAmmo += available;
    w.reserveAmmo -= available;
    this.reloading = false;
    this.reloadTimer = 0;
  }

  addAmmo(type, amount) {
    const at = AMMO_TYPES[type];
    if (at && this.weapons[at.weapon]) {
      this.weapons[at.weapon].reserveAmmo += at.amount * (amount || 1);
      return true;
    }
    return false;
  }

  updateProjectiles(dt, scene, physics, enemies, audio) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      if (p.gravity) p.velocity.y -= 9.8 * dt;

      const movement = p.velocity.clone().multiplyScalar(dt);
      const newPos = p.mesh.position.clone().add(movement);

      const hit = physics.raycast(p.mesh.position, p.velocity.clone().normalize(), movement.length() + 0.2, [...physics.colliders]);

      if (hit || p.life <= 0) {
        if (p.explosive) {
          this._explode(p.mesh.position, p.explosionRadius, p.damage, enemies, scene, physics, audio);
        } else if (hit && enemies) {
          enemies.damageNearbyEnemies(p.mesh.position, 1.5, p.damage);
        }
        scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        this.projectiles.splice(i, 1);
      } else {
        p.mesh.position.copy(newPos);
      }
    }

    if (this.beamLife > 0) {
      this.beamLife -= dt;
      if (this.beamLife <= 0 && this.beamLine) {
        this.beamLine.parent?.remove(this.beamLine);
        this.beamLine.geometry.dispose();
        this.beamLine = null;
      }
    }
  }

  _explode(pos, radius, damage, enemies, scene, physics, audio) {
    if (audio) audio.playExplosion();
    const geo = new THREE.SphereGeometry(radius * 0.5, 8, 8);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff6600, transparent: true, opacity: 0.6 });
    const flash = new THREE.Mesh(geo, mat);
    flash.position.copy(pos);
    scene.add(flash);
    setTimeout(() => {
      scene.remove(flash);
      flash.geometry.dispose();
      mat.dispose();
    }, 200);

    if (enemies) enemies.damageNearbyEnemies(pos, radius, damage);

    const lights = scene.parent?.parent;
    if (lights && lights.addDynamicLight) {
      lights.addDynamicLight(pos, 0xff6600, 5, radius * 2, 0.3);
    }
  }

  update(dt, playerDamageMult) {
    this.fireTimer -= dt;

    if (this.reloading) {
      this.reloadTimer -= dt * (playerDamageMult || 1);
      if (this.reloadTimer <= 0) this.finishReload();
    }

    if (this.currentWeapon.spinUp) {
      if (this.spinning) {
        this.spinUpTimer = Math.min(this.spinUpTimer + dt, this.currentWeapon.spinUp);
      }
    }
  }

  getDisplayInfo() {
    const w = this.currentWeapon;
    return {
      name: w.name,
      icon: w.icon,
      ammo: w.currentAmmo,
      reserve: w.reserveAmmo,
      reloading: this.reloading,
      reloadProgress: this.reloading ? 1 - (this.reloadTimer / 1.5) : 1,
      type: w.type,
      zoom: w.zoom || 1
    };
  }

  serialize() {
    const data = {};
    for (const [key, w] of Object.entries(this.weapons)) {
      data[key] = { currentAmmo: w.currentAmmo, reserveAmmo: w.reserveAmmo };
    }
    return { weapons: data, current: this.currentWeaponKey, unlocked: Array.from(this.unlockedWeapons) };
  }

  deserialize(data) {
    if (!data) return;
    if (data.unlocked) this.unlockedWeapons = new Set(data.unlocked);
    if (data.weapons) {
      for (const [key, wData] of Object.entries(data.weapons)) {
        if (this.weapons[key]) {
          this.weapons[key].currentAmmo = wData.currentAmmo;
          this.weapons[key].reserveAmmo = wData.reserveAmmo;
        }
      }
    }
    if (data.current) this.switchWeapon(data.current);
  }
}

export { WEAPONS, AMMO_TYPES };
