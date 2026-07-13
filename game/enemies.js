import * as THREE from 'three';

const ENEMY_TYPES = {
  zombie: { name: 'Зомби', hp: 40, damage: 10, speed: 2, range: 1.8, type: 'melee', color: 0x556644, xp: 10, loot: ['health_kit', 'pistol_ammo'] },
  zombie_fast: { name: 'Быстрый зомби', hp: 25, damage: 8, speed: 5, range: 1.8, type: 'melee', color: 0x774433, xp: 15, loot: ['health_kit', 'ak_ammo'] },
  zombie_heavy: { name: 'Тяжёлый зомби', hp: 120, damage: 25, speed: 1.5, range: 2, type: 'melee', color: 0x445533, xp: 30, loot: ['health_kit', 'shotgun_ammo', 'armor_heavy'] },
  zombie_mutant: { name: 'Мутант', hp: 200, damage: 35, speed: 2.5, range: 2.2, type: 'melee', color: 0x886644, xp: 50, loot: ['health_kit', 'rocket_ammo', 'keycard_blue'] },
  scientist_zombie: { name: 'Зомби-учёный', hp: 30, damage: 8, speed: 2.2, range: 1.8, type: 'melee', color: 0x8888aa, xp: 20, loot: ['health_kit', 'plasma_ammo', 'secret_document'] },
  soldier: { name: 'Солдат', hp: 60, damage: 12, speed: 3, range: 25, type: 'ranged', projSpeed: 25, color: 0x445544, xp: 25, loot: ['ak_ammo', 'health_kit', 'keycard_red'] },
  soldier_elite: { name: 'Элитный солдат', hp: 100, damage: 18, speed: 3.5, range: 30, type: 'ranged', projSpeed: 30, color: 0x334433, xp: 40, loot: ['health_kit', 'sniper_ammo', 'armor_heavy'] },
  sniper_enemy: { name: 'Вражеский снайпер', hp: 40, damage: 30, speed: 2, range: 40, type: 'ranged', projSpeed: 40, color: 0x556655, xp: 35, loot: ['sniper_ammo', 'health_kit'] },
  zombie_flying: { name: 'Летающий зомби', hp: 35, damage: 12, speed: 4, range: 2, type: 'melee', flying: true, color: 0x996688, xp: 20, loot: ['health_kit'] },
  boss_guard: { name: 'Охранник босса', hp: 150, damage: 20, speed: 3, range: 22, type: 'ranged', projSpeed: 28, color: 0x663333, xp: 60, loot: ['health_kit'] }
};

class Enemy {
  constructor(type, position, scene) {
    const def = ENEMY_TYPES[type];
    this.type = type;
    this.def = def;
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.damage = def.damage;
    this.speed = def.speed;
    this.range = def.range;
    this.attackType = def.type;
    this.projSpeed = def.projSpeed || 20;
    this.flying = def.flying || false;
    this.xp = def.xp;
    this.loot = def.loot;
    this.state = 'patrol';
    this.attackTimer = 0;
    this.attackCooldown = this.attackType === 'ranged' ? 1.5 : 0.8;
    this.patrolTarget = new THREE.Vector3();
    this.patrolTimer = 0;
    this.alive = true;
    this.deathTimer = 0;
    this.aggroRange = 20;
    this.sightRange = 30;
    this.mesh = this._createMesh(def);
    this.mesh.position.copy(position);
    this.hpBar = this._createHpBar();
    this.mesh.add(this.hpBar);
    scene.add(this.mesh);
  }

  _createMesh(def) {
    const group = new THREE.Group();
    const bodyGeo = new THREE.BoxGeometry(0.6, 1.2, 0.4);
    const bodyMat = new THREE.MeshLambertMaterial({ color: def.color });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.6;
    body.name = 'body';
    group.add(body);

    const headGeo = new THREE.BoxGeometry(0.35, 0.35, 0.35);
    const headMat = new THREE.MeshLambertMaterial({ color: def.color });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.4;
    head.name = 'head';
    group.add(head);

    const eyeGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2200 });
    const eye1 = new THREE.Mesh(eyeGeo, eyeMat);
    eye1.position.set(-0.08, 1.42, -0.17);
    group.add(eye1);
    const eye2 = new THREE.Mesh(eyeGeo, eyeMat);
    eye2.position.set(0.08, 1.42, -0.17);
    group.add(eye2);

    for (let s = -1; s <= 1; s += 2) {
      const armGeo = new THREE.BoxGeometry(0.15, 0.6, 0.15);
      const arm = new THREE.Mesh(armGeo, bodyMat);
      arm.position.set(s * 0.4, 0.7, 0);
      group.add(arm);
    }

    for (let s = -1; s <= 1; s += 2) {
      const legGeo = new THREE.BoxGeometry(0.18, 0.5, 0.18);
      const leg = new THREE.Mesh(legGeo, new THREE.MeshLambertMaterial({ color: 0x333333 }));
      leg.position.set(s * 0.15, 0.05, 0);
      group.add(leg);
    }

    return group;
  }

  _createHpBar() {
    const group = new THREE.Group();
    const bgGeo = new THREE.PlaneGeometry(0.8, 0.08);
    const bgMat = new THREE.MeshBasicMaterial({ color: 0x222222, side: THREE.DoubleSide });
    const bg = new THREE.Mesh(bgGeo, bgMat);
    group.add(bg);

    const fillGeo = new THREE.PlaneGeometry(0.78, 0.06);
    const fillMat = new THREE.MeshBasicMaterial({ color: 0xee2222, side: THREE.DoubleSide });
    this.hpFill = new THREE.Mesh(fillGeo, fillMat);
    group.add(this.hpFill);

    group.position.y = 2;
    return group;
  }

  takeDamage(amount) {
    this.hp -= amount;
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
    }
    this._flashRed();
    if (this.state === 'patrol') this.state = 'chase';
  }

  _flashRed() {
    this.mesh.traverse(child => {
      if (child.isMesh && child.material && child.material.color) {
        const orig = child.material.color.clone();
        child.material.color.set(0xff4444);
        setTimeout(() => child.material.color.copy(orig), 80);
      }
    });
  }

  update(dt, playerPos, physics, obstacles, audio) {
    if (!this.alive) {
      this.deathTimer += dt;
      this.mesh.position.y -= dt * 0.5;
      this.mesh.rotation.x += dt * 0.5;
      if (this.deathTimer > 2) return 'remove';
      return null;
    }

    const distToPlayer = this.mesh.position.distanceTo(playerPos);
    const canSee = distToPlayer < this.sightRange &&
      physics.hasLineOfSight(this.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0)), playerPos, obstacles);

    if (canSee && distToPlayer < this.aggroRange) {
      this.state = 'chase';
    } else if (this.state === 'chase' && distToPlayer > this.aggroRange * 1.5) {
      this.state = 'patrol';
    }

    this.attackTimer -= dt;

    switch (this.state) {
      case 'patrol':
        this._patrol(dt, physics);
        break;
      case 'chase':
        this._chase(dt, playerPos, physics, audio);
        break;
    }

    this.hpBar.lookAt(new THREE.Vector3(
      this.hpBar.parent.position.x,
      this.hpBar.parent.position.y + 10,
      this.hpBar.parent.position.z
    ));

    const hpPct = this.hp / this.maxHp;
    this.hpFill.scale.x = Math.max(hpPct, 0.01);
    this.hpFill.position.x = -0.39 * (1 - hpPct);
    this.hpBar.visible = this.hp < this.maxHp;

    return null;
  }

  _patrol(dt, physics) {
    this.patrolTimer -= dt;
    if (this.patrolTimer <= 0) {
      this.patrolTarget.set(
        this.mesh.position.x + (Math.random() - 0.5) * 10,
        this.mesh.position.y,
        this.mesh.position.z + (Math.random() - 0.5) * 10
      );
      this.patrolTimer = 2 + Math.random() * 3;
    }

    const dir = new THREE.Vector3().subVectors(this.patrolTarget, this.mesh.position);
    dir.y = 0;
    if (dir.length() > 0.5) {
      dir.normalize();
      const newPos = this.mesh.position.clone().add(dir.multiplyScalar(this.speed * 0.5 * dt));
      const result = physics.checkCollision(newPos, 0.3, 1.5);
      if (!result.collided) {
        this.mesh.position.copy(newPos);
      } else {
        this.patrolTimer = 0;
      }
      this.mesh.lookAt(new THREE.Vector3(newPos.x, this.mesh.position.y, newPos.z));
    }

    if (this.flying) {
      this.mesh.position.y += Math.sin(Date.now() * 0.003) * dt * 0.5;
    }
  }

  _chase(dt, playerPos, physics, audio) {
    const toPlayer = new THREE.Vector3().subVectors(playerPos, this.mesh.position);
    const dist = toPlayer.length();
    toPlayer.y = 0;

    if (dist <= this.range) {
      this._attack(playerPos, physics, audio);
      return;
    }

    toPlayer.normalize();
    const moveDir = toPlayer.clone().multiplyScalar(this.speed * dt);
    const newPos = this.mesh.position.clone().add(moveDir);

    const result = physics.checkCollision(newPos, 0.3, 1.5);
    if (!result.collided) {
      this.mesh.position.copy(newPos);
    }

    if (this.flying) {
      const targetY = playerPos.y + 1;
      this.mesh.position.y += (targetY - this.mesh.position.y) * dt * 2;
    }

    this.mesh.lookAt(new THREE.Vector3(playerPos.x, this.mesh.position.y, playerPos.z));
  }

  _attack(playerPos, physics, audio) {
    if (this.attackTimer > 0) return null;
    this.attackTimer = this.attackCooldown;

    if (audio && !audio.initialized) return null;

    if (this.attackType === 'melee') {
      return { type: 'melee', damage: this.damage, enemy: this };
    } else {
      const dir = new THREE.Vector3().subVectors(playerPos, this.mesh.position).normalize();
      dir.y += (Math.random() - 0.5) * 0.05;
      return {
        type: 'ranged',
        damage: this.damage,
        position: this.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0)),
        direction: dir.normalize(),
        speed: this.projSpeed,
        enemy: this
      };
    }
  }

  distanceTo(pos) {
    return this.mesh.position.distanceTo(pos);
  }
}

export class EnemyManager {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.enemies = [];
    this.projectiles = [];
  }

  spawnEnemy(type, position) {
    const enemy = new Enemy(type, position, this.scene);
    this.enemies.push(enemy);
    return enemy;
  }

  spawnWave(types, positions) {
    for (let i = 0; i < types.length; i++) {
      const pos = positions[i] || positions[0].clone().add(
        new THREE.Vector3((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8)
      );
      this.spawnEnemy(types[i], pos);
    }
  }

  clearEnemies() {
    for (const e of this.enemies) {
      this.scene.remove(e.mesh);
    }
    this.enemies = [];
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
    }
    this.projectiles = [];
  }

  damageNearbyEnemies(pos, radius, damage) {
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const dist = enemy.mesh.position.distanceTo(pos);
      if (dist < radius) {
        const falloff = 1 - (dist / radius);
        enemy.takeDamage(damage * falloff);
      }
    }
  }

  update(dt, playerPos, physics, obstacles, audio, player) {
    const results = [];

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      const result = enemy.update(dt, playerPos, physics, obstacles, audio);

      if (result === 'remove') {
        this.scene.remove(enemy.mesh);
        this.enemies.splice(i, 1);
        continue;
      }

      if (result && player && !player.isDead) {
        if (result.type === 'melee') {
          const dist = enemy.distanceTo(playerPos);
          if (dist < enemy.range + 0.5) {
            results.push(result);
            if (audio) audio.playHit();
          }
        } else if (result.type === 'ranged') {
          this._spawnProjectile(result);
          if (audio) audio.playShot('pistol');
        }
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      const movement = p.velocity.clone().multiplyScalar(dt);
      const newPos = p.mesh.position.clone().add(movement);

      const wallHit = physics.raycast(p.mesh.position, p.velocity.clone().normalize(), movement.length() + 0.2, [...physics.colliders]);
      if (wallHit) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      p.mesh.position.copy(newPos);

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (player && !player.isDead) {
        const dist = p.mesh.position.distanceTo(playerPos);
        if (dist < 0.8) {
          results.push({ type: 'projectile_hit', damage: p.damage });
          this.scene.remove(p.mesh);
          this.projectiles.splice(i, 1);
        }
      }
    }

    return results;
  }

  _spawnProjectile(data) {
    const geo = new THREE.SphereGeometry(0.08, 4, 4);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff4400 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(data.position);
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      velocity: data.direction.clone().multiplyScalar(data.speed),
      damage: data.damage,
      life: 3
    });
  }

  getAliveCount() {
    return this.enemies.filter(e => e.alive).length;
  }

  getAll() {
    return this.enemies;
  }
}

export { ENEMY_TYPES, Enemy };
