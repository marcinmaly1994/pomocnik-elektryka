import { WERSJA_BUILDU } from "virtual:wersja-buildu";
import { toBladPobraniaKodu } from "./bledyModulu";

/**
 * Zgłaszanie błędów z przeglądarek użytkowników do tabeli `bledy` w Supabase.
 *
 * Do tej pory awaria zostawała wyłącznie w konsoli przeglądarki, w której się zdarzyła:
 * o białym ekranie u kogoś na budowie autor dowiadywał się tylko wtedy, gdy ten ktoś
 * sam napisał — czyli prawie nigdy. Teraz trafia krótki wpis: CO się stało (komunikat
 * i stos), GDZIE (ścieżka adresu), NA CZYM (przeglądarka, wersja aplikacji).
 *
 * CZEGO NIE WYSYŁAMY — i to jest równie ważne jak reszta: treści projektu, adresu
 * e-mail, identyfikatora konta, parametrów adresu. Identyfikatory w ścieżce (linki
 * udostępnień: `/udostepnione/<uid>/<id>`) zamieniamy na `:id`. Wpis ma mówić o błędzie,
 * nie o człowieku. Polityka prywatności opisuje to w akapicie o Supabase.
 *
 * Zasady po stronie bazy (limit godzinowy, długości pól, brak odczytu) są w docs/bledy.sql —
 * tutaj tylko grzeczność wobec niej: limit dzienny na przeglądarkę i bez powtórek.
 *
 * Ten moduł NIGDY nie rzuca. Zgłaszanie błędu, które samo wywołuje błąd, byłoby
 * najgorszym możliwym zakończeniem.
 */

export type RodzajBledu = "widok" | "globalny" | "obietnica";

export interface Zgloszenie {
  rodzaj: RodzajBledu;
  komunikat: string;
  stos: string | null;
  adres: string;
  host: string;
  wersja: string;
  przegladarka: string;
}

export interface Srodowisko {
  sciezka: string;
  host: string;
  wersja: string;
  przegladarka: string;
  online: boolean;
}

/** Najwyżej tyle zgłoszeń z jednej przeglądarki na dobę. Pętla błędu u jednej osoby
 *  ma dać jeden sygnał, a nie zapchać tabelę (baza ma osobny limit globalny). */
export const LIMIT_DZIENNY = 5;

const DLUGOSCI = { komunikat: 500, stos: 4000, adres: 300, host: 100, wersja: 80, przegladarka: 300 } as const;

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** Szum, którego nie naprawimy i który zagłuszyłby prawdziwe błędy. */
const SZUM: RegExp[] = [
  // Ostrzeżenie przeglądarki ubrane w błąd — nieszkodliwe, a potrafi przyjść setkami.
  /ResizeObserver loop/i,
  // Błąd ze skryptu z innej domeny (najczęściej rozszerzenie) — przeglądarka ukrywa
  // treść, więc i tak nic z niego nie wiadomo.
  /^Script error\.?$/i,
  // Zerwane połączenie. Aplikacja ma tryb offline, a o chwilowym braku zasięgu
  // użytkownika nic nie zrobimy.
  /Failed to fetch|NetworkError|Load failed|Network request failed/i,
  // Przerwane żądanie (zmiana zakładki, zamknięcie okna) — to nie awaria.
  /AbortError|The (user|operation) aborted/i,
];

function przytnij(tekst: string, max: number): string {
  return tekst.length > max ? `${tekst.slice(0, max - 1)}…` : tekst;
}

/** Ścieżka bez zapytania i bez identyfikatorów — patrz komentarz na górze. */
export function oczyscAdres(sciezka: string): string {
  return sciezka.split(/[?#]/)[0].replace(UUID, ":id");
}

function opisBledu(blad: unknown): { komunikat: string; stos: string | null } {
  // Nie `instanceof Error`: DOMException (np. AbortError) i błędy z innego okna nim nie są,
  // a mają te same pola.
  if (blad && typeof blad === "object" && typeof (blad as Error).message === "string") {
    const { name, message, stack } = blad as Error;
    const nazwa = typeof name === "string" && name ? name : "Error";
    return { komunikat: message ? `${nazwa}: ${message}` : nazwa, stos: typeof stack === "string" ? stack : null };
  }
  if (typeof blad === "string") return { komunikat: blad, stos: null };
  try {
    return { komunikat: JSON.stringify(blad) ?? String(blad), stos: null };
  } catch {
    return { komunikat: String(blad), stos: null };
  }
}

/**
 * Składa zgłoszenie albo zwraca `null`, gdy tego błędu nie warto zgłaszać. Czysta
 * funkcja — całe „co i czy” jest tutaj, żeby dało się to przetestować bez sieci.
 */
export function przygotujZgloszenie(rodzaj: RodzajBledu, blad: unknown, sr: Srodowisko): Zgloszenie | null {
  if (!sr.online) return null;
  const { komunikat, stos } = opisBledu(blad);
  if (!komunikat.trim()) return null;
  // Nieudane pobranie kodu po wdrożeniu leczy ErrorBoundary przeładowaniem i zgłasza je
  // sam tylko wtedy, gdy leczenie nie zadziałało — wtedy MA dojść, więc sprawdzane przed
  // szumem (jego komunikat zawiera „Failed to fetch”).
  const pobranieKodu = toBladPobraniaKodu(blad);
  if (pobranieKodu && rodzaj !== "widok") return null;
  if (!pobranieKodu && SZUM.some((w) => w.test(komunikat))) return null;
  // Błąd z rozszerzenia przeglądarki — nie nasz kod.
  if (stos && /(chrome|moz|safari(-web)?)-extension:\/\//.test(stos)) return null;

  return {
    rodzaj,
    komunikat: przytnij(komunikat, DLUGOSCI.komunikat),
    stos: stos ? przytnij(stos.replace(UUID, ":id"), DLUGOSCI.stos) : null,
    adres: przytnij(oczyscAdres(sr.sciezka), DLUGOSCI.adres),
    host: przytnij(sr.host, DLUGOSCI.host),
    wersja: przytnij(sr.wersja, DLUGOSCI.wersja),
    przegladarka: przytnij(sr.przegladarka, DLUGOSCI.przegladarka),
  };
}

interface StanLimitu {
  dzien: string;
  liczba: number;
  /** Komunikaty już zgłoszone dziś — ten sam błąd drugi raz nic nie wnosi. */
  zgloszone: string[];
}

export const KLUCZ_LIMITU = "pe-zgloszone-bledy";

/**
 * Czy wolno wysłać to zgłoszenie — i jeśli tak, odnotowuje je. Limit liczony na dobę
 * kalendarzową (UTC), w `localStorage`, żeby przeładowanie strony go nie zerowało.
 */
export function wolnoZglosic(komunikat: string, magazyn: Pick<Storage, "getItem" | "setItem">, teraz = new Date()): boolean {
  const dzien = teraz.toISOString().slice(0, 10);
  let stan: StanLimitu = { dzien, liczba: 0, zgloszone: [] };
  try {
    const zapisany = JSON.parse(magazyn.getItem(KLUCZ_LIMITU) ?? "null") as StanLimitu | null;
    if (zapisany && zapisany.dzien === dzien && Array.isArray(zapisany.zgloszone)) stan = zapisany;
  } catch {
    // Uszkodzony wpis — zaczynamy dzień od nowa.
  }
  if (stan.liczba >= LIMIT_DZIENNY || stan.zgloszone.includes(komunikat)) return false;
  stan = { dzien, liczba: stan.liczba + 1, zgloszone: [...stan.zgloszone, komunikat] };
  try {
    magazyn.setItem(KLUCZ_LIMITU, JSON.stringify(stan));
  } catch {
    // Pełny albo zablokowany magazyn: bez zapisu limitu nie zgłaszamy, bo nie
    // umielibyśmy go dotrzymać.
    return false;
  }
  return true;
}

const URL_BAZY = import.meta.env.VITE_SUPABASE_URL ?? "";
const KLUCZ = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

/**
 * Zgłasza błąd. Bezpieczne do wywołania z dowolnego miejsca, w każdym stanie strony.
 *
 * Wyłączone na serwerze deweloperskim (tam błędy widać w konsoli, a testy e2e celowo
 * wywołują awarie) i bez skonfigurowanego Supabase.
 */
export function zglosBlad(rodzaj: RodzajBledu, blad: unknown): void {
  try {
    if (import.meta.env.DEV || import.meta.env.MODE === "test" || !URL_BAZY || !KLUCZ) return;
    const zgloszenie = przygotujZgloszenie(rodzaj, blad, {
      sciezka: window.location.pathname,
      host: window.location.hostname,
      wersja: WERSJA_BUILDU,
      przegladarka: navigator.userAgent,
      online: navigator.onLine,
    });
    if (!zgloszenie || !wolnoZglosic(zgloszenie.komunikat, window.localStorage)) return;
    void fetch(`${URL_BAZY}/rest/v1/bledy`, {
      method: "POST",
      headers: {
        apikey: KLUCZ,
        Authorization: `Bearer ${KLUCZ}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(zgloszenie),
      // Zgłoszenie ma dojść nawet wtedy, gdy zaraz po nim strona się przeładuje.
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Patrz „NIGDY nie rzuca” wyżej.
  }
}

/** Podpina zgłaszanie błędów spoza Reacta: wyjątki w obsłudze zdarzeń, timerach
 *  i odrzucone obietnice, których nikt nie złapał. Błędy renderowania łapie ErrorBoundary. */
export function podepnijZglaszanieBledow(): void {
  window.addEventListener("error", (e) => zglosBlad("globalny", e.error ?? e.message));
  window.addEventListener("unhandledrejection", (e) => zglosBlad("obietnica", e.reason));
}
