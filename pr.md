Refs #1420 · tercer encargo del 08/12. Diego: «La tutora en Notificaciones: sí, que entre. Hazlo en el 360, en PR aparte».

## Qué pasaba

La tutora veía la campana y el servidor ya le dejaba `/api/notifications`. Pero `ProtectedRoute` solo la deja entrar en una lista cerrada de pantallas, y `/notificaciones` no estaba: «Ver todas» la mandaba a «Mi campus». Además, el menú no le enseñaba la entrada. A la **tutora redactora** y al **colaborador** les pasaba igual, con su propia lista: a los dos los mandaba al tablero.

## Lo nuevo

- **Entran los tres**: `/notificaciones` está en las rutas de la tutora, la redactora y el colaborador (`ProtectedRoute.jsx`).
- **Está en su menú**: la entrada «Sistema › Notificaciones» lleva `tambienRolesRecortados` (`Sidebar.jsx`). Es la única que se suma; el resto de su menú no cambia, y quien tiene otro rol además ve lo mismo que antes.
- **El globo de la campana baja en el acto** (encontrado en la QA, les pasaba a todos los roles). Antes, al abrir un aviso o pulsar «Marcar todas», el número seguía igual hasta la siguiente vuelta de la campana, un minuto después. Ahora `marcarGrupoLeido` y `marcarTodasLeidas` avisan a la campana (`AVISOS_LEIDOS`) y ella vuelve a contar. Si el servidor falla, no avisa.
- **«Activa las notificaciones» pone ejemplos de lo que le llega a cada uno** (encontrado en la QA). A la tutora le prometía avisos «cuando te asignan un prospecto o llega un pago», que no le pasa nunca. Ahora:
  - tutora y redactora: cursos y consultas;
  - colaborador: tareas;
  - los demás: lo de siempre.

![La tutora entra por el menú](https://raw.githubusercontent.com/Hcontreras26/CRM/capturas/1420-tutora/1-tutora-entra-por-el-menu.png)
![Abre un aviso: la deja en Consultas y el globo pasa de 2 a 1](https://raw.githubusercontent.com/Hcontreras26/CRM/capturas/1420-tutora/2-abre-un-aviso-y-el-globo-baja.png)
![«Activa las notificaciones» con sus ejemplos](https://raw.githubusercontent.com/Hcontreras26/CRM/capturas/1420-tutora/3-tutora-sus-ejemplos.png)
![El colaborador entra](https://raw.githubusercontent.com/Hcontreras26/CRM/capturas/1420-tutora/4-colaborador-entra.png)

## Pruebas

- `tutoraNotificaciones1420.test.jsx` (15): cubre a los tres roles.
  - La ruta les deja entrar, y lo que no es suyo sigue fuera.
  - El menú les enseña la entrada, y a la tutora no le suma nada más.
  - Gestora y admin siguen igual.
  - Cada uno ve sus ejemplos en «Activa las notificaciones».
  - Con staging fallan 6.
- `campanaSeEntera1420.test.js` (3): abrir un aviso y «Marcar todas» avisan a la campana; si el servidor falla, no avisa.

## QA · 10 rondas (Playwright, datos inventados, cuentas de tutora, redactora y colaborador)

| Ronda | Qué recorrí | Fallos y mejoras encontrados | Arreglo (commit) |
|---|---|---|---|
| 1 | Los tres roles entran por el menú (Sistema › Notificaciones) y por «Ver todas» de la campana; ven sus avisos y «Qué avisos quiero» | El encargo: la ruta los echaba a «Mi campus» o al tablero, y el menú no tenía la entrada | 0c7afc150 |
| 2 | Abrir un aviso y «Marcar todas como leídas» | El globo de la campana no bajaba hasta un minuto después (con cualquier rol) | ae8082aeb |
| 3 | «Qué avisos quiero»: apagar dos, guardar, recargar y volver a encender, con los tres roles | Sin fallos: PUT 200, se guarda y se recupera. Observación en el último apartado | — |
| 4 | Móvil 375 en oscuro (menú hamburguesa) y solo teclado | Sin fallos: nada se sale del ancho, el menú se cierra al entrar, Tab llega a los avisos e Intro abre el aviso | — |
| 5 | Tutora que además es gestora; direcciones vecinas como solo tutora | Sin fallos. Con otro rol ve el CRM entero, como antes. `/notificaciones-falsas`, `/notifications`, `/prospectos` y `/finanzas` siguen llevando a «Mi campus» | — |
| 6 | «Activar notificaciones» y «Probar» como tutora y colaborador | Activar y «Probar» funcionan, pero el texto le hablaba de prospectos y pagos | dd8153556 |
| 7 | Buscador (Ctrl K) | Sin fallos: «notifica» la encuentra e Intro la abre; «prospect» no saca nada | — |
| 8 | «Ver recorrido» desde Notificaciones | Sin fallos: 4 pasos para tutora y redactora, 3 para el colaborador, y se queda en la página | — |
| 9 | Los enlaces que pone el servidor en sus avisos: consultas, cursos pendientes y tareas | Sin fallos: los seis llevan a su sitio y ninguno rebota | — |
| 10 | Suite completa del frontal, pruebas de permisos del backend, `tsc` y `eslint` | La suite (4325/4328) pidió anotar la entrada nueva del menú en `cambios-aprobados.js` (`menuPorPerfil423`): la de la tutora, aprobada por ti el 08/12; la del colaborador y la redactora, con `aprobadoPor: null` hasta tu visto bueno. Los otros fallos ya fallaban en staging: `descargasBlob` y, en el backend, `avisosAlTutorPermisos` (migración 339). `tsc` limpio y `eslint` sin errores | 00dcad2a1 |

## Lo que no he tocado

- **«Qué avisos quiero» le ofrece a la tutora los 71 tipos**, también los de prospectos y pagos, que nunca le llegarán. El catálogo de tipos (`notifications/tipos.js`) no dice a qué rol va cada uno; recortarlo es cambiar el servidor y queda fuera de «que entre». Si lo quieres, va en otra PR.
- **Colaborador y redactora**: tú hablaste de la tutora. Les pasaba lo mismo y lo he arreglado igual, pero su entrada del menú queda en `cambios-aprobados.js` con `aprobadoPor: null`. Si prefieres que sea solo la tutora, lo quito.
- La gemela de ISEIE la hacéis vosotros, como dijiste.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
