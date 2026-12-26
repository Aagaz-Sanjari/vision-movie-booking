/* ============================================================================
   VISION — Procedural Movie Posters & Live Animated Screen Preview Engine
   Renders rich animated cinema frames onto an offscreen canvas that gets
   texture-mapped onto the curved 3D IMAX screen with dynamic bounce color.
   ============================================================================ */

(function () {
  function drawPoster(canvas, movie) {
    if (!canvas || !movie) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (movie.theme === "solaris") {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#0b1024");
      bg.addColorStop(0.55, "#1f1d38");
      bg.addColorStop(1, "#4e3418");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Stars
      for (let i = 0; i < 42; i++) {
        const sx = ((i * 53) % 97) * (w / 100);
        const sy = ((i * 29) % 83) * (h / 100);
        ctx.fillStyle = `rgba(255,244,210,${0.25 + (i % 5) * 0.14})`;
        ctx.fillRect(sx, sy, 1.5, 1.5);
      }

      // Radiant orbital planet
      const g = ctx.createRadialGradient(w * 0.56, h * 0.42, w * 0.04, w * 0.56, h * 0.42, w * 0.46);
      g.addColorStop(0, "#fff2c6");
      g.addColorStop(0.35, "#e6b86a");
      g.addColorStop(0.7, "#6e4220");
      g.addColorStop(1, "rgba(12,14,28,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(w * 0.56, h * 0.42, w * 0.42, 0, Math.PI * 2);
      ctx.fill();

      // Ring
      ctx.save();
      ctx.translate(w * 0.52, h * 0.44);
      ctx.rotate(-0.32);
      ctx.strokeStyle = "rgba(255,222,155,0.72)";
      ctx.lineWidth = Math.max(1.5, w * 0.04);
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.52, w * 0.11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (movie.theme === "noir") {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#090a14");
      bg.addColorStop(0.55, "#231122");
      bg.addColorStop(1, "#0b0810");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Neon haze
      const neon = ctx.createRadialGradient(w * 0.5, h * 0.36, w * 0.05, w * 0.5, h * 0.36, w * 0.6);
      neon.addColorStop(0, "rgba(224,91,115,0.75)");
      neon.addColorStop(0.55, "rgba(120,40,95,0.28)");
      neon.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = neon;
      ctx.fillRect(0, 0, w, h);

      // City skyline silhouette
      ctx.fillStyle = "#08070d";
      const bars = [0.58, 0.46, 0.62, 0.38, 0.52, 0.42, 0.64, 0.5];
      bars.forEach((bh, idx) => {
        const bw = w / bars.length;
        ctx.fillRect(idx * bw, h * bh, bw + 1, h);
      });

      // Rain streaks
      ctx.strokeStyle = "rgba(255,180,196,0.24)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 18; i++) {
        const rx = ((i * 37) % 100) * (w / 100);
        const ry = ((i * 19) % 100) * (h / 100);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 16);
        ctx.stroke();
      }
    } else if (movie.theme === "dune") {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#1c1322");
      bg.addColorStop(0.42, "#8f4524");
      bg.addColorStop(0.68, "#e69245");
      bg.addColorStop(1, "#2a130b");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Twin suns
      ctx.fillStyle = "#ffdfb0";
      ctx.beginPath();
      ctx.arc(w * 0.44, h * 0.34, w * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,190,120,0.85)";
      ctx.beginPath();
      ctx.arc(w * 0.68, h * 0.25, w * 0.08, 0, Math.PI * 2);
      ctx.fill();

      // Sand ridge
      ctx.fillStyle = "#2b130a";
      ctx.beginPath();
      ctx.moveTo(0, h * 0.72);
      ctx.quadraticCurveTo(w * 0.4, h * 0.56, w, h * 0.76);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
    } else {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#081826");
      bg.addColorStop(0.6, "#12384a");
      bg.addColorStop(1, "#071420");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Floating lanterns
      for (let i = 0; i < 12; i++) {
        const lx = w * (0.14 + ((i * 29) % 72) / 100);
        const ly = h * (0.16 + ((i * 17) % 58) / 100);
        const r = Math.max(2, w * (0.025 + (i % 3) * 0.015));
        const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, r * 3.2);
        lg.addColorStop(0, "#fff2c9");
        lg.addColorStop(0.4, "rgba(98,198,194,0.8)");
        lg.addColorStop(1, "rgba(98,198,194,0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Moon shimmer on sea
      ctx.fillStyle = "rgba(180,245,240,0.22)";
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
    }

    // Bottom title bar for larger posters
    if (w >= 70) {
      const fade = ctx.createLinearGradient(0, h * 0.6, 0, h);
      fade.addColorStop(0, "rgba(0,0,0,0)");
      fade.addColorStop(1, "rgba(0,0,0,0.86)");
      ctx.fillStyle = fade;
      ctx.fillRect(0, h * 0.58, w, h * 0.42);
      ctx.fillStyle = "#f9f3e8";
      ctx.font = `700 ${Math.round(w * 0.12)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.fillText(movie.title.split(" ")[0], w / 2, h * 0.87);
    }
  }

  // Live animated trailer canvas renderer (returns dominant bounce RGB for theater lighting)
  class LiveScreenRenderer {
    constructor() {
      this.canvas = document.createElement("canvas");
      this.canvas.width = 480;
      this.canvas.height = 290;
      this.ctx = this.canvas.getContext("2d");
      this.bounceColor = { r: 215, g: 168, b: 96 };

      // Pre-generate deterministic stars & particles
      this.stars = Array.from({ length: 120 }, (_, i) => ({
        x: ((i * 73) % 1000) / 1000,
        y: ((i * 41 + 17) % 1000) / 1000,
        s: 0.7 + (i % 4) * 0.55,
        p: (i * 0.63) % (Math.PI * 2),
      }));

      this.lanterns = Array.from({ length: 24 }, (_, i) => ({
        x: ((i * 89 + 31) % 1000) / 1000,
        y: ((i * 53 + 11) % 1000) / 1000,
        spd: 0.015 + (i % 5) * 0.008,
        r: 4 + (i % 4) * 2.5,
        phase: i * 1.1,
      }));
    }

    render(movie, t, aspectMode) {
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;

      if (movie.theme === "solaris") {
        this._drawSolaris(ctx, w, h, t);
      } else if (movie.theme === "noir") {
        this._drawNoir(ctx, w, h, t);
      } else if (movie.theme === "dune") {
        this._drawDune(ctx, w, h, t);
      } else {
        this._drawEchoes(ctx, w, h, t);
      }

      // Subtle cinematic vignette & film grain feel inside screen
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.24, w * 0.5, h * 0.5, w * 0.62);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(0,0,0,0.34)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // Subtle drifting title watermark during trailer cycle
      const titleAlpha = Math.max(0, Math.sin(t * 0.42) * 0.9 - 0.15);
      if (titleAlpha > 0.04) {
        ctx.save();
        ctx.globalAlpha = titleAlpha * 0.92;
        ctx.textAlign = "center";
        ctx.shadowColor = "rgba(0,0,0,0.85)";
        ctx.shadowBlur = 18;
        ctx.fillStyle = "#fff5e2";
        ctx.font = "700 28px Georgia, serif";
        ctx.fillText(movie.title, w * 0.5, h * 0.51);
        ctx.font = "500 11px Segoe UI, sans-serif";
        ctx.fillStyle = "rgba(255,235,198,0.85)";
        ctx.fillText(movie.tagline.toUpperCase(), w * 0.5, h * 0.585);
        ctx.restore();
      }

      // Aspect ratio letterboxing for Scope 2.39:1 preview
      if (aspectMode === "scope") {
        const barH = Math.round(h * 0.185);
        ctx.fillStyle = "#040406";
        ctx.fillRect(0, 0, w, barH);
        ctx.fillRect(0, h - barH, w, barH);
        ctx.fillStyle = "rgba(255,255,255,0.06)";
        ctx.fillRect(0, barH, w, 1);
        ctx.fillRect(0, h - barH, w, 1);
      }

      return this.bounceColor;
    }

    _drawSolaris(ctx, w, h, t) {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#050817");
      bg.addColorStop(0.55, "#111730");
      bg.addColorStop(1, "#2a1b10");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Slow drifting nebula glow
      const nx = w * (0.48 + Math.sin(t * 0.18) * 0.08);
      const ny = h * (0.45 + Math.cos(t * 0.14) * 0.06);
      const neb = ctx.createRadialGradient(nx, ny, 20, nx, ny, w * 0.45);
      neb.addColorStop(0, "rgba(245, 198, 114, 0.34)");
      neb.addColorStop(0.45, "rgba(72, 114, 188, 0.22)");
      neb.addColorStop(1, "rgba(5, 8, 22, 0)");
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, w, h);

      // Parallax stars
      this.stars.forEach((s) => {
        const x = ((s.x + t * 0.008 * s.s) % 1) * w;
        const y = s.y * h;
        const tw = 0.4 + 0.6 * Math.sin(t * 2.2 + s.p);
        ctx.fillStyle = `rgba(255,244,218,${0.25 + tw * 0.65})`;
        ctx.fillRect(x, y, s.s, s.s);
      });

      // Giant ringed gas planet
      const px = w * (0.56 + Math.sin(t * 0.12) * 0.05);
      const py = h * 0.48;
      const pr = 68;

      // Back half of ring
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.24);
      ctx.strokeStyle = "rgba(242, 206, 138, 0.48)";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.ellipse(0, 0, 148, 32, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Planet sphere
      const pg = ctx.createRadialGradient(px - 24, py - 22, 8, px, py, pr);
      pg.addColorStop(0, "#fff2c9");
      pg.addColorStop(0.32, "#e0ae63");
      pg.addColorStop(0.72, "#5b3720");
      pg.addColorStop(1, "#120c11");
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();

      // Atmospheric crescent flare
      const flare = ctx.createRadialGradient(px - pr * 0.72, py - pr * 0.35, 2, px - pr * 0.72, py - pr * 0.35, 42);
      flare.addColorStop(0, "rgba(255, 250, 224, 0.95)");
      flare.addColorStop(0.3, "rgba(235, 190, 108, 0.45)");
      flare.addColorStop(1, "rgba(235, 190, 108, 0)");
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(px - pr * 0.72, py - pr * 0.35, 42, 0, Math.PI * 2);
      ctx.fill();

      // Front half of ring
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.24);
      ctx.strokeStyle = "rgba(248, 215, 148, 0.82)";
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.ellipse(0, 0, 148, 32, 0, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 244, 210, 0.45)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 134, 28, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();

      // Tiny orbital shuttle gliding across
      const sx = ((t * 0.06) % 1.25 - 0.12) * w;
      const sy = h * 0.62 - Math.sin(t * 0.4) * 14;
      ctx.fillStyle = "#fff8ea";
      ctx.fillRect(sx, sy, 8, 2.5);
      const trail = ctx.createLinearGradient(sx - 44, sy, sx, sy);
      trail.addColorStop(0, "rgba(120,190,255,0)");
      trail.addColorStop(1, "rgba(165,220,255,0.85)");
      ctx.fillStyle = trail;
      ctx.fillRect(sx - 44, sy + 0.5, 44, 1.5);

      const pulse = 0.9 + 0.1 * Math.sin(t * 1.1);
      this.bounceColor = { r: Math.round(218 * pulse), g: Math.round(176 * pulse), b: Math.round(108 * pulse) };
    }

    _drawNoir(ctx, w, h, t) {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#090814");
      bg.addColorStop(0.55, "#1f1024");
      bg.addColorStop(1, "#0d0914");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Sweeping searchlights
      for (let i = 0; i < 2; i++) {
        const bx = i === 0 ? w * 0.25 : w * 0.78;
        const angle = (i === 0 ? -0.35 : 0.35) + Math.sin(t * 0.55 + i * 2) * 0.26;
        ctx.save();
        ctx.translate(bx, h);
        ctx.rotate(angle);
        const lg = ctx.createLinearGradient(0, 0, 0, -h * 1.2);
        lg.addColorStop(0, i === 0 ? "rgba(224,91,115,0.34)" : "rgba(86,192,224,0.28)");
        lg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(-68, -h * 1.2);
        ctx.lineTo(68, -h * 1.2);
        ctx.lineTo(14, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Glowing neon moon/sign aura
      const glow = ctx.createRadialGradient(w * 0.52, h * 0.42, 8, w * 0.52, h * 0.42, 165);
      glow.addColorStop(0, "rgba(235, 86, 122, 0.75)");
      glow.addColorStop(0.45, "rgba(130, 48, 128, 0.32)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Parallax skyline
      const heights = [0.62, 0.48, 0.66, 0.42, 0.56, 0.34, 0.58, 0.44, 0.6, 0.5, 0.65, 0.46];
      const bw = w / heights.length;
      heights.forEach((hf, idx) => {
        const x = idx * bw;
        const y = h * hf;
        ctx.fillStyle = "#08070f";
        ctx.fillRect(x, y, bw + 1, h);

        // Lit neon windows
        for (let wy = y + 10; wy < h * 0.74; wy += 12) {
          for (let wx = x + 6; wx < x + bw - 8; wx += 9) {
            if (((idx * 13 + wy + wx) % 7) < 2) {
              ctx.fillStyle = (idx + wy) % 3 === 0 ? "rgba(255,102,135,0.75)" : "rgba(96,214,235,0.68)";
              ctx.fillRect(wx, wy, 4, 5);
            }
          }
        }
      });

      // Wet street reflections
      ctx.fillStyle = "rgba(8, 7, 14, 0.88)";
      ctx.fillRect(0, h * 0.76, w, h * 0.24);
      for (let i = 0; i < 16; i++) {
        const rx = w * (0.06 + i * 0.06);
        const rh = 12 + Math.sin(t * 2 + i) * 6;
        ctx.fillStyle = i % 2 === 0 ? "rgba(224,91,115,0.34)" : "rgba(82,200,224,0.3)";
        ctx.fillRect(rx, h * 0.77, 16, rh);
      }

      // Diagonal falling rain
      ctx.strokeStyle = "rgba(255,210,225,0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 65; i++) {
        const rx = ((i * 57 - t * 90) % w + w) % w;
        const ry = ((i * 37 + t * 240) % h + h) % h;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 18);
      }
      ctx.stroke();

      const shift = Math.sin(t * 0.9) * 0.5 + 0.5;
      this.bounceColor = {
        r: Math.round(160 + shift * 55),
        g: Math.round(68 + (1 - shift) * 44),
        b: Math.round(125 + (1 - shift) * 58),
      };
    }

    _drawDune(ctx, w, h, t) {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#241422");
      bg.addColorStop(0.36, "#984b26");
      bg.addColorStop(0.62, "#f09c4d");
      bg.addColorStop(1, "#35160c");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Twin suns pulsing gently
      const s1 = ctx.createRadialGradient(w * 0.42, h * 0.36, 8, w * 0.42, h * 0.36, 105);
      s1.addColorStop(0, "#fff4cf");
      s1.addColorStop(0.45, "#f5aa5a");
      s1.addColorStop(1, "rgba(240,140,60,0)");
      ctx.fillStyle = s1;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = "#fff1ca";
      ctx.beginPath();
      ctx.arc(w * 0.42, h * 0.36, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 210, 148, 0.9)";
      ctx.beginPath();
      ctx.arc(w * 0.65, h * 0.24, 17, 0, Math.PI * 2);
      ctx.fill();

      // Layered drifting dunes
      const drawDune = (baseY, amp, freq, phase, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 12) {
          const y = baseY + Math.sin(x * freq + phase) * amp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      };

      drawDune(h * 0.62, 16, 0.011, t * 0.08, "#9c4d24");
      drawDune(h * 0.71, 22, 0.009, -t * 0.14 + 1.4, "#5c2712");
      drawDune(h * 0.81, 18, 0.013, t * 0.22 + 2.8, "#291008");

      // Blowing golden sand dust streaks
      ctx.fillStyle = "rgba(255,220,165,0.22)";
      for (let i = 0; i < 32; i++) {
        const dx = ((i * 71 + t * 65) % (w + 60)) - 30;
        const dy = h * (0.58 + (i % 8) * 0.048);
        ctx.fillRect(dx, dy, 24 + (i % 4) * 10, 1.4);
      }

      this.bounceColor = { r: 232, g: 146, b: 74 };
    }

    _drawEchoes(ctx, w, h, t) {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#05121f");
      bg.addColorStop(0.58, "#0f3245");
      bg.addColorStop(1, "#071a26");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Crescent moon glow
      const mg = ctx.createRadialGradient(w * 0.5, h * 0.34, 6, w * 0.5, h * 0.34, 140);
      mg.addColorStop(0, "rgba(182, 246, 240, 0.52)");
      mg.addColorStop(1, "rgba(10, 32, 48, 0)");
      ctx.fillStyle = mg;
      ctx.fillRect(0, 0, w, h);

      // Floating glowing sky lanterns
      this.lanterns.forEach((l) => {
        const x = ((l.x + Math.sin(t * 0.4 + l.phase) * 0.025 + 1) % 1) * w;
        const y = ((l.y - t * l.spd) % 1 + 1) % 1 * (h * 0.72);
        const lg = ctx.createRadialGradient(x, y, 0, x, y, l.r * 3.4);
        lg.addColorStop(0, "#fff5cf");
        lg.addColorStop(0.42, "rgba(104, 212, 206, 0.72)");
        lg.addColorStop(1, "rgba(104, 212, 206, 0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(x, y, l.r * 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff8dd";
        ctx.beginPath();
        ctx.arc(x, y, l.r * 0.65, 0, Math.PI * 2);
        ctx.fill();
      });

      // Shimmering ocean water
      ctx.fillStyle = "#08202f";
      ctx.fillRect(0, h * 0.7, w, h * 0.3);
      for (let i = 0; i < 18; i++) {
        const ry = h * (0.72 + i * 0.015);
        const rw = 36 + (18 - i) * 7 + Math.sin(t * 1.8 + i) * 14;
        ctx.fillStyle = `rgba(128, 228, 224, ${0.22 - i * 0.008})`;
        ctx.fillRect(w * 0.5 - rw * 0.5, ry, rw, 2);
      }

      this.bounceColor = { r: 98, g: 196, b: 194 };
    }
  }

  window.VisionApp = window.VisionApp || {};
  window.VisionApp.Posters = {
    drawPoster,
    LiveScreenRenderer,
  };
})();
