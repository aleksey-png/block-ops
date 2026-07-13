import * as THREE from 'three';

const TEX_CACHE = {};

function makeTex(color, size = 4) {
  const key = color + size;
  if (TEX_CACHE[key]) return TEX_CACHE[key];
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < size * size * 0.3; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.2})`;
    ctx.fillRect(Math.floor(Math.random() * size), Math.floor(Math.random() * size), 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = tex.wrapY = THREE.RepeatWrapping;
  TEX_CACHE[key] = tex;
  return tex;
}

function mat(color) {
  return new THREE.MeshLambertMaterial({ map: makeTex(color) });
}

const BLOCK_TYPES = {
  grass: { color: '#3a7a2e', name: 'Трава' },
  dirt: { color: '#6b4a2a', name: 'Земля' },
  stone: { color: '#666666', name: 'Камень' },
  wood: { color: '#8b6a3a', name: 'Дерево' },
  brick: { color: '#8b3a2a', name: 'Кирпич' },
  metal: { color: '#7a7a8a', name: 'Металл' },
  glass: { color: '#88aacc', name: 'Стекло' },
  concrete: { color: '#888880', name: 'Бетон' },
  sand: { color: '#c8b878', name: 'Песок' },
  water: { color: '#3366aa', name: 'Вода' }
};

export class World {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.floors = [];
    this.doors = [];
    this.furniture = [];
    this.blocks = [];
    this.wallMeshes = [];
    this.floorY = [];
    this.floorHeight = 3.5;
    this.buildingWidth = 40;
    this.buildingDepth = 30;
    this.rooms = [];
    this.itemSpawnPoints = [];
    this.enemySpawnPoints = [];
    this.lights = [];
  }

  generateBuilding() {
    this.clear();
    const wh = this.floorHeight;
    const bw = this.buildingWidth;
    const bd = this.buildingDepth;
    const totalFloors = 7;

    for (let f = 0; f < totalFloors; f++) {
      const baseY = f * wh - wh;
      this.floorY.push(baseY);

      this._makeFloorSlab(baseY, bw, bd);

      const floorName = f === 0 ? 'Подвал' : f <= 5 ? `${f} этаж` : 'Чердак';
      const rooms = this._generateFloorRooms(f, baseY, bw, bd);
      this.rooms.push(...rooms);

      this._makeStairs(f, baseY, wh, bw, bd);

      if (f === 2) this._makeElevator(baseY, wh, bw);
    }

    this._spawnLights();
  }

  _makeFloorSlab(y, w, d) {
    const geo = new THREE.BoxGeometry(w, 0.3, d);
    const m = new THREE.Mesh(geo, mat('#555550'));
    m.position.set(0, y - 0.15, 0);
    m.receiveShadow = false;
    this.scene.add(m);
    this.wallMeshes.push(m);
    this.physics.addCollider(m);
  }

  _generateFloorRooms(floor, baseY, bw, bd) {
    const rooms = [];
    const roomCount = 4 + Math.floor(Math.random() * 3);
    const corridorWidth = 3;
    const wh = this.floorHeight;

    const corridorGeo = new THREE.BoxGeometry(corridorWidth, wh - 0.3, bd - 2);
    const corridor = new THREE.Mesh(corridorGeo, mat('#4a4a45'));
    corridor.position.set(0, baseY + wh / 2 - 0.15, 0);
    this.scene.add(corridor);
    this.wallMeshes.push(corridor);

    for (let i = 0; i < roomCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const roomW = 6 + Math.random() * 4;
      const roomD = 5 + Math.random() * 3;
      const roomX = side * (corridorWidth / 2 + roomW / 2 + 0.3);
      const roomZ = (i / roomCount - 0.5) * (bd - roomD - 4);

      this._makeRoom(baseY, roomX, roomZ, roomW, roomD, wh, side);

      rooms.push({
        floor, x: roomX, z: roomZ, w: roomW, d: roomD,
        centerX: roomX, centerZ: roomZ,
        worldY: baseY
      });

      this.itemSpawnPoints.push(
        new THREE.Vector3(roomX, baseY + 1, roomZ),
        new THREE.Vector3(roomX + 1, baseY + 1, roomZ + 1)
      );
      this.enemySpawnPoints.push(
        new THREE.Vector3(roomX, baseY + 1, roomZ - 1)
      );

      this._makeFurniture(baseY, roomX, roomZ, roomW, roomD);
    }

    this._makeOuterWalls(baseY, bw, bd, wh);

    return rooms;
  }

  _makeRoom(baseY, x, z, w, d, wh, side) {
    const wallThick = 0.2;
    const wallMat = mat('#5a5550');

    const backGeo = new THREE.BoxGeometry(w, wh - 0.3, wallThick);
    const back = new THREE.Mesh(backGeo, wallMat);
    back.position.set(x, baseY + wh / 2 - 0.15, z + d / 2 * side);
    this.scene.add(back);
    this.wallMeshes.push(back);
    this.physics.addCollider(back);

    const sideGeo = new THREE.BoxGeometry(wallThick, wh - 0.3, d);
    const s1 = new THREE.Mesh(sideGeo, wallMat);
    s1.position.set(x - w / 2, baseY + wh / 2 - 0.15, z);
    this.scene.add(s1);
    this.wallMeshes.push(s1);
    this.physics.addCollider(s1);

    const s2 = new THREE.Mesh(sideGeo, wallMat);
    s2.position.set(x + w / 2, baseY + wh / 2 - 0.15, z);
    this.scene.add(s2);
    this.wallMeshes.push(s2);
    this.physics.addCollider(s2);

    const doorX = x + (side > 0 ? -w / 2 : w / 2);
    const doorZ = z;
    this._makeDoor(doorX, baseY, doorZ, side > 0 ? Math.PI / 2 : -Math.PI / 2);
  }

  _makeDoor(x, y, z, rotY) {
    const group = new THREE.Group();
    const doorGeo = new THREE.BoxGeometry(1.2, 2.4, 0.12);
    const doorMat = mat('#6b4423');
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.y = 1.2;
    group.add(door);

    const frameGeo = new THREE.BoxGeometry(1.4, 2.5, 0.15);
    const frameMat = mat('#3a3a35');
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.y = 1.25;
    frame.position.z = -0.05;
    group.add(frame);

    group.position.set(x, y, z);
    group.rotation.y = rotY;
    this.scene.add(group);

    this.doors.push({
      mesh: group,
      doorMesh: door,
      position: new THREE.Vector3(x, y, z),
      rotation: rotY,
      open: false,
      opening: false,
      angle: 0,
      targetAngle: Math.PI / 2
    });
  }

  _makeFurniture(baseY, rx, rz, rw, rd) {
    const types = ['table', 'chair', 'bed', 'shelf', 'crate'];
    const count = 1 + Math.floor(Math.random() * 3);

    for (let i = 0; i < count; i++) {
      const type = types[Math.floor(Math.random() * types.length)];
      const fx = rx + (Math.random() - 0.5) * (rw - 2);
      const fz = rz + (Math.random() - 0.5) * (rd - 2);
      let mesh;

      switch (type) {
        case 'table': {
          const g = new THREE.Group();
          const top = new THREE.Mesh(
            new THREE.BoxGeometry(1.2, 0.08, 0.7),
            mat('#7a5a30')
          );
          top.position.y = 0.75;
          g.add(top);
          for (let lx = -0.5; lx <= 0.5; lx += 1) {
            for (let lz = -0.25; lz <= 0.25; lz += 0.5) {
              const leg = new THREE.Mesh(
                new THREE.BoxGeometry(0.06, 0.75, 0.06),
                mat('#5a3a20')
              );
              leg.position.set(lx, 0.375, lz);
              g.add(leg);
            }
          }
          mesh = g;
          break;
        }
        case 'chair': {
          const g = new THREE.Group();
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.4), mat('#6a4a25'));
          seat.position.y = 0.45;
          g.add(seat);
          const back = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.05), mat('#6a4a25'));
          back.position.set(0, 0.65, -0.175);
          g.add(back);
          mesh = g;
          break;
        }
        case 'bed': {
          const g = new THREE.Group();
          const frame = new THREE.Mesh(new THREE.BoxGeometry(1, 0.35, 2), mat('#5a3a20'));
          frame.position.y = 0.175;
          g.add(frame);
          const mattress = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.15, 1.9), mat('#886644'));
          mattress.position.y = 0.425;
          g.add(mattress);
          const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.3), mat('#aaaaaa'));
          pillow.position.set(0, 0.55, -0.7);
          g.add(pillow);
          mesh = g;
          break;
        }
        case 'shelf': {
          const g = new THREE.Group();
          for (let sy = 0; sy < 3; sy++) {
            const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.3), mat('#6a4a25'));
            shelf.position.y = 0.4 + sy * 0.5;
            g.add(shelf);
          }
          const side1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.5, 0.3), mat('#5a3a20'));
          side1.position.set(-0.4, 0.75, 0);
          g.add(side1);
          const side2 = side1.clone();
          side2.position.x = 0.4;
          g.add(side2);
          mesh = g;
          break;
        }
        case 'crate': {
          const size = 0.5 + Math.random() * 0.5;
          mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mat('#8a7a50'));
          mesh.position.y = size / 2;
          break;
        }
      }

      if (mesh) {
        mesh.position.set(fx, baseY, fz);
        this.scene.add(mesh);
        this.furniture.push(mesh);
        if (mesh.isMesh) this.physics.addCollider(mesh);
        else if (mesh.children) {
          mesh.children.forEach(c => {
            if (c.isMesh) this.physics.addCollider(c);
          });
        }
      }
    }
  }

  _makeStairs(floor, baseY, wh, bw, bd) {
    if (floor >= 6) return;
    const stairX = -bw / 2 + 3;
    const stairZ = -bd / 2 + 3;
    const steps = 8;
    const stepH = wh / steps;
    const stepD = 0.4;

    for (let s = 0; s < steps; s++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, stepH * 0.5, stepD),
        mat('#555555')
      );
      step.position.set(
        stairX,
        baseY + s * stepH + stepH * 0.25,
        stairZ + s * stepD
      );
      this.scene.add(step);
      this.wallMeshes.push(step);
      this.physics.addCollider(step);
    }
  }

  _makeElevator(baseY, wh, bw) {
    const ex = bw / 2 - 4;
    const ez = 0;

    const shaftGeo = new THREE.BoxGeometry(2.5, wh, 2.5);
    const shaft = new THREE.Mesh(shaftGeo, mat('#4a4a50'));
    shaft.position.set(ex, baseY + wh / 2, ez);
    this.scene.add(shaft);
    this.wallMeshes.push(shaft);
    this.physics.addCollider(shaft);

    const cabGeo = new THREE.BoxGeometry(2, wh - 0.5, 2);
    const cab = new THREE.Mesh(cabGeo, mat('#3a3a40'));
    cab.position.set(ex, baseY + wh / 2, ez);
    cab.userData.isElevator = true;
    cab.userData.baseY = baseY;
    this.scene.add(cab);
  }

  _makeOuterWalls(baseY, bw, bd, wh) {
    const wallMat = mat('#55504a');
    const wallThick = 0.25;
    const hw = bw / 2;
    const hd = bd / 2;

    const walls = [
      { size: [bw, wh, wallThick], pos: [0, baseY + wh / 2, -hd] },
      { size: [bw, wh, wallThick], pos: [0, baseY + wh / 2, hd] },
      { size: [wallThick, wh, bd], pos: [-hw, baseY + wh / 2, 0] },
      { size: [wallThick, wh, bd], pos: [hw, baseY + wh / 2, 0] }
    ];

    walls.forEach(w => {
      const geo = new THREE.BoxGeometry(...w.size);
      const m = new THREE.Mesh(geo, wallMat);
      m.position.set(...w.pos);
      this.scene.add(m);
      this.wallMeshes.push(m);
      this.physics.addCollider(m);
    });
  }

  _spawnLights() {
    this.rooms.forEach(room => {
      const light = new THREE.PointLight(0xffddaa, 1.2, 15);
      light.position.set(room.centerX, room.worldY + 3, room.centerZ);
      this.scene.add(light);
      this.lights.push(light);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 4, 4),
        new THREE.MeshBasicMaterial({ color: 0xffddaa })
      );
      bulb.position.copy(light.position);
      this.scene.add(bulb);
    });

    this.corridorLights = [];
    for (let z = -12; z <= 12; z += 8) {
      const light = new THREE.PointLight(0xccccdd, 0.8, 12);
      light.position.set(0, 2.8, z);
      this.scene.add(light);
      this.corridorLights.push(light);
    }
  }

  toggleDoor(index) {
    if (index < 0 || index >= this.doors.length) return false;
    const door = this.doors[index];
    door.opening = !door.opening;
    return true;
  }

  findNearestDoor(pos, maxDist = 3) {
    let nearest = -1;
    let minDist = maxDist;
    for (let i = 0; i < this.doors.length; i++) {
      const d = pos.distanceTo(this.doors[i].position);
      if (d < minDist) {
        minDist = d;
        nearest = i;
      }
    }
    return nearest;
  }

  update(dt) {
    for (const door of this.doors) {
      if (door.opening && !door.open) {
        door.angle = Math.min(door.angle + dt * 2, door.targetAngle);
        door.doorMesh.rotation.y = door.angle;
        if (door.angle >= door.targetAngle) {
          door.open = true;
          door.opening = false;
        }
      } else if (door.opening && door.open) {
        door.angle = Math.max(door.angle - dt * 2, 0);
        door.doorMesh.rotation.y = door.angle;
        if (door.angle <= 0) {
          door.open = false;
          door.opening = false;
        }
      }
    }
  }

  placeBlock(pos, type) {
    const bt = BLOCK_TYPES[type];
    if (!bt) return null;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const m = new THREE.Mesh(geo, mat(bt.color));
    m.position.set(Math.floor(pos.x) + 0.5, Math.floor(pos.y) + 0.5, Math.floor(pos.z) + 0.5);
    this.scene.add(m);
    this.wallMeshes.push(m);
    this.physics.addCollider(m);
    this.blocks.push({ mesh: m, type });
    return m;
  }

  breakBlock(pos) {
    const target = new THREE.Vector3(Math.floor(pos.x) + 0.5, Math.floor(pos.y) + 0.5, Math.floor(pos.z) + 0.5);
    for (let i = this.blocks.length - 1; i >= 0; i--) {
      if (this.blocks[i].mesh.position.distanceTo(target) < 0.8) {
        this.scene.remove(this.blocks[i].mesh);
        this.blocks[i].mesh.geometry.dispose();
        this.physics.removeCollider(this.blocks[i].mesh);
        this.blocks.splice(i, 1);
        return true;
      }
    }
    return false;
  }

  getBlockType(index) {
    const keys = Object.keys(BLOCK_TYPES);
    return keys[index % keys.length];
  }

  getBlockTypeCount() {
    return Object.keys(BLOCK_TYPES).length;
  }

  clear() {
    this.wallMeshes.forEach(m => {
      this.scene.remove(m);
      if (m.geometry) m.geometry.dispose();
      this.physics.removeCollider(m);
    });
    this.furniture.forEach(m => this.scene.remove(m));
    this.doors.forEach(d => this.scene.remove(d.mesh));
    this.blocks.forEach(b => this.scene.remove(b.mesh));
    this.lights.forEach(l => this.scene.remove(l));
    this.wallMeshes = [];
    this.furniture = [];
    this.doors = [];
    this.blocks = [];
    this.lights = [];
    this.rooms = [];
    this.itemSpawnPoints = [];
    this.enemySpawnPoints = [];
    this.floorY = [];
    this.physics.clearColliders();
  }
}

export { BLOCK_TYPES };
