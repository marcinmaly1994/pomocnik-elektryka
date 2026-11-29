import { describe, it, expect, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import {
  META_ZAKLADEK,
  OPIS_GLOWNY,
  TYTUL_GLOWNY,
  metaKalkulatora,
  metaProtokolu,
  pelnyTytul,
  ustawMetaStrony,
} from "./metaStrony";
import { PROTOCOL_DEFS } from "./protocols";

describe("metadane strony", () => {
  it("strona główna ma ten sam tytuł i opis co index.html", () => {
    // Inaczej pierwszy render JS-a podmieniałby tytuł z HTML-a na inny — a podgląd
    // linku (który JS-a nie wykonuje) i wyszukiwarka widziałyby dwie różne strony.
    const html = readFileSync("index.html", "utf-8");
    expect(html).toContain(`<title>${TYTUL_GLOWNY}</title>`);
    expect(html.replace(/\s+/g, " ")).toContain(`name="description" content="${OPIS_GLOWNY}"`);
    expect(pelnyTytul(META_ZAKLADEK.projekt)).toBe(TYTUL_GLOWNY);
  });

  it("każda zakładka poza startową ma własny tytuł i opis", () => {
    const tytuly = new Set<string>();
    for (const [tab, meta] of Object.entries(META_ZAKLADEK)) {
      if (tab === "projekt") continue;
      expect(meta.tytul, tab).toBeTruthy();
      expect(meta.opis, tab).not.toBe(OPIS_GLOWNY);
      tytuly.add(pelnyTytul(meta));
    }
    expect(tytuly.size).toBe(Object.keys(META_ZAKLADEK).length - 1);
  });

  it("opisy nie są ucinane w wynikach wyszukiwania", () => {
    // Pisane ręcznie: ≤ 160 znaków (mniej więcej tyle Google pokazuje). Składane z nazwy
    // i normy dostają luz do 200 — dłuższa norma i tak niesie słowa, których ktoś szuka.
    // Strona główna jest pominięta: jej opis to ten z index.html, sprzed tej zmiany.
    for (const [tab, m] of Object.entries(META_ZAKLADEK)) {
      if (tab !== "projekt") expect(m.opis.length, m.opis).toBeLessThanOrEqual(160);
    }
    const skladane = [
      ...Object.values(PROTOCOL_DEFS).map((d) => metaProtokolu(d.title, d.norm)),
      metaKalkulatora("Maksymalna długość obwodu", "ile metrów wolno pociągnąć — spadek i zadziałanie zabezpieczenia"),
    ];
    for (const m of skladane) expect(m.opis.length, m.opis).toBeLessThanOrEqual(200);
  });

  it("tytuł podstrony stawia jej nazwę przed marką", () => {
    expect(pelnyTytul(metaKalkulatora("Spadek napięcia", "sprawdzenie trasy"))).toBe(
      "Spadek napięcia — kalkulator · pomocnikelektryka.pl"
    );
    expect(pelnyTytul(metaProtokolu("Pomiar rezystancji izolacji", "PN-HD 60364-6"))).toMatch(
      /^Pomiar rezystancji izolacji — protokół · /
    );
  });

  describe("ustawMetaStrony", () => {
    beforeEach(() => {
      document.head.innerHTML = '<meta name="description" content="stary">';
      document.title = "stary";
    });

    it("wpisuje tytuł karty i opis", () => {
      ustawMetaStrony(META_ZAKLADEK.regulamin);
      expect(document.title).toBe("Regulamin · pomocnikelektryka.pl");
      expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
        META_ZAKLADEK.regulamin.opis
      );
    });
  });
});
