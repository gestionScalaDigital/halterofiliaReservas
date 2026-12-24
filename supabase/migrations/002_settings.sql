-- Configuración editable por el administrador (ej. datos de transferencia)
create table if not exists public.settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.settings enable row level security;

drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select to authenticated using (true);
drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings for all to authenticated using (is_admin()) with check (is_admin());

grant select, insert, update, delete on public.settings to authenticated;
grant all on public.settings to service_role;
notify pgrst, 'reload schema';
