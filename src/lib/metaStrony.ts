import type { AppTab } from "./routing";

/**
 * Tytuł karty i opis strony (`<meta name="description">`) dla każdego adresu.
 *
 * Aplikacja jest jednostronicowa, więc bez tego KAŻDY adres — „/kalkulatory/spadek”,
 * „/protokoly/izolacja”, „/regulamin” — miał tytuł i opis strony głównej. W wynikach
 * wyszukiwania wyglądały więc jak dziesięć kopii tej samej strony, a to kalkulatory
 * i protokoły są tym, czego ludzie szukają z nazwy („kalkulator spadku napięcia”).
 * Google wykonuje JavaScript i bierze tytuł oraz opis ustawione w ten sposób.
 *
 * Moduł jest czysty (poza `ustawMetaStrony`) i nie importuje list kalkulatorów ani
 * definicji protokołów — te siedzą w leniwie ładowanych kawałkach kodu i nie mają
 * trafić do paczki startowej tylko po to, żeby złożyć tytuł.
 */

export interface MetaStrony {
  /** Tytuł bez nazwy serwisu — `ustawMetaStrony` dokleja ją sama. `null` = pełny tytuł strony głównej. */
  tytul: string | null;
  opis: string;
}

/** Marka doklejana na końcu tytułu. Na końcu, nie na początku: w wąskiej karcie
 *  przeglądarki i w wynikach wyszukiwania ucina się koniec, a ma zostać to, co odróżnia stronę. */
export const MARKA = "pomocnikelektryka.pl";

/** Tytuł i opis strony głównej — TE SAME co w index.html (pilnuje test). */
export const TYTUL_GLOWNY = "pomocnikelektryka.pl — zaprojektuj instalację elektryczną w swoim domu";
export const OPIS_GLOWNY =
  "Narysuj rzut mieszkania, rozmieść gniazda i oświetlenie, a aplikacja dobierze zabezpieczenia wg PN-HD 60364, policzy kosztorys i wystawi schemat oraz protokoły pomiarowe.";

export const META_ZAKLADEK: Record<AppTab, MetaStrony> = {
  projekt: { tytul: null, opis: OPIS_GLOWNY },
  rozdzielnica: {
    tytul: "Rozdzielnica — dobór zabezpieczeń obwodów",
    opis: "Obwody z rzutu mieszkania z dobranymi wyłącznikami nadprądowymi, RCD i przekrojami przewodów wg PN-HD 60364 — gotowy układ rozdzielnicy.",
  },
  schemat: {
    tytul: "Schemat jednokreskowy rozdzielnicy",
    opis: "Schemat jednokreskowy instalacji wygenerowany z projektu: zabezpieczenia, RCD, przekroje i obwody — do pobrania w PDF.",
  },
  kosztorys: {
    tytul: "Kosztorys instalacji elektrycznej",
    opis: "Zestawienie materiałów i koszt instalacji elektrycznej policzone z projektu: przewody, osprzęt, aparatura i rozdzielnica.",
  },
  kalkulatory: {
    tytul: "Kalkulatory elektryczne",
    opis: "Darmowe kalkulatory dla elektryków: dobór obwodu i zabezpieczenia, spadek napięcia, pętla zwarcia, prądy zwarciowe, uziemienie, RCD, PV, ładowarki EV i więcej.",
  },
  protokoly: {
    tytul: "Protokoły pomiarowe",
    opis: "Protokoły z pomiarów instalacji elektrycznej z automatyczną oceną wyników: izolacja, pętla zwarcia, RCD, uziemienie, ciągłość, oględziny — do pobrania w PDF.",
  },
  prywatnosc: {
    tytul: "Polityka prywatności",
    opis: "Jakie dane przetwarza pomocnikelektryka.pl, gdzie są przechowywane i jakie masz prawa.",
  },
  regulamin: {
    tytul: "Regulamin",
    opis: "Zasady korzystania z serwisu pomocnikelektryka.pl.",
  },
};

/** Opis kalkulatora z jego nazwy i krótkiego opisu z listy kalkulatorów. */
export function metaKalkulatora(nazwa: string, opisKrotki: string): MetaStrony {
  return {
    tytul: `${nazwa} — kalkulator`,
    opis: `${nazwa}: ${opisKrotki}. Darmowy kalkulator dla elektryków, bez rejestracji.`,
  };
}

/** Opis protokołu z jego tytułu i normy z definicji protokołu. */
export function metaProtokolu(tytul: string, norma: string): MetaStrony {
  return {
    tytul: `${tytul} — protokół`,
    opis: `${tytul}: protokół z automatyczną oceną wyników i wydrukiem PDF. Kryteria: ${norma}.`,
  };
}

export function pelnyTytul(meta: MetaStrony): string {
  return meta.tytul ? `${meta.tytul} · ${MARKA}` : TYTUL_GLOWNY;
}

/** Wpisuje tytuł i opis do dokumentu. */
export function ustawMetaStrony(meta: MetaStrony): void {
  document.title = pelnyTytul(meta);
  document.querySelector('meta[name="description"]')?.setAttribute("content", meta.opis);
}
