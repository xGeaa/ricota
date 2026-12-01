# Despliegue

## Supabase en producción

1. Crea un proyecto **separado** del de desarrollo (región cercana: `eu-west`/`eu-central`).
2. Aplica migraciones: `npx supabase link --project-ref <prod-ref> && npx supabase db push`. **No** ejecutes `seed.sql`.
3. Auth:
   - _Site URL_ `ricota://`; _Redirect URLs_ `ricota://reset-password` (y el dominio web si publicas la versión web, p. ej. `https://ricota.example.com/reset-password`).
   - Activa _Confirm email_ y configura un SMTP propio (el SMTP de Supabase tiene límites muy bajos).
   - Revisa _Rate limits_ y activa la protección contra contraseñas filtradas.
4. Base de datos: activa backups (PITR en planes de pago) y revisa _Advisors → Security_ (no debería marcar nada: RLS está activa en todas las tablas).
5. Traducción automática (opcional): `npx supabase secrets set DEEPL_API_KEY=<clave>:fx` y `npx supabase functions deploy translate --use-api` (detalles en el README).
6. Cada cambio de esquema: nueva migración con `npx supabase migration new <nombre>`, `pnpm test:db` en local/CI y `db push`.

## Builds y distribución de pruebas (EAS)

```bash
npm i -g eas-cli          # o npx eas-cli@latest
eas login
eas init                  # vincula el projectId en app.json
eas secret:create --name EXPO_PUBLIC_SUPABASE_URL --value https://<prod>.supabase.co
eas secret:create --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value sb_publishable_...
```

Perfiles en `eas.json`:

| Perfil        | Uso                                                                       |
| ------------- | ------------------------------------------------------------------------- |
| `development` | Development build (si algún día añades módulos nativos fuera de Expo Go). |
| `preview`     | APK interno para Android e instalación ad hoc/TestFlight interno en iOS.  |
| `production`  | Builds de tienda con número de build autoincremental.                     |

- **Android**: `eas build -p android --profile preview` → enlace de descarga del APK para el grupo.
- **iOS (TestFlight interno)**: `eas build -p ios --profile production && eas submit -p ios` (requiere cuenta de Apple Developer); añade a tus amigos como testers internos.
- **Actualizaciones OTA** (cambios solo de JS/assets): `eas update --channel preview --message "…"`. Los builds del canal reciben la actualización al abrir la app.

## Web (opcional)

```bash
pnpm exec expo export --platform web   # genera dist/
```

Sube `dist/` a cualquier hosting estático con _fallback_ SPA a `index.html` (Netlify, Vercel, Cloudflare Pages) y añade su URL a las Redirect URLs de Supabase.

## Antes de la primera sesión con amigos

- [ ] Migraciones aplicadas en prod y `pnpm test:db` en verde.
- [ ] Variables de prod en EAS; build preview instalada en todos los móviles.
- [ ] Probar registro, recuperación de contraseña, dar PX desde el máster y completar el nivel desde el jugador con dos dispositivos.
