import { describe, expect, it } from "vitest";
import { extractYouTubeSearchQuery, isExplicitYouTubeSearch, shouldAutoYouTubeSearch } from "./webSearchService";

describe("YouTube search intent", () => {
  it("recognizes explicit Turkish search requests", () => {
    expect(isExplicitYouTubeSearch("youtube'da ara: en iyi kahvaltı tarifleri")).toBe(true);
    expect(isExplicitYouTubeSearch("YouTube'da en iyi kedi videolarını bul")).toBe(true);
    expect(isExplicitYouTubeSearch("YouTube videolarını göster: öğrenme teknikleri")).toBe(true);
  });

  it("does not route passive connector questions into video search", () => {
    expect(isExplicitYouTubeSearch("YouTube bağlayıcım kapalı mı?")).toBe(false);
    expect(shouldAutoYouTubeSearch("YouTube bağlayıcım kapalı mı?")).toBe(false);
  });

  it("extracts only the topic from command-like search wording", () => {
    expect(extractYouTubeSearchQuery("youtube'da ara: en iyi kahvaltı tarifleri")).toBe("en iyi kahvaltı tarifleri");
    expect(extractYouTubeSearchQuery("en iyi kahvaltı tarifleri youtube'da ara")).toBe("en iyi kahvaltı tarifleri");
  });
});
