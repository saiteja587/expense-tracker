import { describe, it, expect, vi, afterEach } from "vitest";
import { createFakeNeon } from "./helpers/pgliteNeon";
import { effectiveStyle, factLine, credits, slidesFor, caption, hashtags, shapeFilmFacts, filmFactsQuery, lines } from "../lib/reviewCards";
import { cleanLifeData } from "../lib/life";

const fake = createFakeNeon();
vi.mock("@neondatabase/serverless", () => ({ neon: () => fake }));
afterEach(() => { vi.unstubAllGlobals(); });

const review = { title: "Kalki 2898 AD", verdict: "theatre", score: 8.5, oneLine: "Big, bold and mostly works.", likes: "Visuals\n- Second half", dislikes: "Slow start", forWho: "you like sci-fi spectacle", where: "In theatres", spoilerFree: true };

describe("cards", () => {
  it("commercial mode never shows a poster", () => {
    expect(effectiveStyle("poster", { commercial: true })).toBe("text");
    expect(effectiveStyle("poster", { commercial: false })).toBe("poster");
    expect(effectiveStyle("photo", { commercial: true })).toBe("photo");
    expect(effectiveStyle("nonsense", {})).toBe("text");
  });
  it("credits name what the card uses", () => {
    expect(credits({ style: "poster", factsSource: "tmdb" })).toBe("Poster © its studio · Data: TMDB");
    expect(credits({ style: "press", pressFrom: "XYZ PR", factsSource: "wikidata" })).toBe("Image courtesy XYZ PR · Facts: Wikidata");
    expect(credits({ style: "text" })).toBe("");
  });
  it("a carousel has a slide per filled section; a single card has one", () => {
    expect(slidesFor(review, "feed")).toEqual([{ kind: "cover" }]);
    expect(slidesFor(review, "carousel").map((s) => s.key || s.kind)).toEqual(["cover", "likes", "dislikes", "forWho", "end"]);
    expect(slidesFor({ title: "X" }, "carousel").map((s) => s.kind)).toEqual(["cover", "end"]);
    expect(lines("- a\n• b;  c \n\n")).toEqual(["a", "b", "c"]);
  });
  it("fact line", () => {
    expect(factLine({ runtime: 181, language: "Telugu", genres: ["Science fiction"], directors: ["Nag Ashwin"] })).toBe("3h 1m · Telugu · Science fiction · Dir. Nag Ashwin");
    expect(factLine(null)).toBe("");
  });
});

describe("captions", () => {
  it("English with hook, sections, question, credit and at most five hashtags", () => {
    const c = caption(review, { facts: { language: "Telugu" }, creditText: "Poster © its studio" });
    expect(c.split("\n")[0]).toBe("🍿 Kalki 2898 AD: worth the ticket.");
    expect(c).toContain("⭐ Score: 8.5/10 · Theatre-worthy");
    expect(c).toContain("✅ What works:\n• Visuals\n• Second half");
    expect(c).toContain("(No spoilers)");
    expect(c).toContain("Poster © its studio");
    const tags = c.trim().split("\n").pop();
    expect(tags).toBe("#MovieReview #Kalki2898ADReview #TeluguMovies #Tollywood #MustWatch");
  });
  it("Telugu and both", () => {
    expect(caption({ ...review, verdict: "skip" }, { lang: "te" })).toMatch(/^🚫 Kalki 2898 AD: మీ డబ్బు దాచుకోండి\./);
    const both = caption(review, { lang: "both" });
    expect(both.indexOf("నచ్చినవి")).toBeLessThan(both.indexOf("What works"));
  });
  it("hashtags survive odd titles", () => {
    expect(hashtags({ title: "Hi Nanna!", verdict: "ott" }, null)).toBe("#MovieReview #HiNannaReview #OTTRelease");
  });
});

describe("Wikidata facts", () => {
  const row = (film, date, extra = {}) => ({ film: { value: film }, date: { value: `${date}T00:00:00Z` }, ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, { value: v }])) });
  it("picks the film from the right year and tidies labels", () => {
    const j = { results: { bindings: [
      row("Q1", "1999-01-01", { runtime: "120" }),
      row("Q2", "2024-06-27", { runtime: "181", dirLabel: "Nag Ashwin", langLabel: "Telugu language", genreLabel: "science fiction film", castLabel: "Prabhas" }),
      row("Q2", "2024-06-27", { castLabel: "Q123456" }),
    ] } };
    expect(shapeFilmFacts(j, "2024")).toEqual({ releaseDate: "2024-06-27", year: "2024", runtime: 181, directors: ["Nag Ashwin"], language: "Telugu", genres: ["Science fiction"], cast: ["Prabhas"], source: "wikidata", wikidata: "Q2" });
    expect(shapeFilmFacts(j, "").wikidata).toBe("Q2"); // newest without a year
    expect(shapeFilmFacts({ results: { bindings: [] } })).toBe(null);
  });
  it("quotes the title safely in the query", () => {
    expect(filmFactsQuery('Say "Hi" \\ now')).toContain('rdfs:label "Say \\"Hi\\" \\\\ now"@en');
  });
  it("through the API, without TMDB", async () => {
    vi.stubGlobal("fetch", async (url) => {
      expect(String(url)).toContain("query.wikidata.org");
      return { ok: true, status: 200, json: async () => ({ results: { bindings: [row("Q9", "2023-12-21", { runtime: "175", langLabel: "Telugu language" })] } }) };
    });
    const { default: handler } = await import("../pages/api/data");
    const out = {};
    await handler({ method: "GET", query: { type: "film-facts", title: "Salaar", year: "2023" }, headers: {} }, { setHeader() {}, status(c) { out.status = c; return this; }, json(b) { out.body = b; return this; } });
    expect(out.status).toBe(200);
    expect(out.body.facts).toMatchObject({ runtime: 175, language: "Telugu", source: "wikidata" });
  });
});

describe("saved data", () => {
  it("a press image needs who gave permission; reviews are cleaned", () => {
    expect(() => cleanLifeData("press_image", { title: "Kalki" })).toThrow(/name/);
    expect(cleanLifeData("press_image", { title: "Kalki", from: "PR team" })).toEqual({ title: "Kalki", from: "PR team" });
    expect(cleanLifeData("review_post", { title: "X", score: 14, verdict: "meh", style: "poster" })).toEqual({ title: "X", score: 10, style: "poster" });
    expect(cleanLifeData("ig_brand", { handle: "me", font: "comic", commercial: true })).toEqual({ handle: "me", commercial: true });
  });
});
