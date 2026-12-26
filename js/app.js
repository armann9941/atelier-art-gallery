import { CONFIG } from "./config.js";
import { fetchRandomArt, fetchRandomArtBatch, searchAll } from "./api.js";

const $ = (id) => document.getElementById(id);
const SAVED_KEY = "atelier_saved_v3";
const RECENT_KEY = "atelier_recent_v1";
const DAILY_KEY = "atelier_daily_v1";
const DEFAULT_ACCENT = "#e5cfa8";
const el = {
  img: $("artwork-image"), backdrop: $("artwork-backdrop"), loader: $("loader"),
  roomView: $("room-view"), roomScene: $("room-scene"), roomArtworks: $("room-artworks"),
  roomIndex: $("room-index"), roomName: $("room-name"), roomDescription: $("room-description"),
  roomCount: $("room-count"), roomStatus: $("room-status"), roomBtn: $("room-btn"),
  title: $("art-title"), museum: $("art-museum"), meta: $("art-meta"),
  link: $("art-link"), dailyBadge: $("daily-badge"),
  prev: $("prev-btn"), refresh: $("refresh-btn"), daily: $("daily-btn"),
  tourBtn: $("tour-btn"), tourMenu: $("tour-menu"),
  filterBtn: $("filter-btn"), filterMenu: $("filter-menu"),
  searchBtn: $("search-btn"), searchModal: $("search-modal"), closeSearch: $("close-search"),
  searchInput: $("search-input"), searchField: $("search-field"), museumFilter: $("museum-filter"),
  mediumFilter: $("medium-filter"), yearFrom: $("year-from"), yearTo: $("year-to"),
  searchResults: $("search-results"),
  saveBtn: $("save-btn"), savedBtn: $("saved-btn"), recentBtn: $("recent-btn"),
  savedCount: $("saved-count"), collectionHeading: $("collection-heading"),
  savedDrawer: $("saved-drawer"), closeSaved: $("close-saved"), savedGrid: $("saved-grid"),
  savedSort: $("saved-sort"), exportSaved: $("export-saved"), importSaved: $("import-saved"),
  importFile: $("import-file"),
  fitBtn: $("fit-btn"), fsBtn: $("fullscreen-btn"), exitFs: $("exit-fullscreen-btn"),
  dlBtn: $("download-btn"), shareBtn: $("share-btn"), detailsBtn: $("details-btn"),
  contrastBtn: $("contrast-btn"), zenBtn: $("zen-btn"), exitZen: $("exit-zen-btn"),
  detailsModal: $("details-modal"), closeDetails: $("close-details"), detailList: $("detail-list"),
  detailsSource: $("details-source"), paletteStatus: $("palette-status"), paletteSwatches: $("palette-swatches"),
  shareModal: $("share-modal"), closeShare: $("close-share"), shareUrl: $("share-url"), copyShare: $("copy-share"),
  aboutBtn: $("about-btn"), aboutModal: $("about-modal"), closeAbout: $("close-about"),
  toast: $("toast")
};

let era = "all", history = [], idx = -1, busy = false, toastTimer = null;
let activeTour = null, tourStep = 0, dailyArtId = null, paletteRequest = 0, searchTimer = null;
let roomIndex = -1, roomBusy = false, roomGeneration = 0, roomWorks = [], roomStatusTimer = null;
const current = () => history[idx] || null;
const activeArtwork = () => document.body.classList.contains("mode-room") ? roomWorks[0] || current() : current();

const ROOM_SCENES = [
  { wall: "linen", name: "The Linen Salon", description: "Warm limestone, pale oak, and quiet daylight.", frame: "gilt" },
  { wall: "sage", name: "The Garden Gallery", description: "Muted green plaster and deep, polished walnut.", frame: "walnut" },
  { wall: "midnight", name: "The Nocturne Room", description: "Midnight blue walls under focused gallery lights.", frame: "gilt" },
  { wall: "terracotta", name: "The Vermilion Study", description: "Earth-red walls and softly burnished timber.", frame: "dark" },
  { wall: "charcoal", name: "The Cabinet Gallery", description: "Charcoal velvet tones with warm brass details.", frame: "brass" }
];

function readStored(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.error(`Could not read ${key} from local storage.`, error);
    return fallback;
  }
}

function writeStored(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function loadSaved() {
  const list = readStored(SAVED_KEY, []);
  return Array.isArray(list) ? list.filter(isArtwork) : [];
}

function loadRecent() {
  const list = readStored(RECENT_KEY, []);
  return Array.isArray(list) ? list.filter(isArtwork) : [];
}

function isArtwork(art) {
  if (!art || typeof art !== "object" || !art.id || !art.title || !art.imageUrl || !art.sourceUrl) return false;
  try {
    return ["http:", "https:"].includes(new URL(art.imageUrl).protocol) &&
      ["http:", "https:"].includes(new URL(art.sourceUrl).protocol);
  } catch {
    return false;
  }
}

function toast(message) {
  el.toast.textContent = message;
  el.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove("show"), 2400);
}

function storeRecent(art) {
  const list = loadRecent().filter((item) => item.id !== art.id);
  writeStored(RECENT_KEY, [art, ...list].slice(0, 20));
}

function makeShareUrl(art) {
  const url = new URL(location.href);
  url.hash = `art=${encodeURIComponent(JSON.stringify(art))}`;
  return url.href;
}

function readSharedArtwork() {
  const encoded = new URLSearchParams(location.hash.slice(1)).get("art");
  if (!encoded) return null;
  try {
    const art = JSON.parse(encoded);
    return isArtwork(art) ? art : null;
  } catch (error) {
    console.error("Could not read the artwork in this link.", error);
    return null;
  }
}

function updateAddress(art) {
  const url = new URL(location.href);
  url.hash = `art=${encodeURIComponent(JSON.stringify(art))}`;
  historyReplace(url);
}

function historyReplace(url) {
  window.history.replaceState(null, "", url);
}

function syncSaved() {
  const list = loadSaved();
  const art = activeArtwork();
  const saved = Boolean(art && list.some((item) => item.id === art.id));
  el.savedCount.textContent = list.length;
  el.saveBtn.textContent = saved ? "♥" : "♡";
  el.saveBtn.setAttribute("aria-pressed", String(saved));
  el.saveBtn.title = saved ? "Remove from saved (S)" : "Save artwork (S)";
}

function renderArt(art) {
  el.img.classList.remove("is-loaded");
  el.img.onload = () => {
    el.img.classList.add("is-loaded");
    el.loader.classList.remove("is-active");
  };
  el.img.onerror = () => {
    el.loader.classList.remove("is-active");
    toast("This artwork image could not be loaded.");
  };
  el.img.src = art.imageUrl;
  el.img.alt = art.title;
  el.backdrop.style.backgroundImage = `url(${JSON.stringify(art.imageUrl)})`;
  el.museum.textContent = art.museum || "Museum record";
  el.title.textContent = art.title;
  el.meta.textContent = [art.artist, art.date].filter(Boolean).join(" · ");
  el.link.href = art.sourceUrl;
  el.link.hidden = false;
  el.dailyBadge.hidden = art.id !== dailyArtId;
  el.prev.disabled = idx <= 0;
  storeRecent(art);
  syncSaved();
  updateAddress(art);
  renderDetails(art);
  updatePalette(art);
}

function pushArt(art) {
  history = history.slice(0, idx + 1);
  history.push(art);
  idx = history.length - 1;
  renderArt(art);
}

function showArtwork(art) {
  if (idx >= 0 && current()?.id === art.id) {
    renderArt(art);
    return;
  }
  pushArt(art);
}

function preload(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timeout = setTimeout(() => reject(new Error("Artwork image request timed out.")), 12000);
    image.referrerPolicy = "no-referrer";
    image.onload = () => { clearTimeout(timeout); resolve(); };
    image.onerror = () => { clearTimeout(timeout); reject(new Error(`Could not load artwork image: ${url}`)); };
    image.src = url;
  });
}

function leaveRoom() {
  roomGeneration += 1;
  roomBusy = false;
  clearTimeout(roomStatusTimer);
  el.roomStatus.textContent = "";
  document.body.classList.remove("mode-room");
  el.roomView.hidden = true;
  el.roomView.setAttribute("aria-hidden", "true");
  el.roomBtn.setAttribute("aria-pressed", "false");
  el.roomBtn.setAttribute("aria-label", "Enter gallery room");
  el.roomBtn.title = "Enter gallery room";
  syncSaved();
  if (current()) {
    renderDetails(current());
    updateAddress(current());
  }
}

function setRoomMode(enabled) {
  if (!enabled) {
    leaveRoom();
    return;
  }
  document.body.classList.add("mode-room");
  el.roomView.hidden = false;
  el.roomView.setAttribute("aria-hidden", "false");
  el.roomBtn.setAttribute("aria-pressed", "true");
  el.roomBtn.setAttribute("aria-label", "Exit gallery room");
  el.roomBtn.title = "Exit gallery room";
  activeTour = null;
  dailyArtId = null;
  refreshRoom();
}

function createRoomFrame(art, scene, index) {
  const frame = document.createElement("button");
  frame.type = "button";
  frame.className = `room-piece frame-${scene.frame}`;
  frame.setAttribute("aria-label", `Open ${art.title} by ${art.artist || "an unknown artist"}`);
  frame.title = "Open artwork details";
  const outer = document.createElement("span");
  outer.className = "frame-outer";
  const bevel = document.createElement("span");
  bevel.className = "frame-bevel";
  const mat = document.createElement("span");
  mat.className = "frame-mat";
  const image = document.createElement("img");
  image.src = art.imageUrl;
  image.alt = "";
  image.referrerPolicy = "no-referrer";
  image.loading = "lazy";
  image.onerror = () => frame.classList.add("image-unavailable");
  mat.appendChild(image);
  bevel.appendChild(mat);
  outer.appendChild(bevel);
  const label = document.createElement("span");
  label.className = "room-piece-label";
  const title = document.createElement("strong");
  const metadata = document.createElement("small");
  title.textContent = art.title;
  metadata.textContent = [art.artist, art.date].filter(Boolean).join(" · ");
  label.append(title, metadata);
  frame.append(outer, label);
  frame.style.setProperty("--piece-index", index);
  frame.onclick = () => {
    leaveRoom();
    dailyArtId = null;
    activeTour = null;
    showArtwork(art);
  };
  return frame;
}

function createEmptyRoomFrame(scene, index) {
  const frame = document.createElement("div");
  frame.className = `room-piece room-piece-empty frame-${scene.frame}`;
  frame.setAttribute("role", "img");
  frame.setAttribute("aria-label", "Reserved gallery frame; artwork is unavailable offline.");
  const outer = document.createElement("span");
  outer.className = "frame-outer";
  const bevel = document.createElement("span");
  bevel.className = "frame-bevel";
  const mat = document.createElement("span");
  mat.className = "frame-mat";
  const canvas = document.createElement("span");
  canvas.className = "empty-canvas";
  canvas.textContent = "Collection work unavailable";
  mat.appendChild(canvas);
  bevel.appendChild(mat);
  outer.appendChild(bevel);
  const label = document.createElement("span");
  label.className = "room-piece-label";
  const title = document.createElement("strong");
  const metadata = document.createElement("small");
  title.textContent = "A place for another work";
  metadata.textContent = "Reconnect to load the collection";
  label.append(title, metadata);
  frame.append(outer, label);
  frame.style.setProperty("--piece-index", index);
  return frame;
}

async function refreshRoom() {
  if (roomBusy || !document.body.classList.contains("mode-room")) return;
  const generation = ++roomGeneration;
  roomBusy = true;
  roomIndex = (roomIndex + 1) % ROOM_SCENES.length;
  const scene = ROOM_SCENES[roomIndex];
  const targetCount = Math.random() < 0.5 ? 2 : 3;
  clearTimeout(roomStatusTimer);
  el.roomScene.dataset.wall = scene.wall;
  el.roomName.textContent = scene.name;
  el.roomDescription.textContent = scene.description;
  el.roomIndex.textContent = `GALLERY ${String(roomIndex + 1).padStart(2, "0")} / ${String(ROOM_SCENES.length).padStart(2, "0")}`;
  el.roomCount.textContent = "Arranging the collection…";
  el.roomStatus.textContent = "Selecting works for this wall.";

  try {
    let fetched = [];
    if (navigator.onLine) {
      try {
        fetched = await fetchRandomArtBatch(targetCount, era);
      } catch (error) {
        console.error("Museum search failed while arranging the room.", error);
      }
    }
    const raw = [
      ...fetched.filter((art) => art.id !== CONFIG.fallback[0].id),
      ...loadRecent(), ...loadSaved(), current(),
      ...fetched.filter((art) => art.id === CONFIG.fallback[0].id),
      ...CONFIG.fallback
    ].filter(Boolean);
    const unique = [];
    const ids = new Set();
    raw.forEach((art) => {
      if (!ids.has(art.id)) {
        ids.add(art.id);
        unique.push(art);
      }
    });
    const candidates = unique.slice(0, targetCount + 2);
    const imageChecks = await Promise.allSettled(candidates.map((art) => preload(art.imageUrl)));
    if (generation !== roomGeneration || !document.body.classList.contains("mode-room")) return;
    roomWorks = candidates.filter((art, index) => imageChecks[index].status === "fulfilled").slice(0, targetCount);
    roomWorks.forEach(storeRecent);
    el.roomArtworks.dataset.count = String(targetCount);
    el.roomArtworks.replaceChildren();
    for (let index = 0; index < targetCount; index += 1) {
      const art = roomWorks[index];
      el.roomArtworks.appendChild(art ? createRoomFrame(art, scene, index) : createEmptyRoomFrame(scene, index));
    }

    const loadedCount = roomWorks.length;
    el.roomCount.textContent = `${loadedCount} ${loadedCount === 1 ? "work" : "works"} · wall ${roomIndex + 1} of ${ROOM_SCENES.length}`;
    el.roomStatus.textContent = loadedCount === targetCount
      ? "The collection is arranged. Select a frame to view its artwork."
      : "Some museum images are unavailable; saved and recent works are used when possible.";
    if (loadedCount === targetCount) {
      roomStatusTimer = setTimeout(() => {
        if (generation === roomGeneration) el.roomStatus.textContent = "";
      }, 1800);
    }
    const featured = roomWorks[0] || current();
    if (featured) {
      renderDetails(featured);
      syncSaved();
      updateAddress(featured);
      updatePalette(featured);
    }
  } catch (error) {
    if (generation !== roomGeneration || !document.body.classList.contains("mode-room")) return;
    console.error("Could not arrange the gallery room.", error);
    roomWorks = [];
    el.roomArtworks.dataset.count = String(targetCount);
    el.roomArtworks.replaceChildren(...Array.from({ length: targetCount }, (_, index) => createEmptyRoomFrame(scene, index)));
    el.roomCount.textContent = `Wall ${roomIndex + 1} of ${ROOM_SCENES.length}`;
    el.roomStatus.textContent = "Museum collections could not be reached. Try refreshing when online.";
  } finally {
    if (generation === roomGeneration) roomBusy = false;
  }
}

async function fetchTourArtwork() {
  const tour = CONFIG.tours.find((item) => item.id === activeTour);
  if (!tour) throw new Error("The selected tour is not available.");
  const query = tour.queries[tourStep % tour.queries.length];
  const results = await searchAll(query);
  if (!results.length) throw new Error(`No results found for the ${tour.label} tour.`);
  tourStep += 1;
  const unseen = results.filter((art) => !history.some((seen) => seen.id === art.id));
  const list = unseen.length ? unseen : results;
  return list[Math.floor(Math.random() * list.length)];
}

async function nextArt() {
  if (busy) return;
  if (!navigator.onLine) {
    const cached = loadRecent().find((art) => art.id !== current()?.id) || loadRecent()[0];
    if (cached) {
      dailyArtId = null;
      showArtwork(cached);
      toast("Showing a recently viewed work from your offline collection.");
      return;
    }
    toast("You are offline and have no recently viewed artworks yet.");
    return;
  }
  busy = true;
  el.loader.classList.add("is-active");
  let lastError, attemptedFallback = false;
  try {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const art = activeTour ? await fetchTourArtwork() : await fetchRandomArt(era);
        attemptedFallback = art.id === CONFIG.fallback[0].id;
        await preload(art.imageUrl);
        dailyArtId = null;
        pushArt(art);
        return;
      } catch (error) {
        lastError = error;
        if (attemptedFallback) break;
      }
    }

    const cached = loadRecent().find((art) => art.id !== current()?.id);
    if (cached) {
      dailyArtId = null;
      showArtwork(cached);
      toast("Showing a recently viewed work from your offline collection.");
      return;
    }
    if (!current()) {
      dailyArtId = null;
      pushArt(CONFIG.fallback[0]);
    }
    console.error("Could not load another artwork.", lastError);
    toast("Could not reach the museum collections. Try again when online.");
  } finally {
    busy = false;
    el.loader.classList.remove("is-active");
  }
}

function todayString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

async function showDailyArtwork() {
  if (document.body.classList.contains("mode-room")) leaveRoom();
  const today = todayString();
  activeTour = null;
  const stored = readStored(DAILY_KEY, null);
  if (stored?.date === today && isArtwork(stored.artwork)) {
    dailyArtId = stored.artwork.id;
    showArtwork(stored.artwork);
    toast("Today's artwork is ready. Come back tomorrow for a new one.");
    return;
  }

  el.daily.disabled = true;
  el.loader.classList.add("is-active");
  try {
    const dayIndex = Math.floor(new Date(`${today}T00:00:00`).getTime() / 86400000) % CONFIG.dailyQueries.length;
    const results = await searchAll(CONFIG.dailyQueries[dayIndex]);
    const art = results[Math.floor(Math.random() * results.length)] || await fetchRandomArt(era);
    await preload(art.imageUrl);
    writeStored(DAILY_KEY, { date: today, artwork: art });
    dailyArtId = art.id;
    activeTour = null;
    showArtwork(art);
    toast("Today's artwork is ready. Come back tomorrow for a new one.");
  } catch (error) {
    console.error("Could not load today's artwork.", error);
    const cached = loadRecent()[0];
    if (cached) {
      dailyArtId = cached.id;
      showArtwork(cached);
      toast("Showing a recent work; today's discovery needs an internet connection.");
    } else {
      toast("Today's artwork could not be loaded. Please try again.");
    }
  } finally {
    el.daily.disabled = false;
    el.loader.classList.remove("is-active");
  }
}

function setModal(modal, visible, focusTarget) {
  modal.hidden = !visible;
  if (visible) (focusTarget || modal.querySelector("button, input, select"))?.focus();
}

function renderSaved() {
  el.savedDrawer.classList.remove("is-recent-view");
  el.collectionHeading.textContent = "Saved collection";
  const list = loadSaved();
  const sort = el.savedSort.value;
  if (sort === "title") list.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === "artist") list.sort((a, b) => (a.artist || "").localeCompare(b.artist || ""));
  if (sort === "recent") list.sort((a, b) => (b.savedAt || "").localeCompare(a.savedAt || ""));
  el.savedGrid.replaceChildren();
  if (!list.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Your collection is empty. Save an artwork to keep it here.";
    el.savedGrid.appendChild(empty);
    return;
  }

  list.forEach((art) => {
    const card = document.createElement("article");
    card.className = "saved-card";
    const image = document.createElement("img");
    image.src = art.imageUrl;
    image.alt = "";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    const title = document.createElement("button");
    title.className = "saved-title";
    title.textContent = art.title;
    title.onclick = () => { leaveRoom(); dailyArtId = null; activeTour = null; showArtwork(art); setModal(el.savedDrawer, false); };
    const attribution = document.createElement("p");
    attribution.className = "saved-attribution";
    attribution.textContent = [art.artist, art.museum].filter(Boolean).join(" · ");
    const note = document.createElement("textarea");
    note.className = "saved-note";
    note.value = art.note || "";
    note.placeholder = "Add a personal note…";
    note.setAttribute("aria-label", `Personal note for ${art.title}`);
    note.onchange = () => {
      const saved = loadSaved();
      const target = saved.find((item) => item.id === art.id);
      if (target) {
        target.note = note.value.trim();
        writeStored(SAVED_KEY, saved);
        toast("Note saved.");
      }
    };
    const remove = document.createElement("button");
    remove.className = "text-btn remove-saved";
    remove.textContent = "Remove";
    remove.onclick = () => {
      writeStored(SAVED_KEY, loadSaved().filter((item) => item.id !== art.id));
      syncSaved();
      renderSaved();
      toast("Removed from your collection.");
    };
    card.append(image, title, attribution, note, remove);
    el.savedGrid.appendChild(card);
  });
}

function renderRecent() {
  el.savedDrawer.classList.add("is-recent-view");
  el.collectionHeading.textContent = "Recently viewed";
  const list = loadRecent();
  el.savedGrid.replaceChildren();
  if (!list.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Recently viewed artworks will appear here.";
    el.savedGrid.appendChild(empty);
    return;
  }
  list.forEach((art) => {
    const card = document.createElement("article");
    card.className = "saved-card";
    const image = document.createElement("img");
    image.src = art.imageUrl;
    image.alt = "";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    const title = document.createElement("button");
    title.className = "saved-title";
    title.textContent = art.title;
    title.onclick = () => {
      leaveRoom();
      dailyArtId = null;
      activeTour = null;
      showArtwork(art);
      setModal(el.savedDrawer, false);
    };
    const attribution = document.createElement("p");
    attribution.className = "saved-attribution";
    attribution.textContent = [art.artist, art.museum].filter(Boolean).join(" · ");
    const favorite = document.createElement("button");
    const isSaved = loadSaved().some((saved) => saved.id === art.id);
    favorite.className = "text-btn remove-saved";
    favorite.textContent = isSaved ? "♥ Saved" : "♡ Save";
    favorite.setAttribute("aria-label", `${isSaved ? "Remove" : "Save"} ${art.title}`);
    favorite.onclick = () => {
      const saved = loadSaved();
      const updated = isSaved
        ? saved.filter((item) => item.id !== art.id)
        : [{ ...art, note: "", savedAt: new Date().toISOString() }, ...saved];
      writeStored(SAVED_KEY, updated);
      syncSaved();
      renderRecent();
      toast(isSaved ? "Removed from your collection." : "Saved to your collection.");
    };
    card.append(image, title, attribution, favorite);
    el.savedGrid.appendChild(card);
  });
}

function toggleSaved() {
  const art = activeArtwork();
  if (!art) return;
  const saved = loadSaved();
  const exists = saved.some((item) => item.id === art.id);
  const updated = exists
    ? saved.filter((item) => item.id !== art.id)
    : [{ ...art, note: "", savedAt: new Date().toISOString() }, ...saved];
  writeStored(SAVED_KEY, updated);
  syncSaved();
  renderSaved();
  toast(exists ? "Removed from your collection." : "Saved to your collection.");
}

function exportSaved() {
  const blob = new Blob([JSON.stringify({ version: 1, items: loadSaved() }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "atelier-saved-artworks.json";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("Collection exported.");
}

async function importSavedFile(file) {
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const items = Array.isArray(data) ? data : data.items;
    if (!Array.isArray(items)) throw new Error("The file must contain an artworks list.");
    const valid = items.filter(isArtwork).map((art) => ({ ...art, note: String(art.note || ""), savedAt: art.savedAt || new Date().toISOString() }));
    if (!valid.length && items.length) throw new Error("No valid artwork records were found in this file.");
    const merged = new Map(loadSaved().map((art) => [art.id, art]));
    valid.forEach((art) => merged.set(art.id, art));
    writeStored(SAVED_KEY, [...merged.values()]);
    syncSaved();
    renderSaved();
    toast(`Imported ${valid.length} artwork${valid.length === 1 ? "" : "s"}.`);
  } catch (error) {
    console.error("Could not import the saved collection.", error);
    toast(`Import failed: ${error.message}`);
  } finally {
    el.importFile.value = "";
  }
}

function renderDetails(art) {
  const entries = [
    ["Artist", art.artist],
    ["Date", art.date],
    ["Museum", art.museum],
    ["Medium", art.medium || art.materials],
    ["Dimensions", art.dimensions],
    ["Credit", art.credit],
    ["Rights", art.rights || "See museum record for rights"],
    ["Tour", activeTour && CONFIG.tours.find((tour) => tour.id === activeTour)?.label]
  ].filter(([, value]) => value);
  el.detailList.replaceChildren();
  entries.forEach(([label, value]) => {
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    term.textContent = label;
    description.textContent = value;
    el.detailList.append(term, description);
  });
  el.detailsSource.href = art.sourceUrl;
}

function quantizeColorPalette(imageData) {
  const buckets = new Map();
  for (let i = 0; i < imageData.data.length; i += 16) {
    const alpha = imageData.data[i + 3];
    if (alpha < 180) continue;
    const rgb = [imageData.data[i], imageData.data[i + 1], imageData.data[i + 2]];
    const key = rgb.map((channel) => Math.round(channel / 32) * 32).join(",");
    const bucket = buckets.get(key) || { rgb: [0, 0, 0], count: 0 };
    bucket.rgb = bucket.rgb.map((channel, index) => channel + rgb[index]);
    bucket.count += 1;
    buckets.set(key, bucket);
  }
  return [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map((bucket) => bucket.rgb.map((channel) => Math.round(channel / bucket.count)));
}

async function updatePalette(art) {
  const request = ++paletteRequest;
  el.paletteStatus.textContent = "Sampling the artwork palette…";
  el.paletteSwatches.replaceChildren();
  try {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.referrerPolicy = "no-referrer";
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Palette sampling timed out for this image source.")), 10000);
      image.onload = () => { clearTimeout(timeout); resolve(); };
      image.onerror = () => {
        clearTimeout(timeout);
        reject(new Error("This museum image does not allow palette sampling."));
      };
      image.src = art.imageUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 48;
    canvas.height = 48;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("The browser could not create a palette canvas.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const colors = quantizeColorPalette(context.getImageData(0, 0, canvas.width, canvas.height));
    if (request !== paletteRequest || activeArtwork()?.id !== art.id) return;
    if (!colors.length) throw new Error("No usable colors were found in this artwork.");
    const swatches = colors.map((rgb) => `rgb(${rgb.join(", ")})`);
    const [red, green, blue] = colors[0];
    const readableAccent = [red, green, blue].map((channel) => Math.round(channel * 0.5 + 255 * 0.5));
    document.documentElement.style.setProperty("--accent", `rgb(${readableAccent.join(", ")})`);
    swatches.forEach((color, index) => {
      const swatch = document.createElement("span");
      swatch.className = "palette-swatch";
      swatch.style.backgroundColor = color;
      swatch.title = color;
      swatch.setAttribute("aria-label", `Palette color ${index + 1}: ${color}`);
      swatch.setAttribute("role", "listitem");
      el.paletteSwatches.appendChild(swatch);
    });
    el.paletteStatus.textContent = `${colors.length} colors sampled from this artwork.`;
  } catch (error) {
    if (request !== paletteRequest) return;
    document.documentElement.style.removeProperty("--accent");
    el.paletteStatus.textContent = error.message;
  }
}

function getSearchFilters() {
  return {
    field: el.searchField.value,
    museum: el.museumFilter.value,
    medium: el.mediumFilter.value,
    yearFrom: el.yearFrom.value,
    yearTo: el.yearTo.value
  };
}

function renderSearchResults(rows) {
  el.searchResults.replaceChildren();
  if (!rows.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "No artworks matched. Try a broader search or fewer filters.";
    el.searchResults.appendChild(empty);
    return;
  }
  rows.forEach((art) => {
    const row = document.createElement("button");
    row.className = "result-row";
    const image = document.createElement("img");
    image.src = art.imageUrl;
    image.alt = "";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    const copy = document.createElement("span");
    const title = document.createElement("strong");
    const metadata = document.createElement("small");
    title.textContent = art.title;
    metadata.textContent = [art.artist, art.date, art.museum].filter(Boolean).join(" · ");
    copy.append(title, metadata);
    row.append(image, copy);
    row.onclick = () => {
      leaveRoom();
      dailyArtId = null;
      activeTour = null;
      showArtwork(art);
      setModal(el.searchModal, false);
    };
    el.searchResults.appendChild(row);
  });
}

function scheduleSearch() {
  clearTimeout(searchTimer);
  const query = el.searchInput.value.trim();
  if (query.length < 2) {
    el.searchResults.replaceChildren();
    const prompt = document.createElement("p");
    prompt.className = "empty-state";
    prompt.textContent = "Enter at least two characters to search museum collections.";
    el.searchResults.appendChild(prompt);
    return;
  }
  searchTimer = setTimeout(async () => {
    el.searchResults.textContent = "Searching museum collections…";
    try {
      renderSearchResults(await searchAll(query, getSearchFilters()));
    } catch (error) {
      console.error("Museum search failed.", error);
      el.searchResults.textContent = "Search is unavailable. Please try again.";
    }
  }, 300);
}

function buildMenus() {
  CONFIG.eras.forEach((item) => {
    const button = document.createElement("button");
    button.textContent = item.label;
    button.className = item.id === era ? "active" : "";
    button.onclick = () => {
      era = item.id;
      activeTour = null;
      el.filterMenu.querySelectorAll("button").forEach((entry) => entry.classList.remove("active"));
      button.classList.add("active");
      el.filterMenu.hidden = true;
      if (document.body.classList.contains("mode-room")) refreshRoom();
      else nextArt();
    };
    el.filterMenu.appendChild(button);
  });
  CONFIG.tours.forEach((tour) => {
    const button = document.createElement("button");
    button.textContent = tour.label;
    button.title = tour.intro;
    button.onclick = () => {
      leaveRoom();
      activeTour = tour.id;
      tourStep = 0;
      dailyArtId = null;
      el.tourMenu.hidden = true;
      toast(tour.intro);
      nextArt();
    };
    el.tourMenu.appendChild(button);
  });
  const clearTour = document.createElement("button");
  clearTour.textContent = "End current tour";
  clearTour.onclick = () => {
    leaveRoom();
    activeTour = null;
    el.tourMenu.hidden = true;
    renderDetails(current());
    toast("Curated tour ended.");
  };
  el.tourMenu.appendChild(clearTour);
}

function setContrast(enabled) {
  document.body.classList.toggle("high-contrast-caption", enabled);
  el.contrastBtn.setAttribute("aria-pressed", String(enabled));
  writeStored("atelier_caption_contrast_v1", enabled);
}

function openShareDialog() {
  const art = activeArtwork();
  if (!art) return;
  el.shareUrl.value = makeShareUrl(art);
  setModal(el.shareModal, true, el.shareUrl);
  el.shareUrl.select();
}

function init() {
  syncSaved();
  buildMenus();
  setContrast(readStored("atelier_caption_contrast_v1", false) === true);
  el.prev.onclick = () => {
    if (document.body.classList.contains("mode-room")) leaveRoom();
    if (idx > 0) {
      idx -= 1;
      dailyArtId = null;
      renderArt(current());
    }
  };
  el.refresh.onclick = () => {
    if (document.body.classList.contains("mode-room")) {
      refreshRoom();
      return;
    }
    activeTour = null;
    dailyArtId = null;
    nextArt();
  };
  el.roomBtn.onclick = () => setRoomMode(!document.body.classList.contains("mode-room"));
  el.daily.onclick = showDailyArtwork;
  el.filterBtn.onclick = (event) => {
    event.stopPropagation();
    el.filterMenu.hidden = !el.filterMenu.hidden;
    el.tourMenu.hidden = true;
  };
  el.tourBtn.onclick = (event) => {
    event.stopPropagation();
    el.tourMenu.hidden = !el.tourMenu.hidden;
    el.filterMenu.hidden = true;
  };
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".menu-wrap")) {
      el.filterMenu.hidden = true;
      el.tourMenu.hidden = true;
    }
  });

  el.fitBtn.onclick = () => document.body.classList.toggle("mode-fit");
  el.fsBtn.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    } catch (error) {
      console.error("Fullscreen could not be changed.", error);
      toast("Fullscreen is unavailable in this browser context.");
    }
  };
  el.exitFs.onclick = () => el.fsBtn.click();
  document.onfullscreenchange = () => { el.exitFs.hidden = !document.fullscreenElement; };
  el.zenBtn.onclick = () => { document.body.classList.add("mode-zen"); el.exitZen.hidden = false; };
  el.exitZen.onclick = () => { document.body.classList.remove("mode-zen"); el.exitZen.hidden = true; };

  el.saveBtn.onclick = toggleSaved;
  el.savedBtn.onclick = () => { renderSaved(); setModal(el.savedDrawer, true); };
  el.recentBtn.onclick = () => { renderRecent(); setModal(el.savedDrawer, true); };
  el.closeSaved.onclick = () => setModal(el.savedDrawer, false);
  el.savedSort.onchange = renderSaved;
  el.exportSaved.onclick = exportSaved;
  el.importSaved.onclick = () => el.importFile.click();
  el.importFile.onchange = () => importSavedFile(el.importFile.files[0]);

  el.dlBtn.onclick = async () => {
    const art = activeArtwork();
    if (!art) return;
    try {
      const response = await fetch(art.imageUrl);
      if (!response.ok) throw new Error(`Image server returned HTTP ${response.status}.`);
      const objectUrl = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `${art.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "artwork"}.jpg`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      toast("Artwork downloaded.");
    } catch (error) {
      console.error("Artwork download failed.", error);
      window.open(art.imageUrl, "_blank", "noopener,noreferrer");
      toast("Opened the museum image in a new tab.");
    }
  };

  el.shareBtn.onclick = openShareDialog;
  el.copyShare.onclick = async () => {
    try {
      await navigator.clipboard.writeText(el.shareUrl.value);
      toast("Share link copied.");
    } catch (error) {
      el.shareUrl.focus();
      el.shareUrl.select();
      const copied = document.execCommand("copy");
      if (copied) toast("Share link copied.");
      else {
        console.error("Clipboard access is unavailable.", error);
        toast("Select the link and copy it to share.");
      }
    }
  };
  el.detailsBtn.onclick = () => setModal(el.detailsModal, true);
  el.closeDetails.onclick = () => setModal(el.detailsModal, false);
  el.contrastBtn.onclick = () => setContrast(el.contrastBtn.getAttribute("aria-pressed") !== "true");
  el.closeShare.onclick = () => setModal(el.shareModal, false);
  el.aboutBtn.onclick = () => setModal(el.aboutModal, true);
  el.closeAbout.onclick = () => setModal(el.aboutModal, false);
  el.searchBtn.onclick = () => {
    setModal(el.searchModal, true, el.searchInput);
    scheduleSearch();
  };
  el.closeSearch.onclick = () => setModal(el.searchModal, false);
  [el.searchInput, el.searchField, el.museumFilter, el.mediumFilter, el.yearFrom, el.yearTo]
    .forEach((control) => control.addEventListener("input", scheduleSearch));
  [el.searchField, el.museumFilter].forEach((control) => control.addEventListener("change", scheduleSearch));
  [el.searchModal, el.detailsModal, el.shareModal, el.aboutModal].forEach((modal) => {
    modal.addEventListener("click", (event) => {
      if (event.target === modal) setModal(modal, false);
    });
  });

  let pointerStart = null;
  $("stage").addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") pointerStart = { x: event.clientX, y: event.clientY };
  });
  $("stage").addEventListener("pointerup", (event) => {
    if (!pointerStart || event.pointerType !== "touch") return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    pointerStart = null;
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
    if (dx < 0) {
      if (document.body.classList.contains("mode-room")) refreshRoom();
      else nextArt();
    }
    else if (idx > 0) el.prev.click();
  });

  window.onkeydown = (event) => {
    const modalOpen = [el.searchModal, el.detailsModal, el.shareModal, el.aboutModal].some((modal) => !modal.hidden);
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      el.searchBtn.click();
      return;
    }
    if (event.key === "Escape") {
      [el.searchModal, el.detailsModal, el.shareModal, el.aboutModal].forEach((modal) => setModal(modal, false));
      el.savedDrawer.hidden = true;
      el.filterMenu.hidden = true;
      el.tourMenu.hidden = true;
      return;
    }
    if (event.target.matches("input, textarea, select") || modalOpen) return;
    const key = event.key.toLowerCase();
    if (event.code === "Space" || key === "r") { event.preventDefault(); el.refresh.click(); }
    else if (event.key === "ArrowLeft" && idx > 0) el.prev.click();
    else if (event.key === "ArrowRight") {
      if (document.body.classList.contains("mode-room")) refreshRoom();
      else nextArt();
    }
    else if (key === "f") el.fitBtn.click();
    else if (key === "s") el.saveBtn.click();
    else if (key === "d") el.dlBtn.click();
    else if (key === "h") document.body.classList.contains("mode-zen") ? el.exitZen.click() : el.zenBtn.click();
    else if (key === "?") el.aboutBtn.click();
  };

  window.addEventListener("offline", () => toast("You are offline. Recently viewed artworks remain available."));
  window.addEventListener("online", () => toast("Connection restored."));
  if ("serviceWorker" in navigator && ["https:", "http:"].includes(location.protocol)) {
    navigator.serviceWorker.register("./sw.js").catch((error) => console.error("Offline support could not start.", error));
  }

  const shared = readSharedArtwork();
  if (shared) {
    dailyArtId = null;
    pushArt(shared);
  } else {
    nextArt();
  }
}

init();