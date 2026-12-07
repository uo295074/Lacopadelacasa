# La Copa de la Casa

Juego para **3–16 personas**. Entráis desde el navegador del móvil con un apodo, una skin y el código o enlace de la sala. El anfitrión juega y también da paso a las instrucciones, al inicio de cada prueba y a la siguiente ronda. Si recargas, el mismo navegador recupera tu sesión.

Son **30 rondas**, dos de cada minijuego, con instrucciones antes de jugar y podio al final de las rondas 5, 10, 15, 20, 25 y 30. El último es el podio final. El número de móvil es opcional, se guarda temporalmente en la pestaña y no se envía al servidor.

## Publicarlo con Supabase y Vercel

1. **Supabase.** Crea un proyecto. En **SQL Editor → New query**, pega el contenido de `supabase/setup.sql` y pulsa **Run**.
2. En Supabase, copia la **Project URL** desde el cuadro **Connect** del proyecto. En **Settings → API Keys**, copia una **Secret key** (`sb_secret_…`). La clave va en Vercel, solo en el servidor.
3. **GitHub.** Descomprime el ZIP y sube el contenido de la carpeta `copa-de-la-casa` a un repositorio. `package.json`, `vercel.json`, `api/` y `public/` tienen que quedar en la raíz.
4. **Vercel.** En **Add New → Project**, importa el repositorio. El proyecto es de tipo **Other**. La configuración de compilación y salida viene en `vercel.json`. En **Environment Variables**, crea las dos variables de la tabla.

   | Nombre | Valor |
   | --- | --- |
   | `SUPABASE_URL` | La Project URL, como `https://xxxxx.supabase.co` |
   | `SUPABASE_SECRET_KEY` | La clave secreta de Supabase |

5. Pulsa **Deploy**. Abre la URL que te da Vercel, pulsa **Crear sala** y copia el enlace de invitación. El resto puede usar ese enlace o escribir el código. Si añadiste las variables después del primer despliegue, vuelve a desplegar.

También se admite una clave antigua `service_role` en la variable `SUPABASE_SERVICE_ROLE_KEY`. En ambos casos las credenciales se configuran solo en Vercel o localmente en `.env.local`.

Documentación oficial de [Vercel Functions](https://vercel.com/docs/functions/runtimes/node-js) y [claves de Supabase](https://supabase.com/docs/guides/getting-started/api-keys).

## Jugar hoy en la misma red wifi

Con **Node.js 24** instalado, abre una terminal dentro de `copa-de-la-casa` y ejecuta el siguiente comando.

```bash
npm run dev
```

En el ordenador puedes abrir `http://localhost:3000`. Para jugar con los móviles, abre desde el ordenador **la URL con su IP local** (por ejemplo `http://192.168.1.23:3000`) y crea la sala allí. Así el enlace que compartas funciona desde los demás móviles conectados a esa wifi. En Windows, `ipconfig` muestra la dirección IPv4 de la conexión.

Sin un archivo `.env.local` con las dos variables, este modo mantiene las partidas en memoria y las pierde al cerrar la terminal. Con variables válidas usa Supabase. Si Windows pide acceso para Node.js en vuestra wifi, elige redes privadas cuando corresponda.

## Puntuación

- Los retos que ordenan marcas dan **10, 7 y 5** puntos a los tres primeros y **2** a otras marcas válidas. Las marcas empatadas cobran los puntos del mismo puesto.
- **¿Qué hay más?** da 8 por acierto. En **El topo**, cada detective que acierta recibe 8 y el topo recibe 10 si nadie lo vota, 7 si lo votan sin quedar primero, o 0 si queda primero o empatado como sospechoso principal.
- En **El botón codicioso** cobra 10 la única persona que pulsa, 3 cada persona si nadie pulsa y 0 cada persona si pulsan varias. En **El pacto**, compartir ambos da 7 a cada uno, robar a quien comparte da 10 frente a 0 y robar ambos da 0. Un jugador que elige ante una pareja ausente recibe 3.
- Rondas **1–20 ×1**, **21–25 ×1,5** y **26–30 ×2**. Se redondea al punto entero más cercano. Empates en el podio final. Primero cuentan los puntos en las cinco últimas rondas y después las rondas con una marca de 10 puntos de base. Si el empate continúa, el puesto se comparte.
- En Memoria, si nadie acierta al completo, se compara cuántas casillas acertó cada finalista. Si hay empate en la mejor marca, esos jugadores pasan a otra cuadrícula. Si siguen empatados tras 12 niveles, comparten el puesto.

## Cambiar las pruebas

- `server/content.js` contiene el orden, las dos variantes, las preguntas, los precios de referencia y los temas.
- Los precios son importes de referencia consultados en la tienda de origen. Se muestran con su enlace al terminar la ronda. El juego no pide precios en directo.
- El vocabulario de la bolsa está incluido y filtrado a las dos combinaciones actuales. Si cambias las fichas, actualiza también `server/words.js`.
- Las salas de Supabase dejan de aceptar peticiones a las 48 horas de crearse. Puedes borrar las filas caducadas cuando quieras desde el editor SQL con esta consulta.

```sql
delete from public.copa_rooms where expires_at <= now();
```

[Créditos y fuentes del contenido](CREDITOS.md).
