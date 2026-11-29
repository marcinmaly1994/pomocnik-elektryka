# Kopie zapasowe bazy Supabase

Projekt jest na darmowym planie Supabase, który **nie robi kopii** i **usypia projekt po tygodniu bez ruchu**. Zamiast płatnego planu działają dwa automaty w GitHub Actions:

| Automat | Plik | Kiedy | Co robi |
|---|---|---|---|
| Podtrzymanie | `.github/workflows/supabase-podtrzymanie.yml` | co 3 dni | jedno zapytanie do bazy, żeby projekt nie zasnął; czerwony przebieg = projekt nie odpowiada |
| Kopia | `.github/workflows/supabase-kopia.yml` | niedziela w nocy | zrzut ról, schematu i danych → szyfrowanie AES-256 → artefakt na 90 dni |

Oba da się też uruchomić ręcznie: **Actions** → wybrany workflow → **Run workflow**.

## Sekrety (jednorazowo)

GitHub → repozytorium → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**:

- `SUPABASE_DB_URL` — Supabase → projekt → **Connect** → zakładka z adresem połączenia → **Session pooler** (nie *Direct connection*: ta działa tylko po IPv6). W adresie wstaw hasło do bazy w miejsce `[YOUR-PASSWORD]`.
- `KOPIA_HASLO` — długie losowe hasło (co najmniej 20 znaków). **Zapisz je w menedżerze haseł** — bez niego kopii nie da się odczytać, a GitHub nie pozwala odczytać sekretu z powrotem.

## Czego kopia NIE obejmuje

Plików z magazynu (PDF-y udostępnione linkiem). Po odtworzeniu bazy linki do nich nie będą działać, dopóki użytkownik nie udostępni dokumentu ponownie.

## Odtwarzanie

1. **Actions** → *Supabase — kopia bazy* → wybrany przebieg → sekcja **Artifacts** → pobierz `kopia-bazy-RRRR-MM-DD` (to ZIP z jednym plikiem `.gpg`).
2. Rozszyfruj (Git Bash albo Linux/macOS; `gpg` jest w Git for Windows):

   ```sh
   gpg -d kopia-bazy-RRRR-MM-DD.tar.gz.gpg | tar -xzf -
   ```

   W katalogu `kopia/` będą `role.sql`, `schemat.sql`, `dane.sql`.
3. Wgraj do bazy (pusta, świeżo założona albo ta sama po awarii). Potrzebny `psql` w wersji zgodnej z serwerem; adres jak w `SUPABASE_DB_URL`:

   ```sh
   psql --single-transaction --variable ON_ERROR_STOP=1 \
     --file kopia/role.sql --file kopia/schemat.sql \
     --command 'SET session_replication_role = replica' \
     --file kopia/dane.sql \
     --dbname "$SUPABASE_DB_URL"
   ```

   `session_replication_role = replica` wyłącza wyzwalacze i sprawdzanie kluczy obcych na czas wgrywania danych — bez tego kolejność tabel w zrzucie wywraca import.
4. Jeśli projekt Supabase jest NOWY (inny adres): zmień adres i klucz w `.env.example`, w `public/_headers` (CSP `connect-src`) i w zmiennych Cloudflare Pages, a w nowym projekcie ustaw Site URL, Redirect URLs, SMTP i szablony maili (`docs/szablony-maili-supabase.md`).

Przed prawdziwym odtwarzaniem warto przećwiczyć je na nowym, pustym projekcie Supabase.
