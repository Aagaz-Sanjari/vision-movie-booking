# VISION — Movie Show Ticket Booking

A luxury cinema ticket booking web app featuring a **real-time 3D seat-to-screen view** with animated camera fly-ins, **Indian Rupee (`₹` / INR)** pricing, and a sleek 3-screen booking flow.

> Built with pure HTML5, CSS3, Canvas 3D, and vanilla JavaScript — zero build step and zero external dependencies.

---

## Features

### 1. Three-Screen Experience
- **Login Interface**: Glassmorphic sign-in / create account card with password visibility toggle, guest access, and `localStorage` session persistence that auto-fills checkout details.
- **Movies Section**: Featured hero banner with animated backdrop art, format filter pills (`All Shows`, `IMAX`, `Dolby Atmos`), and a responsive movie poster gallery.
- **Live 3D Seat View & Seat Map**: Opens when you click any movie with a sweeping crane fly-in animation straight into the sweet-spot seat.

### 2. Real-Time 3D Auditorium Engine (`src/theater3d.js`)
- Curved IMAX / Dolby Vision screen texture-mapped with live animated movie scenes (`src/posters.js`).
- Dynamic screen-bounce lighting on ceiling baffles, acoustic side walls, stage floor, and velvet seats.
- Smooth camera fly-ins & seat-to-seat glides (hover on map, click any chair, arrow keys, or walk pad).
- Interactive drag look-around, double-click to recenter, `Overview` mode with a golden dashed FOV sightline cone, `Movie` / `Pre-Show` / `Lights On` dimming modes, `IMAX 1.43` / `Scope 2.39` ratios, and `Atmos` spatial speaker ring overlay.
- Seated audience silhouettes for realistic sightline obstruction previews.

### 3. Sightline Physics & Booking (`₹` INR)
- Live telemetry per seat: **Sightline Score**, **Screen Fill (FOV)**, **Neck Tilt**, **Off-Axis Angle**, **Screen Distance**, and **Dolby Atmos Zone**.
- **Sightline Heatmap**, **Best View** contiguous-seat finder, and **Compare** pin bar to diff two seats side-by-side.
- **Ticket Pricing**: Standard `₹250` · Prime `₹380` · VIP Lounger `₹550` · Accessible `₹250` · Convenience Fee `₹29/seat`.
- Optional concessions (`₹140–₹490`), **Confirm Booking** checkout, holographic perforated **Digital Movie Pass** with QR code, celebration sparkle burst, `My Passes` history, and **PNG pass export**.

---

## Project Structure

```text
movie-ticket-booking/
├── index.html          # 3-screen UI (Login, Movies Gallery, 3D Seat View & Map, Modals)
├── styles.css          # Theme, glassmorphism, responsive layout & animations
├── README.md
└── src/
    ├── data.js         # Auditorium 3D geometry, movies, showtimes & sightline math
    ├── posters.js      # Procedural posters & live animated screen trailer renderer
    ├── theater3d.js    # Real-time HTML5 Canvas 3D renderer & camera fly-in engine
    └── app.js          # App router, seat map, checkout, QR pass & confetti controller
```

---

## Run Locally

```bash
python -m http.server 8090 --directory .
```

Then open `http://localhost:8090` in your browser (or open `index.html` directly).

---

## Deploy on GitHub Pages

1. Push this repository to GitHub.
2. Open **Settings → Pages**.
3. Under **Source**, choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
4. Your app will be live at `https://<username>.github.io/<repo-name>/`.
