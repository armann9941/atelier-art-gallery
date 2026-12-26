const FAVORITES_KEY = "atelier_saved_v2";

export function getFavorites() {
  try { return JSON.parse(localStorage.getItem(FAVORITES_KEY)) || []; }
  catch { return []; }
}

export function isFavorite(id) {
  return getFavorites().some((item) => item.id === id);
}

export function toggleFavorite(artwork) {
  const list = getFavorites();
  const exists = list.some((item) => item.id === artwork.id);
  const updated = exists ? list.filter((item) => item.id !== artwork.id) : [artwork, ...list];
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(updated));
  return { saved: !exists, list: updated };
}

export function updateUrlHash(artwork) {
  if (!artwork?.id) return;
  history.replaceState(null, "", `#art=${encodeURIComponent(artwork.id)}`);
}

export function readUrlHashId() {
  const m = window.location.hash.match(/art=([^&]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}