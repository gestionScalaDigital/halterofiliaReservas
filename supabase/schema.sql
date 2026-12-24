-- =====================================================================
--  HALTEROFILIA ACONCAGUA — Esquema de base de datos (Supabase / Postgres)
--  Ejecutar completo en: Supabase > SQL Editor > New query > Run
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
--  Utilidades de fecha (zona horaria de Chile)
-- ---------------------------------------------------------------------
create or replace function public.today_cl() returns date
language sql stable as $$ select (now() at time zone 'America/Santiago')::date $$;

-- Día del mes hasta el cual se puede pagar sin quedar atrasado
create or replace function public.due_day() returns int
language sql immutable as $$ select 5 $$;

-- ---------------------------------------------------------------------
--  PLANES
-- ---------------------------------------------------------------------
create table if not exists public.plans (
  id                smallserial primary key,
  code              text unique not null,
  name              text not null,
  kind              text not null check (kind in ('clases','fundador')),
  days_per_week     int,             -- días de semana (lun-vie) por semana
  classes_per_month int,             -- clases de lun-vie por mes
  includes_saturday boolean not null default false,
  price             int not null check (price >= 0),
  active            boolean not null default true
);

insert into public.plans (code, name, kind, days_per_week, classes_per_month, includes_saturday, price) values
  ('2D',   'Membresía 2 Días/Semana', 'clases',   2,    8,    true,  25000),
  ('3D',   'Membresía 3 Días/Semana', 'clases',   3,    12,   true,  30000),
  ('FUND', 'Alumno Fundador',         'fundador', null, null, false, 25000)  -- ajustar precio en /admin/planes
on conflict (code) do nothing;

-- ---------------------------------------------------------------------
--  PERFILES (uno por usuario de auth)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id              uuid primary key references auth.users on delete cascade,
  email           text not null,
  full_name       text not null default '',
  phone           text,
  role            text check (role in ('admin','profesor','alumno_clases','alumno_fundador')),
  requested_role  text check (requested_role in ('alumno_clases','alumno_fundador','profesor')),
  status          text not null default 'pendiente' check (status in ('pendiente','activo','bloqueado')),
  plan_id         smallint references public.plans,
  shift           text check (shift in ('AM','PM')),
  booking_enabled boolean not null default true,
  notes           text,
  created_at      timestamptz not null default now()
);

-- Helpers de rol (security definer para evitar recursión en RLS)
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and status = 'activo')
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin','profesor') and status = 'activo')
$$;

-- Crear perfil automáticamente al registrarse
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into profiles (id, email, full_name, phone, requested_role, plan_id, shift)
  values (
    new.id,
    new.email,
    coalesce(m->>'full_name', ''),
    nullif(m->>'phone', ''),
    case when m->>'requested_role' in ('alumno_clases','alumno_fundador','profesor') then m->>'requested_role' end,
    (select id from plans where id::text = m->>'plan_id'),
    case when m->>'shift' in ('AM','PM') then m->>'shift' end
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Un usuario normal solo puede editar su nombre y teléfono
create or replace function public.profiles_guard() returns trigger
language plpgsql as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if new.role is distinct from old.role
     or new.status is distinct from old.status
     or new.plan_id is distinct from old.plan_id
     or new.shift is distinct from old.shift
     or new.booking_enabled is distinct from old.booking_enabled
     or new.email is distinct from old.email
     or new.notes is distinct from old.notes
     or new.requested_role is distinct from old.requested_role then
    raise exception 'No tienes permiso para modificar estos datos.';
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

-- ---------------------------------------------------------------------
--  CLASES (sesiones habilitadas por profesores)
-- ---------------------------------------------------------------------
create table if not exists public.class_sessions (
  id            uuid primary key default gen_random_uuid(),
  starts_at     timestamptz not null,
  duration_min  int not null default 90 check (duration_min between 15 and 300),
  shift         text not null check (shift in ('AM','PM')),
  title         text not null default 'Halterofilia',
  capacity      int not null default 10 check (capacity > 0),
  teacher_id    uuid references public.profiles on delete set null,   -- profesor asignado
  status        text not null default 'abierta' check (status in ('abierta','cancelada','dictada')),
  taught_by     uuid references public.profiles on delete set null,   -- profesor que REALIZÓ la clase (para pago)
  completed_at  timestamptz,
  created_by    uuid references public.profiles on delete set null default auth.uid(),
  created_at    timestamptz not null default now()
);
create index if not exists class_sessions_starts_idx on public.class_sessions (starts_at);

-- ---------------------------------------------------------------------
--  RESERVAS
-- ---------------------------------------------------------------------
create table if not exists public.bookings (
  id            uuid primary key default gen_random_uuid(),
  session_id    uuid not null references public.class_sessions on delete cascade,
  student_id    uuid not null references public.profiles on delete cascade,
  status        text not null default 'reservada' check (status in ('reservada','cancelada','asistio','ausente')),
  created_at    timestamptz not null default now(),
  cancelled_at  timestamptz,
  unique (session_id, student_id)
);
create index if not exists bookings_student_idx on public.bookings (student_id);

-- ---------------------------------------------------------------------
--  PAGOS (comprobantes) y COMPROMISOS DE PAGO
-- ---------------------------------------------------------------------
create table if not exists public.payments (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references public.profiles on delete cascade,
  period        date not null check (extract(day from period) = 1),  -- mes pagado (día 1)
  amount        int not null check (amount > 0),
  method        text not null default 'transferencia' check (method in ('transferencia','efectivo','otro')),
  receipt_path  text,
  status        text not null default 'pendiente' check (status in ('pendiente','aprobado','rechazado')),
  student_note  text,
  admin_note    text,
  reviewed_by   uuid references public.profiles on delete set null,
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists payments_student_idx on public.payments (student_id, period);

create table if not exists public.payment_commitments (
  id             uuid primary key default gen_random_uuid(),
  student_id     uuid not null references public.profiles on delete cascade,
  period         date not null check (extract(day from period) = 1),
  promised_date  date not null,
  message        text,
  status         text not null default 'pendiente' check (status in ('pendiente','aprobada','rechazada')),
  admin_note     text,
  reviewed_by    uuid references public.profiles on delete set null,
  reviewed_at    timestamptz,
  created_at     timestamptz not null default now()
);
create index if not exists commitments_student_idx on public.payment_commitments (student_id, period);

-- ---------------------------------------------------------------------
--  ESTADO DE PAGO DEL MES ACTUAL
--  al_dia | por_pagar (1 al 5) | en_revision | compromiso | atrasado
-- ---------------------------------------------------------------------
create or replace function public.payment_status(p_student uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  d   date := today_cl();
  per date := date_trunc('month', d)::date;
begin
  if p_student <> auth.uid() and not is_staff() and auth.uid() is not null then
    return null;
  end if;
  if exists (select 1 from payments where student_id = p_student and period = per and status = 'aprobado') then
    return 'al_dia';
  end if;
  if exists (select 1 from payment_commitments where student_id = p_student and period = per
             and status = 'aprobada' and promised_date >= d) then
    return 'compromiso';
  end if;
  if exists (select 1 from payments where student_id = p_student and period = per and status = 'pendiente') then
    return 'en_revision';
  end if;
  if extract(day from d) <= due_day() then
    return 'por_pagar';
  end if;
  return 'atrasado';
end $$;

-- ¿Puede reservar según su estado de pago?
create or replace function public.payment_allows_booking(st text) returns boolean
language sql stable as $$
  select st in ('al_dia','por_pagar','compromiso')
      or (st = 'en_revision' and extract(day from public.today_cl()) <= public.due_day())
$$;

-- Estado de todos los alumnos (solo staff)
create or replace function public.students_status()
returns table (id uuid, payment_status text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'No autorizado'; end if;
  return query select p.id, payment_status(p.id) from profiles p
    where p.role in ('alumno_clases','alumno_fundador');
end $$;

-- ---------------------------------------------------------------------
--  USO DEL PLAN (semana / mes) para el alumno conectado
-- ---------------------------------------------------------------------
create or replace function public.my_usage(p_ref date default null)
returns table (week_used int, month_used int, saturday_used int,
               days_per_week int, classes_per_month int)
language plpgsql stable security definer set search_path = public as $$
declare
  ref date := coalesce(p_ref, today_cl());
  pl  plans;
begin
  select pp.* into pl from profiles p join plans pp on pp.id = p.plan_id where p.id = auth.uid();
  return query
  with mine as (
    select (c.starts_at at time zone 'America/Santiago') as lt
    from bookings b join class_sessions c on c.id = b.session_id
    where b.student_id = auth.uid() and b.status <> 'cancelada' and c.status <> 'cancelada'
  )
  select
    (select count(*) from mine where extract(isodow from lt) < 6
       and date_trunc('week', lt)::date = date_trunc('week', ref::timestamp)::date)::int,
    (select count(*) from mine where extract(isodow from lt) < 6
       and date_trunc('month', lt)::date = date_trunc('month', ref::timestamp)::date)::int,
    (select count(*) from mine where extract(isodow from lt) = 6
       and date_trunc('week', lt)::date = date_trunc('week', ref::timestamp)::date)::int,
    pl.days_per_week, pl.classes_per_month;
end $$;

-- ---------------------------------------------------------------------
--  LISTADO DE CLASES con cupos (visible para cualquier usuario activo)
-- ---------------------------------------------------------------------
create or replace function public.list_sessions(p_from date, p_days int default 7)
returns table (id uuid, starts_at timestamptz, duration_min int, shift text, title text,
               capacity int, status text, teacher_name text, booked int,
               my_booking_id uuid, my_booking_status text)
language sql stable security definer set search_path = public as $$
  select c.id, c.starts_at, c.duration_min, c.shift, c.title, c.capacity, c.status,
         t.full_name,
         (select count(*) from bookings b where b.session_id = c.id and b.status <> 'cancelada')::int,
         mb.id, mb.status
  from class_sessions c
  left join profiles t on t.id = c.teacher_id
  left join bookings mb on mb.session_id = c.id and mb.student_id = auth.uid()
  where auth.uid() is not null
    and c.starts_at >= (p_from::timestamp at time zone 'America/Santiago')
    and c.starts_at <  ((p_from + least(p_days, 62))::timestamp at time zone 'America/Santiago')
  order by c.starts_at
$$;

-- ---------------------------------------------------------------------
--  RESERVAR / CANCELAR (todas las reglas del plan se validan aquí)
-- ---------------------------------------------------------------------
create or replace function public.book_class(p_session uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me     profiles;
  pl     plans;
  s      class_sessions;
  st     text;
  lt     timestamp;
  is_sat boolean;
  n      int;
  bid    uuid;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null or me.role is distinct from 'alumno_clases' then
    raise exception 'Solo los alumnos de clases pueden reservar.';
  end if;
  if me.status <> 'activo' then raise exception 'Tu cuenta no está activa.'; end if;
  if not me.booking_enabled then
    raise exception 'Tus reservas están bloqueadas. Contacta al profesor administrador.';
  end if;

  st := payment_status(me.id);
  if not payment_allows_booking(st) then
    if st = 'en_revision' then
      raise exception 'Tu comprobante está en revisión. Podrás reservar cuando el profesor administrador lo apruebe.';
    end if;
    raise exception 'Tienes la mensualidad atrasada. Sube tu comprobante o solicita un compromiso de pago.';
  end if;

  select * into pl from plans where id = me.plan_id;
  if pl.id is null or pl.kind <> 'clases' then
    raise exception 'No tienes un plan de clases asignado. Contacta al profesor administrador.';
  end if;

  select * into s from class_sessions where id = p_session for update;
  if s.id is null or s.status <> 'abierta' then raise exception 'La clase no está disponible.'; end if;
  if s.starts_at <= now() then raise exception 'La clase ya comenzó.'; end if;

  lt     := s.starts_at at time zone 'America/Santiago';
  is_sat := extract(isodow from lt) = 6;

  if exists (select 1 from bookings where session_id = p_session and student_id = me.id and status <> 'cancelada') then
    raise exception 'Ya reservaste esta clase.';
  end if;

  select count(*) into n from bookings where session_id = p_session and status <> 'cancelada';
  if n >= s.capacity then raise exception 'La clase está llena.'; end if;

  -- una clase por día
  select count(*) into n from bookings b join class_sessions c on c.id = b.session_id
   where b.student_id = me.id and b.status <> 'cancelada' and c.status <> 'cancelada'
     and (c.starts_at at time zone 'America/Santiago')::date = lt::date;
  if n >= 1 then raise exception 'Ya tienes una clase reservada ese día.'; end if;

  if is_sat then
    if not pl.includes_saturday then raise exception 'Tu plan no incluye sábados.'; end if;
    select count(*) into n from bookings b join class_sessions c on c.id = b.session_id
     where b.student_id = me.id and b.status <> 'cancelada' and c.status <> 'cancelada'
       and extract(isodow from c.starts_at at time zone 'America/Santiago') = 6
       and date_trunc('week', c.starts_at at time zone 'America/Santiago') = date_trunc('week', lt);
    if n >= 1 then raise exception 'Ya reservaste el sábado de esta semana.'; end if;
  else
    if extract(isodow from lt) = 7 then raise exception 'No hay clases de plan los domingos.'; end if;
    if me.shift is not null and s.shift <> me.shift then
      raise exception 'Tu plan es en horario %. Esta clase es %.', me.shift, s.shift;
    end if;
    select count(*) into n from bookings b join class_sessions c on c.id = b.session_id
     where b.student_id = me.id and b.status <> 'cancelada' and c.status <> 'cancelada'
       and extract(isodow from c.starts_at at time zone 'America/Santiago') < 6
       and date_trunc('week', c.starts_at at time zone 'America/Santiago') = date_trunc('week', lt);
    if n >= pl.days_per_week then
      raise exception 'Ya usaste tus % días de esta semana.', pl.days_per_week;
    end if;
    select count(*) into n from bookings b join class_sessions c on c.id = b.session_id
     where b.student_id = me.id and b.status <> 'cancelada' and c.status <> 'cancelada'
       and extract(isodow from c.starts_at at time zone 'America/Santiago') < 6
       and date_trunc('month', c.starts_at at time zone 'America/Santiago') = date_trunc('month', lt);
    if n >= pl.classes_per_month then
      raise exception 'Ya usaste tus % clases del mes.', pl.classes_per_month;
    end if;
  end if;

  insert into bookings (session_id, student_id) values (p_session, me.id)
  on conflict (session_id, student_id)
    do update set status = 'reservada', cancelled_at = null, created_at = now()
  returning id into bid;
  return bid;
end $$;

-- Cancelar hasta 2 horas antes
create or replace function public.cancel_booking(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b bookings; s class_sessions;
begin
  select * into b from bookings where id = p_booking and student_id = auth.uid();
  if b.id is null or b.status <> 'reservada' then raise exception 'Reserva no encontrada.'; end if;
  select * into s from class_sessions where id = b.session_id;
  if s.starts_at - interval '2 hours' < now() then
    raise exception 'Solo puedes cancelar hasta 2 horas antes de la clase.';
  end if;
  update bookings set status = 'cancelada', cancelled_at = now() where id = p_booking;
end $$;

-- ---------------------------------------------------------------------
--  HABILITAR CLASES EN LOTE (semana o mes) — profesores y administrador
--  p_weekdays: 1=lunes ... 6=sábado, 7=domingo
-- ---------------------------------------------------------------------
create or replace function public.generate_sessions(
  p_from date, p_to date, p_weekdays int[], p_time time, p_duration int,
  p_shift text, p_capacity int, p_teacher uuid, p_title text default 'Halterofilia'
) returns int
language plpgsql security definer set search_path = public as $$
declare d date; ts timestamptz; n int := 0;
begin
  if not is_staff() then raise exception 'No autorizado.'; end if;
  if p_to < p_from then raise exception 'La fecha final debe ser posterior a la inicial.'; end if;
  if p_to - p_from > 62 then raise exception 'Máximo 2 meses por vez.'; end if;
  for d in select generate_series(p_from, p_to, interval '1 day')::date loop
    if extract(isodow from d)::int = any (p_weekdays) then
      ts := (d + p_time) at time zone 'America/Santiago';
      if not exists (select 1 from class_sessions where starts_at = ts and shift = p_shift and status <> 'cancelada') then
        insert into class_sessions (starts_at, duration_min, shift, capacity, teacher_id, title, created_by)
        values (ts, p_duration, p_shift, p_capacity, p_teacher, coalesce(nullif(p_title, ''), 'Halterofilia'), auth.uid());
        n := n + 1;
      end if;
    end if;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------------
--  REPORTE DE CLASES DICTADAS (para pagar a profesores) — solo admin
-- ---------------------------------------------------------------------
create or replace function public.teacher_report(p_month date)
returns table (session_id uuid, starts_at timestamptz, shift text, teacher_id uuid,
               teacher_name text, attended int, booked int)
language plpgsql stable security definer set search_path = public as $$
declare m0 date := date_trunc('month', p_month)::date;
begin
  if not is_admin() then raise exception 'No autorizado'; end if;
  return query
  select c.id, c.starts_at, c.shift, c.taught_by, coalesce(t.full_name, '(sin profesor)'),
         (select count(*) from bookings b where b.session_id = c.id and b.status = 'asistio')::int,
         (select count(*) from bookings b where b.session_id = c.id and b.status <> 'cancelada')::int
  from class_sessions c left join profiles t on t.id = c.taught_by
  where c.status = 'dictada'
    and c.starts_at >= (m0::timestamp at time zone 'America/Santiago')
    and c.starts_at <  ((m0 + interval '1 month')::timestamp at time zone 'America/Santiago')
  order by t.full_name, c.starts_at;
end $$;

-- ---------------------------------------------------------------------
--  SEGURIDAD: Row Level Security
-- ---------------------------------------------------------------------
alter table public.plans               enable row level security;
alter table public.profiles            enable row level security;
alter table public.class_sessions      enable row level security;
alter table public.bookings            enable row level security;
alter table public.payments            enable row level security;
alter table public.payment_commitments enable row level security;

-- plans
drop policy if exists plans_read on public.plans;
create policy plans_read on public.plans for select to anon, authenticated using (true);
drop policy if exists plans_admin on public.plans;
create policy plans_admin on public.plans for all to authenticated using (is_admin()) with check (is_admin());

-- profiles
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (id = auth.uid() or is_staff());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or is_admin()) with check (id = auth.uid() or is_admin());
drop policy if exists profiles_delete on public.profiles;
create policy profiles_delete on public.profiles for delete to authenticated using (is_admin());

-- class_sessions
drop policy if exists sessions_read on public.class_sessions;
create policy sessions_read on public.class_sessions for select to authenticated using (true);
drop policy if exists sessions_insert on public.class_sessions;
create policy sessions_insert on public.class_sessions for insert to authenticated with check (is_staff());
drop policy if exists sessions_update on public.class_sessions;
create policy sessions_update on public.class_sessions for update to authenticated using (is_staff()) with check (is_staff());
drop policy if exists sessions_delete on public.class_sessions;
create policy sessions_delete on public.class_sessions for delete to authenticated using (is_admin());

-- bookings (los alumnos reservan vía book_class / cancel_booking)
drop policy if exists bookings_read on public.bookings;
create policy bookings_read on public.bookings for select to authenticated using (student_id = auth.uid() or is_staff());
drop policy if exists bookings_staff_update on public.bookings;
create policy bookings_staff_update on public.bookings for update to authenticated using (is_staff()) with check (is_staff());
drop policy if exists bookings_admin_insert on public.bookings;
create policy bookings_admin_insert on public.bookings for insert to authenticated with check (is_admin());
drop policy if exists bookings_admin_delete on public.bookings;
create policy bookings_admin_delete on public.bookings for delete to authenticated using (is_admin());

-- payments
drop policy if exists payments_read on public.payments;
create policy payments_read on public.payments for select to authenticated using (student_id = auth.uid() or is_admin());
drop policy if exists payments_insert on public.payments;
create policy payments_insert on public.payments for insert to authenticated
  with check ((student_id = auth.uid() and status = 'pendiente' and reviewed_by is null) or is_admin());
drop policy if exists payments_admin_update on public.payments;
create policy payments_admin_update on public.payments for update to authenticated using (is_admin()) with check (is_admin());
drop policy if exists payments_admin_delete on public.payments;
create policy payments_admin_delete on public.payments for delete to authenticated using (is_admin());

-- payment_commitments
drop policy if exists commitments_read on public.payment_commitments;
create policy commitments_read on public.payment_commitments for select to authenticated using (student_id = auth.uid() or is_admin());
drop policy if exists commitments_insert on public.payment_commitments;
create policy commitments_insert on public.payment_commitments for insert to authenticated
  with check ((student_id = auth.uid() and status = 'pendiente' and reviewed_by is null) or is_admin());
drop policy if exists commitments_admin_update on public.payment_commitments;
create policy commitments_admin_update on public.payment_commitments for update to authenticated using (is_admin()) with check (is_admin());

-- ---------------------------------------------------------------------
--  CONFIGURACIÓN
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
--  PERMISOS BASE (los proyectos nuevos de Supabase no los dan por defecto).
--  RLS sigue decidiendo qué filas ve y cambia cada usuario.
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.plans to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
-- service_role: usado por el servidor para crear usuarios y resetear claves (salta RLS)
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------
--  STORAGE: comprobantes de transferencia (privado)
--  Ruta: <id_alumno>/<archivo>
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprobantes', 'comprobantes', false, 10485760,
        array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf'])
on conflict (id) do nothing;

drop policy if exists comprobantes_insert on storage.objects;
create policy comprobantes_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'comprobantes' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists comprobantes_read on storage.objects;
create policy comprobantes_read on storage.objects for select to authenticated
  using (bucket_id = 'comprobantes' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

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

-- =====================================================================
--  PRIMER ADMINISTRADOR: después de registrarte en la app, ejecuta:
--    update public.profiles set role = 'admin', status = 'activo'
--    where email = 'tu-correo@ejemplo.com';
-- =====================================================================
