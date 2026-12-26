/* ============================================================================
   VISION — Movie Show Ticket Booking Controller & Digital Pass Generator
   Currency: Indian Rupees (₹ / INR)
   ============================================================================ */

(function () {
  const {
    MOVIES,
    DATES,
    SHOWTIMES,
    SNACKS,
    SEATS_PER_ROW,
    seats,
    seatsById,
    rows,
    getOccupiedSeats,
    findBestContiguousSeats,
  } = window.VisionApp.Data;
  const { drawPoster } = window.VisionApp.Posters;
  const Theater3D = window.VisionApp.Theater3D;

  const STORAGE_KEY = "vision_movie_passes_v1";
  const USER_STORAGE_KEY = "vision_user_session_v1";
  const BOOKING_FEE_PER_SEAT = 29;
  const MAX_SELECTED_SEATS = 8;

  const inrFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
  function formatINR(value) {
    return `₹${inrFormatter.format(Math.round(value))}`;
  }

  // Application state
  const state = {
    view: "login", // 'login' | 'movies' | 'booking'
    authMode: "signin",
    user: null,
    formatFilter: "all",
    featuredMovie: MOVIES[0],
    movie: MOVIES[0],
    dateId: DATES[0].id,
    timeObj: SHOWTIMES[2], // 7:30 PM default
    occupied: new Set(),
    selected: new Set(),
    bookedByMe: new Set(),
    activeSeatId: "H8", // currently shown in 3D view (Director's Sweet Spot)
    previewingSeatId: null, // temporarily hovered seat
    compareSeatId: null,
    hoverPreview: true,
    heatmap: false,
    snacks: new Set(),
    savedPasses: [],
    lastPass: null,
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  const els = {
    loginView: $("loginView"),
    loginTitle: $("loginTitle"),
    loginSubtitle: $("loginSubtitle"),
    loginForm: $("loginForm"),
    loginName: $("loginName"),
    loginEmail: $("loginEmail"),
    loginPassword: $("loginPassword"),
    togglePasswordBtn: $("togglePasswordBtn"),
    loginError: $("loginError"),
    loginSubmitLabel: $("loginSubmitLabel"),
    guestLoginBtn: $("guestLoginBtn"),
    moviesView: $("moviesView"),
    moviesUserAvatar: $("moviesUserAvatar"),
    moviesUserName: $("moviesUserName"),
    moviesPassesBtn: $("moviesPassesBtn"),
    moviesLogoutBtn: $("moviesLogoutBtn"),
    heroBackdropCanvas: $("heroBackdropCanvas"),
    heroPosterCanvas: $("heroPosterCanvas"),
    heroTitle: $("heroTitle"),
    heroTagline: $("heroTagline"),
    heroFormat: $("heroFormat"),
    heroMeta: $("heroMeta"),
    heroBookBtn: $("heroBookBtn"),
    moviesGrid: $("moviesGrid"),
    bookingView: $("bookingView"),
    backToMoviesBtn: $("backToMoviesBtn"),
    bookingLogoutBtn: $("bookingLogoutBtn"),
    movieStrip: $("movieStrip"),
    activeMovieFormat: $("activeMovieFormat"),
    activeMovieMeta: $("activeMovieMeta"),
    activeHallLabel: $("activeHallLabel"),
    mapScreenLabel: $("mapScreenLabel"),
    dateGroup: $("dateGroup"),
    timeGroup: $("timeGroup"),
    workspace: $("workspace"),
    theaterCanvas: $("theaterCanvas"),
    hudSeatId: $("hudSeatId"),
    hudSeatTier: $("hudSeatTier"),
    liveDot: $("liveDot"),
    previewToast: $("previewToast"),
    previewToastSeat: $("previewToastSeat"),
    replayFlyInBtn: $("replayFlyInBtn"),
    overviewBtn: $("overviewBtn"),
    expandViewBtn: $("expandViewBtn"),
    atmosOverlayBtn: $("atmosOverlayBtn"),
    playPauseBtn: $("playPauseBtn"),
    playPauseIcon: $("playPauseIcon"),
    playPauseLabel: $("playPauseLabel"),
    pinCompareBtn: $("pinCompareBtn"),
    togglePreviewSeatBtn: $("togglePreviewSeatBtn"),
    scoreRingProgress: $("scoreRingProgress"),
    metricScore: $("metricScore"),
    metricVerdict: $("metricVerdict"),
    metricFov: $("metricFov"),
    metricFovSub: $("metricFovSub"),
    metricTilt: $("metricTilt"),
    metricTiltSub: $("metricTiltSub"),
    metricSkew: $("metricSkew"),
    metricSkewSub: $("metricSkewSub"),
    metricDistance: $("metricDistance"),
    metricAudioZone: $("metricAudioZone"),
    compareBar: $("compareBar"),
    compareASeat: $("compareASeat"),
    compareAStats: $("compareAStats"),
    compareBSeat: $("compareBSeat"),
    compareBStats: $("compareBStats"),
    compareDelta: $("compareDelta"),
    jumpCompareABtn: $("jumpCompareABtn"),
    clearCompareBtn: $("clearCompareBtn"),
    partySize: $("partySize"),
    findBestBtn: $("findBestBtn"),
    hoverPreviewToggle: $("hoverPreviewToggle"),
    heatmapToggle: $("heatmapToggle"),
    seatMap: $("seatMap"),
    seatLegend: $("seatLegend"),
    heatmapLegend: $("heatmapLegend"),
    selectedSeatsChips: $("selectedSeatsChips"),
    dockMeta: $("dockMeta"),
    dockTotal: $("dockTotal"),
    checkoutBtn: $("checkoutBtn"),
    checkoutModal: $("checkoutModal"),
    closeCheckoutBtn: $("closeCheckoutBtn"),
    checkoutPosterCanvas: $("checkoutPosterCanvas"),
    coMovieTitle: $("coMovieTitle"),
    coMovieShow: $("coMovieShow"),
    coMovieHall: $("coMovieHall"),
    coSeatTags: $("coSeatTags"),
    snacksGrid: $("snacksGrid"),
    guestNameInput: $("guestNameInput"),
    guestEmailInput: $("guestEmailInput"),
    priceBreakdown: $("priceBreakdown"),
    coGrandTotal: $("coGrandTotal"),
    confirmBookingBtn: $("confirmBookingBtn"),
    ticketModal: $("ticketModal"),
    closeTicketBtn: $("closeTicketBtn"),
    doneTicketBtn: $("doneTicketBtn"),
    downloadPassBtn: $("downloadPassBtn"),
    passBrand: $("passBrand"),
    passRef: $("passRef"),
    passMovie: $("passMovie"),
    passFormat: $("passFormat"),
    passDate: $("passDate"),
    passTime: $("passTime"),
    passSeats: $("passSeats"),
    passScore: $("passScore"),
    passGuest: $("passGuest"),
    passSnacks: $("passSnacks"),
    passTotal: $("passTotal"),
    passQrCanvas: $("passQrCanvas"),
    myTicketsBtn: $("myTicketsBtn"),
    passesCount: $("passesCount"),
    passesListModal: $("passesListModal"),
    closePassesListBtn: $("closePassesListBtn"),
    passesListBody: $("passesListBody"),
    celebrationCanvas: $("celebrationCanvas"),
    toast: $("toast"),
  };

  let hoverTimer = null;
  let toastTimer = null;
  let priceAnimId = null;
  let displayedSubtotal = 0;
  let seatButtons = {};

  // Initialize 3D Theater Engine
  const theater = new Theater3D(els.theaterCanvas, {
    onSeatClick: (seatId) => {
      if (theater.overviewMode) {
        focusSeatAndFly(seatId, { duration: 900 });
        showToast(`Flying into Row ${seatsById[seatId].row} · Seat ${seatsById[seatId].num}`);
      } else {
        focusSeatAndFly(seatId, { duration: 520 });
      }
    },
  });

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2600);
  }

  function loadSavedPasses() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      state.savedPasses = raw ? JSON.parse(raw) : [];
    } catch {
      state.savedPasses = [];
    }
    updatePassesBadge();
  }

  function savePasses() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.savedPasses));
    } catch {
      // ignore storage quota failures
    }
    updatePassesBadge();
  }

  function updatePassesBadge() {
    const count = state.savedPasses.length;
    document.querySelectorAll(".passes-count-badge").forEach((badge) => {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    });
  }

  function loadUserSession() {
    try {
      const raw = localStorage.getItem(USER_STORAGE_KEY);
      state.user = raw ? JSON.parse(raw) : null;
    } catch {
      state.user = null;
    }
  }

  function saveUserSession(user) {
    state.user = user;
    try {
      if (user) localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
      else localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    syncUserProfileUI();
  }

  function syncUserProfileUI() {
    const name = (state.user && state.user.name) || "Guest";
    const initial = name.trim().charAt(0).toUpperCase() || "G";
    if (els.moviesUserAvatar) els.moviesUserAvatar.textContent = initial;
    if (els.moviesUserName) els.moviesUserName.textContent = name.split(" ")[0];
    if (els.guestNameInput && state.user && state.user.name) {
      els.guestNameInput.value = state.user.name;
    }
    if (els.guestEmailInput && state.user && state.user.email) {
      els.guestEmailInput.value = state.user.email;
    }
  }

  // Three-screen router: Login -> Movies Gallery -> Live 3D Seat View & Map
  function showView(viewName, { movieId } = {}) {
    state.view = viewName;
    els.loginView.hidden = viewName !== "login";
    els.moviesView.hidden = viewName !== "movies";
    els.bookingView.hidden = viewName !== "booking";
    window.scrollTo({ top: 0, behavior: "auto" });

    if (viewName === "movies") {
      renderHeroMovie(state.featuredMovie);
      renderMoviesGallery();
    } else if (viewName === "booking") {
      if (movieId) {
        const found = MOVIES.find((m) => m.id === movieId);
        if (found) {
          state.movie = found;
          state.selected.clear();
          applyMovieTheme();
          refreshOccupancy();
          document.querySelectorAll(".movie-chip").forEach((el) => {
            el.classList.toggle("active", el.dataset.movieId === found.id);
          });
          renderSeatMap();
          syncTheaterAndDock();
        }
      }
      // Resize canvas after unhiding #bookingView and launch sweeping balcony-to-chair fly-in!
      requestAnimationFrame(() => {
        theater.resize();
        theater.replayFlyIn(seatsById[state.activeSeatId] || seatsById["H8"]);
      });
    }
  }

  function renderHeroMovie(movie) {
    if (!movie) return;
    state.featuredMovie = movie;
    document.documentElement.style.setProperty("--accent", movie.accent);
    document.documentElement.style.setProperty("--accent-rgb", movie.accentRgb);
    els.heroTitle.textContent = movie.title;
    els.heroTagline.textContent = movie.tagline;
    els.heroFormat.textContent = movie.format;
    els.heroMeta.textContent = `${movie.genre} · ${movie.duration} · ${movie.rating}`;
    drawPoster(els.heroPosterCanvas, movie);
    drawPoster(els.heroBackdropCanvas, movie);
  }

  function renderMoviesGallery() {
    els.moviesGrid.innerHTML = "";
    const filtered = MOVIES.filter((m) => {
      if (state.formatFilter === "all") return true;
      return m.format.toUpperCase().includes(state.formatFilter);
    });

    filtered.forEach((movie, idx) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "movie-card";
      card.style.setProperty("--card-idx", String(idx));
      card.style.setProperty("--card-accent-rgb", movie.accentRgb);

      const posterWrap = document.createElement("div");
      posterWrap.className = "movie-card-poster-wrap";
      const canvas = document.createElement("canvas");
      canvas.width = 240;
      canvas.height = 320;
      drawPoster(canvas, movie);
      const badge = document.createElement("span");
      badge.className = "movie-card-format";
      badge.textContent = movie.format;
      posterWrap.appendChild(canvas);
      posterWrap.appendChild(badge);

      const body = document.createElement("div");
      body.className = "movie-card-body";
      body.innerHTML = `
        <h3 class="movie-card-title">${movie.title}</h3>
        <span class="movie-card-meta">${movie.genre} · ${movie.duration} · ${movie.rating}</span>
        <div class="movie-card-footer">
          <span class="movie-card-price">From ₹250</span>
          <span class="movie-card-cta">3D View &amp; Book →</span>
        </div>
      `;

      card.appendChild(posterWrap);
      card.appendChild(body);
      card.addEventListener("mouseenter", () => renderHeroMovie(movie));
      card.addEventListener("click", () => {
        showView("booking", { movieId: movie.id });
        showToast(`Opening ${movie.title} — flying into Seat ${state.activeSeatId}`);
      });
      els.moviesGrid.appendChild(card);
    });
  }

  function getShowtimeKey() {
    return `${state.movie.id}:${state.dateId}:${state.timeObj.id}`;
  }

  function refreshOccupancy() {
    state.occupied = getOccupiedSeats(state.movie, state.dateId, state.timeObj, seats);
    state.bookedByMe = new Set();
    const key = getShowtimeKey();
    state.savedPasses.forEach((p) => {
      if (p.showtimeKey === key) {
        p.seats.forEach((sid) => {
          state.bookedByMe.add(sid);
          state.occupied.add(sid);
        });
      }
    });
  }

  function applyMovieTheme() {
    document.documentElement.style.setProperty("--accent", state.movie.accent);
    document.documentElement.style.setProperty("--accent-rgb", state.movie.accentRgb);
    els.activeMovieFormat.textContent = state.movie.format;
    els.activeMovieMeta.textContent = `${state.movie.genre} · ${state.movie.duration} · ${state.movie.rating}`;
    els.activeHallLabel.textContent = state.movie.hall;
    if (els.mapScreenLabel) {
      els.mapScreenLabel.textContent = `CURVED ${state.movie.format} SCREEN · 22m WIDE`;
    }

    // Sync default aspect mode button
    const aspect = state.movie.aspectDefault;
    theater.setAspectMode(aspect);
    document.querySelectorAll("[data-aspect]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.aspect === aspect);
    });
  }

  function renderMovieStrip() {
    els.movieStrip.innerHTML = "";
    MOVIES.forEach((movie) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "movie-chip" + (movie.id === state.movie.id ? " active" : "");
      btn.dataset.movieId = movie.id;

      const c = document.createElement("canvas");
      c.width = 56;
      c.height = 76;
      drawPoster(c, movie);

      const text = document.createElement("div");
      text.className = "movie-chip-text";
      text.innerHTML = `<span class="movie-chip-title">${movie.title}</span><span class="movie-chip-sub">${movie.format} · ${movie.duration}</span>`;

      btn.appendChild(c);
      btn.appendChild(text);
      btn.addEventListener("click", () => selectMovie(movie.id));
      els.movieStrip.appendChild(btn);
    });
  }

  function renderDateAndTimePills() {
    els.dateGroup.innerHTML = "";
    DATES.forEach((d) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-pill" + (d.id === state.dateId ? " active" : "");
      btn.textContent = `${d.label} · ${d.sub}`;
      btn.addEventListener("click", () => {
        state.dateId = d.id;
        state.selected.clear();
        refreshOccupancy();
        renderDateAndTimePills();
        renderSeatMap();
        syncTheaterAndDock();
      });
      els.dateGroup.appendChild(btn);
    });

    els.timeGroup.innerHTML = "";
    SHOWTIMES.forEach((st) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-pill" + (st.id === state.timeObj.id ? " active" : "");
      btn.textContent = st.label;
      btn.addEventListener("click", () => {
        state.timeObj = st;
        state.selected.clear();
        refreshOccupancy();
        renderDateAndTimePills();
        renderSeatMap();
        syncTheaterAndDock();
      });
      els.timeGroup.appendChild(btn);
    });
  }

  function selectMovie(movieId) {
    const found = MOVIES.find((m) => m.id === movieId);
    if (!found || found.id === state.movie.id) return;
    state.movie = found;
    state.selected.clear();
    applyMovieTheme();
    refreshOccupancy();
    document.querySelectorAll(".movie-chip").forEach((el) => {
      el.classList.toggle("active", el.dataset.movieId === movieId);
    });
    renderSeatMap();
    syncTheaterAndDock();
    showToast(`Now previewing ${found.title} (${found.format})`);
  }

  // Build curved interactive seat grid
  function renderSeatMap() {
    els.seatMap.innerHTML = "";
    els.seatMap.classList.toggle("heatmap", state.heatmap);
    seatButtons = {};

    rows.forEach((row, rIdx) => {
      const rowEl = document.createElement("div");
      rowEl.className = "seat-row" + (row.tierGap ? " tier-gap" : "");
      rowEl.setAttribute("role", "row");
      // Subtle visual stadium bow matching real curved rows + staggered cascade index
      rowEl.style.setProperty("--row-curve", `${Math.max(0, rIdx - 2) * 0.4}px`);
      rowEl.style.setProperty("--row-idx", String(rIdx));

      const leftLbl = document.createElement("span");
      leftLbl.className = "row-label";
      leftLbl.textContent = row.letter;
      rowEl.appendChild(leftLbl);

      const rowSeats = seats.filter((s) => s.rowIndex === rIdx).sort((a, b) => a.num - b.num);
      rowSeats.forEach((seat) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.seatId = seat.id;
        btn.style.setProperty("--heat-color", seat.metrics.heatColor);
        btn.setAttribute(
          "aria-label",
          `Row ${seat.row} Seat ${seat.num}, ${seat.tierShort}, ${formatINR(seat.price)}, Sightline score ${seat.metrics.score} percent`
        );
        btn.title = `${seat.id} · ${seat.tierShort} (${formatINR(seat.price)}) · View ${seat.metrics.score}% — ${seat.metrics.verdict}`;

        if (seat.aisleAfter) btn.classList.add("aisle-after");
        if (seat.aisleBefore) btn.classList.add("aisle-before");

        btn.addEventListener("mouseenter", () => handleSeatHover(seat.id));
        btn.addEventListener("mouseleave", () => handleSeatLeave());
        btn.addEventListener("click", () => handleSeatMapClick(seat.id));

        rowEl.appendChild(btn);
        seatButtons[seat.id] = btn;
      });

      const rightLbl = document.createElement("span");
      rightLbl.className = "row-label";
      rightLbl.textContent = row.letter;
      rowEl.appendChild(rightLbl);

      els.seatMap.appendChild(rowEl);
    });

    updateSeatButtonClasses();
  }

  function updateSeatButtonClasses() {
    seats.forEach((seat) => {
      const btn = seatButtons[seat.id];
      if (!btn) return;
      const isMine = state.bookedByMe.has(seat.id);
      const isOcc = state.occupied.has(seat.id) && !isMine;
      const isSel = state.selected.has(seat.id);
      const isFocused = (state.previewingSeatId || state.activeSeatId) === seat.id;
      const isCompareA = state.compareSeatId === seat.id;

      btn.className = "seat-btn " + seat.tier;
      if (seat.aisleAfter) btn.classList.add("aisle-after");
      if (seat.aisleBefore) btn.classList.add("aisle-before");
      if (seat.isBestSpot) btn.classList.add("best-spot");
      if (isOcc) btn.classList.add("occupied");
      if (isMine) btn.classList.add("booked-by-me");
      if (isSel) btn.classList.add("selected");
      if (isFocused) btn.classList.add("focused");
      if (isCompareA) btn.classList.add("compare-a");
    });
  }

  function handleSeatHover(seatId) {
    if (!state.hoverPreview) return;
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => {
      state.previewingSeatId = seatId;
      const seat = seatsById[seatId];
      theater.focusSeat(seat, { duration: 480 });
      updateHudAndMetrics(seat, true);
      updateSeatButtonClasses();
    }, 65);
  }

  function handleSeatLeave() {
    clearTimeout(hoverTimer);
    if (!state.previewingSeatId) return;
    state.previewingSeatId = null;
    const seat = seatsById[state.activeSeatId];
    if (seat) {
      theater.focusSeat(seat, { duration: 520 });
      updateHudAndMetrics(seat, false);
    }
    updateSeatButtonClasses();
  }

  function focusSeatAndFly(seatId, opts = {}) {
    const seat = seatsById[seatId];
    if (!seat) return;
    state.activeSeatId = seatId;
    state.previewingSeatId = null;
    theater.focusSeat(seat, opts);
    els.overviewBtn.classList.remove("active");
    els.liveDot.classList.remove("overview");
    updateHudAndMetrics(seat, false);
    updateSeatButtonClasses();
  }

  function handleSeatMapClick(seatId) {
    const seat = seatsById[seatId];
    if (!seat) return;

    // Always glide the 3D camera straight to the clicked seat so user can inspect its view!
    focusSeatAndFly(seatId, { duration: 640 });

    if (state.bookedByMe.has(seatId)) {
      showToast(`Seat ${seatId} is already reserved under your pass!`);
      return;
    }

    if (state.occupied.has(seatId)) {
      showToast(`Seat ${seatId} is taken — previewing its screen view anyway`);
      return;
    }

    toggleSeatSelection(seatId);
  }

  function toggleSeatSelection(seatId) {
    const seat = seatsById[seatId];
    if (!seat || state.occupied.has(seatId)) return;

    if (state.selected.has(seatId)) {
      state.selected.delete(seatId);
    } else {
      if (state.selected.size >= MAX_SELECTED_SEATS) {
        showToast(`Maximum ${MAX_SELECTED_SEATS} seats per reservation`);
        return;
      }
      state.selected.add(seatId);
    }

    syncTheaterAndDock();
  }

  function updateHudAndMetrics(seat, isPreviewing) {
    if (!seat) return;
    const m = seat.metrics;

    els.hudSeatId.textContent = `Row ${seat.row} · Seat ${seat.num}`;
    els.hudSeatTier.textContent = seat.tierShort;

    els.previewToast.hidden = !isPreviewing;
    if (isPreviewing) {
      els.previewToastSeat.textContent = seat.id;
    }

    // Score ring animation (circumference = 2 * pi * 18 = 113.097)
    const circ = 113.097;
    els.scoreRingProgress.style.strokeDashoffset = String(circ * (1 - m.score / 100));
    els.scoreRingProgress.style.stroke =
      m.score >= 90 ? "#f4cc6c" : m.score >= 78 ? "#44c49c" : m.score >= 66 ? "#e09a4a" : "#d45c67";

    els.metricScore.textContent = String(m.score);
    els.metricVerdict.textContent = m.verdict;
    els.metricFov.textContent = `${m.hFov}°`;
    els.metricFovSub.textContent = m.fovSub;
    els.metricTilt.textContent = `${m.neckTilt >= 0 ? "+" : ""}${m.neckTilt}°`;
    els.metricTiltSub.textContent = m.tiltSub;
    els.metricSkew.textContent = `${m.offAxis}°`;
    els.metricSkewSub.textContent = m.skewSub;
    els.metricDistance.textContent = `${m.distance.toFixed(1)}m`;
    els.metricAudioZone.textContent = m.audioZone;

    // HUD Quick Select Button
    const isMine = state.bookedByMe.has(seat.id);
    const isOcc = state.occupied.has(seat.id) && !isMine;
    const isSel = state.selected.has(seat.id);
    if (isMine) {
      els.togglePreviewSeatBtn.textContent = `Your Reserved Seat ${seat.id}`;
      els.togglePreviewSeatBtn.disabled = true;
      els.togglePreviewSeatBtn.classList.remove("is-selected");
    } else if (isOcc) {
      els.togglePreviewSeatBtn.textContent = `Seat ${seat.id} Taken`;
      els.togglePreviewSeatBtn.disabled = true;
      els.togglePreviewSeatBtn.classList.remove("is-selected");
    } else if (isSel) {
      els.togglePreviewSeatBtn.textContent = `Selected ${seat.id} · Remove`;
      els.togglePreviewSeatBtn.disabled = false;
      els.togglePreviewSeatBtn.classList.add("is-selected");
    } else {
      els.togglePreviewSeatBtn.textContent = `Select ${seat.id} · ${formatINR(seat.price)}`;
      els.togglePreviewSeatBtn.disabled = false;
      els.togglePreviewSeatBtn.classList.remove("is-selected");
    }

    // Pin compare button state
    els.pinCompareBtn.classList.toggle("active", Boolean(state.compareSeatId));
    els.pinCompareBtn.querySelector("span").textContent =
      state.compareSeatId === seat.id ? "Pinned A" : state.compareSeatId ? "Replace A" : "Compare";

    updateCompareBar(seat);
  }

  function updateCompareBar(currentSeat) {
    if (!state.compareSeatId || !seatsById[state.compareSeatId]) {
      els.compareBar.hidden = true;
      return;
    }
    els.compareBar.hidden = false;
    const seatA = seatsById[state.compareSeatId];
    els.compareASeat.textContent = seatA.id;
    els.compareAStats.textContent = `${seatA.metrics.score} pts · ${seatA.metrics.hFov}° FOV · ${seatA.metrics.neckTilt >= 0 ? "+" : ""}${seatA.metrics.neckTilt}° tilt`;

    els.compareBSeat.textContent = currentSeat.id;
    els.compareBStats.textContent = `${currentSeat.metrics.score} pts · ${currentSeat.metrics.hFov}° FOV · ${currentSeat.metrics.neckTilt >= 0 ? "+" : ""}${currentSeat.metrics.neckTilt}° tilt`;

    const diff = currentSeat.metrics.score - seatA.metrics.score;
    els.compareDelta.textContent = diff === 0 ? "Tie" : `${diff > 0 ? "+" : ""}${diff} pts`;
    els.compareDelta.classList.toggle("worse", diff < 0);
  }

  function syncTheaterAndDock() {
    theater.setState({
      movie: state.movie,
      occupied: state.occupied,
      selected: state.selected,
      bookedByMe: state.bookedByMe,
      compareSeatId: state.compareSeatId,
    });

    updateSeatButtonClasses();

    const activeSeat = seatsById[state.previewingSeatId || state.activeSeatId];
    if (activeSeat) {
      updateHudAndMetrics(activeSeat, Boolean(state.previewingSeatId));
    }

    // Update booking dock chips & total
    const selectedList = [...state.selected]
      .map((id) => seatsById[id])
      .filter(Boolean)
      .sort((a, b) => a.rowIndex - b.rowIndex || a.num - b.num);

    els.selectedSeatsChips.innerHTML = "";
    if (selectedList.length === 0) {
      els.selectedSeatsChips.innerHTML = `<span class="dock-empty">Click chairs on the map or use Best View</span>`;
      els.dockMeta.textContent = "";
      animateDockTotal(0);
      els.checkoutBtn.disabled = true;
    } else {
      let subtotal = 0;
      let sumScore = 0;
      selectedList.forEach((seat) => {
        subtotal += seat.price;
        sumScore += seat.metrics.score;
        const chip = document.createElement("span");
        chip.className = "seat-chip";
        chip.innerHTML = `${seat.id} · ${formatINR(seat.price)} <button type="button" aria-label="Remove seat ${seat.id}">×</button>`;
        chip.querySelector("button").addEventListener("click", () => {
          state.selected.delete(seat.id);
          syncTheaterAndDock();
        });
        els.selectedSeatsChips.appendChild(chip);
      });

      const avgScore = Math.round(sumScore / selectedList.length);
      els.dockMeta.textContent = `${selectedList.length} ${selectedList.length === 1 ? "ticket" : "tickets"} · Avg sightline score ${avgScore}%`;
      animateDockTotal(subtotal);
      els.checkoutBtn.disabled = false;
    }
  }

  function animateDockTotal(target) {
    if (priceAnimId) cancelAnimationFrame(priceAnimId);
    const start = displayedSubtotal;
    const diff = target - start;
    if (diff === 0) {
      els.dockTotal.textContent = formatINR(target);
      return;
    }
    els.dockTotal.classList.remove("bump");
    void els.dockTotal.offsetWidth;
    els.dockTotal.classList.add("bump");

    const t0 = performance.now();
    const duration = 320;
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      displayedSubtotal = start + diff * eased;
      els.dockTotal.textContent = formatINR(displayedSubtotal);
      if (p < 1) priceAnimId = requestAnimationFrame(tick);
      else displayedSubtotal = target;
    };
    priceAnimId = requestAnimationFrame(tick);
  }

  // Celebratory cinema sparkle burst on ticket confirmation
  function launchCelebration() {
    const canvas = els.celebrationCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = [state.movie.accent, "#f7d58b", "#44c49c", "#f6f1e7", "#e05b73"];
    const particles = Array.from({ length: 78 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 78 + (Math.random() - 0.5) * 0.4;
      const speed = 4.5 + Math.random() * 8.5;
      return {
        x: w * 0.5,
        y: h * 0.44,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.2,
        size: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.28,
        color: colors[i % colors.length],
        life: 1,
      };
    });

    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      let alive = 0;

      particles.forEach((p) => {
        if (p.life <= 0) return;
        alive++;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 12.5 * dt; // soft gravity
        p.vx *= 0.985;
        p.rot += p.vr;
        p.life -= dt * 0.65;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.5, -p.size * 0.28, p.size, p.size * 0.56);
        ctx.restore();
      });

      if (alive > 0) requestAnimationFrame(step);
      else ctx.clearRect(0, 0, w, h);
    };
    requestAnimationFrame(step);
  }

  // Step one adjacent chair via arrow keys or walk pad
  function stepSeat(dir) {
    const cur = seatsById[state.activeSeatId] || seatsById["H8"];
    let r = cur.rowIndex;
    let n = cur.num;
    if (dir === "left") n = Math.max(1, n - 1);
    else if (dir === "right") n = Math.min(SEATS_PER_ROW, n + 1);
    else if (dir === "up") r = Math.min(rows.length - 1, r + 1); // further back
    else if (dir === "down") r = Math.max(0, r - 1); // closer to screen

    const nextId = `${rows[r].letter}${n}`;
    if (nextId !== cur.id && seatsById[nextId]) {
      focusSeatAndFly(nextId, { duration: 420, arcHeight: 0.14 });
    }
  }

  // Checkout Modal Logic
  function openCheckout() {
    if (state.selected.size === 0) return;
    drawPoster(els.checkoutPosterCanvas, state.movie);
    els.coMovieTitle.textContent = state.movie.title;
    const dateObj = DATES.find((d) => d.id === state.dateId);
    els.coMovieShow.textContent = `${dateObj.label}, ${dateObj.sub} · ${state.timeObj.label} · ${state.movie.format}`;
    els.coMovieHall.textContent = state.movie.hall;

    const list = [...state.selected].map((id) => seatsById[id]).sort((a, b) => a.rowIndex - b.rowIndex || a.num - b.num);
    els.coSeatTags.innerHTML = list
      .map((s) => `<span class="summary-seat-tag">${s.id} · ${s.tierShort} (${s.metrics.score}%)</span>`)
      .join("");

    renderSnacksGrid();
    updateCheckoutTotals();
    els.checkoutModal.hidden = false;
  }

  function renderSnacksGrid() {
    els.snacksGrid.innerHTML = "";
    SNACKS.forEach((sn) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "snack-card" + (state.snacks.has(sn.id) ? " active" : "");
      btn.innerHTML = `
        <div class="snack-info">
          <strong>${sn.name}</strong>
          <span>${sn.desc}</span>
        </div>
        <span class="snack-price">+${formatINR(sn.price)}</span>
      `;
      btn.addEventListener("click", () => {
        if (state.snacks.has(sn.id)) state.snacks.delete(sn.id);
        else state.snacks.add(sn.id);
        renderSnacksGrid();
        updateCheckoutTotals();
      });
      els.snacksGrid.appendChild(btn);
    });
  }

  function computeTotals() {
    const selectedSeats = [...state.selected].map((id) => seatsById[id]).filter(Boolean);
    const ticketTotal = selectedSeats.reduce((acc, s) => acc + s.price, 0);
    const fees = selectedSeats.length * BOOKING_FEE_PER_SEAT;
    const snacksList = SNACKS.filter((sn) => state.snacks.has(sn.id));
    const snacksTotal = snacksList.reduce((acc, sn) => acc + sn.price, 0);
    return {
      selectedSeats,
      ticketTotal,
      fees,
      snacksList,
      snacksTotal,
      grandTotal: ticketTotal + fees + snacksTotal,
    };
  }

  function updateCheckoutTotals() {
    const t = computeTotals();
    const lines = [
      `<div class="price-line"><span>Tickets (${t.selectedSeats.length})</span><span>${formatINR(t.ticketTotal)}</span></div>`,
      `<div class="price-line"><span>Convenience &amp; ${state.movie.format} Fee</span><span>${formatINR(t.fees)}</span></div>`,
    ];
    if (t.snacksTotal > 0) {
      lines.push(`<div class="price-line"><span>Concessions (${t.snacksList.length})</span><span>${formatINR(t.snacksTotal)}</span></div>`);
    }
    lines.push(`<div class="price-line total"><span>Total Payable</span><span>${formatINR(t.grandTotal)}</span></div>`);
    els.priceBreakdown.innerHTML = lines.join("");
    els.coGrandTotal.textContent = formatINR(t.grandTotal);
  }

  // Deterministic sharp QR-style visual matrix drawn on canvas
  function drawQrCode(canvas, seedText) {
    const ctx = canvas.getContext("2d");
    const size = canvas.width;
    const cells = 21;
    const pad = 8;
    const cellSize = (size - pad * 2) / cells;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);

    const drawFinder = (cx, cy) => {
      ctx.fillStyle = "#111111";
      ctx.fillRect(pad + cx * cellSize, pad + cy * cellSize, 7 * cellSize, 7 * cellSize);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(pad + (cx + 1) * cellSize, pad + (cy + 1) * cellSize, 5 * cellSize, 5 * cellSize);
      ctx.fillStyle = "#111111";
      ctx.fillRect(pad + (cx + 2) * cellSize, pad + (cy + 2) * cellSize, 3 * cellSize, 3 * cellSize);
    };

    drawFinder(0, 0);
    drawFinder(cells - 7, 0);
    drawFinder(0, cells - 7);

    // Deterministic data modules from ref string
    let h = 2166136261;
    for (let i = 0; i < seedText.length; i++) {
      h ^= seedText.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    let s = h >>> 0;
    ctx.fillStyle = "#111111";
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const inFinder =
          (r < 8 && c < 8) || (r < 8 && c >= cells - 8) || (r >= cells - 8 && c < 8);
        if (inFinder) continue;
        s = (Math.imul(1664525, s) + 1013904223) >>> 0;
        if ((s & 1) === 1) {
          ctx.fillRect(pad + c * cellSize, pad + r * cellSize, Math.ceil(cellSize), Math.ceil(cellSize));
        }
      }
    }
  }

  function confirmBooking() {
    const t = computeTotals();
    if (t.selectedSeats.length === 0) return;

    const dateObj = DATES.find((d) => d.id === state.dateId);
    const ref = `#VS-${Math.floor(1000 + Math.random() * 8999)}`;
    const seatIds = t.selectedSeats.map((s) => s.id).sort();
    const bestScore = Math.max(...t.selectedSeats.map((s) => s.metrics.score));
    const guestName = els.guestNameInput.value.trim() || "Cinema Guest";

    const pass = {
      ref,
      showtimeKey: getShowtimeKey(),
      movieId: state.movie.id,
      movieTitle: state.movie.title,
      format: state.movie.format,
      hall: state.movie.hall,
      dateLabel: `${dateObj.label}, ${dateObj.sub}`,
      timeLabel: state.timeObj.label,
      seats: seatIds,
      bestScore,
      guestName,
      snacks: t.snacksList.map((s) => s.name),
      total: t.grandTotal,
      bookedAt: new Date().toISOString(),
    };

    state.savedPasses.unshift(pass);
    state.lastPass = pass;
    savePasses();

    state.selected.clear();
    state.snacks.clear();
    refreshOccupancy();
    syncTheaterAndDock();

    els.checkoutModal.hidden = true;
    openTicketModal(pass);
    launchCelebration();
  }

  function openTicketModal(pass) {
    state.lastPass = pass;
    if (els.passBrand) els.passBrand.textContent = `VISION · ${pass.format}`;
    els.passRef.textContent = pass.ref;
    els.passMovie.textContent = pass.movieTitle;
    els.passFormat.textContent = `${pass.format} · ${pass.hall}`;
    els.passDate.textContent = pass.dateLabel;
    els.passTime.textContent = pass.timeLabel;
    els.passSeats.textContent = pass.seats.join(", ");
    els.passScore.textContent = `${pass.bestScore}%`;
    els.passGuest.textContent = pass.guestName;
    els.passSnacks.textContent = pass.snacks.length ? pass.snacks.join(", ") : "None";
    els.passTotal.textContent = formatINR(pass.total);
    drawQrCode(els.passQrCanvas, `${pass.ref}|${pass.movieTitle}|${pass.seats.join("-")}`);
    els.ticketModal.hidden = false;
  }

  // Export crisp high-res PNG ticket pass
  function downloadPassPng() {
    const pass = state.lastPass;
    if (!pass) return;
    const c = document.createElement("canvas");
    c.width = 720;
    c.height = 420;
    const ctx = c.getContext("2d");

    // Dark cinematic ticket body
    const bg = ctx.createLinearGradient(0, 0, 500, 420);
    bg.addColorStop(0, "#1d2030");
    bg.addColorStop(1, "#0d0f18");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 500, 420);

    // Cream stub section
    ctx.fillStyle = "#f5efe3";
    ctx.fillRect(500, 0, 220, 420);

    // Perforation line
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = "#524c44";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(500, 12);
    ctx.lineTo(500, 408);
    ctx.stroke();
    ctx.setLineDash([]);

    // Text left
    ctx.fillStyle = "#f4cc6c";
    ctx.font = "700 14px Segoe UI, sans-serif";
    ctx.fillText(`VISION · ${pass.format}`, 38, 52);
    ctx.fillStyle = "#aaa398";
    ctx.font = "500 14px monospace";
    ctx.fillText(pass.ref, 395, 52);

    ctx.fillStyle = "#f7f2e8";
    ctx.font = "700 40px Georgia, serif";
    ctx.fillText(pass.movieTitle, 38, 126);

    ctx.fillStyle = "#bab3a8";
    ctx.font = "500 16px Segoe UI, sans-serif";
    ctx.fillText(`${pass.format} · ${pass.hall}`, 38, 160);

    const drawField = (lbl, val, x, y) => {
      ctx.fillStyle = "#888278";
      ctx.font = "700 11px Segoe UI, sans-serif";
      ctx.fillText(lbl, x, y);
      ctx.fillStyle = "#f6f1e7";
      ctx.font = "700 21px Segoe UI, sans-serif";
      ctx.fillText(val, x, y + 28);
    };

    drawField("DATE", pass.dateLabel, 38, 232);
    drawField("SHOWTIME", pass.timeLabel, 240, 232);
    drawField("SEATS", pass.seats.join(", "), 38, 316);
    drawField("SIGHTLINE", `${pass.bestScore}%`, 240, 316);

    // Right stub QR + guest
    ctx.drawImage(els.passQrCanvas, 535, 62, 150, 150);
    ctx.fillStyle = "#5c5548";
    ctx.font = "700 11px Segoe UI, sans-serif";
    ctx.fillText("TICKET HOLDER", 535, 258);
    ctx.fillStyle = "#181612";
    ctx.font = "700 18px Segoe UI, sans-serif";
    ctx.fillText(pass.guestName.slice(0, 18), 535, 282);
    ctx.fillStyle = "#5c5548";
    ctx.font = "700 11px Segoe UI, sans-serif";
    ctx.fillText("TOTAL PAID", 535, 326);
    ctx.fillStyle = "#181612";
    ctx.font = "700 22px Segoe UI, sans-serif";
    ctx.fillText(formatINR(pass.total), 535, 354);

    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `VISION-Pass-${pass.ref.replace("#", "")}.png`;
    a.click();
    showToast("Digital pass downloaded as PNG");
  }

  function openSavedPassesModal() {
    els.passesListBody.innerHTML = "";
    if (state.savedPasses.length === 0) {
      els.passesListBody.innerHTML = `<div class="empty-passes">No reservations yet. Pick your favorite seats using the 3D view!</div>`;
    } else {
      state.savedPasses.forEach((p) => {
        const item = document.createElement("div");
        item.className = "saved-pass-item";
        item.innerHTML = `
          <div class="saved-pass-info">
            <strong>${p.movieTitle} · ${p.seats.join(", ")}</strong>
            <span>${p.dateLabel} · ${p.timeLabel} · ${p.ref} · ${formatINR(p.total)}</span>
          </div>
          <button type="button" class="secondary-btn">Open Pass</button>
        `;
        item.querySelector("button").addEventListener("click", () => {
          els.passesListModal.hidden = true;
          openTicketModal(p);
        });
        els.passesListBody.appendChild(item);
      });
    }
    els.passesListModal.hidden = false;
  }

  function bindUiEvents() {
    // Login & Auth Flow
    document.querySelectorAll("[data-auth-mode]").forEach((tab) => {
      tab.addEventListener("click", () => {
        state.authMode = tab.dataset.authMode;
        document.querySelectorAll("[data-auth-mode]").forEach((t) => {
          const active = t === tab;
          t.classList.toggle("active", active);
          t.setAttribute("aria-selected", String(active));
        });
        if (state.authMode === "signup") {
          els.loginTitle.textContent = "Create your VISION account";
          els.loginSubtitle.textContent = "Unlock instant booking in ₹ and save all your digital movie passes.";
          els.loginSubmitLabel.textContent = "Create Account & Continue";
        } else {
          els.loginTitle.textContent = "Welcome back";
          els.loginSubtitle.textContent = "Sign in to browse shows and preview the live 3D screen view from any seat.";
          els.loginSubmitLabel.textContent = "Sign In to VISION";
        }
        els.loginError.hidden = true;
      });
    });

    els.togglePasswordBtn.addEventListener("click", () => {
      const next = els.loginPassword.type === "password" ? "text" : "password";
      els.loginPassword.type = next;
    });

    els.loginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const rawName = els.loginName.value.trim();
      const email = els.loginEmail.value.trim();
      const pw = els.loginPassword.value;

      if (!email) {
        els.loginError.textContent = "Please enter your email or mobile number.";
        els.loginError.hidden = false;
        return;
      }
      if (pw.length < 4) {
        els.loginError.textContent = "Password must be at least 4 characters.";
        els.loginError.hidden = false;
        return;
      }
      els.loginError.hidden = true;
      const fallbackName = email.includes("@") ? email.split("@")[0].replace(/[._-]+/g, " ") : "Movie Guest";
      const displayName = rawName || fallbackName.replace(/\b\w/g, (ch) => ch.toUpperCase());
      saveUserSession({ name: displayName, email });
      showView("movies");
      showToast(`Welcome, ${displayName}! Pick a movie to preview its 3D view.`);
    });

    els.guestLoginBtn.addEventListener("click", () => {
      saveUserSession({ name: "Cinema Guest", email: "" });
      showView("movies");
      showToast("Signed in as Guest — pick any movie to begin!");
    });

    // Movies Gallery controls
    els.heroBookBtn.addEventListener("click", () => {
      showView("booking", { movieId: state.featuredMovie.id });
    });

    document.querySelectorAll("[data-format-filter]").forEach((pill) => {
      pill.addEventListener("click", () => {
        state.formatFilter = pill.dataset.formatFilter;
        document.querySelectorAll("[data-format-filter]").forEach((p) => {
          p.classList.toggle("active", p === pill);
        });
        renderMoviesGallery();
      });
    });

    els.moviesPassesBtn.addEventListener("click", openSavedPassesModal);
    els.backToMoviesBtn.addEventListener("click", () => showView("movies"));
    const brandHome = $("brandHome");
    if (brandHome) {
      brandHome.addEventListener("click", (e) => {
        e.preventDefault();
        showView("movies");
      });
    }

    const handleSignOut = () => {
      saveUserSession(null);
      state.selected.clear();
      els.loginPassword.value = "";
      showView("login");
      showToast("Signed out of VISION");
    };
    els.moviesLogoutBtn.addEventListener("click", handleSignOut);
    els.bookingLogoutBtn.addEventListener("click", handleSignOut);

    // Camera Controls
    els.replayFlyInBtn.addEventListener("click", () => {
      els.overviewBtn.classList.remove("active");
      els.liveDot.classList.remove("overview");
      theater.replayFlyIn(seatsById[state.activeSeatId]);
    });

    els.overviewBtn.addEventListener("click", () => {
      if (theater.overviewMode) {
        focusSeatAndFly(state.activeSeatId, { duration: 920 });
      } else {
        theater.goOverview();
        els.overviewBtn.classList.add("active");
        els.liveDot.classList.add("overview");
      }
    });

    els.expandViewBtn.addEventListener("click", () => {
      const expanded = els.workspace.classList.toggle("expanded");
      els.expandViewBtn.setAttribute("aria-pressed", String(expanded));
      els.expandViewBtn.classList.toggle("active", expanded);
      setTimeout(() => theater.resize(), 40);
    });

    // Lighting mode buttons
    document.querySelectorAll("[data-lights]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-lights]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        theater.setLightsMode(btn.dataset.lights);
      });
    });

    // Screen aspect ratio toggle
    document.querySelectorAll("[data-aspect]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-aspect]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        theater.setAspectMode(btn.dataset.aspect);
      });
    });

    // Atmos overlay
    els.atmosOverlayBtn.addEventListener("click", () => {
      const next = els.atmosOverlayBtn.getAttribute("aria-pressed") !== "true";
      els.atmosOverlayBtn.setAttribute("aria-pressed", String(next));
      els.atmosOverlayBtn.classList.toggle("active", next);
      theater.setAtmosOverlay(next);
    });

    // Play / Pause screen animation
    els.playPauseBtn.addEventListener("click", () => {
      const next = !theater.isPlaying;
      theater.setPlaying(next);
      els.playPauseBtn.setAttribute("aria-pressed", String(next));
      els.playPauseLabel.textContent = next ? "Live" : "Paused";
      els.playPauseIcon.innerHTML = next
        ? `<path d="M7.2 5.5v9M12.8 5.5v9" stroke="currentColor" stroke-width="2" stroke-linecap="round" />`
        : `<path d="M7.5 5.2l7 4.8-7 4.8V5.2Z" fill="currentColor" />`;
    });

    // Pin compare seat
    els.pinCompareBtn.addEventListener("click", () => {
      const cur = state.previewingSeatId || state.activeSeatId;
      if (state.compareSeatId === cur) {
        state.compareSeatId = null;
      } else {
        state.compareSeatId = cur;
        showToast(`Pinned ${cur} as Seat A — hover or click another seat to compare`);
      }
      syncTheaterAndDock();
    });

    els.jumpCompareABtn.addEventListener("click", () => {
      if (state.compareSeatId) focusSeatAndFly(state.compareSeatId, { duration: 700 });
    });

    els.clearCompareBtn.addEventListener("click", () => {
      state.compareSeatId = null;
      syncTheaterAndDock();
    });

    // Select/deselect seat right from 3D HUD button
    els.togglePreviewSeatBtn.addEventListener("click", () => {
      const sid = state.previewingSeatId || state.activeSeatId;
      if (sid) toggleSeatSelection(sid);
    });

    // Walk pad buttons
    document.querySelectorAll(".walk-btn").forEach((btn) => {
      btn.addEventListener("click", () => stepSeat(btn.dataset.step));
    });

    // Keyboard arrow navigation to walk chair-by-chair through the theater!
    window.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (!els.checkoutModal.hidden || !els.ticketModal.hidden || !els.passesListModal.hidden) {
        if (e.key === "Escape") {
          els.checkoutModal.hidden = true;
          els.ticketModal.hidden = true;
          els.passesListModal.hidden = true;
        }
        return;
      }

      if (e.key === "ArrowLeft") { e.preventDefault(); stepSeat("left"); }
      else if (e.key === "ArrowRight") { e.preventDefault(); stepSeat("right"); }
      else if (e.key === "ArrowUp") { e.preventDefault(); stepSeat("up"); }
      else if (e.key === "ArrowDown") { e.preventDefault(); stepSeat("down"); }
      else if (e.key === "Enter" || e.key === " ") {
        if (document.activeElement === document.body) {
          e.preventDefault();
          toggleSeatSelection(state.activeSeatId);
        }
      }
    });

    // Map toolbar toggles
    els.hoverPreviewToggle.addEventListener("change", (e) => {
      state.hoverPreview = e.target.checked;
    });

    els.heatmapToggle.addEventListener("change", (e) => {
      state.heatmap = e.target.checked;
      els.seatMap.classList.toggle("heatmap", state.heatmap);
      els.seatLegend.hidden = state.heatmap;
      els.heatmapLegend.hidden = !state.heatmap;
    });

    // Best View Magic Seat Finder
    els.findBestBtn.addEventListener("click", () => {
      const count = parseInt(els.partySize.value, 10) || 2;
      const group = findBestContiguousSeats(seats, state.occupied, count);
      if (group.length === 0) {
        showToast(`No ${count} adjacent seats left for this showtime`);
        return;
      }
      state.selected = new Set(group.map((s) => s.id));
      const midSeat = group[Math.floor(group.length / 2)];
      focusSeatAndFly(midSeat.id, { duration: 1050, arcHeight: 1.5 });
      syncTheaterAndDock();
      showToast(`Selected best view: ${group.map((s) => s.id).join(", ")} (${midSeat.metrics.score}% score)`);
    });

    // Mobile tab switch
    els.workspace.dataset.mobile = "view3d";
    document.querySelectorAll(".mobile-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".mobile-tab").forEach((t) => {
          t.classList.remove("active");
          t.setAttribute("aria-selected", "false");
        });
        tab.classList.add("active");
        tab.setAttribute("aria-selected", "true");
        els.workspace.dataset.mobile = tab.dataset.mobileView;
        if (tab.dataset.mobileView === "view3d") {
          setTimeout(() => theater.resize(), 40);
        }
      });
    });

    // Checkout & ticket modals
    els.checkoutBtn.addEventListener("click", openCheckout);
    els.closeCheckoutBtn.addEventListener("click", () => (els.checkoutModal.hidden = true));
    els.confirmBookingBtn.addEventListener("click", confirmBooking);
    els.closeTicketBtn.addEventListener("click", () => (els.ticketModal.hidden = true));
    els.doneTicketBtn.addEventListener("click", () => {
      els.ticketModal.hidden = true;
      if (state.lastPass && state.lastPass.seats.length > 0) {
        theater.replayFlyIn(seatsById[state.lastPass.seats[0]]);
      }
    });
    els.downloadPassBtn.addEventListener("click", downloadPassPng);
    els.myTicketsBtn.addEventListener("click", openSavedPassesModal);
    els.closePassesListBtn.addEventListener("click", () => (els.passesListModal.hidden = true));

    // Close modal on backdrop click
    [els.checkoutModal, els.ticketModal, els.passesListModal].forEach((modal) => {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) modal.hidden = true;
      });
    });
  }

  // Boot app: always begin with Login interface (unless signed in? Show login cleanly on first load, user can enter movies right after!)
  function init() {
    loadSavedPasses();
    loadUserSession();
    syncUserProfileUI();
    applyMovieTheme();
    refreshOccupancy();
    renderMovieStrip();
    renderDateAndTimePills();
    renderSeatMap();
    renderHeroMovie(MOVIES[0]);
    renderMoviesGallery();
    bindUiEvents();
    syncTheaterAndDock();

    // Start directly on Login interface so user experiences Login -> Movies -> Live 3D Seat View & Map
    showView("login");
  }

  init();
})();
