import { describe, it, expect } from "vitest";
import { SZKIC, USLUGODAWCA } from "./daneUslugodawcy";

/**
 * Od publicznego startu (29.11.2026) dokumenty formalne są wiążące — powrót do szkicu
 * (np. przez przypadkowe cofnięcie pliku) zdjąłby z regulaminu usługodawcę, a z polityki
 * prywatności administratora danych, czyli to, czego wymagają UŚUDE art. 8 i RODO art. 13.
 */
describe("dane usługodawcy", () => {
  it("są uzupełnione, więc dokumenty nie są już szkicem", () => {
    expect(SZKIC).toBe(false);
    for (const [pole, wartosc] of Object.entries(USLUGODAWCA)) expect(wartosc.trim(), pole).not.toBe("");
  });
});
