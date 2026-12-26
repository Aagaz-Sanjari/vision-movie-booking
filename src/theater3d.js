/* ============================================================================
   VISION — Real-Time 3D Cinema Auditorium & Animated Camera Fly-In Engine
   Pure HTML5 Canvas 3D renderer with:
     • Exact perspective projection & curved cylindrical IMAX screen mesh
     • Sweeping balcony-to-chair fly-in animation & smooth seat-to-seat glide
     • Dynamic screen-bounce lighting cast onto ceiling baffles, walls & seats
     • Stepped stadium tiers, LED aisle strips, EXIT signs & projector beam
     • Foreground seatbacks, cupholders & subtle seated audience silhouettes
     • Interactive drag look-around, Dolby Atmos spatial wave overlay & ratios
   ============================================================================ */

(function () {
  const { ROOM, getScreenPoint, seats, seatsById, rows } = window.VisionApp.Data;
  const { LiveScreenRenderer } = window.VisionApp.Posters;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutQuint(t) {
    return 1 - Math.pow(1 - t, 5);
  }

  // Exact affine textured triangle helper (slightly expanded edges eliminate seams)
  function drawTexturedTri(ctx, img, sx0, sy0, sx1, sy1, sx2, sy2, dx0, dy0, dx1, dy1, dx2, dy2) {
    const denom = (sx1 - sx0) * (sy2 - sy0) - (sx2 - sx0) * (sy1 - sy0);
    if (Math.abs(denom) < 0.0001) return;

    // Slight outward expansion from centroid to prevent hairline subpixel cracks
    const cx = (dx0 + dx1 + dx2) / 3;
    const cy = (dy0 + dy1 + dy2) / 3;
    const expand = (px, py) => {
      const vx = px - cx;
      const vy = py - cy;
      const len = Math.hypot(vx, vy) || 1;
      return [px + (vx / len) * 0.65, py + (vy / len) * 0.65];
    };
    const [ex0, ey0] = expand(dx0, dy0);
    const [ex1, ey1] = expand(dx1, dy1);
    const [ex2, ey2] = expand(dx2, dy2);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ex0, ey0);
    ctx.lineTo(ex1, ey1);
    ctx.lineTo(ex2, ey2);
    ctx.closePath();
    ctx.clip();

    const a = ((dx1 - dx0) * (sy2 - sy0) - (dx2 - dx0) * (sy1 - sy0)) / denom;
    const b = ((dy1 - dy0) * (sy2 - sy0) - (dy2 - dy0) * (sy1 - sy0)) / denom;
    const c = ((dx2 - dx0) * (sx1 - sx0) - (dx1 - dx0) * (sx2 - sx0)) / denom;
    const d = ((dy2 - dy0) * (sx1 - sx0) - (dy1 - dy0) * (sx2 - sx0)) / denom;
    const e = dx0 - a * sx0 - c * sy0;
    const f = dy0 - b * sx0 - d * sy0;

    ctx.transform(a, b, c, d, e, f);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  class Theater3D {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.callbacks = callbacks || {};
      this.screenRenderer = new LiveScreenRenderer();

      this.width = 960;
      this.height = 540;
      this.dpr = 1;

      this.movie = window.VisionApp.Data.MOVIES[0];
      this.occupied = new Set();
      this.selected = new Set();
      this.bookedByMe = new Set();
      this.activeSeat = seatsById["H8"];
      this.compareSeatId = null;

      this.lightsMode = "movie"; // 'movie' | 'preshow' | 'house'
      this.lightLevel = 0.08; // animated smoothly toward target
      this.aspectMode = "imax"; // 'imax' | 'scope'
      this.showAtmos = false;
      this.isPlaying = true;
      this.overviewMode = false;

      // Camera state (world coords in meters + Euler angles in radians)
      this.cam = { x: 0, y: 8.8, z: 21.8, yaw: 0, pitch: -0.18, fov: 66 };
      this.anim = null; // active fly-in or seat-to-seat tween

      // User interactive look-around offset
      this.lookYaw = 0;
      this.lookPitch = 0;
      this.targetLookYaw = 0;
      this.targetLookPitch = 0;
      this.dragging = false;
      this.dragMoved = false;
      this.lastPointer = { x: 0, y: 0 };

      // Dust motes inside projector beam
      this.motes = Array.from({ length: 48 }, (_, i) => ({
        u: ((i * 37) % 100) / 100,
        v: ((i * 61) % 100) / 100,
        z: 1.5 + ((i * 53) % 180) / 10,
        spd: 0.14 + (i % 5) * 0.05,
        phase: i * 1.4,
      }));

      // Deterministic head silhouettes offsets for realistic occupied seats
      this.headSeeds = {};
      seats.forEach((s, idx) => {
        this.headSeeds[s.id] = {
          heightVar: ((idx * 17) % 11 - 5) * 0.015,
          leanVar: ((idx * 23) % 9 - 4) * 0.018,
          phase: idx * 0.9,
        };
      });

      this.movieTime = 0;
      this.clock = 0;
      this.lastTs = performance.now();
      this.screenBounds = []; // projected screen hitboxes
      this.seatHitboxes = [];

      // Cached dominant bounce color (smoothed)
      this.bounce = { r: 218, g: 176, b: 108 };

      this._bindEvents();
      this.resize();
      this._rafId = requestAnimationFrame((ts) => this._loop(ts));
    }

    destroy() {
      if (this._rafId) cancelAnimationFrame(this._rafId);
      window.removeEventListener("resize", this._onResize);
    }

    _bindEvents() {
      this._onResize = () => this.resize();
      window.addEventListener("resize", this._onResize);

      this.canvas.addEventListener("pointerdown", (e) => {
        this.dragging = true;
        this.dragMoved = false;
        this.lastPointer = { x: e.clientX, y: e.clientY };
        this.canvas.setPointerCapture(e.pointerId);
      });

      this.canvas.addEventListener("pointermove", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        if (!this.dragging) {
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          let overSeat = false;
          if (this.overviewMode) {
            for (let i = this.seatHitboxes.length - 1; i >= 0; i--) {
              const hb = this.seatHitboxes[i];
              if (mx >= hb.x1 && mx <= hb.x2 && my >= hb.y1 && my <= hb.y2) {
                overSeat = true;
                break;
              }
            }
          }
          if (this.canvas.parentElement) {
            this.canvas.parentElement.classList.toggle("hovering-seat", overSeat);
          }

          // Very subtle head-tilt parallax when moving pointer without dragging
          const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
          const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
          if (!this.anim && !this.overviewMode) {
            this.targetLookYaw = clamp(nx * 0.08, -0.1, 0.1);
            this.targetLookPitch = clamp(-ny * 0.05, -0.07, 0.07);
          }
          return;
        }
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        if (Math.hypot(dx, dy) > 2) this.dragMoved = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
        this.targetLookYaw = clamp(this.targetLookYaw - dx * 0.0042, -0.68, 0.68);
        this.targetLookPitch = clamp(this.targetLookPitch + dy * 0.0036, -0.4, 0.42);
      });

      this.canvas.addEventListener("pointerup", (e) => {
        if (!this.dragMoved) {
          // Allow clicking seats directly inside the 3D auditorium view!
          this._handleCanvasClick(e);
        }
        this.dragging = false;
      });

      this.canvas.addEventListener("pointerleave", () => {
        this.dragging = false;
        if (!this.overviewMode) {
          this.targetLookYaw = 0;
          this.targetLookPitch = 0;
        }
      });

      this.canvas.addEventListener("dblclick", () => {
        this.targetLookYaw = 0;
        this.targetLookPitch = 0;
      });
    }

    _handleCanvasClick(e) {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      // Check closest visible seat hitbox (reverse order = frontmost first)
      for (let i = this.seatHitboxes.length - 1; i >= 0; i--) {
        const hb = this.seatHitboxes[i];
        if (mx >= hb.x1 && mx <= hb.x2 && my >= hb.y1 && my <= hb.y2) {
          if (this.callbacks.onSeatClick) {
            this.callbacks.onSeatClick(hb.seatId);
          }
          return;
        }
      }
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.width = Math.max(300, Math.round(rect.width));
      this.height = Math.max(240, Math.round(rect.height));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    setState({ movie, occupied, selected, bookedByMe, compareSeatId }) {
      if (movie) this.movie = movie;
      if (occupied) this.occupied = occupied;
      if (selected) this.selected = selected;
      if (bookedByMe) this.bookedByMe = bookedByMe;
      if (compareSeatId !== undefined) this.compareSeatId = compareSeatId;
    }

    setLightsMode(mode) {
      this.lightsMode = mode;
    }

    setAspectMode(mode) {
      this.aspectMode = mode;
    }

    setAtmosOverlay(enabled) {
      this.showAtmos = enabled;
    }

    setPlaying(playing) {
      this.isPlaying = playing;
    }

    // Compute natural seated camera pose for a given chair looking toward the screen center
    _getSeatPose(seat) {
      const targetX = seat.x * 0.14; // subtle natural gaze offset toward center
      const targetY = ROOM.screenBottomY + ROOM.screenHeight * (seat.rowIndex <= 1 ? 0.50 : 0.48);
      const targetZ = ROOM.screenBaseZ;

      const dx = targetX - seat.x;
      const dy = targetY - seat.eyeY;
      const dz = seat.z - targetZ;

      // Positive yaw turns right (+x); screen sits toward -z
      const yaw = Math.atan2(dx, dz);
      const pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.14, 0.46);
      // Slight wider FOV when close to screen so curved IMAX feels massive
      const fov = seat.rowIndex <= 1 ? 82 : seat.rowIndex <= 3 ? 76 : seat.rowIndex <= 6 ? 70 : 66;

      return {
        x: seat.x,
        y: seat.eyeY,
        z: seat.z,
        yaw,
        pitch,
        fov,
      };
    }

    _getOverviewPose() {
      return {
        x: 0,
        y: 9.8,
        z: 21.9,
        yaw: 0,
        pitch: -0.22,
        fov: 72,
      };
    }

    // Smooth glide from current camera directly into a seat
    focusSeat(seat, { duration = 680, arcHeight = 0 } = {}) {
      if (!seat) return;
      this.activeSeat = seat;
      this.overviewMode = false;
      this.targetLookYaw = 0;
      this.targetLookPitch = 0;
      const to = this._getSeatPose(seat);
      const dist = Math.hypot(to.x - this.cam.x, to.z - this.cam.z);
      this.anim = {
        from: { ...this.cam },
        to,
        startTime: performance.now(),
        duration: clamp(duration, 280, 2200),
        arcHeight: arcHeight || (dist > 6 ? 1.55 : Math.min(0.45, dist * 0.08)),
        isFlyIn: false,
      };
    }

    // Dramatic sweeping crane shot from balcony overview straight into the chosen seat
    replayFlyIn(seat) {
      if (seat) this.activeSeat = seat;
      const target = this.activeSeat || seatsById["H8"];
      this.overviewMode = false;
      this.targetLookYaw = 0;
      this.targetLookPitch = 0;
      const start = {
        x: -3.4 * Math.sign(target.x || 1),
        y: 10.6,
        z: 22.0,
        yaw: target.x >= 0 ? -0.14 : 0.14,
        pitch: -0.24,
        fov: 75,
      };
      this.cam = { ...start };
      this.anim = {
        from: start,
        to: this._getSeatPose(target),
        startTime: performance.now(),
        duration: 1850,
        arcHeight: 2.1,
        isFlyIn: true,
      };
    }

    goOverview() {
      this.overviewMode = true;
      this.targetLookYaw = 0;
      this.targetLookPitch = 0;
      this.anim = {
        from: { ...this.cam },
        to: this._getOverviewPose(),
        startTime: performance.now(),
        duration: 1050,
        arcHeight: 1.4,
        isFlyIn: false,
      };
    }

    // 3D world → 2D canvas projection
    _project(wx, wy, wz) {
      const dx = wx - this.cam.x;
      const dy = wy - this.cam.y;
      const dz = wz - this.cam.z;

      const yaw = this.cam.yaw + this.lookYaw;
      const pitch = this.cam.pitch + this.lookPitch;

      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);

      // Camera looks toward -z at yaw = 0
      const rx = dx * cy + dz * sy;
      const rz0 = -dz * cy + dx * sy;
      const ry = dy * cp - rz0 * sp;
      const rz = dy * sp + rz0 * cp;

      if (rz <= 0.15) return null;

      const focal = (this.height * 0.5) / Math.tan(((this.cam.fov * Math.PI) / 180) * 0.5);
      return {
        x: this.width * 0.5 + (rx / rz) * focal,
        y: this.height * 0.5 - (ry / rz) * focal,
        z: rz,
        scale: focal / rz,
      };
    }

    _loop(ts) {
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      this.clock += dt;
      if (this.isPlaying) {
        this.movieTime += dt;
      }

      // Smooth lights transition
      const lightTarget = this.lightsMode === "house" ? 1.0 : this.lightsMode === "preshow" ? 0.42 : 0.08;
      this.lightLevel = lerp(this.lightLevel, lightTarget, Math.min(1, dt * 4.2));

      // Smooth camera animation
      if (this.anim) {
        const rawT = clamp((ts - this.anim.startTime) / this.anim.duration, 0, 1);
        const t = this.anim.isFlyIn ? easeOutQuint(rawT) : easeInOutCubic(rawT);
        const arc = Math.sin(rawT * Math.PI) * this.anim.arcHeight;

        this.cam.x = lerp(this.anim.from.x, this.anim.to.x, t);
        this.cam.y = lerp(this.anim.from.y, this.anim.to.y, t) + arc;
        this.cam.z = lerp(this.anim.from.z, this.anim.to.z, t);
        this.cam.yaw = lerp(this.anim.from.yaw, this.anim.to.yaw, t);
        this.cam.pitch = lerp(this.anim.from.pitch, this.anim.to.pitch, t);
        this.cam.fov = lerp(this.anim.from.fov, this.anim.to.fov, t);

        if (rawT >= 1) {
          this.anim = null;
        }
      }

      // Smooth pointer look-around damping
      this.lookYaw = lerp(this.lookYaw, this.targetLookYaw, Math.min(1, dt * 9));
      this.lookPitch = lerp(this.lookPitch, this.targetLookPitch, Math.min(1, dt * 9));

      // Render animated movie frame onto offscreen canvas
      const targetBounce = this.screenRenderer.render(this.movie, this.movieTime, this.aspectMode);
      this.bounce.r = lerp(this.bounce.r, targetBounce.r, Math.min(1, dt * 5));
      this.bounce.g = lerp(this.bounce.g, targetBounce.g, Math.min(1, dt * 5));
      this.bounce.b = lerp(this.bounce.b, targetBounce.b, Math.min(1, dt * 5));

      this._drawScene();

      this._rafId = requestAnimationFrame((next) => this._loop(next));
    }

    _poly(points, fill, stroke, lineWidth = 1) {
      const proj = [];
      for (let i = 0; i < points.length; i++) {
        const p = this._project(points[i].x, points[i].y, points[i].z);
        if (!p) return false;
        proj.push(p);
      }
      const ctx = this.ctx;
      ctx.beginPath();
      ctx.moveTo(proj[0].x, proj[0].y);
      for (let i = 1; i < proj.length; i++) ctx.lineTo(proj[i].x, proj[i].y);
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
      return true;
    }

    _drawScene() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      this.seatHitboxes = [];

      const br = Math.round(this.bounce.r);
      const bg = Math.round(this.bounce.g);
      const bb = Math.round(this.bounce.b);
      const glowStrength = lerp(0.32, 0.14, this.lightLevel);
      const ll = this.lightLevel;

      // Clear deep void
      ctx.fillStyle = `rgb(${Math.round(5 + ll * 16)}, ${Math.round(6 + ll * 14)}, ${Math.round(10 + ll * 18)})`;
      ctx.fillRect(0, 0, w, h);

      const hw = ROOM.width * 0.5;
      const backZ = ROOM.depth;
      const screenWallZ = ROOM.screenBaseZ - 0.15;

      // 1. Back wall behind screen (deep velvet matte)
      this._poly(
        [
          { x: -hw, y: 0, z: screenWallZ },
          { x: hw, y: 0, z: screenWallZ },
          { x: hw, y: ROOM.ceilingFront, z: screenWallZ },
          { x: -hw, y: ROOM.ceilingFront, z: screenWallZ },
        ],
        `rgb(${Math.round(7 + ll * 18 + br * glowStrength * 0.14)}, ${Math.round(7 + ll * 15 + bg * glowStrength * 0.14)}, ${Math.round(11 + ll * 20 + bb * glowStrength * 0.14)})`
      );

      // 2. Ceiling with subtle screen bounce gradient
      const ceilTop = this._project(0, ROOM.ceilingFront, screenWallZ);
      const ceilBot = this._project(0, ROOM.ceilingBack, backZ);
      let ceilFill = `rgb(${Math.round(9 + ll * 22)}, ${Math.round(9 + ll * 18)}, ${Math.round(14 + ll * 22)})`;
      if (ceilTop && ceilBot) {
        const g = ctx.createLinearGradient(0, ceilTop.y, 0, Math.min(h, Math.max(0, ceilBot.y)));
        g.addColorStop(
          0,
          `rgba(${Math.round(14 + ll * 26 + br * glowStrength * 0.36)}, ${Math.round(13 + ll * 22 + bg * glowStrength * 0.36)}, ${Math.round(19 + ll * 25 + bb * glowStrength * 0.36)}, 1)`
        );
        g.addColorStop(1, `rgb(${Math.round(7 + ll * 18)}, ${Math.round(7 + ll * 16)}, ${Math.round(12 + ll * 22)})`);
        ceilFill = g;
      }
      this._poly(
        [
          { x: -hw, y: ROOM.ceilingFront, z: screenWallZ },
          { x: hw, y: ROOM.ceilingFront, z: screenWallZ },
          { x: hw, y: ROOM.ceilingBack, z: backZ },
          { x: -hw, y: ROOM.ceilingBack, z: backZ },
        ],
        ceilFill
      );

      // Overhead acoustic baffles (architectural slats reflecting screen glow!)
      for (let z = 3.6; z <= 19.6; z += 2.6) {
        const t = (z - screenWallZ) / (backZ - screenWallZ);
        const cy = lerp(ROOM.ceilingFront, ROOM.ceilingBack, t) - 0.12;
        const proximity = Math.max(0.1, 1 - z / 22);
        const fill = `rgba(${Math.round(18 + ll * 24 + br * glowStrength * 0.34 * proximity)}, ${Math.round(16 + ll * 20 + bg * glowStrength * 0.34 * proximity)}, ${Math.round(23 + ll * 24 + bb * glowStrength * 0.34 * proximity)}, 0.85)`;
        this._poly(
          [
            { x: -hw + 0.3, y: cy, z: z - 0.15 },
            { x: hw - 0.3, y: cy, z: z - 0.15 },
            { x: hw - 0.3, y: cy - 0.24, z: z + 0.18 },
            { x: -hw + 0.3, y: cy - 0.24, z: z + 0.18 },
          ],
          fill
        );
      }

      // 3. Left & Right Acoustic Side Walls
      [-1, 1].forEach((side) => {
        const x = side * hw;
        const nearScreen = this._project(x, ROOM.screenCenterY, screenWallZ + 1.0);
        const farBack = this._project(x, 6.0, backZ);
        let wallFill = `rgb(${Math.round(12 + ll * 24)}, ${Math.round(11 + ll * 20)}, ${Math.round(16 + ll * 22)})`;
        if (nearScreen && farBack) {
          const g = ctx.createLinearGradient(nearScreen.x, nearScreen.y, farBack.x, farBack.y);
          g.addColorStop(
            0,
            `rgb(${Math.round(16 + ll * 26 + br * glowStrength * 0.42)}, ${Math.round(14 + ll * 21 + bg * glowStrength * 0.42)}, ${Math.round(20 + ll * 24 + bb * glowStrength * 0.42)})`
          );
          g.addColorStop(
            0.55,
            `rgb(${Math.round(12 + ll * 25 + br * glowStrength * 0.16)}, ${Math.round(11 + ll * 21 + bg * glowStrength * 0.16)}, ${Math.round(17 + ll * 23 + bb * glowStrength * 0.16)})`
          );
          g.addColorStop(1, `rgb(${Math.round(8 + ll * 18)}, ${Math.round(8 + ll * 16)}, ${Math.round(13 + ll * 20)})`);
          wallFill = g;
        }
        this._poly(
          [
            { x, y: 0, z: screenWallZ },
            { x, y: ROOM.ceilingFront, z: screenWallZ },
            { x, y: ROOM.ceilingBack, z: backZ },
            { x, y: 5.8, z: backZ },
          ],
          wallFill
        );

        // Acoustic vertical ribs + warm theater wall sconces
        for (let rz = 3.2; rz <= 20.0; rz += 2.8) {
          const t = (rz - screenWallZ) / (backZ - screenWallZ);
          const topY = lerp(ROOM.ceilingFront, ROOM.ceilingBack, t);
          const floorY = lerp(0, 5.6, Math.max(0, (rz - 5.2) / 15));
          const ribX = side * (hw - 0.16);
          const prox = Math.max(0.1, 1 - rz / 24);
          this._poly(
            [
              { x: ribX, y: floorY, z: rz - 0.2 },
              { x: ribX, y: topY, z: rz - 0.2 },
              { x: ribX, y: topY, z: rz + 0.2 },
              { x: ribX, y: floorY, z: rz + 0.2 },
            ],
            `rgba(${Math.round(24 + ll * 28 + br * glowStrength * 0.24 * prox)}, ${Math.round(21 + ll * 22 + bg * glowStrength * 0.24 * prox)}, ${Math.round(28 + ll * 24 + bb * glowStrength * 0.24 * prox)}, 0.72)`
          );

          // Glowing warm amber wall sconce between ribs
          const sconceY = floorY + 3.6;
          const sp = this._project(side * (hw - 0.22), sconceY, rz + 1.35);
          if (sp && rz < this.cam.z - 0.5) {
            const sIntensity = 0.22 + ll * 0.78;
            const sr = Math.max(4, sp.scale * 0.42);
            const sg = ctx.createRadialGradient(sp.x, sp.y, 1, sp.x, sp.y, sr * 2.5);
            sg.addColorStop(0, `rgba(255, 224, 165, ${0.8 * sIntensity})`);
            sg.addColorStop(0.4, `rgba(235, 162, 76, ${0.32 * sIntensity})`);
            sg.addColorStop(1, "rgba(235, 162, 76, 0)");
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sr * 2.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = `rgba(255, 232, 184, ${0.75 * sIntensity})`;
            ctx.fillRect(sp.x - Math.max(1.5, sp.scale * 0.06), sp.y - Math.max(3, sp.scale * 0.22), Math.max(3, sp.scale * 0.12), Math.max(6, sp.scale * 0.44));
          }
        }

        // Subtle glowing EXIT sign near front corners
        const exitP = this._project(side * (hw - 0.45), 2.55, 4.1);
        if (exitP && this.cam.z > 4.6) {
          const ew = Math.max(10, exitP.scale * 0.62);
          const eh = Math.max(5, exitP.scale * 0.26);
          ctx.save();
          ctx.shadowColor = "rgba(62, 224, 148, 0.75)";
          ctx.shadowBlur = 10;
          ctx.fillStyle = "rgba(24, 118, 76, 0.9)";
          ctx.fillRect(exitP.x - ew / 2, exitP.y - eh / 2, ew, eh);
          ctx.shadowBlur = 0;
          if (ew >= 16) {
            ctx.fillStyle = "#e6fff2";
            ctx.font = `700 ${Math.round(eh * 0.65)}px Segoe UI, sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("EXIT", exitP.x, exitP.y + 0.5);
          }
          ctx.restore();
        }
      });

      // 4. Stage Floor below screen with reflective movie bounce sheen
      const stL = this._project(-hw, 0, ROOM.screenBaseZ);
      const stF = this._project(0, 0, 6.2);
      let stageFill = `rgb(${Math.round(11 + ll * 16)}, ${Math.round(10 + ll * 14)}, ${Math.round(14 + ll * 16)})`;
      if (stL && stF) {
        const sg = ctx.createLinearGradient(0, stL.y, 0, Math.min(h, stF.y));
        sg.addColorStop(
          0,
          `rgb(${Math.round(18 + ll * 18 + br * glowStrength * 0.42)}, ${Math.round(15 + ll * 16 + bg * glowStrength * 0.42)}, ${Math.round(20 + ll * 18 + bb * glowStrength * 0.42)})`
        );
        sg.addColorStop(1, `rgb(${Math.round(8 + ll * 14)}, ${Math.round(8 + ll * 13)}, ${Math.round(12 + ll * 16)})`);
        stageFill = sg;
      }
      this._poly(
        [
          { x: -hw, y: 0, z: screenWallZ },
          { x: hw, y: 0, z: screenWallZ },
          { x: hw, y: 0, z: 6.2 },
          { x: -hw, y: 0, z: 6.2 },
        ],
        stageFill
      );

      // Subtle glossy stage-edge accent LED strip
      this._drawLine3D(-hw + 1.5, 0.05, 5.4, hw - 1.5, 0.05, 5.4, `rgba(${br}, ${bg}, ${bb}, ${0.32 + (1 - ll) * 0.25})`, 1.8);

      // 5. Curved IMAX Screen Frame & Ambient Halo
      this._drawCurvedScreen(br, bg, bb);

      // 6. Volumetric projector cone + dust motes (subtle & magical in movie mode)
      this._drawProjectorBeam(br, bg, bb);

      // 7. Dolby Atmos spatial sound overlay (optional toggle)
      if (this.showAtmos) {
        this._drawAtmosOverlay();
      }

      // 8. Stepped Stadium Tiers & LED Aisle Strips + Rows of Seats & Audience (back-to-front relative to camera)
      this._drawAuditoriumRows(br, bg, bb);

      // 8b. In overview mode, draw translucent golden sightline FOV cone from active seat to curved screen!
      if (this.overviewMode && this.activeSeat) {
        this._drawSightlineCone(this.activeSeat);
      }

      // 9. Very subtle armrest/headrest framing edge when seated in chair (adds visceral physical presence!)
      if (!this.overviewMode && !this.anim && this.activeSeat) {
        this._drawSeatedFrameCue();
      }
    }

    _drawLine3D(x1, y1, z1, x2, y2, z2, color, width = 1.5) {
      const p1 = this._project(x1, y1, z1);
      const p2 = this._project(x2, y2, z2);
      if (!p1 || !p2) return;
      const ctx = this.ctx;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    _drawCurvedScreen(br, bg, bb) {
      const ctx = this.ctx;
      const segs = 24;
      const vSteps = 2;
      const tex = this.screenRenderer.canvas;
      const tw = tex.width;
      const th = tex.height;

      // Build black curved frame slightly larger than screen
      const frameTop = [];
      const frameBot = [];
      for (let i = 0; i <= segs; i++) {
        const u = -1 + (i / segs) * 2;
        const ptT = getScreenPoint(u * 1.018, -0.022);
        const ptB = getScreenPoint(u * 1.018, 1.022);
        frameTop.push({ x: ptT.x, y: ptT.y, z: ptT.z - 0.08 });
        frameBot.push({ x: ptB.x, y: ptB.y, z: ptB.z - 0.08 });
      }
      this._poly([...frameTop, ...frameBot.reverse()], "#030305");

      // Ambient glow behind curved screen
      const cMid = this._project(0, ROOM.screenCenterY, ROOM.screenBaseZ);
      const cEdge = this._project(ROOM.screenWidth * 0.5, ROOM.screenCenterY, ROOM.screenBaseZ + ROOM.screenCurveDepth);
      if (cMid && cEdge) {
        const rad = Math.max(80, Math.abs(cEdge.x - cMid.x) * 1.38);
        const halo = ctx.createRadialGradient(cMid.x, cMid.y, rad * 0.2, cMid.x, cMid.y, rad);
        halo.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, ${lerp(0.32, 0.14, this.lightLevel)})`);
        halo.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, this.width, this.height);
      }

      // Draw curved screen mesh using seam-free textured triangles
      for (let i = 0; i < segs; i++) {
        const u0 = -1 + (i / segs) * 2;
        const u1 = -1 + ((i + 1) / segs) * 2;
        const sx0 = (i / segs) * tw;
        const sx1 = ((i + 1) / segs) * tw;

        for (let j = 0; j < vSteps; j++) {
          const v0 = j / vSteps;
          const v1 = (j + 1) / vSteps;
          const sy0 = v0 * th;
          const sy1 = v1 * th;

          const w00 = getScreenPoint(u0, v0);
          const w10 = getScreenPoint(u1, v0);
          const w01 = getScreenPoint(u0, v1);
          const w11 = getScreenPoint(u1, v1);
          const p00 = this._project(w00.x, w00.y, w00.z);
          const p10 = this._project(w10.x, w10.y, w10.z);
          const p01 = this._project(w01.x, w01.y, w01.z);
          const p11 = this._project(w11.x, w11.y, w11.z);

          if (!p00 || !p10 || !p01 || !p11) continue;

          drawTexturedTri(ctx, tex, sx0, sy0, sx1, sy0, sx1, sy1, p00.x, p00.y, p10.x, p10.y, p11.x, p11.y);
          drawTexturedTri(ctx, tex, sx0, sy0, sx1, sy1, sx0, sy1, p00.x, p00.y, p11.x, p11.y, p01.x, p01.y);
        }
      }

      // Crisp screen bezel inner trim line
      ctx.strokeStyle = `rgba(255, 248, 232, ${lerp(0.28, 0.16, this.lightLevel)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= segs; i++) {
        const u = -1 + (i / segs) * 2;
        const wp = getScreenPoint(u, 0);
        const p = this._project(wp.x, wp.y, wp.z);
        if (!p) continue;
        if (!started) { ctx.moveTo(p.x, p.y); started = true; }
        else ctx.lineTo(p.x, p.y);
      }
      for (let i = segs; i >= 0; i--) {
        const u = -1 + (i / segs) * 2;
        const wp = getScreenPoint(u, 1);
        const p = this._project(wp.x, wp.y, wp.z);
        if (p) ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.stroke();
    }

    _drawProjectorBeam(br, bg, bb) {
      if (this.lightLevel > 0.7) return;
      const ctx = this.ctx;
      const boothP = this._project(0, 10.6, 22.8);
      const topL = this._project(-9.5, ROOM.screenBottomY + ROOM.screenHeight * 0.9, 1.8);
      const topR = this._project(9.5, ROOM.screenBottomY + ROOM.screenHeight * 0.9, 1.8);
      const alpha = lerp(0.085, 0.015, this.lightLevel);

      if (boothP && topL && topR) {
        const g = ctx.createLinearGradient(boothP.x, boothP.y, (topL.x + topR.x) * 0.5, (topL.y + topR.y) * 0.5);
        g.addColorStop(0, `rgba(255, 248, 230, ${alpha * 1.4})`);
        g.addColorStop(0.5, `rgba(${br}, ${bg}, ${bb}, ${alpha * 0.5})`);
        g.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(boothP.x, boothP.y);
        ctx.lineTo(topL.x, topL.y);
        ctx.lineTo(topR.x, topR.y);
        ctx.closePath();
        ctx.fill();
      }

      // Subtle floating dust motes near the upper beam
      ctx.fillStyle = `rgba(255, 244, 220, ${lerp(0.26, 0.06, this.lightLevel)})`;
      this.motes.forEach((m) => {
        if (m.z >= this.cam.z - 0.6) return;
        const spread = 1 - m.z / 24;
        const x = (m.u - 0.5) * 16 * spread + Math.sin(this.clock * m.spd + m.phase) * 0.45;
        const y = lerp(ROOM.screenCenterY, 10.6, m.z / 23) + (m.v - 0.5) * 4.2 + Math.cos(this.clock * m.spd + m.phase) * 0.25;
        const p = this._project(x, y, m.z);
        if (!p) return;
        const r = clamp(p.scale * 0.025, 0.6, 2.1);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    _drawAtmosOverlay() {
      const ctx = this.ctx;
      const pulse = (this.clock * 0.55) % 1;
      // Overhead Dolby Atmos speaker rings
      const speakers = [
        { x: -7.5, y: 12.1, z: 8.5 },
        { x: 7.5, y: 12.1, z: 8.5 },
        { x: -7.5, y: 11.4, z: 14.5 },
        { x: 7.5, y: 11.4, z: 14.5 },
        { x: -11.4, y: 5.5, z: 11.0 },
        { x: 11.4, y: 5.5, z: 11.0 },
        { x: -11.4, y: 6.2, z: 15.8 },
        { x: 11.4, y: 6.2, z: 15.8 },
      ];

      speakers.forEach((sp, i) => {
        const p = this._project(sp.x, sp.y, sp.z);
        if (!p || sp.z >= this.cam.z - 0.2) return;
        const phase = (pulse + i * 0.13) % 1;
        const rad = Math.max(8, p.scale * (0.4 + phase * 1.9));
        ctx.strokeStyle = `rgba(88, 224, 192, ${(1 - phase) * 0.62})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "rgba(116, 245, 212, 0.9)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(3, p.scale * 0.12), 0, Math.PI * 2);
        ctx.fill();
      });

      // Reference audio core ring on floor around row F center
      const ringSegs = 28;
      ctx.strokeStyle = "rgba(68, 196, 156, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= ringSegs; i++) {
        const a = (i / ringSegs) * Math.PI * 2;
        const x = Math.cos(a) * 4.4;
        const z = 13.6 + Math.sin(a) * 3.1;
        const y = lerp(0.8, 4.4, clamp((z - 8.5) / 9.2, 0, 1)) + 0.08;
        const p = this._project(x, y, z);
        if (!p) continue;
        if (!started) { ctx.moveTo(p.x, p.y); started = true; }
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }

    _drawAuditoriumRows(br, bg, bb) {
      const ctx = this.ctx;
      const hw = ROOM.width * 0.5;
      const ll = this.lightLevel;

      // Draw rows from farthest in front of camera toward nearest to camera (painter's algorithm)
      const visibleRows = rows
        .map((row, idx) => ({ row, idx }))
        .filter(({ row }) => row.z < this.cam.z - 0.55)
        .sort((a, b) => a.row.z - b.row.z);

      visibleRows.forEach(({ row, idx }) => {
        const stepFrontZ = row.z - 0.65;
        const stepBackZ = row.z + 0.72;
        const prox = clamp(1 - row.z / 24, 0.12, 1);

        // Stepped tier riser floor
        this._poly(
          [
            { x: -hw, y: row.floorY, z: stepFrontZ },
            { x: hw, y: row.floorY, z: stepFrontZ },
            { x: hw, y: row.floorY, z: stepBackZ },
            { x: -hw, y: row.floorY, z: stepBackZ },
          ],
          `rgb(${Math.round(13 + ll * 16 + br * 0.05 * prox)}, ${Math.round(12 + ll * 14 + bg * 0.05 * prox)}, ${Math.round(17 + ll * 18 + bb * 0.05 * prox)})`
        );

        // Riser front lip
        if (idx > 0) {
          this._poly(
            [
              { x: -hw, y: rows[idx - 1].floorY, z: stepFrontZ },
              { x: hw, y: rows[idx - 1].floorY, z: stepFrontZ },
              { x: hw, y: row.floorY, z: stepFrontZ },
              { x: -hw, y: row.floorY, z: stepFrontZ },
            ],
            `rgb(${Math.round(7 + ll * 14)}, ${Math.round(7 + ll * 12)}, ${Math.round(11 + ll * 16)})`
          );
        }

        // Amber glowing LED step strips along both inner aisles
        [-5.1, 5.1].forEach((ax) => {
          this._drawLine3D(ax - 0.4, row.floorY + 0.03, stepFrontZ + 0.05, ax + 0.4, row.floorY + 0.03, stepFrontZ + 0.05, `rgba(240, 182, 92, ${0.42 + ll * 0.4})`, 2.0);
        });

        // Draw seats in this row (outermost first toward camera x so overlap is natural)
        const rowSeats = seats
          .filter((s) => s.rowIndex === idx)
          .sort((a, b) => Math.abs(b.x - this.cam.x) - Math.abs(a.x - this.cam.x));

        rowSeats.forEach((seat) => {
          if (seat.z >= this.cam.z - 0.52) return;
          this._drawSeatMesh(seat, br, bg, bb, ll, prox);
        });
      });
    }

    _drawSeatMesh(seat, br, bg, bb, ll, prox) {
      const ctx = this.ctx;
      const isActive = this.activeSeat && this.activeSeat.id === seat.id && !this.overviewMode;
      const isSelected = this.selected.has(seat.id);
      const isCompareA = this.compareSeatId === seat.id;
      const isMine = this.bookedByMe.has(seat.id);
      const isOccupied = this.occupied.has(seat.id) && !isMine;

      const hw = seat.seatWidth * 0.5;
      const baseY = seat.y;
      const backH = seat.tier === "vip" ? 1.12 : seat.tier === "prime" ? 1.03 : 0.94;
      const seatZ = seat.z;

      // Determine seat velvet upholstery tint (reflects screen bounce on top headrest rim!)
      let r = 68, g = 24, b = 32; // classic deep velvet crimson
      if (seat.tier === "prime") { r = 42; g = 52; b = 88; }
      else if (seat.tier === "vip") { r = 74; g = 42; b = 96; }
      else if (seat.tier === "accessible") { r = 34; g = 74; b = 84; }

      if (isSelected) { r = 236; g = 188; b = 96; }
      else if (isMine) { r = 62; g = 196; b = 152; }
      else if (isCompareA) { r = 92; g = 148; b = 238; }

      const lightMult = lerp(0.32, 1.0, ll);
      const bodyFill = `rgb(${Math.round(r * lightMult + br * 0.08 * prox)}, ${Math.round(g * lightMult + bg * 0.08 * prox)}, ${Math.round(b * lightMult + bb * 0.08 * prox)})`;
      const rimColor = isSelected
        ? "rgba(255, 232, 166, 0.95)"
        : isCompareA
          ? "rgba(155, 198, 255, 0.95)"
          : isMine
            ? "rgba(128, 244, 206, 0.95)"
            : `rgba(${Math.round(br * 0.65 + r * 0.4)}, ${Math.round(bg * 0.65 + g * 0.4)}, ${Math.round(bb * 0.65 + b * 0.4)}, ${lerp(0.55, 0.4, ll)})`;

      // Seatback quad
      const pTL = this._project(seat.x - hw, baseY + backH, seatZ);
      const pTR = this._project(seat.x + hw, baseY + backH, seatZ);
      const pBL = this._project(seat.x - hw, baseY + 0.16, seatZ);
      const pBR = this._project(seat.x + hw, baseY + 0.16, seatZ);
      if (!pTL || !pTR || !pBL || !pBR) return;

      const minX = Math.min(pTL.x, pTR.x, pBL.x, pBR.x);
      const maxX = Math.max(pTL.x, pTR.x, pBL.x, pBR.x);
      const minY = Math.min(pTL.y, pTR.y, pBL.y, pBR.y);
      const maxY = Math.max(pTL.y, pTR.y, pBL.y, pBR.y);

      // Register hitbox for click-to-fly-into-seat directly inside 3D scene!
      if (maxX - minX > 6 && maxY - minY > 6) {
        this.seatHitboxes.push({ seatId: seat.id, x1: minX, y1: minY, x2: maxX, y2: maxY });
      }

      // Draw plush rounded seatback
      ctx.save();
      ctx.fillStyle = bodyFill;
      ctx.beginPath();
      ctx.moveTo(pTL.x, pTL.y + 3);
      ctx.quadraticCurveTo((pTL.x + pTR.x) * 0.5, Math.min(pTL.y, pTR.y) - 3, pTR.x, pTR.y + 3);
      ctx.lineTo(pBR.x, pBR.y);
      ctx.lineTo(pBL.x, pBL.y);
      ctx.closePath();
      ctx.fill();

      // Subtle screen-lit top rim highlight along headrest
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = isSelected || isCompareA || isMine ? 2.1 : 1.15;
      ctx.beginPath();
      ctx.moveTo(pTL.x, pTL.y + 3);
      ctx.quadraticCurveTo((pTL.x + pTR.x) * 0.5, Math.min(pTL.y, pTR.y) - 3, pTR.x, pTR.y + 3);
      ctx.stroke();

      // Subtle armrest caps with tiny cupholder sheen
      const armW = Math.max(2, (maxX - minX) * 0.14);
      const armH = Math.max(4, (maxY - minY) * 0.42);
      ctx.fillStyle = `rgba(12, 12, 18, ${lerp(0.88, 0.72, ll)})`;
      ctx.fillRect(pBL.x - armW * 0.5, pBL.y - armH, armW, armH);
      ctx.fillRect(pBR.x - armW * 0.5, pBR.y - armH, armW, armH);

      // Selected / Compare beacon dot above seat in Overview mode
      if ((isSelected || isCompareA || isMine || isActive) && this.overviewMode) {
        const cx = (pTL.x + pTR.x) * 0.5;
        const cy = Math.min(pTL.y, pTR.y) - 7;
        ctx.fillStyle = isSelected ? "#f7d58b" : isCompareA ? "#7cb0ff" : "#5be2b8";
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw subtle seated audience silhouette if occupied (makes sightline preview super authentic!)
      if (isOccupied) {
        const hs = this.headSeeds[seat.id];
        const sway = Math.sin(this.clock * 0.7 + hs.phase) * 0.012;
        const headCenter = this._project(seat.x + hs.leanVar + sway, baseY + backH + 0.16 + hs.heightVar, seatZ - 0.04);
        if (headCenter) {
          const hr = clamp(headCenter.scale * 0.125, 3, 28);
          // Shoulders
          ctx.fillStyle = `rgba(10, 10, 15, ${lerp(0.92, 0.78, ll)})`;
          ctx.beginPath();
          ctx.ellipse(headCenter.x, headCenter.y + hr * 1.45, hr * 2.15, hr * 1.15, 0, Math.PI, Math.PI * 2);
          ctx.fill();

          // Head silhouette with faint top screen rim light
          ctx.fillStyle = `rgba(12, 11, 16, ${lerp(0.94, 0.82, ll)})`;
          ctx.beginPath();
          ctx.arc(headCenter.x, headCenter.y, hr, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(${br}, ${bg}, ${bb}, ${lerp(0.32, 0.14, ll)})`;
          ctx.lineWidth = Math.max(1, hr * 0.09);
          ctx.beginPath();
          ctx.arc(headCenter.x, headCenter.y, hr, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    _drawSightlineCone(seat) {
      const ctx = this.ctx;
      const eye = this._project(seat.x, seat.eyeY, seat.z);
      const lPt = getScreenPoint(-0.98, 0.5);
      const rPt = getScreenPoint(0.98, 0.5);
      const cPt = getScreenPoint(0, 0.5);
      const pL = this._project(lPt.x, lPt.y, lPt.z);
      const pR = this._project(rPt.x, rPt.y, rPt.z);
      const pC = this._project(cPt.x, cPt.y, cPt.z);
      if (!eye || !pL || !pR || !pC) return;

      const grad = ctx.createLinearGradient(eye.x, eye.y, pC.x, pC.y);
      grad.addColorStop(0, "rgba(247, 213, 139, 0.24)");
      grad.addColorStop(1, "rgba(247, 213, 139, 0.04)");

      ctx.save();
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(eye.x, eye.y);
      ctx.lineTo(pL.x, pL.y);
      ctx.lineTo(pR.x, pR.y);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(247, 213, 139, 0.55)";
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(eye.x, eye.y);
      ctx.lineTo(pL.x, pL.y);
      ctx.moveTo(eye.x, eye.y);
      ctx.lineTo(pR.x, pR.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Seat beacon pulse
      const pulse = 0.5 + 0.5 * Math.sin(this.clock * 3.5);
      ctx.strokeStyle = `rgba(247, 213, 139, ${0.4 + pulse * 0.5})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(eye.x, eye.y, 7 + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle foreground armrests framing the bottom edge when seated in a chair
    _drawSeatedFrameCue() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const ll = this.lightLevel;

      // Soft bottom-edge seat cushion hint
      const g = ctx.createLinearGradient(0, h - 42, 0, h);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, `rgba(${Math.round(8 + ll * 16)}, ${Math.round(7 + ll * 14)}, ${Math.round(12 + ll * 16)}, 0.48)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, h - 42, w, 42);
    }
  }

  window.VisionApp = window.VisionApp || {};
  window.VisionApp.Theater3D = Theater3D;
})();
