LO QUE SALGA EL SABADOOOO — GUÍA DE INSTALACIÓN

IMPORTANTE
El proyecto incluye la web y el SQL de seguridad. No incluye una base de datos ya creada ni un enlace publicado: para eso tenés que conectar tus cuentas de Supabase y Vercel. No pegues claves privadas en el chat ni en archivos públicos.

1) CREAR LA BASE DE DATOS (SUPABASE)
- Entrá en https://supabase.com/ y creá un proyecto.
- Elegí la región más cercana disponible y guardá la contraseña de base de datos en un lugar seguro. La web NO necesita esa contraseña.
- Abrí SQL Editor > New query.
- Copiá y ejecutá todo el contenido de supabase/schema.sql.
- En Authentication > Sign In / Providers, activá Anonymous Sign-Ins (inicio de sesión anónimo).
- En Project Settings > API, copiá Project URL y la clave anon/public (NO la service_role).

2) CONFIGURAR LA WEB
- En la carpeta del proyecto, duplicá .env.example y llamá al archivo .env.local.
- Completá:
  VITE_SUPABASE_URL=la URL del proyecto
  VITE_SUPABASE_ANON_KEY=la clave anon/public
- No uses la clave service_role en la web.
- Para probar en una computadora:
  npm install
  npm run dev
- Para comprobar la versión final:
  npm run build

3) PUBLICAR EN INTERNET
- Subí la carpeta del proyecto a un repositorio privado o público en GitHub.
- Entrá en https://vercel.com/ e importá ese repositorio.
- Vercel detecta Vite automáticamente. En Settings > Environment Variables agregá:
  VITE_SUPABASE_URL
  VITE_SUPABASE_ANON_KEY
- Hacé Deploy. Vercel te dará un enlace público.
- Cada vez que cambies el código, volvé a desplegar.

4) UBICACIÓN PRIVADA
La web solo muestra “Moreno, Buenos Aires”. No pongas la dirección de tu casa en el código, en la base de datos ni en una variable pública. Compartí la dirección exacta manualmente por mensaje privado con las personas invitadas/confirmadas.

5) FOTOS
Agregá fotos propias en public/fotos/ y después reemplazá los bloques de ejemplo de la galería en src/main.jsx por etiquetas <img> que apunten a /fotos/nombre-de-foto.jpg. No hay fotos ficticias cargadas.

6) MÚSICA
Creá public/music/ y colocá ahí un archivo propio o autorizado llamado tu-audio.mp3. El reproductor solo aparece activo cuando el archivo existe y nunca reproduce automáticamente.

7) CÓMO FUNCIONA LA SEGURIDAD
- La lista pública solo consulta id, nombre, aporte y fecha de creación.
- Cada navegador obtiene una sesión anónima de Supabase.
- Las reglas RLS permiten que esa sesión cree y edite únicamente la fila cuyo owner_id coincide con su usuario.
- No hay política de borrado para visitantes.
- Un nombre repetido (ignorando mayúsculas/minúsculas) se rechaza.
- La edición de la respuesta propia funciona desde el mismo navegador/dispositivo. Si se borra el almacenamiento del navegador o se cambia de dispositivo, esa sesión anónima no se puede recuperar; en ese caso el organizador tendrá que ayudarte.

8) FECHA
La cuenta regresiva apunta a 26/12/2026 a las 13:00 en Argentina (UTC-3).

NOTAS
- Las credenciales de Supabase no están incluidas: las tenés que crear vos.
- La clave anon/public está diseñada para estar en el frontend; la protección real la hacen las políticas RLS.
- Revisá las políticas antes de compartir el enlace. No habilites permisos de DELETE para anon/authenticated.
- El proyecto no recopila contraseñas, teléfonos, correos ni direcciones.
