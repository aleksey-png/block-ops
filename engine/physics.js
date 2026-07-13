import * as THREE from 'three';

export class Physics {
  constructor() {
    this.colliders = [];
    this.gravity = -15;
    this.playerHeight = 1.7;
    this.playerRadius = 0.3;
  }

  addCollider(mesh, isStatic = true) {
    const box = new THREE.Box3().setFromObject(mesh);
    const entry = { mesh, box, isStatic, velocity: new THREE.Vector3() };
    this.colliders.push(entry);
    return entry;
  }

  removeCollider(mesh) {
    this.colliders = this.colliders.filter(c => c.mesh !== mesh);
  }

  clearColliders() {
    this.colliders = [];
  }

  addBox(min, max, isStatic = true) {
    const box = new THREE.Box3(new THREE.Vector3(min.x, min.y, min.z), new THREE.Vector3(max.x, max.y, max.z));
    const entry = { mesh: null, box, isStatic, velocity: new THREE.Vector3(), isPrimitive: true, min: min.clone(), max: max.clone() };
    this.colliders.push(entry);
    return entry;
  }

  removeBox(entry) {
    this.colliders = this.colliders.filter(c => c !== entry);
  }

  updateBox(entry, min, max) {
    entry.min.copy(min);
    entry.max.copy(max);
    entry.box.set(min, max);
  }

  checkCollision(pos, radius, height) {
    const playerMin = new THREE.Vector3(pos.x - radius, pos.y - height, pos.z - radius);
    const playerMax = new THREE.Vector3(pos.x + radius, pos.y + 0.1, pos.z + radius);
    const playerBox = new THREE.Box3(playerMin, playerMax);

    let result = { collided: false, normal: new THREE.Vector3(), box: null };

    for (const c of this.colliders) {
      if (playerBox.intersectsBox(c.box)) {
        result.collided = true;
        result.box = c.box;
        const overlap = this.getOverlap(playerBox, c.box);
        if (overlap) {
          result.normal.add(overlap);
        }
      }
    }
    return result;
  }

  getOverlap(a, b) {
    const aCenter = a.getCenter(new THREE.Vector3());
    const bCenter = b.getCenter(new THREE.Vector3());
    const diff = aCenter.clone().sub(bCenter);

    const aSize = a.getSize(new THREE.Vector3());
    const bSize = b.getSize(new THREE.Vector3());

    const overlapX = (aSize.x + bSize.x) / 2 - Math.abs(diff.x);
    const overlapY = (aSize.y + bSize.y) / 2 - Math.abs(diff.y);
    const overlapZ = (aSize.z + bSize.z) / 2 - Math.abs(diff.z);

    if (overlapX <= 0 || overlapY <= 0 || overlapZ <= 0) return null;

    if (overlapX < overlapY && overlapX < overlapZ) {
      return new THREE.Vector3(overlapX * Math.sign(diff.x), 0, 0);
    } else if (overlapY < overlapZ) {
      return new THREE.Vector3(0, overlapY * Math.sign(diff.y), 0);
    } else {
      return new THREE.Vector3(0, 0, overlapZ * Math.sign(diff.z));
    }
  }

  slideMove(position, velocity, dt) {
    const steps = [
      new THREE.Vector3(velocity.x * dt, 0, 0),
      new THREE.Vector3(0, 0, velocity.z * dt),
      new THREE.Vector3(0, velocity.y * dt, 0)
    ];

    for (const step of steps) {
      const testPos = position.clone().add(step);
      const col = this.checkCollision(testPos, this.playerRadius, this.playerHeight);
      if (!col.collided) {
        position.copy(testPos);
      } else {
        const pushback = col.normal.clone().normalize().multiplyScalar(0.01);
        const pushPos = position.clone().add(step).add(pushback);
        const col2 = this.checkCollision(pushPos, this.playerRadius, this.playerHeight);
        if (!col2.collided) {
          position.copy(pushPos);
        }
      }
    }
    return position;
  }

  raycast(origin, direction, maxDist = 50, targets) {
    const meshes = (targets || this.colliders).filter(c => c && c.mesh).map(c => c.mesh);
    const raycaster = new THREE.Raycaster(origin, direction, 0, maxDist);
    const hits = raycaster.intersectObjects(meshes, true);
    if (hits.length > 0) return hits[0];
    return null;
  }

  raycastAll(origin, direction, maxDist = 50) {
    const meshes = this.colliders.filter(c => c.mesh).map(c => c.mesh);
    const raycaster = new THREE.Raycaster(origin, direction, 0, maxDist);
    return raycaster.intersectObjects(meshes, true);
  }

  hasLineOfSight(from, to, obstacles) {
    const dir = new THREE.Vector3().subVectors(to, from);
    const dist = dir.length();
    dir.normalize();

    const raycaster = new THREE.Raycaster(from, dir, 0, dist);

    if (obstacles && obstacles.length > 0) {
      const obstacleMeshes = [];
      for (const o of obstacles) {
        if (o && o.isMesh) obstacleMeshes.push(o);
        else if (o && o.children) {
          o.traverse(child => { if (child.isMesh) obstacleMeshes.push(child); });
        }
      }
      if (obstacleMeshes.length > 0) {
        const hits = raycaster.intersectObjects(obstacleMeshes, false);
        if (hits.length > 0 && hits[0].distance < dist) return false;
      }
    }

    const wallMeshes = this.colliders.filter(c => c.mesh).map(c => c.mesh);
    if (wallMeshes.length > 0) {
      const hits = raycaster.intersectObjects(wallMeshes, false);
      if (hits.length > 0 && hits[0].distance < dist) return false;
    }

    return true;
  }

  pointInBlock(pos) {
    for (const c of this.colliders) {
      if (c.isStatic && c.box.containsPoint(pos)) return c;
    }
    return null;
  }
}
