-- Búsqueda por tema para la IA — Púlpito Digital
-- Ejecutar en Supabase → SQL Editor (después de biblioteca.sql). Se puede correr más de una vez.
--
-- Devuelve los mejores fragmentos con un tope por libro (para que un solo libro no ocupe
-- todos los lugares) y extractos más largos que buscar_en_biblioteca. Respeta RLS.

create or replace function public.buscar_en_biblioteca_ia(
  q text, por_fuente int default 2, total int default 8, palabras int default 60)
returns table (id bigint, fuente_id uuid, titulo text, autor text, pagina int,
               seccion text, extracto text, rango real)
language sql stable security invoker as $$
  with tq as (select websearch_to_tsquery('spanish', q) as t),
  m as (
    select f.id, f.fuente_id, f.pagina, f.seccion, f.texto,
           ts_rank(to_tsvector('spanish', f.texto), tq.t) as rango
    from public.biblioteca_fragmentos f, tq
    where to_tsvector('spanish', f.texto) @@ tq.t
  ),
  r as (
    select m.*, row_number() over (partition by m.fuente_id order by m.rango desc) as rn
    from m
  ),
  sel as (
    select r.id, r.fuente_id, s.titulo, s.autor, r.pagina, r.seccion, r.texto, r.rango
    from r join public.biblioteca_fuentes s on s.id = r.fuente_id
    where r.rn <= por_fuente
    order by r.rango desc
    limit total
  )
  select sel.id, sel.fuente_id, sel.titulo, sel.autor, sel.pagina, sel.seccion,
         ts_headline('spanish', sel.texto, (select t from tq),
           format('MaxFragments=3, MinWords=20, MaxWords=%s, StartSel=«, StopSel=»', palabras)),
         sel.rango
  from sel
  order by sel.rango desc;
$$;
