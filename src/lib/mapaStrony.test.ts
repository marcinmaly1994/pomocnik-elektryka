import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parsePath } from "./routing";
import { PROTOCOL_ORDER } from "./protocols";

/**
 * Mapa strony (`public/sitemap.xml`) jest pisana ręcznie — a ręczna lista adresów to
 * lista, która przy następnym kalkulatorze cicho się rozjedzie. Te testy pilnują,
 * żeby każdy adres w mapie prowadził tam, gdzie twierdzi, i żeby żaden kalkulator ani
 * protokół z niej nie wypadł.
 */

const DOMENA = "https://pomocnikelektryka.pl";
const mapa = readFileSync("public/sitemap.xml", "utf-8");
const adresy = [...mapa.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const sciezki = adresy.map((a) => a.slice(DOMENA.length) || "/");

/** Id kalkulatorów z listy w CalculatorsTab. Czytane ze źródła, bo `CALC_LIST` nie jest
 *  eksportowana (plik komponentu może eksportować tylko komponenty — react-refresh). */
function idKalkulatorow(): string[] {
  const zrodlo = readFileSync("src/components/calculators/CalculatorsTab.tsx", "utf-8");
  const blok = zrodlo.slice(zrodlo.indexOf("const CALC_LIST"), zrodlo.indexOf("];", zrodlo.indexOf("const CALC_LIST")));
  return [...blok.matchAll(/id: "([^"]+)"/g)].map((m) => m[1]);
}

describe("mapa strony", () => {
  it("wszystkie adresy są na domenie docelowej i bez powtórzeń", () => {
    expect(adresy.length).toBeGreaterThan(0);
    for (const a of adresy) expect(a.startsWith(`${DOMENA}/`), a).toBe(true);
    expect(new Set(adresy).size).toBe(adresy.length);
  });

  it("każdy adres rozpoznaje routing (żaden nie spada na stronę startową)", () => {
    for (const s of sciezki) expect(parsePath(s).rozpoznana, s).toBe(true);
  });

  it("zawiera każdy kalkulator z listy", () => {
    const ids = idKalkulatorow();
    expect(ids.length).toBeGreaterThan(10);
    for (const id of ids) expect(sciezki, id).toContain(`/kalkulatory/${id}`);
  });

  it("zawiera każdy protokół", () => {
    for (const k of PROTOCOL_ORDER) expect(sciezki, k).toContain(`/protokoly/${k}`);
  });

  it("nie zawiera przekierowywanych starych adresów kalkulatorów", () => {
    // Te stoją w _redirects jako 301 — adres w mapie ma być docelowy, nie przekierowany.
    const przekierowane = readFileSync("public/_redirects", "utf-8")
      .split("\n")
      .filter((l) => / 301\s*$/.test(l))
      .map((l) => l.split(/\s+/)[0]);
    expect(przekierowane.length).toBeGreaterThan(0);
    for (const p of przekierowane) expect(sciezki, p).not.toContain(p);
  });
});

describe("robots.txt i metadane wskazują domenę", () => {
  it("robots.txt wpuszcza wyszukiwarki i podaje mapę strony", () => {
    const robots = readFileSync("public/robots.txt", "utf-8");
    expect(robots).toMatch(/User-agent: \*\s*\nAllow: \//);
    expect(robots).not.toMatch(/Disallow: \/\s*$/m);
    expect(robots).toContain(`Sitemap: ${DOMENA}/sitemap.xml`);
  });

  it("index.html nie wskazuje już adresu tymczasowego", () => {
    const html = readFileSync("index.html", "utf-8");
    const bezwzgledne = [...html.matchAll(/content="(https:\/\/[^"]+)"/g)].map((m) => m[1]);
    expect(bezwzgledne.length).toBeGreaterThanOrEqual(3); // og:url, og:image, twitter:image
    for (const a of bezwzgledne) expect(a.startsWith(`${DOMENA}/`), a).toBe(true);
  });
});
