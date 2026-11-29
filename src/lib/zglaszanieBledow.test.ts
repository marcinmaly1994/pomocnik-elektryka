import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { KLUCZ_LIMITU, LIMIT_DZIENNY, przygotujZgloszenie, wolnoZglosic, type Srodowisko } from "./zglaszanieBledow";

const SR: Srodowisko = {
  sciezka: "/kalkulatory/spadek",
  host: "pomocnikelektryka.pl",
  wersja: "2026-11-29 · abc1234",
  przegladarka: "Mozilla/5.0 (test)",
  online: true,
};

const UID = "0b3c9e1e-1111-4222-8333-944455556666";

function magazyn() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

describe("przygotujZgloszenie", () => {
  it("składa wpis z błędu: nazwa + komunikat, stos, ścieżka, środowisko", () => {
    const z = przygotujZgloszenie("widok", new TypeError("x is undefined"), SR)!;
    expect(z).toMatchObject({
      rodzaj: "widok",
      komunikat: "TypeError: x is undefined",
      adres: "/kalkulatory/spadek",
      host: "pomocnikelektryka.pl",
      wersja: SR.wersja,
    });
    expect(z.stos).toContain("TypeError");
  });

  it("nie wysyła identyfikatorów ani parametrów adresu", () => {
    const z = przygotujZgloszenie("globalny", "boom", { ...SR, sciezka: `/udostepnione/${UID}/${UID}?tryb=x#y` })!;
    expect(z.adres).toBe("/udostepnione/:id/:id");
    expect(JSON.stringify(z)).not.toContain(UID);
  });

  it("przycina za długie pola do limitów bazy (docs/bledy.sql)", () => {
    const z = przygotujZgloszenie("globalny", new Error("a".repeat(2000)), SR)!;
    expect(z.komunikat.length).toBe(500);
    expect(z.stos!.length).toBeLessThanOrEqual(4000);
  });

  it("zgłasza też rzucone napisy i obiekty", () => {
    expect(przygotujZgloszenie("obietnica", "tekst", SR)?.komunikat).toBe("tekst");
    expect(przygotujZgloszenie("obietnica", { kod: 42 }, SR)?.komunikat).toBe('{"kod":42}');
  });

  it.each([
    ["brak sieci", new TypeError("Failed to fetch")],
    ["ResizeObserver", new Error("ResizeObserver loop completed with undelivered notifications.")],
    ["skrypt z innej domeny", "Script error."],
    ["przerwane żądanie", new DOMException("The user aborted a request.", "AbortError")],
    ["pusty komunikat", ""],
  ])("pomija szum: %s", (_, blad) => {
    expect(przygotujZgloszenie("globalny", blad, SR)).toBeNull();
  });

  it("pomija błędy z rozszerzeń przeglądarki", () => {
    const e = new Error("cudze");
    e.stack = "Error: cudze\n    at chrome-extension://abcdef/content.js:1:1";
    expect(przygotujZgloszenie("globalny", e, SR)).toBeNull();
  });

  it("bez sieci nie zgłasza (i tak by nie doszło)", () => {
    expect(przygotujZgloszenie("widok", new Error("x"), { ...SR, online: false })).toBeNull();
  });

  it("nieudane pobranie kodu: globalnie pomijane, z granicy błędu zgłaszane", () => {
    const e = new TypeError("Failed to fetch dynamically imported module: https://x/assets/a.js");
    expect(przygotujZgloszenie("obietnica", e, SR)).toBeNull();
    // ErrorBoundary zgłasza je tylko wtedy, gdy przeładowanie nie pomogło — wtedy ma dojść.
    // (Wzorzec „Failed to fetch” z szumu nie może go połknąć.)
    expect(przygotujZgloszenie("widok", e, SR)).not.toBeNull();
  });
});

describe("wolnoZglosic", () => {
  const dzis = new Date("2026-11-29T12:00:00Z");

  it(`przepuszcza najwyżej ${LIMIT_DZIENNY} różnych zgłoszeń na dobę`, () => {
    const m = magazyn();
    const wyniki = Array.from({ length: LIMIT_DZIENNY + 2 }, (_, i) => wolnoZglosic(`b${i}`, m, dzis));
    expect(wyniki.filter(Boolean)).toHaveLength(LIMIT_DZIENNY);
  });

  it("ten sam komunikat tylko raz dziennie", () => {
    const m = magazyn();
    expect(wolnoZglosic("b", m, dzis)).toBe(true);
    expect(wolnoZglosic("b", m, dzis)).toBe(false);
  });

  it("następnego dnia licznik startuje od zera", () => {
    const m = magazyn();
    for (let i = 0; i < LIMIT_DZIENNY; i++) wolnoZglosic(`b${i}`, m, dzis);
    expect(wolnoZglosic("b0", m, new Date("2026-11-30T00:01:00Z"))).toBe(true);
  });

  it("uszkodzony wpis w magazynie nie blokuje zgłaszania", () => {
    const m = magazyn();
    m.m.set(KLUCZ_LIMITU, "{nie json");
    expect(wolnoZglosic("b", m, dzis)).toBe(true);
  });

  it("gdy magazyn odmawia zapisu — nie zgłasza (limitu nie dałoby się dotrzymać)", () => {
    const m = { getItem: () => null, setItem: () => { throw new Error("QuotaExceeded"); } };
    expect(wolnoZglosic("b", m, dzis)).toBe(false);
  });
});

describe("zgodność z docs/bledy.sql", () => {
  it("rodzaje i kolumny wysyłane przez przeglądarkę istnieją w tabeli", () => {
    const sql = readFileSync("docs/bledy.sql", "utf-8");
    const z = przygotujZgloszenie("widok", new Error("x"), SR)!;
    for (const kolumna of Object.keys(z)) expect(sql, kolumna).toMatch(new RegExp(`\\n\\s+${kolumna} text`));
    for (const rodzaj of ["widok", "globalny", "obietnica"]) expect(sql).toContain(`'${rodzaj}'`);
  });
});
