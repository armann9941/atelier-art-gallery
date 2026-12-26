import { CONFIG } from "./config.js";
const seen = new Set();
const rand = (a) => a[Math.floor(Math.random() * a.length)];
const asText = (value) => {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(asText).filter(Boolean).join(", ");
  return "";
};

async function getJson(url, ms = 7500) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally { clearTimeout(id); }
}

async function fromAIC(q, limit = 20) {
  const fields = "id,title,artist_display,date_display,image_id,medium_display,dimensions,credit_line,copyright_notice";
  const d = await getJson(`${CONFIG.aicBase}/artworks/search?q=${encodeURIComponent(q)}&query[term][is_public_domain]=true&fields=${fields}&limit=${limit}`);
  return (d.data || []).filter((x) => x.image_id).map((x) => ({
    id: `aic:${x.id}`, providerId: "aic", title: x.title || "Untitled",
    artist: (x.artist_display || "Unknown").split("\n")[0], date: x.date_display || "",
    museum: "Art Institute of Chicago",
    imageUrl: `${CONFIG.aicIiif}/${x.image_id}/full/1686,/0/default.jpg`,
    sourceUrl: `https://www.artic.edu/artworks/${x.id}`,
    medium: x.medium_display || "", dimensions: x.dimensions || "",
    rights: x.copyright_notice || "See museum record for rights",
    credit: x.credit_line || ""
  }));
}

async function fromCMA(q, limit = 20) {
  const d = await getJson(`${CONFIG.cmaBase}/?q=${encodeURIComponent(q)}&has_image=1&cc0=1&limit=${limit}`);
  return (d.data || []).filter((x) => x.images?.web?.url).map((x) => ({
    id: `cma:${x.id}`, providerId: "cma", title: x.title || "Untitled",
    artist: x.creators?.[0]?.description || "Unknown", date: x.creation_date || "",
    museum: "Cleveland Museum of Art",
    imageUrl: x.images.print?.url || x.images.web.url,
    sourceUrl: x.url || `https://www.clevelandart.org/art/${x.id}`,
    medium: asText(x.medium || x.technique || x.type),
    dimensions: asText(x.measurements),
    rights: "CC0 Open Access",
    credit: asText(x.creditline)
  }));
}

async function fromMet(q) {
  const s = await getJson(`${CONFIG.metSearch}?hasImages=true&isPublicDomain=true&q=${encodeURIComponent(q)}`);
  const ids = (s.objectIDs || []).slice(0, 30).sort(() => Math.random() - 0.5).slice(0, 3);
  const objects = await Promise.all(ids.map((id) => getJson(`${CONFIG.metObj}/${id}`)));
  return objects.flatMap((x) => {
    const img = x.primaryImage || x.primaryImageSmall;
    if (!x.isPublicDomain || !img) return [];
    return [{
      id: `met:${x.objectID}`, providerId: "met", title: x.title || "Untitled", artist: x.artistDisplayName || "Unknown",
      date: x.objectDate || "", museum: "The Metropolitan Museum of Art", imageUrl: img, sourceUrl: x.objectURL,
      medium: asText(x.medium), dimensions: asText(x.dimensions),
      rights: x.isPublicDomain ? "Public domain" : "See museum record for rights"
    }];
  });
}

async function fromRijks(q) {
  const s = await getJson(`${CONFIG.rijksSearch}?creator=${encodeURIComponent(q)}&imageAvailable=true`);
  const item = rand(s.orderedItems || []);
  if (!item) return [];
  const obj = await getJson(item.id);
  const img = obj.shows?.[0]?.image?.id || obj.representation?.[0]?.id;
  return img ? [{
    id: `rijks:${encodeURIComponent(item.id)}`, providerId: "rijks", title: obj._label || "Untitled", artist: q,
    date: "", museum: "Rijksmuseum", imageUrl: img, sourceUrl: item.id,
    medium: "", dimensions: "", rights: "See museum record for rights"
  }] : [];
}

async function fromEuropeana(q) {
  if (!CONFIG.europeanaKey) return [];
  const d = await getJson(`https://api.europeana.eu/record/v2/search.json?wskey=${CONFIG.europeanaKey}&query=${encodeURIComponent(q)}&theme=art&media=true&rows=12`);
  return (d.items || []).filter((x) => x.edmPreview?.[0]).map((x) => ({
    id: `eur:${encodeURIComponent(x.id)}`, providerId: "europeana", title: x.title?.[0] || "Untitled", artist: x.dcCreator?.[0] || "Unknown",
    date: x.year?.[0] || "", museum: x.dataProvider?.[0] || "Europeana", imageUrl: x.edmPreview[0], sourceUrl: x.guid || "https://www.europeana.eu",
    medium: asText(x.type?.[0]), dimensions: "", rights: asText(x.rights?.[0]) || "See source record for rights"
  }));
}

async function fromSmithsonian(q) {
  if (!CONFIG.smithsonianKey) return [];
  const d = await getJson(`https://api.si.edu/openaccess/api/v1.0/search?api_key=${CONFIG.smithsonianKey}&q=${encodeURIComponent(q)}&rows=12`);
  const out = [];
  for (const row of d.response?.rows || []) {
    const media = row.content?.descriptiveNonRepeating?.online_media?.media?.[0];
    if (media?.content) out.push({
      id: `si:${row.id}`, providerId: "smithsonian", title: row.title || "Untitled", artist: q, date: "",
      museum: "Smithsonian Open Access", imageUrl: media.content, sourceUrl: row.content?.descriptiveNonRepeating?.record_link || "https://www.si.edu/openaccess",
      medium: "", dimensions: "", rights: "See Smithsonian record for rights"
    });
  }
  return out;
}

export async function searchAll(q, filters = {}) {
  const responses = await Promise.allSettled([fromAIC(q, 6), fromCMA(q, 6), fromMet(q), fromEuropeana(q), fromSmithsonian(q)]);
  const lists = responses.map((response) => response.status === "fulfilled" ? response.value : []);
  const errors = responses.filter((response) => response.status === "rejected").map((response) => response.reason);
  if (errors.length) console.warn("Some museum search sources are unavailable.", errors);
  const artworks = lists.flat();
  if (!artworks.length && errors.length) throw new Error("Museum search is currently unavailable.");
  const query = q.trim().toLocaleLowerCase();
  const medium = (filters.medium || "").trim().toLocaleLowerCase();
  const from = Number(filters.yearFrom) || null;
  const to = Number(filters.yearTo) || null;

  return artworks.filter((art) => {
    if (filters.museum && art.providerId !== filters.museum) return false;
    if (medium && !`${art.medium || ""} ${art.materials || ""}`.toLocaleLowerCase().includes(medium)) return false;
    if (filters.field === "artist" && query && !art.artist.toLocaleLowerCase().includes(query)) return false;
    if (filters.field === "title" && query && !art.title.toLocaleLowerCase().includes(query)) return false;
    if (from || to) {
      const year = Number((art.date || "").match(/\d{3,4}/)?.[0]);
      if (!year || (from && year < from) || (to && year > to)) return false;
    }
    return true;
  }).slice(0, 20);
}

export async function fetchRandomArt(eraId = "all") {
  const era = CONFIG.eras.find((e) => e.id === eraId) || CONFIG.eras[0];
  const q = rand(era.q);
  const providers = [fromAIC, fromCMA, fromMet, fromRijks, fromEuropeana, fromSmithsonian].sort(() => Math.random() - 0.5);
  const responses = await Promise.allSettled(providers.map((provider) => provider(q)));
  const artworks = responses.flatMap((response) => response.status === "fulfilled" ? response.value : []);
  if (!artworks.length) {
    const errors = responses.filter((response) => response.status === "rejected").map((response) => response.reason);
    if (errors.length) console.warn("Museum collections are temporarily unavailable.", errors);
    return CONFIG.fallback[0];
  }
  const fresh = artworks.filter((art) => !seen.has(art.id));
  const pick = rand(fresh.length ? fresh : artworks);
  seen.add(pick.id);
  return pick;
}

export async function fetchRandomArtBatch(count = 3, eraId = "all") {
  const target = Math.min(3, Math.max(2, Math.floor(count)));
  const era = CONFIG.eras.find((item) => item.id === eraId) || CONFIG.eras[0];
  const queries = [...new Set([rand(era.q), ...era.q])].slice(0, 2);
  const selected = [];
  const selectedIds = new Set();
  const failures = [];

  for (const query of queries) {
    if (selected.length >= target) break;
    try {
      const candidates = await searchAll(query);
      const available = candidates.filter((art) => !seen.has(art.id) && !selectedIds.has(art.id));
      while (available.length && selected.length < target) {
        const [art] = available.splice(Math.floor(Math.random() * available.length), 1);
        selected.push(art);
        selectedIds.add(art.id);
        seen.add(art.id);
      }
    } catch (error) {
      failures.push(error);
    }
  }

  let attempts = 0;
  while (selected.length < target && attempts < target) {
    attempts += 1;
    const art = await fetchRandomArt(eraId);
    if (selectedIds.has(art.id)) break;
    selected.push(art);
    selectedIds.add(art.id);
  }

  if (failures.length) console.warn("Some room artworks could not be fetched.", failures);
  if (!selected.length) selected.push(CONFIG.fallback[0]);
  return selected;
}