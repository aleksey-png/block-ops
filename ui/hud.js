export class HUD {
  constructor() {
    this.minimapCtx = null;
    const mc = document.getElementById('minimapCanvas');
    if (mc) this.minimapCtx = mc.getContext('2d');
    this.notifications = [];
  }

  update(game) {
    if (!game.player || !game.weaponSystem) return;
    const p = game.player;
    const w = game.weaponSystem.getDisplayInfo();

    this._updateBar('hpFill', 'hpText', p.health, p.maxHealth, Math.round(p.health));
    this._updateBar('armorFill', 'armorText', p.armor, p.maxArmor, Math.round(p.armor));
    this._updateBar('staminaFill', null, p.stamina, p.maxStamina);

    document.getElementById('ammoCurrent').textContent = p.isDead ? '--' : w.ammo;
    document.getElementById('ammoReserve').textContent = w.reserve;
    document.getElementById('weaponName').textContent = w.name;
    document.getElementById('weaponIcon').textContent = w.icon;
    document.getElementById('killCount').textContent = p.kills;

    const xpPct = p.xp / p.xpToNext * 100;
    const xpFill = document.getElementById('xpFill');
    if (xpFill) xpFill.style.width = xpPct + '%';

    if (game.enemyManager) {
      const alive = game.enemyManager.getAliveCount();
      if (alive > 0) {
        document.getElementById('killCount').textContent = `${p.kills} [${alive} left]`;
      }
    }
  }

  _updateBar(fillId, textId, value, max, display) {
    const fill = document.getElementById(fillId);
    const text = document.getElementById(textId);
    if (fill) fill.style.width = Math.max(0, (value / max) * 100) + '%';
    if (text && display !== undefined) text.textContent = display;
  }

  updateMinimap(player, enemies, world) {
    if (!this.minimapCtx) return;
    const ctx = this.minimapCtx;
    const w = 140, h = 140;
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, w, h);

    const scale = 2;
    const cx = w / 2;
    const cy = h / 2;
    const px = player.position.x;
    const pz = player.position.z;

    ctx.fillStyle = '#333';
    for (const room of world.rooms) {
      const rx = (room.x - px) * scale + cx;
    const ry = (room.z - pz) * scale + cy;
      if (rx > -50 && rx < w + 50 && ry > -50 && ry < h + 50) {
        ctx.fillRect(rx - room.w / 2 * scale, ry - room.d / 2 * scale, room.w * scale, room.d * scale);
      }
    }

    if (enemies) {
      for (const e of enemies.getAll()) {
        if (!e.alive) continue;
        const ex = (e.mesh.position.x - px) * scale + cx;
        const ey = (e.mesh.position.z - pz) * scale + cy;
        if (ex > 0 && ex < w && ey > 0 && ey < h) {
          ctx.fillStyle = '#f44';
          ctx.fillRect(ex - 2, ey - 2, 4, 4);
        }
      }
    }

    ctx.fillStyle = '#4f4';
    ctx.fillRect(cx - 3, cy - 3, 6, 6);

    ctx.strokeStyle = '#555';
    ctx.strokeRect(0, 0, w, h);
  }

  showDamageOverlay() {
    const overlay = document.getElementById('damageOverlay');
    if (overlay) {
      overlay.style.opacity = '0.6';
      setTimeout(() => overlay.style.opacity = '0', 150);
    }
  }

  updateBossBar(boss) {
    const bar = document.getElementById('bossBar');
    if (!bar) return;
    if (!boss || !boss.alive) {
      bar.style.display = 'none';
      return;
    }
    bar.style.display = 'block';
    const fill = document.getElementById('bossFill');
    if (fill) fill.style.width = (boss.getHealthPercent() * 100) + '%';
  }

  showNotification(text) {
    const container = document.getElementById('notifications');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'notif';
    el.textContent = text;
    container.appendChild(el);
    setTimeout(() => el.remove(), 2500);
  }

  show(b) {
    document.getElementById('hud').style.display = b ? 'block' : 'none';
  }

  showControls(b) {
    document.getElementById('controls').style.display = b ? 'block' : 'none';
  }
}
