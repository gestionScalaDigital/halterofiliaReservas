# Halterofilia Aconcagua — App de gestión

App web instalable en el celular (PWA): reservas de clases, pagos con comprobante, compromisos de pago,
asistencia y reporte de clases por profesor.

**Tecnología:** Next.js 15 + Supabase (base de datos, usuarios y archivos) + Vercel (hosting).
Todo funciona en los planes gratuitos para empezar.

---

## Perfiles

| Perfil | Qué puede hacer |
|---|---|
| **Alumno de clases** | Ver su estado de pago, subir comprobante, pedir compromiso de pago, reservar y cancelar clases según su plan |
| **Alumno fundador** | Ver su estado de pago y subir comprobantes (no reserva: va cuando quiere) |
| **Profesor** | Habilitar clases (semana o mes), tomar asistencia y cerrar clases como “dictadas” |
| **Profesor administrador** | Todo lo anterior, más: aprobar registros, crear/editar usuarios, resetear claves, aprobar pagos y compromisos, bloquear/habilitar reservas, reportes para pagar a profesores, editar planes y precios |

## Reglas que aplica la app

- **Plan 2 días:** máx. 2 clases lun–vie por semana y 8 al mes, + 1 sábado por semana. **Plan 3 días:** 3/semana, 12/mes, + sábado.
- El alumno puede reservar clases AM y PM (por defecto). Si el administrador le asigna "Solo AM" o "Solo PM", solo reserva en ese horario; el sábado es libre. Una clase por día.
- Cancelación hasta 2 horas antes.
- **Día 5 de cada mes:** si no hay pago aprobado, el alumno queda **Atrasado**, ve una alerta y no puede reservar.
  Puede subir su comprobante o pedir un **compromiso de pago** (fecha). Si el admin lo aprueba, reserva hasta esa fecha.
- Al subir un comprobante, el admin recibe un aviso (en el panel y opcionalmente por correo). Al aprobarlo, el alumno puede reservar.
- El admin puede bloquear reservas de cualquier alumno manualmente.
- Las reglas se validan en la base de datos (`supabase/schema.sql`), no solo en la pantalla.

---

## Despliegue paso a paso (≈ 30 minutos)

### 1. Supabase (base de datos y usuarios)
1. Crea una cuenta en https://supabase.com → **New project** (región: São Paulo).
2. Ve a **SQL Editor → New query**, pega todo el contenido de `supabase/schema.sql` y presiona **Run**.
3. En **Authentication → URL Configuration**:
   - *Site URL:* la URL de tu app (ej. `https://halterofilia-aconcagua.vercel.app`)
   - *Redirect URLs:* agrega `https://TU-URL/auth/callback` y `http://localhost:3000/auth/callback`
4. (Opcional) **Authentication → Emails**: traduce los textos de los correos al español.
5. En **Project Settings → API** copia: `Project URL`, `anon public key` y `service_role key`.

### 2. Vercel (publicar la app)
1. Sube esta carpeta a un repositorio de GitHub.
2. En https://vercel.com → **Add New → Project** → importa el repositorio.
3. En **Environment Variables** agrega las de `.env.example`:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`.
4. **Deploy.**

### 3. Primer administrador
1. Abre la app, ve a **Crear cuenta** y regístrate. Confirma tu correo.
2. En Supabase → SQL Editor ejecuta (con tu correo):
   ```sql
   update public.profiles set role = 'admin', status = 'activo' where email = 'tu-correo@ejemplo.com';
   ```
3. Entra de nuevo: ya eres profesor administrador. Desde **Usuarios** creas o apruebas al resto.

**¿Sigue apareciendo “Cuenta en revisión”?** Ejecuta esto en el SQL Editor (cambia el correo).
Crea el perfil si falta (pasa cuando te registraste antes de ejecutar `schema.sql`) y te deja como administrador:
```sql
insert into public.profiles (id, email, full_name)
select id, email, coalesce(raw_user_meta_data->>'full_name', '') from auth.users
on conflict (id) do nothing;

update public.profiles set role = 'admin', status = 'activo'
where lower(email) = lower('tu-correo@ejemplo.com');

select email, role, status from public.profiles;
```

**Correos de Supabase:** el servicio de correo incluido en Supabase solo envía a los miembros de tu equipo de Supabase y unos pocos por hora.
Como el administrador ya aprueba cada cuenta, lo recomendado es desactivar la confirmación:
*Authentication → Sign In / Providers → Email → desactivar “Confirm email”*.
Para que funcione “¿Olvidaste tu clave?”, configura un SMTP propio en *Authentication → Emails → SMTP Settings*
(Gmail con contraseña de aplicación, o Resend). Mientras tanto, el admin puede asignar claves desde Usuarios.

### 4. Ajustes del centro
- `lib/config.ts`: datos de transferencia, WhatsApp del centro.
- **Planes** (en la app): precios, incluido el valor del alumno fundador.

### 5. Avisos por correo (opcional)
Crea una cuenta en https://resend.com, verifica tu dominio y agrega en Vercel:
`RESEND_API_KEY`, `NOTIFY_FROM`, `ADMIN_NOTIFY_EMAIL`. Se avisa al admin de registros nuevos, comprobantes y compromisos.

---

## Instalar como app en el celular
- **Android (Chrome):** abrir la URL → menú ⋮ → *Instalar aplicación*.
- **iPhone (Safari):** abrir la URL → Compartir → *Agregar a pantalla de inicio*.

Si más adelante quieren publicarla en Play Store / App Store, se puede empaquetar esta misma web con Capacitor sin rehacerla.

## Desarrollo local
```bash
npm install
cp .env.example .env.local   # completar con los datos de Supabase
npm run dev                  # http://localhost:3000
```

## Estructura
```
supabase/schema.sql        Tablas, reglas de reserva/pago y seguridad (RLS)
app/(app)/alumno/          Inicio, reservar y pagos del alumno
app/(app)/profesor/        Mis clases y asistencia
app/(app)/clases/          Habilitar clases en lote
app/(app)/admin/           Panel, pagos, usuarios, reportes y planes
app/actions/               Acciones del servidor (alumno, profesor, admin, auth)
```
