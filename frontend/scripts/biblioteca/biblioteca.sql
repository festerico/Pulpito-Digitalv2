-- Biblioteca personal de fuentes (PDF) — Púlpito Digital
-- Ejecutar una vez en Supabase → SQL Editor.

create table if not exists public.biblioteca_fuentes (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null references auth.users(id) on delete cascade,
  titulo     text not null,
  autor      text,
  archivo    text not null,
  hash       text not null,
  paginas    int,
  creado_en  timestamptz not null default now(),
  unique (owner, hash)
);

create table if not exists public.biblioteca_fragmentos (
  id         bigint generated always as identity primary key,
  fuente_id  uuid not null references public.biblioteca_fuentes(id) on delete cascade,
  owner      uuid not null references auth.users(id) on delete cascade,
  pagina     int not null,
  parte      smallint not null default 1,
  seccion    text,                           -- capítulo/sección según los marcadores del PDF
  texto      text not null,
  refs       text[] not null default '{}'   -- '43.1.4' (libro.cap.vers) y '43.1' (libro.cap)
);

alter table public.biblioteca_fragmentos add column if not exists seccion text;  -- por si ya existía la tabla

-- Índice de texto completo como expresión (no se guarda una columna tsvector: ahorra espacio)
create index if not exists bf_texto_fts on public.biblioteca_fragmentos using gin (to_tsvector('spanish', texto));
create index if not exists bf_refs      on public.biblioteca_fragmentos using gin (refs);
create index if not exists bf_fuente    on public.biblioteca_fragmentos (fuente_id);

alter table public.biblioteca_fuentes    enable row level security;
alter table public.biblioteca_fragmentos enable row level security;

drop policy if exists "fuentes propias" on public.biblioteca_fuentes;
create policy "fuentes propias" on public.biblioteca_fuentes
  for all using (owner = auth.uid()) with check (owner = auth.uid());

drop policy if exists "fragmentos propios" on public.biblioteca_fragmentos;
create policy "fragmentos propios" on public.biblioteca_fragmentos
  for all using (owner = auth.uid()) with check (owner = auth.uid());

-- Búsqueda por palabras (usa el índice). Respeta RLS: cada usuario ve solo lo suyo.
drop function if exists public.buscar_en_biblioteca(text, int);
create or replace function public.buscar_en_biblioteca(q text, limite int default 12)
returns table (id bigint, fuente_id uuid, titulo text, autor text, pagina int, seccion text, extracto text, refs text[], rango real)
language sql stable security invoker as $$
  select f.id, f.fuente_id, s.titulo, s.autor, f.pagina, f.seccion,
         ts_headline('spanish', f.texto, websearch_to_tsquery('spanish', q),
                     'MaxFragments=2, MinWords=12, MaxWords=35, StartSel=«, StopSel=»'),
         f.refs,
         ts_rank(to_tsvector('spanish', f.texto), websearch_to_tsquery('spanish', q))
  from public.biblioteca_fragmentos f
  join public.biblioteca_fuentes s on s.id = f.fuente_id
  where to_tsvector('spanish', f.texto) @@ websearch_to_tsquery('spanish', q)
  order by 9 desc
  limit limite;
$$;
