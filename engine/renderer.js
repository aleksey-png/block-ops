import * as THREE from 'three';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1a2e);
    this.scene.fog = new THREE.Fog(0x1a1a2e, 8, 60);

    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 100);
    this.camera.position.set(0, 1.7, 0);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.4;

    this.flashlight = new THREE.SpotLight(0xffeedd, 3, 30, Math.PI / 4, 0.4, 1.5);
    this.flashlight.castShadow = false;
    this.flashlightTarget = new THREE.Object3D();
    this.flashlight.target = this.flashlightTarget;
    this.flashlight.visible = true;
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);

    this.ambientLight = new THREE.AmbientLight(0x444466, 0.8);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0x665544, 0.7);
    this.dirLight.position.set(10, 20, 10);
    this.scene.add(this.dirLight);

    this.muzzleFlash = new THREE.PointLight(0xffaa00, 0, 8);
    this.scene.add(this.muzzleFlash);

    this.clock = new THREE.Clock();
    this.screenShake = 0;
    this.shakeDuration = 0;
    this.shakeOffset = new THREE.Vector3();

    window.addEventListener('resize', () => this.onResize());
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  update(dt) {
    if (this.shakeDuration > 0) {
      this.shakeDuration -= dt;
      const intensity = this.shakeDuration * 2;
      this.shakeOffset.set(
        (Math.random() - 0.5) * intensity,
        (Math.random() - 0.5) * intensity * 0.5,
        0
      );
    } else {
      this.shakeOffset.set(0, 0, 0);
    }

    if (this.screenShake > 0.01) {
      this.screenShake *= 0.85;
    } else {
      this.screenShake = 0;
    }

    this.muzzleFlash.intensity *= 0.8;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  updateFlashlight(pos, dir) {
    if (!this.flashlight.visible) return;
    this.flashlight.position.copy(pos);
    this.flashlightTarget.position.copy(pos).add(dir.clone().multiplyScalar(10));
  }

  toggleFlashlight() {
    this.flashlight.visible = !this.flashlight.visible;
    return this.flashlight.visible;
  }

  flashMuzzle(pos, color = 0xffaa00) {
    this.muzzleFlash.color.set(color);
    this.muzzleFlash.position.copy(pos);
    this.muzzleFlash.intensity = 5;
  }

  addMuzzleFlash(pos, color) {
    this.flashMuzzle(pos, color);
  }

  shake(amount = 0.3) {
    this.screenShake = amount;
  }

  shakeCamera(intensity = 0.1, duration = 0.1) {
    this.shakeDuration = duration;
    this.shakeOffset.set(
      (Math.random() - 0.5) * intensity,
      (Math.random() - 0.5) * intensity * 0.5,
      0
    );
  }

  setFogColor(color) {
    const c = (color instanceof THREE.Color) ? color : new THREE.Color(color);
    this.scene.background.copy(c);
    this.scene.fog.color.copy(c);
  }

  addToScene(obj) {
    this.scene.add(obj);
  }

  setQuality(level) {
    if (level === 'low') {
      this.renderer.setPixelRatio(1);
      this.scene.fog.far = 35;
      this.renderer.shadowMap.enabled = false;
    } else if (level === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.scene.fog.far = 60;
      this.renderer.shadowMap.enabled = true;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.scene.fog.far = 80;
      this.renderer.shadowMap.enabled = true;
    }
  }

  add(obj) { this.scene.add(obj); }
  remove(obj) { this.scene.remove(obj); }
}
