import * as THREE from 'three';

export class Boss {
  constructor(scene, position) {
    this.scene = scene;
    this.position = position.clone();
    this.hp = 3000;
    this.maxHp = 3000;
    this.phase = 1;
    this.alive = true;
    this.deathTimer = 0;
    this.attackTimer = 0;
    this.phaseTimer = 0;
    this.chargeTimer = 0;
    this.charging = false;
    this.chargeDir = new THREE.Vector3();
    this.summonCooldown = 0;
    this.mesh = this._createMesh();
    this.mesh.position.copy(position);
    this.hpBarGroup = this._createHpBar();
    this.mesh.add(this.hpBarGroup);
    scene.add(this.mesh);
  }

  _createMesh() {
    const g = new THREE.Group();

    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x664433 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2, 2.5, 1.5), bodyMat);
    body.position.y = 1.5;
    body.name = 'bossBody';
    g.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(1, 0.8, 0.8), bodyMat);
    head.position.y = 3.2;
    g.add(head);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2200 });
    const eye1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.1), eyeMat);
    eye1.position.set(-0.2, 3.3, -0.41);
    g.add(eye1);
    const eye2 = eye1.clone();
    eye2.position.x = 0.2;
    g.add(eye2);

    const armMat = new THREE.MeshLambertMaterial({ color: 0x553322 });
    for (let s = -1; s <= 1; s += 2) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2, 0.5), armMat);
      arm.position.set(s * 1.5, 1.5, 0);
      arm.name = s === -1 ? 'armL' : 'armR';
      g.add(arm);
    }

    const legMat = new THREE.MeshLambertMaterial({ color: 0x444433 });
    for (let s = -1; s <= 1; s += 2) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1, 0.5), legMat);
      leg.position.set(s * 0.6, 0, 0);
      g.add(leg);
    }

    return g;
  }

  _createHpBar() {
    const g = new THREE.Group();
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(3, 0.2),
      new THREE.MeshBasicMaterial({ color: 0x222222, side: THREE.DoubleSide })
    );
    g.add(bg);

    this.hpFillBar = new THREE.Mesh(
      new THREE.PlaneGeometry(2.98, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xee2222, side: THREE.DoubleSide })
    );
    g.add(this.hpFillBar);

    g.position.y = 4.5;
    return g;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp -= amount;
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
    }

    const pct = this.hp / this.maxHp;
    if (pct <= 0.10 && this.phase < 4) this.phase = 4;
    else if (pct <= 0.35 && this.phase < 3) this.phase = 3;
    else if (pct <= 0.65 && this.phase < 2) this.phase = 2;

    this._flashRed();
  }

  _flashRed() {
    this.mesh.traverse(child => {
      if (child.isMesh && child.material && child.material.color) {
        const orig = child.material.color.clone();
        child.material.color.set(0xff4444);
        setTimeout(() => {
          if (child.material) child.material.color.copy(orig);
        }, 80);
      }
    });
  }

  update(dt, playerPos, audio, enemies) {
    if (!this.alive) {
      this.deathTimer += dt;
      this.mesh.position.y -= dt * 0.3;
      this.mesh.rotation.x += dt * 0.8;
      if (this.deathTimer > 3) {
        return 'dead';
      }
      return null;
    }

    this.mesh.lookAt(new THREE.Vector3(playerPos.x, this.mesh.position.y, playerPos.z));
    this.hpBarGroup.lookAt(new THREE.Vector3(
      this.hpBarGroup.parent.position.x,
      this.hpBarGroup.parent.position.y + 10,
      this.hpBarGroup.parent.position.z
    ));

    const hpPct = this.hp / this.maxHp;
    this.hpFillBar.scale.x = Math.max(hpPct, 0.01);
    this.hpFillBar.position.x = -1.49 * (1 - hpPct);

    this.attackTimer -= dt;

    const distToPlayer = this.mesh.position.distanceTo(playerPos);
    let result = null;

    switch (this.phase) {
      case 1:
        result = this._phase1(dt, playerPos, distToPlayer, audio);
        break;
      case 2:
        result = this._phase2(dt, playerPos, distToPlayer, audio);
        break;
      case 3:
        result = this._phase3(dt, playerPos, distToPlayer, audio, enemies);
        break;
      case 4:
        result = this._phase4(dt, playerPos, distToPlayer, audio);
        break;
    }

    return result;
  }

  _phase1(dt, playerPos, dist, audio) {
    if (this.charging) {
      this.chargeTimer -= dt;
      const newPos = this.mesh.position.clone().add(this.chargeDir.clone().multiplyScalar(12 * dt));
      this.mesh.position.copy(newPos);
      if (this.chargeTimer <= 0) {
        this.charging = false;
        this.attackTimer = 1.5;
      }
      return null;
    }

    if (this.attackTimer <= 0 && dist < 25) {
      this.charging = true;
      this.chargeTimer = 0.8;
      this.chargeDir = new THREE.Vector3().subVectors(playerPos, this.mesh.position).normalize();
      this.chargeDir.y = 0;
      this.attackTimer = 3;
      if (audio) audio.playShot('rocket');
    }
    return null;
  }

  _phase2(dt, playerPos, dist, audio) {
    if (this.attackTimer <= 0) {
      this.attackTimer = 2;
      if (audio) audio.playShot('rocket');
      const result = { type: 'spit', projectiles: [] };
      for (let i = 0; i < 5; i++) {
        const angle = (i - 2) * 0.2;
        const dir = new THREE.Vector3().subVectors(playerPos, this.mesh.position).normalize();
        dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
        dir.y += (Math.random() - 0.5) * 0.1;
        result.projectiles.push({
          position: this.mesh.position.clone().add(new THREE.Vector3(0, 3, 0)),
          direction: dir.normalize(),
          damage: 15,
          speed: 12
        });
      }
      return result;
    }
    return this._phase1(dt, playerPos, dist, audio);
  }

  _phase3(dt, playerPos, dist, audio, enemies) {
    this.summonCooldown -= dt;
    if (this.summonCooldown <= 0) {
      this.summonCooldown = 5;
      const result = { type: 'summon', count: 3 };
      return result;
    }
    return this._phase2(dt, playerPos, dist, audio);
  }

  _phase4(dt, playerPos, dist, audio) {
    this.phaseTimer += dt;
    const enrageSpeed = 5;

    if (this.charging) {
      this.chargeTimer -= dt;
      const newPos = this.mesh.position.clone().add(this.chargeDir.clone().multiplyScalar(20 * dt));
      this.mesh.position.copy(newPos);
      if (this.chargeTimer <= 0) {
        this.charging = false;
        this.attackTimer = 0.5;
      }
      return null;
    }

    if (this.attackTimer <= 0 && dist < 30) {
      this.charging = true;
      this.chargeTimer = 0.5;
      this.chargeDir = new THREE.Vector3().subVectors(playerPos, this.mesh.position).normalize();
      this.chargeDir.y = 0;
      this.attackTimer = 1.5;
      if (audio) audio.playShot('rocket');
    }

    const toPlayer = new THREE.Vector3().subVectors(playerPos, this.mesh.position).normalize();
    toPlayer.y = 0;
    this.mesh.position.add(toPlayer.multiplyScalar(enrageSpeed * dt));

    return this._phase3(dt, playerPos, dist, audio, null);
  }

  getHealthPercent() {
    return this.hp / this.maxHp;
  }

  removeFromScene() {
    this.scene.remove(this.mesh);
    this.mesh.traverse(child => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
  }
}
