const normalize = (value) => String(value ?? "")
  .toLocaleLowerCase("tr-TR")
  .replace(/ı/g, "i")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, " ")
  .trim();

const CATEGORY_RULES = [
  { words: ["manav", "meyve", "sebze", "greengrocer", "fruit shop", "vegetable shop"], filters: [{ key: "shop", value: "greengrocer" }, { key: "shop", value: "fruit" }, { key: "shop", value: "vegetables" }] },
  { words: ["market", "supermarket", "super market", "supermarket"], filters: [{ key: "shop", value: "supermarket" }, { key: "shop", value: "convenience" }, { key: "shop", value: "greengrocer" }] },
  { words: ["eczane", "pharmacy"], filters: [{ key: "amenity", value: "pharmacy" }] },
  { words: ["firin", "bakery", "pastane"], filters: [{ key: "shop", value: "bakery" }, { key: "craft", value: "bakery" }] },
  { words: ["kafe", "cafe", "kahve", "coffee"], filters: [{ key: "amenity", value: "cafe" }, { key: "shop", value: "coffee" }] },
  { words: ["restoran", "restaurant", "lokanta"], filters: [{ key: "amenity", value: "restaurant" }, { key: "amenity", value: "fast_food" }] },
  { words: ["petshop", "pet shop", "evcil hayvan magazasi"], filters: [{ key: "shop", value: "pet" }] },
  { words: ["kitapci", "bookshop", "book store"], filters: [{ key: "shop", value: "books" }] },
];

export function inferOSMFilters(query) {
  const q = ` ${normalize(query)} `;
  const found = new Map();
  for (const rule of CATEGORY_RULES) {
    if (rule.words.some((word) => q.includes(` ${normalize(word)} `))) {
      for (const filter of rule.filters) found.set(`${filter.key}=${filter.value}`, filter);
    }
  }
  return [...found.values()];
}

function validPoint(point) {
  const lat = Number(point?.lat);
  const lon = Number(point?.lon);
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
    ? { lat, lon }
    : null;
}

export function buildOverpassQuery(filtersOrQuery, point, radiusMeters = 5000) {
  const center = validPoint(point);
  if (!center) return null;
  const filters = Array.isArray(filtersOrQuery) ? filtersOrQuery : inferOSMFilters(filtersOrQuery);
  const safe = filters.filter((f) => /^[a-z_]+$/.test(f?.key || "") && /^[a-z0-9_]+$/.test(f?.value || ""));
  if (!safe.length) return null;
  const radius = Math.max(500, Math.min(Math.round(Number(radiusMeters) || 5000), 15000));
  const statements = safe.flatMap(({ key, value }) => ["node", "way", "relation"].map(
    (type) => `${type}(around:${radius},${center.lat},${center.lon})["${key}"="${value}"];`,
  ));
  return `[out:json][timeout:30];\n(\n${statements.join("\n")}\n);\nout center tags;`;
}

function haversineMeters(a, b) {
  const rad = (x) => x * Math.PI / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(h));
}

export function parseOSMPlaces(elements, point, maxResults = 8) {
  const center = validPoint(point);
  if (!center || !Array.isArray(elements)) return [];
  const max = Math.max(1, Math.min(Math.floor(Number(maxResults) || 8), 10));
  const seen = new Set();
  const places = [];
  for (const element of elements) {
    const lat = Number(element?.lat ?? element?.center?.lat);
    const lon = Number(element?.lon ?? element?.center?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const tags = element?.tags && typeof element.tags === "object" ? element.tags : {};
    const name = String(tags.name || tags.brand || tags.operator || tags.shop || "İşletme").trim();
    const dedupeKey = `${normalize(name)}:${lat.toFixed(4)}:${lon.toFixed(4)}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    const address = [tags["addr:street"], tags["addr:housenumber"], tags["addr:suburb"] || tags["addr:city"]]
      .filter(Boolean).join(" ");
    places.push({
      name,
      address,
      lat,
      lon,
      distanceMeters: Math.round(haversineMeters(center, { lat, lon })),
      osmType: String(element.type || ""),
      osmId: String(element.id || ""),
    });
  }
  return places.sort((a, b) => a.distanceMeters - b.distanceMeters).slice(0, max);
}

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.openstreetmap.ru/api/interpreter",
];

async function requestOverpass(query, fetchImpl) {
  let lastError;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          Accept: "application/json",
          "User-Agent": "MiniAI/1.0 (+https://miniai-eta.vercel.app)",
        },
        body: new URLSearchParams({ data: query }).toString(),
        signal: AbortSignal.timeout(25000),
      });
      if (!response.ok) throw new Error(`Overpass API ${response.status}`);
      const payload = await response.json();
      if (!Array.isArray(payload?.elements)) throw new Error("Overpass API returned an invalid response");
      return payload.elements;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("Overpass API is unavailable");
}

/** Returns null when the query is not a known POI category, [] when there are no OSM records. */
export async function searchOSMPOIs(query, point, maxResults = 6, fetchImpl = globalThis.fetch) {
  const filters = inferOSMFilters(query);
  if (!filters.length) return null;
  if (typeof fetchImpl !== "function") throw new Error("fetch is unavailable");
  for (const radius of [5000, 10000]) {
    const overpassQuery = buildOverpassQuery(filters, point, radius);
    if (!overpassQuery) return null;
    const elements = await requestOverpass(overpassQuery, fetchImpl);
    const places = parseOSMPlaces(elements, point, maxResults);
    if (places.length) return places;
  }
  return [];
}
