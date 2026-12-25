-- Ejecutar en Supabase > SQL Editor.
-- La lista pública solo expone nombre y aporte. Cada usuario anónimo solo puede insertar/editar su propia fila.

create table if not exists public.guests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 3 and 80),
  contribution text not null default '' check (char_length(contribution) <= 240),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Evita confirmaciones duplicadas por nombre (sin distinguir mayúsculas/minúsculas).
create unique index if not exists guests_full_name_unique
  on public.guests (lower(trim(full_name)));

create index if not exists guests_created_at_idx
  on public.guests (created_at);

alter table public.guests enable row level security;

drop policy if exists "Anyone can view guest names and contributions" on public.guests;
create policy "Anyone can view guest names and contributions"
  on public.guests for select
  to anon, authenticated
  using (true);

drop policy if exists "Anonymous users can add their own RSVP" on public.guests;
create policy "Anonymous users can add their own RSVP"
  on public.guests for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Users can update only their own RSVP" on public.guests;
create policy "Users can update only their own RSVP"
  on public.guests for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- No se crea ninguna política DELETE: los visitantes no pueden borrar filas.
-- El rol anon no recibe permisos de escritura directos.
revoke all on public.guests from anon;
grant select on public.guests to anon;
grant select, insert, update on public.guests to authenticated;

-- Realtime para actualizar la lista en vivo (de forma idempotente).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'guests'
  ) then
    alter publication supabase_realtime add table public.guests;
  end if;
end $$;
