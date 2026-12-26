/* ============================================================================
   VISION — Auditorium Geometry, Movies Catalog & Sightline Math Engine
   Coordinate system (meters):
     x: left (-) to right (+), center of screen & room = 0
     y: floor up (+), stage floor at screen = 0
     z: screen arc center at z = 0, moving back toward balcony (+)
   ============================================================================ */

(function () {
  const ROOM = {
    width: 24.4,
    depth: 23.0,
    ceilingFront: 14.2,
    ceilingBack: 11.4,
    screenWidth: 21.4,
    screenHeight: 13.0,
    screenBottomY: 0.75,
    screenBaseZ: 0.65,
    screenCurveDepth: 1.55, // how much the edges curve forward toward audience
    stageDepth: 2.8,
  };

  // Screen center target in 3D space
  ROOM.screenCenterY = ROOM.screenBottomY + ROOM.screenHeight * 0.48;
  ROOM.screenCenterZ = ROOM.screenBaseZ;

  // Evaluate a point on the curved cylindrical screen given normalized u in [-1, 1] and v in [0, 1]
  // v = 0 is top edge, v = 1 is bottom edge
  function getScreenPoint(u, v) {
    const x = u * (ROOM.screenWidth * 0.5);
    const z = ROOM.screenBaseZ + u * u * ROOM.screenCurveDepth;
    const y = ROOM.screenBottomY + (1 - v) * ROOM.screenHeight;
    return { x, y, z };
  }

  const MOVIES = [
    {
      id: "solaris-nine",
      title: "SOLARIS NINE",
      tagline: "Beyond the ring lies silence.",
      genre: "Sci-Fi Epic",
      duration: "2h 28m",
      rating: "PG-13",
      format: "IMAX LASER",
      hall: "Hall 01 · Grand IMAX Dome",
      aspectDefault: "imax",
      accent: "#e6b86a",
      accentRgb: "230, 184, 106",
      theme: "solaris",
      baseOccupancy: 0.38,
    },
    {
      id: "velvet-noir",
      title: "VELVET NOIR",
      tagline: "Every neon shadow hides a witness.",
      genre: "Neo-Noir Thriller",
      duration: "2h 04m",
      rating: "R",
      format: "DOLBY ATMOS",
      hall: "Hall 02 · Dolby Vision",
      aspectDefault: "scope",
      accent: "#e05b73",
      accentRgb: "224, 91, 115",
      theme: "noir",
      baseOccupancy: 0.44,
    },
    {
      id: "dune-of-glass",
      title: "DUNE OF GLASS",
      tagline: "When the twin suns fall, the horizon burns.",
      genre: "Epic Adventure",
      duration: "2h 41m",
      rating: "PG-13",
      format: "IMAX 1.90",
      hall: "Hall 01 · Grand IMAX Dome",
      aspectDefault: "imax",
      accent: "#f09a4b",
      accentRgb: "240, 154, 75",
      theme: "dune",
      baseOccupancy: 0.52,
    },
    {
      id: "symphony-echoes",
      title: "SYMPHONY OF ECHOES",
      tagline: "Follow the lanterns across the sleeping sea.",
      genre: "Animated Drama",
      duration: "1h 54m",
      rating: "PG",
      format: "DOLBY ATMOS",
      hall: "Hall 03 · Artisan Atmos",
      aspectDefault: "scope",
      accent: "#62c6c2",
      accentRgb: "98, 198, 194",
      theme: "echoes",
      baseOccupancy: 0.31,
    },
  ];

  const DATES = [
    { id: "today", label: "Today", sub: "Dec 26" },
    { id: "tomorrow", label: "Sun", sub: "Dec 27" },
    { id: "mon", label: "Mon", sub: "Dec 28" },
    { id: "tue", label: "Tue", sub: "Dec 29" },
  ];

  const SHOWTIMES = [
    { id: "1330", label: "1:30 PM", occupancyShift: -0.14 },
    { id: "1645", label: "4:45 PM", occupancyShift: -0.02 },
    { id: "1930", label: "7:30 PM", occupancyShift: 0.12 },
    { id: "2215", label: "10:15 PM", occupancyShift: 0.04 },
  ];

  const SNACKS = [
    { id: "caramel-popcorn", name: "Gold Caramel Popcorn", desc: "Large · Sea salt glaze", price: 220 },
    { id: "truffle-fries", name: "Truffle Masala Fries", desc: "Warm herb aioli", price: 260 },
    { id: "craft-soda", name: "Craft Yuzu Soda", desc: "Chilled 500ml glass", price: 140 },
    { id: "couples-combo", name: "Vision Duo Combo", desc: "2 Popcorns + 2 Drinks", price: 490 },
  ];

  const TIER_META = {
    standard: { label: "Standard Plush", short: "Standard", price: 250 },
    prime: { label: "Prime Recliner", short: "Prime", price: 380 },
    vip: { label: "VIP Royal Lounger", short: "VIP Lounger", price: 550 },
    accessible: { label: "Accessible Bay", short: "Accessible", price: 250 },
  };

  // Row definitions A (closest) to J (VIP grand tier back)
  const ROW_SPECS = [
    { letter: "A", z: 6.1, floorY: 0.0, tier: "standard", seatWidth: 0.88 },
    { letter: "B", z: 7.45, floorY: 0.36, tier: "standard", seatWidth: 0.89 },
    { letter: "C", z: 8.8, floorY: 0.78, tier: "standard", seatWidth: 0.90 },
    { letter: "D", z: 10.2, floorY: 1.28, tier: "accessible", seatWidth: 0.92, tierGap: true },
    { letter: "E", z: 11.75, floorY: 1.85, tier: "prime", seatWidth: 0.95 },
    { letter: "F", z: 13.25, floorY: 2.48, tier: "prime", seatWidth: 0.96 },
    { letter: "G", z: 14.75, floorY: 3.15, tier: "prime", seatWidth: 0.97 },
    { letter: "H", z: 16.3, floorY: 3.88, tier: "prime", seatWidth: 0.98 },
    { letter: "I", z: 18.0, floorY: 4.72, tier: "vip", seatWidth: 1.02, tierGap: true },
    { letter: "J", z: 19.75, floorY: 5.62, tier: "vip", seatWidth: 1.04 },
  ];

  const SEATS_PER_ROW = 14;
  // Side aisles sit between seat 3|4 and 11|12
  const AISLE_AFTER = 3;
  const AISLE_BEFORE = 12;
  const AISLE_GAP_METERS = 1.05;

  function buildAuditoriumSeats() {
    const seats = [];
    const byId = {};

    ROW_SPECS.forEach((row, rIdx) => {
      const pitch = row.seatWidth;
      const halfSpan = ((SEATS_PER_ROW - 1) * pitch) / 2 + AISLE_GAP_METERS;

      for (let num = 1; num <= SEATS_PER_ROW; num++) {
        let extraOffset = 0;
        if (num > AISLE_AFTER) extraOffset += AISLE_GAP_METERS;
        if (num >= AISLE_BEFORE) extraOffset += AISLE_GAP_METERS;

        const baseX = -halfSpan + (num - 1) * pitch + extraOffset;
        // Subtle auditorium arc: outer seats sit slightly closer to the screen
        const normX = baseX / (ROOM.width * 0.5);
        const curveZ = -(normX * normX) * 0.62;
        const z = row.z + curveZ;

        // Assign tier (only outer 2 seats in row D are wheelchair bays, rest are prime)
        let tier = row.tier;
        if (row.letter === "D") {
          tier = num === 4 || num === 11 ? "accessible" : "standard";
        }

        // Seated human eye height above the tier floor
        const eyeOffset = tier === "vip" ? 1.24 : 1.18;
        const eyeY = row.floorY + eyeOffset;

        const seat = {
          id: `${row.letter}${num}`,
          row: row.letter,
          rowIndex: rIdx,
          num,
          tier,
          tierLabel: TIER_META[tier].label,
          tierShort: TIER_META[tier].short,
          price: TIER_META[tier].price,
          tierGap: Boolean(row.tierGap && num === 1),
          x: baseX,
          y: row.floorY,
          eyeY,
          z,
          seatWidth: row.seatWidth * 0.84,
          aisleAfter: num === AISLE_AFTER,
          aisleBefore: num === AISLE_BEFORE,
        };

        seat.metrics = computeSeatMetrics(seat);
        seat.isBestSpot = seat.metrics.score >= 92;

        seats.push(seat);
        byId[seat.id] = seat;
      }
    });

    return { seats, byId, rows: ROW_SPECS };
  }

  function computeSeatMetrics(seat) {
    // Vectors from eye to screen left/right/top/bottom edges
    const leftPt = getScreenPoint(-1, 0.5);
    const rightPt = getScreenPoint(1, 0.5);
    const centerPt = getScreenPoint(0, 0.5);

    const dist = Math.hypot(centerPt.x - seat.x, centerPt.y - seat.eyeY, centerPt.z - seat.z);

    // Horizontal angular span (screen fill FOV)
    const angLeft = Math.atan2(leftPt.x - seat.x, seat.z - leftPt.z);
    const angRight = Math.atan2(rightPt.x - seat.x, seat.z - rightPt.z);
    const hFovDeg = Math.abs(angRight - angLeft) * (180 / Math.PI);

    // Vertical neck tilt to look at screen center (positive = looking up)
    const dyCenter = centerPt.y - seat.eyeY;
    const dzCenter = Math.max(1, seat.z - centerPt.z);
    const neckTiltDeg = Math.atan2(dyCenter, dzCenter) * (180 / Math.PI);

    // Horizontal off-axis skew angle from center normal
    const offAxisDeg = Math.atan2(Math.abs(seat.x), dzCenter) * (180 / Math.PI);

    // Score components (optimal: 58–76° curved IMAX horizontal span ~ 40–52° classic perceived, neck tilt 0–10°, off-axis < 10°)
    // Map IMAX curved span to classic THX display reading (so users see intuitive 28–76° FOV numbers)
    const displayFov = Math.round(hFovDeg * 0.62);

    const fovOptimal = 44; // sweet spot
    const fovPenalty = Math.max(0, Math.abs(displayFov - fovOptimal) - 4) * 1.45;
    const tiltPenalty = Math.max(0, neckTiltDeg - 8) * 1.9 + Math.max(0, -neckTiltDeg - 5) * 1.2;
    const skewPenalty = Math.pow(Math.max(0, offAxisDeg - 3), 1.28) * 0.92;

    // Slight tier comfort boost for Prime & VIP recliners
    const comfortBonus = seat.tier === "vip" ? 3 : seat.tier === "prime" ? 2 : 0;

    const rawScore = 100 - fovPenalty - tiltPenalty - skewPenalty + comfortBonus;
    const score = Math.max(42, Math.min(99, Math.round(rawScore)));

    // Human-readable verdicts
    let verdict = "Balanced View";
    if (score >= 95) verdict = "Director's Sweet Spot";
    else if (score >= 88) verdict = "Exceptional Sightline";
    else if (score >= 78 && neckTiltDeg > 13) verdict = "Immersive Close-Up";
    else if (score >= 78 && seat.rowIndex >= 8) verdict = "Grand Panoramic";
    else if (score >= 76) verdict = "Great View";
    else if (neckTiltDeg >= 19) verdict = "Steep Front-Row Tilt";
    else if (offAxisDeg >= 24) verdict = "Angled Side Perspective";
    else verdict = "Standard View";

    let fovSub = "THX Optimal (38–50°)";
    if (displayFov > 56) fovSub = "Ultra-wide immersion";
    else if (displayFov > 50) fovSub = "Expansive IMAX fill";
    else if (displayFov < 36) fovSub = "Distant panoramic";

    let tiltSub = "Zero neck strain";
    if (neckTiltDeg >= 20) tiltSub = "High upward tilt";
    else if (neckTiltDeg >= 13) tiltSub = "Moderate upward gaze";
    else if (neckTiltDeg < -2) tiltSub = "Gentle downward gaze";

    let skewSub = "Dead center";
    if (offAxisDeg >= 26) skewSub = "Noticeable side skew";
    else if (offAxisDeg >= 15) skewSub = "Slight side angle";
    else if (offAxisDeg >= 6) skewSub = "Nearly centered";

    // Dolby Atmos spatial audio zone
    let audioZone = "Dolby Atmos Core";
    if (seat.rowIndex <= 1) audioZone = "Front Stage Punch";
    else if (seat.rowIndex >= 8) audioZone = "Rear Overhead Array";
    else if (offAxisDeg > 20) audioZone = "Lateral Surround";
    else if (seat.rowIndex >= 4 && seat.rowIndex <= 6 && offAxisDeg <= 13) audioZone = "Atmos Reference Core";

    // Heatmap color helper
    let heatColor = "#44c49c";
    if (score >= 93) heatColor = "#f4cc6c";
    else if (score >= 82) heatColor = "#3ca685";
    else if (score >= 70) heatColor = "#c98f3a";
    else heatColor = "#b8444e";

    return {
      distance: dist,
      hFov: displayFov,
      neckTilt: Math.round(neckTiltDeg),
      offAxis: Math.round(offAxisDeg),
      score,
      verdict,
      fovSub,
      tiltSub,
      skewSub,
      audioZone,
      heatColor,
    };
  }

  // Deterministic pseudo-random occupancy generator so switching showtimes feels alive & consistent
  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function seededRandom(seed) {
    let s = seed >>> 0;
    return function () {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function getOccupiedSeats(movie, dateId, timeObj, seats) {
    const seed = hashString(`${movie.id}:${dateId}:${timeObj.id}`);
    const rand = seededRandom(seed);
    const occupied = new Set();
    const targetDensity = Math.max(0.12, Math.min(0.76, movie.baseOccupancy + timeObj.occupancyShift));

    // People tend to book clusters of 2-3 seats in the middle/prime rows first
    const ordered = [...seats].sort((a, b) => b.metrics.score - a.metrics.score);
    for (let i = 0; i < ordered.length; i++) {
      const seat = ordered[i];
      if (occupied.has(seat.id)) continue;

      const scoreBias = (seat.metrics.score - 55) / 100;
      const prob = Math.max(0.06, Math.min(0.72, targetDensity + scoreBias * 0.25));
      if (rand() < prob) {
        occupied.add(seat.id);
        // Often book adjacent neighbor(s)
        if (rand() < 0.62 && seat.num < SEATS_PER_ROW && seat.num !== AISLE_AFTER && seat.num !== AISLE_BEFORE - 1) {
          occupied.add(`${seat.row}${seat.num + 1}`);
        }
      }
    }

    // Guarantee Row H seat 7 & 8 (Director's Sweet Spot) are open as our showcase welcome pair unless user books them
    if (movie.id === "solaris-nine" && dateId === "today" && timeObj.id === "1930") {
      occupied.delete("H7");
      occupied.delete("H8");
    }

    return occupied;
  }

  // Find best contiguous available seats for party size
  function findBestContiguousSeats(seats, occupiedSet, partySize) {
    let bestGroup = null;
    let bestScore = -1;

    for (let r = 0; r < ROW_SPECS.length; r++) {
      const rowSeats = seats.filter((s) => s.rowIndex === r).sort((a, b) => a.num - b.num);
      for (let i = 0; i <= rowSeats.length - partySize; i++) {
        const group = rowSeats.slice(i, i + partySize);
        let valid = true;
        for (let k = 0; k < group.length; k++) {
          if (occupiedSet.has(group[k].id)) {
            valid = false;
            break;
          }
          // Avoid splitting across an aisle
          if (k > 0 && (group[k - 1].aisleAfter || group[k].aisleBefore)) {
            valid = false;
            break;
          }
        }
        if (!valid) continue;

        const avgScore = group.reduce((acc, s) => acc + s.metrics.score, 0) / partySize;
        if (avgScore > bestScore) {
          bestScore = avgScore;
          bestGroup = group;
        }
      }
    }

    return bestGroup || [];
  }

  const auditorium = buildAuditoriumSeats();

  window.VisionApp = window.VisionApp || {};
  window.VisionApp.Data = {
    ROOM,
    MOVIES,
    DATES,
    SHOWTIMES,
    SNACKS,
    TIER_META,
    SEATS_PER_ROW,
    seats: auditorium.seats,
    seatsById: auditorium.byId,
    rows: auditorium.rows,
    getScreenPoint,
    getOccupiedSeats,
    findBestContiguousSeats,
  };
})();
