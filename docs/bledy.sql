-- Tabela zgłoszeń błędów z przeglądarek (src/lib/zglaszanieBledow.ts).
--
-- Jak uruchomić: Supabase → projekt → SQL Editor → New query → wklej całość → Run.
-- Polecenie da się uruchomić ponownie bez szkody (IF NOT EXISTS / OR REPLACE / DROP … IF EXISTS).
--
-- Zasady, których pilnuje baza — a nie przeglądarka, bo kod przeglądarki każdy może zmienić:
--   * zapis może KAŻDY (także niezalogowany), odczyt NIKT poza panelem Supabase —
--     tabela nie ma żadnej polityki SELECT, więc klucz publiczny nic z niej nie wyczyta;
--   * każde pole ma górny limit długości — zbyt długi wpis jest odrzucany;
--   * najwyżej 300 zgłoszeń na godzinę łącznie — nadmiarowe są po cichu pomijane
--     (pętla błędu u jednego użytkownika albo celowe zalewanie nie zapchają bazy);
--   * wpisy starsze niż 90 dni są usuwane przy okazji kolejnych zgłoszeń.

create table if not exists public.bledy (
  id bigint generated always as identity primary key,
  utworzono timestamptz not null default now(),
  rodzaj text not null check (rodzaj in ('widok', 'globalny', 'obietnica')),
  komunikat text not null check (length(komunikat) <= 500),
  stos text check (length(stos) <= 4000),
  adres text check (length(adres) <= 300),
  host text check (length(host) <= 100),
  wersja text check (length(wersja) <= 80),
  przegladarka text check (length(przegladarka) <= 300)
);

create index if not exists bledy_utworzono on public.bledy (utworzono);

alter table public.bledy enable row level security;

drop policy if exists "kazdy moze zglosic blad" on public.bledy;
create policy "kazdy moze zglosic blad" on public.bledy
  for insert to anon, authenticated
  with check (true);

-- Tylko INSERT. Supabase domyślnie nadaje nowym tabelom wszystkie prawa — odbieramy je,
-- żeby o dostępie nie decydował wyłącznie RLS. (Kolumna identity nie wymaga osobnych
-- praw do sekwencji.)
revoke all on public.bledy from anon, authenticated;
grant insert (rodzaj, komunikat, stos, adres, host, wersja, przegladarka) on public.bledy to anon, authenticated;

-- Limit godzinowy i sprzątanie. SECURITY DEFINER, bo anonimowy zgłaszający nie ma
-- (i nie ma mieć) prawa czytać ani kasować wierszy tej tabeli.
create or replace function public.bledy_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.bledy where utworzono > now() - interval '1 hour') >= 300 then
    return null;
  end if;
  if random() < 0.02 then
    delete from public.bledy where utworzono < now() - interval '90 days';
  end if;
  return new;
end;
$$;

revoke all on function public.bledy_limit() from public, anon, authenticated;

drop trigger if exists bledy_limit on public.bledy;
create trigger bledy_limit
  before insert on public.bledy
  for each row execute function public.bledy_limit();
