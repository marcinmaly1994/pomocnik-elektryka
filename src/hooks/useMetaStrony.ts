import { useEffect } from "react";
import { ustawMetaStrony, type MetaStrony } from "@/lib/metaStrony";

/**
 * Ustawia tytuł karty i opis strony, dopóki komponent jest na ekranie.
 *
 * Zależności to TEKSTY, nie obiekt: obiekt `MetaStrony` składany przy renderze jest
 * za każdym razem nowy, a tytuł ma się zmieniać tylko wtedy, gdy zmienia się treść.
 * `null` = ten komponent nie decyduje o tytule (robi to zakładka niżej).
 */
export function useMetaStrony(meta: MetaStrony | null): void {
  const tytul = meta?.tytul;
  const opis = meta?.opis;
  useEffect(() => {
    if (opis === undefined) return;
    ustawMetaStrony({ tytul: tytul ?? null, opis });
  }, [tytul, opis]);
}
