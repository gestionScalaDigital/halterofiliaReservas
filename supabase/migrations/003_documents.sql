-- =====================================================================
--  DOCUMENTOS (reglamentos / normas) que los alumnos deben leer y aceptar
-- =====================================================================
create table if not exists public.documents (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  file_path   text not null,          -- ruta en el bucket "documentos"
  active      boolean not null default true,
  created_by  uuid references public.profiles on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);

create table if not exists public.document_acceptances (
  document_id uuid not null references public.documents on delete cascade,
  user_id     uuid not null references public.profiles on delete cascade,
  accepted_at timestamptz not null default now(),
  primary key (document_id, user_id)
);

alter table public.documents            enable row level security;
alter table public.document_acceptances enable row level security;

drop policy if exists documents_read on public.documents;
create policy documents_read on public.documents for select to authenticated using (active or is_admin());
drop policy if exists documents_admin on public.documents;
create policy documents_admin on public.documents for all to authenticated using (is_admin()) with check (is_admin());

drop policy if exists acceptances_read on public.document_acceptances;
create policy acceptances_read on public.document_acceptances for select to authenticated
  using (user_id = auth.uid() or is_admin());
drop policy if exists acceptances_insert on public.document_acceptances;
create policy acceptances_insert on public.document_acceptances for insert to authenticated
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.documents, public.document_acceptances to authenticated;
grant all on public.documents, public.document_acceptances to service_role;

-- Archivos (privado): todos los usuarios conectados leen, solo el admin sube o borra
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists documentos_read on storage.objects;
create policy documentos_read on storage.objects for select to authenticated using (bucket_id = 'documentos');
drop policy if exists documentos_insert on storage.objects;
create policy documentos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and public.is_admin());
drop policy if exists documentos_delete on storage.objects;
create policy documentos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'documentos' and public.is_admin());

notify pgrst, 'reload schema';
