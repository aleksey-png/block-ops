import * as THREE from 'three';

export class Player {
  constructor() {
    this.position = new THREE.Vector3(0, 1.7, 0);
    this.rotation = { x: 0, y: 0 };
    this.velocity = new THREE.Vector3();
    this.radius = 0.4;
    this.height = 1.7;
    this.speed = 5;
    this.sprintSpeed = 8;
    this.jumpForce = 7;
    this.onGround = true;
    this.crouching = false;
    this.stamina = 100;
    this.maxStamina = 100;
    this.staminaRegen = 15;
    this.maxStepHeight = 0.6;

    this.maxHealth = 100;
    this.health = 100;
    this.armor = 0;
    this.maxArmor = 100;

    this.armorSlots = {
      light: null,
      heavy: null,
      shield: null,
      bio: null,
      exo: null
    };
    this.shieldHP = 0;
    this.regenRate = 0;

    this.xp = 0;
    this.level = 1;
    this.xpToNext = 100;
    this.skillPoints = 0;

    this.skills = {
      maxHealth: 0,
      speed: 0,
      damage: 0,
      reloadSpeed: 0,
      stamina: 0,
      armor: 0
    };

    this.kills = 0;
    this.isDead = false;

    this.mesh = this.createMesh();
    this.cameraHolder = new THREE.Object3D();
    this.cameraHolder.position.set(0, 0, 0);
    this.mesh.add(this.cameraHolder);
  }

  createMesh() {
    const group = new THREE.Group();

    const bodyGeo = new THREE.BoxGeometry(0.5, 0.8, 0.3);
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x445566 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = -0.5;
    body.name = 'playerBody';
    group.add(body);

    const headGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
    const headMat = new THREE.MeshLambertMaterial({ color: 0xddbb99 });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = -0.05;
    group.add(head);

    group.position.copy(this.position);
    return group;
  }

  applyArmorEffects() {
    this.armor = 0;
    this.shieldHP = 0;
    this.regenRate = 0;
    this.speed = 5 + this.skills.speed * 0.5;

    if (this.armorSlots.light) this.armor += 20 + this.skills.armor * 5;
    if (this.armorSlots.heavy) this.armor += 40 + this.skills.armor * 5;
    if (this.armorSlots.shield) this.shieldHP = 50;
    if (this.armorSlots.bio) this.regenRate = 2;
    if (this.armorSlots.exo) this.speed *= 1.3;

    this.maxHealth = 100 + this.skills.maxHealth * 10;
  }

  takeDamage(amount, type = 'physical') {
    if (this.isDead) return;

    let dmg = amount;

    if (this.armorSlots.heavy && type === 'explosion') {
      dmg *= 0.3;
    } else if (this.armorSlots.light && type === 'physical') {
      dmg *= 0.5;
    }

    if (this.shieldHP > 0) {
      const absorbed = Math.min(this.shieldHP, dmg);
      this.shieldHP -= absorbed;
      dmg -= absorbed;
    }

    if (this.armor > 0 && dmg > 0) {
      const absorbed = Math.min(this.armor * 0.5, dmg);
      this.armor -= absorbed * 0.5;
      dmg -= absorbed;
    }

    this.health -= dmg;
    if (this.health <= 0) {
      this.health = 0;
      this.isDead = true;
    }
  }

  heal(amount) {
    this.health = Math.min(this.health + amount, this.maxHealth);
  }

  addXP(amount) {
    this.xp += amount;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      this.skillPoints++;
      this.xpToNext = Math.floor(100 * Math.pow(1.5, this.level - 1));
      this.applyArmorEffects();
    }
  }

  upgradeSkill(skill) {
    if (this.skillPoints <= 0) return false;
    if (this.skills[skill] === undefined) return false;
    this.skills[skill]++;
    this.skillPoints--;
    this.applyArmorEffects();
    return true;
  }

  equipArmor(slot, item) {
    this.armorSlots[slot] = item;
    this.applyArmorEffects();
  }

  unequipArmor(slot) {
    this.armorSlots[slot] = null;
    this.applyArmorEffects();
  }

  getDamageMultiplier() {
    return 1 + this.skills.damage * 0.1;
  }

  getReloadSpeedMultiplier() {
    return 1 - this.skills.reloadSpeed * 0.08;
  }

  update(dt, input, physics, walls, floorYArray) {
    if (this.isDead) return;

    if (this.regenRate > 0 && this.health < this.maxHealth) {
      this.health = Math.min(this.health + this.regenRate * dt, this.maxHealth);
    }

    if (this.armorSlots.shield && this.shieldHP < 50) {
      this.shieldHP = Math.min(this.shieldHP + 3 * dt, 50);
    }

    const moveSpeed = (input.sprinting && this.stamina > 0) ? this.sprintSpeed : this.speed;
    const forward = new THREE.Vector3(-Math.sin(this.rotation.y), 0, -Math.cos(this.rotation.y));
    const right = new THREE.Vector3(Math.cos(this.rotation.y), 0, -Math.sin(this.rotation.y));

    const moveDir = new THREE.Vector3();
    if (input.forward) moveDir.add(forward);
    if (input.backward) moveDir.sub(forward);
    if (input.left) moveDir.sub(right);
    if (input.right) moveDir.add(right);

    if (moveDir.length() > 0) {
      moveDir.normalize();
      if (input.sprinting && this.stamina > 0) {
        this.stamina -= 20 * dt;
        if (this.stamina < 0) this.stamina = 0;
      }
    } else {
      this.stamina = Math.min(this.stamina + this.staminaRegen * dt, this.maxStamina);
    }

    const oldPos = this.position.clone();

    this.position.x += moveDir.x * moveSpeed * dt;
    this.position.z += moveDir.z * moveSpeed * dt;

    const collisionResult = physics.checkCollision(this.position, this.radius, this.height);
    if (collisionResult.collided) {
      this.position.x = oldPos.x;
      this.position.z = oldPos.z;

      const stepUp = this._tryStepUp(oldPos, moveDir, moveSpeed, dt, physics);
      if (stepUp) {
        this.position.copy(stepUp);
      }
    }

    if (input.jump && this.onGround) {
      this.velocity.y = this.jumpForce;
      this.onGround = false;
    }

    this.velocity.y += physics.gravity * dt;
    this.position.y += this.velocity.y * dt;

    this.onGround = false;
    this._resolveVerticalCollision(physics, floorYArray);

    this.rotation.y += input.lookX || 0;
    this.rotation.x += input.lookY || 0;
    this.rotation.x = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.rotation.x));

    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.rotation.y;

    this.cameraHolder.rotation.x = this.rotation.x;
    this.cameraHolder.position.set(0, 0, 0);
  }

  _resolveVerticalCollision(physics, floorYArray) {
    const feetY = this.position.y - this.height;

    if (floorYArray && floorYArray.length > 0) {
      for (const fy of floorYArray) {
        if (feetY < fy + 0.15 && feetY > fy - 1.0 && this.velocity.y <= 0) {
          const playerBottom = fy + 0.15;
          if (this.position.y - this.height < playerBottom) {
            this.position.y = playerBottom + this.height;
            this.velocity.y = 0;
            this.onGround = true;
            return;
          }
        }
      }
    }

    const collisionBelow = physics.checkCollision(
      new THREE.Vector3(this.position.x, this.position.y - 0.1, this.position.z),
      this.radius, this.height
    );

    if (collisionBelow.collided && this.velocity.y <= 0) {
      this.velocity.y = 0;
      this.onGround = true;
      const box = collisionBelow.box;
      this.position.y = box.max.y + this.height + 0.01;
      return;
    }

    const collisionAbove = physics.checkCollision(
      new THREE.Vector3(this.position.x, this.position.y + 0.3, this.position.z),
      this.radius, 0.1
    );
    if (collisionAbove.collided && this.velocity.y > 0) {
      this.velocity.y = 0;
    }

    if (this.position.y - this.height < -2) {
      this.position.y = -2 + this.height;
      this.velocity.y = 0;
      this.onGround = true;
    }
  }

  _tryStepUp(oldPos, moveDir, moveSpeed, dt, physics) {
    const stepTests = [0.3, this.maxStepHeight];
    for (const stepH of stepTests) {
      const testPos = new THREE.Vector3(
        oldPos.x + moveDir.x * moveSpeed * dt,
        oldPos.y + stepH,
        oldPos.z + moveDir.z * moveSpeed * dt
      );

      const highCheck = physics.checkCollision(testPos, this.radius, this.height);
      if (!highCheck.collided) {
        const landCheck = physics.checkCollision(
          new THREE.Vector3(testPos.x, testPos.y - stepH - 0.05, testPos.z),
          this.radius, this.height
        );
        if (!landCheck.collided) {
          return testPos;
        }
      }
    }
    return null;
  }

  getCameraPosition() {
    const offset = new THREE.Vector3(0, 0, 0);
    offset.applyEuler(new THREE.Euler(this.rotation.x, this.rotation.y, 0, 'YXZ'));
    return this.position.clone().add(offset);
  }

  getForwardDirection() {
    const dir = new THREE.Vector3(0, 0, -1);
    dir.applyEuler(new THREE.Euler(0, this.rotation.y, 0));
    return dir;
  }

  getAimDirection() {
    const dir = new THREE.Vector3(0, 0, -1);
    dir.applyEuler(new THREE.Euler(this.rotation.x, this.rotation.y, 0, 'YXZ'));
    return dir;
  }

  respawn(pos) {
    this.position.copy(pos);
    this.health = this.maxHealth;
    this.isDead = false;
    this.velocity.set(0, 0, 0);
  }

  serialize() {
    return {
      position: { x: this.position.x, y: this.position.y, z: this.position.z },
      rotation: { x: this.rotation.x, y: this.rotation.y },
      health: this.health,
      maxHealth: this.maxHealth,
      armor: this.armor,
      armorSlots: { ...this.armorSlots },
      shieldHP: this.shieldHP,
      xp: this.xp,
      level: this.level,
      xpToNext: this.xpToNext,
      skillPoints: this.skillPoints,
      skills: { ...this.skills },
      kills: this.kills,
      stamina: this.stamina,
      maxStamina: this.maxStamina
    };
  }

  deserialize(data) {
    if (!data) return;
    this.position.set(data.position.x, data.position.y, data.position.z);
    this.rotation.x = data.rotation.x;
    this.rotation.y = data.rotation.y;
    this.health = data.health || 100;
    this.maxHealth = data.maxHealth || 100;
    this.armor = data.armor || 0;
    this.armorSlots = data.armorSlots || this.armorSlots;
    this.shieldHP = data.shieldHP || 0;
    this.xp = data.xp || 0;
    this.level = data.level || 1;
    this.xpToNext = data.xpToNext || 100;
    this.skillPoints = data.skillPoints || 0;
    this.skills = data.skills || this.skills;
    this.kills = data.kills || 0;
    this.stamina = data.stamina || 100;
    this.maxStamina = data.maxStamina || 100;
    this.isDead = false;
    this.applyArmorEffects();
  }
}
