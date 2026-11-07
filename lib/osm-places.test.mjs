import test from "node:test";
import assert from "node:assert/strict";
import { buildOverpassQuery, inferOSMFilters, parseOSMPlaces, searchOSMPOIs } from "./osm-places.mjs";

test("Turkish manav and market terms map to useful OSM shop tags", () => {
  const keys = inferOSMFilters("yakınımdaki manav ve market").map((f) => `${f.key}=${f.value}`);
  assert.ok(keys.includes("shop=greengrocer"));
  assert.ok(keys.includes("shop=fruit"));
  assert.ok(keys.includes("shop=supermarket"));
  assert.ok(keys.includes("shop=convenience"));
});

test("builds a bounded Overpass query for nodes, ways, and relations", () => {
  const query = buildOverpassQuery("manav", { lat: 41.01, lon: 29.02 }, 5000);
  assert.match(query, /\[out:json\]/);
  assert.match(query, /node\(around:5000,41\.01,29\.02\)/);
  assert.match(query, /way\(around:5000,41\.01,29\.02\)/);
  assert.match(query, /relation\(around:5000,41\.01,29\.02\)/);
  assert.equal(buildOverpassQuery("unknown category", { lat: 41, lon: 29 }), null);
  assert.equal(buildOverpassQuery("manav", { lat: 100, lon: 29 }), null);
});

test("parses, de-duplicates, labels, and sorts OSM places by distance", () => {
  const places = parseOSMPlaces([
    { type: "way", id: 2, center: { lat: 41.02, lon: 29.02 }, tags: { name: "Uzak Manav", "addr:street": "İkinci Sokak" } },
    { type: "node", id: 3, lat: 41.001, lon: 29.001, tags: { name: "Yakın Manav" } },
    { type: "node", id: 4, lat: 41.001, lon: 29.001, tags: { name: "Yakın Manav" } },
  ], { lat: 41, lon: 29 }, 6);
  assert.equal(places.length, 2);
  assert.equal(places[0].name, "Yakın Manav");
  assert.ok(places[0].distanceMeters < places[1].distanceMeters);
  assert.equal(places[1].address, "İkinci Sokak");
});

test("searches a wider radius when no records are found nearby", async () => {
  const calls = [];
  const fetchMock = async (url, options) => {
    calls.push({ url, options });
    const query = new URLSearchParams(options.body).get("data");
    return { ok: true, json: async () => ({ elements: query.includes("around:5000") ? [] : [
      { type: "node", id: 10, lat: 41.01, lon: 29.01, tags: { name: "Mahalle Manavı" } },
    ] }) };
  };
  const result = await searchOSMPOIs("manav", { lat: 41, lon: 29 }, 5, fetchMock);
  assert.equal(result.length, 1);
  assert.equal(result[0].name, "Mahalle Manavı");
  assert.equal(calls.length, 2);
  assert.match(new URLSearchParams(calls[0].options.body).get("data"), /around:5000/);
  assert.match(new URLSearchParams(calls[1].options.body).get("data"), /around:10000/);
});

test("falls back to a second Overpass endpoint after the primary fails", async () => {
  const urls = [];
  const fetchMock = async (url) => {
    urls.push(url);
    if (urls.length === 1) return { ok: false, status: 503 };
    return { ok: true, json: async () => ({ elements: [
      { type: "node", id: 22, lat: 41.001, lon: 29.001, tags: { name: "Nöbetçi Manav" } },
    ] }) };
  };
  const result = await searchOSMPOIs("manav", { lat: 41, lon: 29 }, 5, fetchMock);
  assert.equal(result[0].name, "Nöbetçi Manav");
  assert.equal(urls.length, 2);
  assert.match(urls[0], /overpass-api\.de/);
  assert.match(urls[1], /overpass\.kumi\.systems/);
});
