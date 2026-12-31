/**
 * Las novedades de cada versión, en UN solo sitio (Diego, 28/09).
 *
 * De aquí salen el apartado «Novedades», el aviso de la campana, el correo
 * al equipo y su PDF. Una versión nueva se añade ARRIBA: la primera es la
 * actual, y es la que se manda sola al arrancar en producción.
 *
 * `roles`: quién la ve con botón «Ir a…» (si no le toca, se lee igual).
 * `ruta`: la pantalla; null si no tiene una propia.
 */
/** Cómo se llama este CRM y su color: portada del PDF y cabecera del correo. */
export const CRM = { nombre: 'MultiCRM', color: '#1f3a5f' };

const LISTA = [
  {
    "version": "4.0.1",
    "fecha": "2026-12-31",
    "titulo": "Versión 4.0.1",
    "intro": "El menú enseña todos tus apartados y te deja poner arriba los que más usas.",
    "grupos": [
      {
        "titulo": "El menú",
        "items": [
          {
            "titulo": "Todos tus apartados, a la vista",
            "texto": "La flecha de cada entrada del menú enseña las pantallas que guarda, sin tener que entrar. Links de pago vuelve a estar en Comercial.",
            "roles": [
              "superadmin",
              "admin",
              "gestor",
              "soporte"
            ],
            "ruta": "/",
            "boton": "Ver el menú"
          },
          {
            "titulo": "Lo que más usas, arriba del todo",
            "texto": "Pasa por encima de cualquier pantalla del menú y pulsa la chincheta. Sale la primera, en todos tus ordenadores y en el móvil. No se quita de su sitio.",
            "roles": [
              "superadmin",
              "admin",
              "gestor",
              "soporte"
            ],
            "ruta": "/",
            "boton": "Ver el menú"
          }
        ]
      },
      {
        "titulo": "Tutores redactores",
        "items": [
          {
            "titulo": "Todo tu menú, abierto",
            "texto": "Tareas, Mi campus, Consultas, Subir al campus y Mi factura salen a la vista desde que entras, y Formaciones si la tienes. Con la chincheta pones arriba lo que más usas.",
            "roles": [
              "superadmin",
              "tutor_redactor"
            ],
            "ruta": "/mis-cursos/campus",
            "boton": "Ir a Mi campus"
          }
        ]
      }
    ],
    "arreglos": []
  },
  {
    "version": "4.0.0",
    "fecha": "2026-12-30",
    "titulo": "Versión 4.0.0",
    "lema": "la del rediseño",
    "intro": "El CRM estrena diseño, en claro y en oscuro: menú más corto, «Hoy» con lo que te toca y pantallas que se leen mejor también en el móvil.",
    "grupos": [
      {
        "titulo": "Diseño nuevo",
        "items": [
          {
            "titulo": "Todo el CRM estrena diseño",
            "texto": "Las pantallas son más limpias: menos recuadros y colores, los filtros en una fila y las cifras importantes arriba. Tus datos son los mismos.",
            "roles": [
              "superadmin",
              "admin",
              "gestor",
              "soporte"
            ],
            "ruta": "/",
            "boton": "Ir a Hoy",
            "recorrido": "hoy-dashboard"
          },
          {
            "titulo": "Modo claro y modo oscuro",
            "texto": "Elige el que prefieras en el menú de tu nombre. Las gráficas cambian con él y se leen bien en los dos.",
            "roles": [
              "superadmin",
              "admin",
              "gestor",
              "soporte"
            ],
            "ruta": "/",
            "boton": "Ir a Hoy"
          },
          {
            "titulo": "El menú, más corto",
            "texto": "Hay menos entradas y con nombres más sencillos. Lo que antes colgaba de cada una ahora son pestañas dentro de su pantalla. Ves lo mismo que antes: solo cambia el sitio.",
            "roles": [
              "superadmin",
              "admin",
              "gestor",
              "soporte"
            ],
            "ruta": "/",
            "boton": "Ver el menú",
            "pasos": [
              "Hoy: tu día, WhatsApp y Tareas.",
              "Comercial: Prospectos, Ventas y Clientes.",
              "Dinero: Cobros (cuotas e impagos) y Facturación.",
              "Más: Productos e Informes.",
              "Avisos y ayuda: Notificaciones, Mensajes, Novedades, Manual y Soporte."
            ],
            "recorrido": "menu-bloques"
          },
          {
            "titulo": "Todos tus apartados, a la vista",
            "texto": "La flecha de cada entrada del menú enseña las pantallas que guarda, sin tener que entrar. Links de pago vuelve a estar en Comercial.",
            "roles": [
              "superadmin",
              "admin",
              "gestor",
              "soporte"
            ],
            "ruta": "/",
            "boton": "Ver el menú"
          },
          {
            "titulo": "Lo que más usas, arriba del todo",
            "texto": "Pasa por encima de cualquier pantalla del menú y pulsa la chincheta. Sale la primera, en todos tus ordenadores y en el móvil. No se quita de su sitio.",
            "roles": [
              "superadmin",
              "admin",
              "gestor",
              "soporte"
            ],
            "ruta": "/",
            "boton": "Ver el menú"
          },
          {
            "titulo": "Más cómodo en el móvil",
            "texto": "Las listas se leen mejor en pantallas pequeñas. En la ficha del prospecto tienes a mano Llamar, WhatsApp, Nota y Cobrar, y cuatro pestañas: Resumen, Actividad, Cuotas y Campus.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          },
          {
            "titulo": "Si algo no carga, te lo dice",
            "texto": "Más pantallas avisan cuando no pueden leer los datos y ofrecen «Reintentar». Antes podía parecer que no había nada.",
            "roles": [
              "superadmin",
              "admin",
              "gestor",
              "soporte"
            ],
            "ruta": null
          }
        ]
      },
      {
        "titulo": "Tu día",
        "items": [
          {
            "titulo": "«Hoy»: lo que te toca, en una sola lista",
            "texto": "El Dashboard ahora se llama «Hoy». Junta en una lista las llamadas y mensajes de tu cola, los cobros vencidos y los WhatsApp sin leer. Con «Hecho» quitas a la persona de la lista y con «Posponer» la dejas para mañana.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/",
            "boton": "Ir a Hoy",
            "pasos": [
              "Entra en Hoy y mira con quién te toca hablar.",
              "Filtra por llamadas, cobros o mensajes si quieres.",
              "Pulsa el botón de la fila para llamar, escribir o cobrar.",
              "Al terminar, márcala con «Hecho» o pásala a mañana con «Posponer»."
            ],
            "recorrido": "hoy-dashboard"
          },
          {
            "titulo": "La Cola del día, más ligera",
            "texto": "Cada persona ocupa dos líneas, con su paso y su formación. Arriba buscas por nombre, correo, teléfono o ID, y en «Más filtros» eliges formación y estado.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos/cola",
            "boton": "Ir a la Cola del día",
            "recorrido": "cola-del-dia"
          },
          {
            "titulo": "Seguimiento de fin de mes, igual que la Cola",
            "texto": "Tiene los mismos filtros y la misma forma de lista que la Cola del día. Si sabes usar una, sabes usar la otra.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos/seguimiento",
            "boton": "Ir a Seguimiento",
            "recorrido": "seguimiento-fin-de-mes"
          },
          {
            "titulo": "«Necesita tu atención»",
            "texto": "En Hoy, un apartado reúne lo que espera a alguien, como tareas vencidas o prospectos sin gestora. Solo sale lo que tú puedes resolver, con el botón que te lleva allí.",
            "roles": [
              "superadmin",
              "admin",
              "soporte"
            ],
            "ruta": "/",
            "boton": "Ir a Hoy"
          },
          {
            "titulo": "Las cifras del equipo, en «Cifras»",
            "texto": "El ranking, los productos vendidos y el embudo salen de «Hoy» y pasan a su propia pantalla. Se llega con «Ver cifras», en Hoy.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/informes/cifras",
            "boton": "Ir a Cifras"
          }
        ]
      },
      {
        "titulo": "Prospectos y ventas",
        "items": [
          {
            "titulo": "La formación se rellena sola cuando se puede saber",
            "texto": "Si un prospecto nuevo llega sin formación, el CRM la busca en el anuncio, en la página por la que entró o en su primer WhatsApp. Si no está claro, la deja sin indicar. Nunca cambia una que ya estuviera puesta. Compruébala al hablar con la persona.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          },
          {
            "titulo": "Si vendes a un prospecto de otra gestora, te avisa",
            "texto": "Al registrar la venta, el CRM te dice de quién es el prospecto y que la venta saldrá a su nombre. Si te toca a ti, pulsa «Asignármela y registrar la venta».",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas",
            "pasos": [
              "Entra en Ventas y registra una venta.",
              "Busca a la persona y elígela.",
              "Si es de otra gestora, lee el aviso.",
              "Si te corresponde, pulsa «Asignármela y registrar la venta». Si no, guarda como siempre."
            ]
          }
        ]
      },
      {
        "titulo": "Facturas",
        "items": [
          {
            "titulo": "Un abono por el total deja la factura anulada",
            "texto": "Ya no hay que marcarla aparte. Y el CRM no deja abonar dos veces lo mismo.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturación"
          },
          {
            "titulo": "«Total facturado» cuenta también las proformas con número",
            "texto": "Por eso la cifra puede ser distinta de la que veías antes. Las facturas y los cobros no cambian.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturación"
          }
        ]
      },
      {
        "titulo": "Ajustes y administración",
        "items": [
          {
            "titulo": "Marcar a quien ya no trabaja aquí",
            "texto": "En Ajustes, en la disponibilidad del equipo, usa «Marcar como baja». La persona deja de recibir prospectos y de salir en el ranking. Conserva sus ventas y prospectos, y se puede deshacer. No le quita el acceso al CRM: eso se hace aparte.",
            "roles": [
              "superadmin",
              "admin",
              "soporte"
            ],
            "ruta": "/configuracion",
            "boton": "Ir a Ajustes"
          },
          {
            "titulo": "Aviso si un buzón deja de leerse",
            "texto": "Si el CRM falla dos veces seguidas al leer un buzón, avisa en la campana a quien lo gestiona. El estado de cada uno se ve en Correos, en sus buzones.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/correos",
            "boton": "Ir a Correos"
          },
          {
            "titulo": "Ordenar los módulos de una formación",
            "texto": "En Formaciones, si hay módulos con el número fuera de sitio, sale un aviso con el botón «Ordenar 1…n». Solo cambia el número: el orden y los títulos se quedan igual.",
            "roles": [
              "superadmin",
              "admin",
              "soporte"
            ],
            "ruta": "/productos/formaciones",
            "boton": "Ir a Formaciones"
          },
          {
            "titulo": "«Mi vista» ya esconde lo que elijas",
            "texto": "En Mis preferencias, lo que apagues deja de salir en tu menú y en Hoy. Si echas algo en falta, enciéndelo ahí. No cambia tus permisos.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/preferencias",
            "boton": "Ir a Mis preferencias"
          },
          {
            "titulo": "Avisos del sistema, desde Ajustes",
            "texto": "Se elige en pantalla a quién llegan los avisos del CRM, sin tocar el servidor.",
            "roles": [
              "superadmin"
            ],
            "ruta": "/configuracion",
            "boton": "Ir a Ajustes"
          }
        ]
      },
      {
        "titulo": "Tutores redactores",
        "items": [
          {
            "titulo": "Tu CRM estrena diseño",
            "texto": "Pantallas más limpias, en claro y en oscuro, y más cómodas en el móvil. Tus tareas, tus cursos y tus alumnos son los mismos.",
            "roles": [
              "superadmin",
              "tutor_redactor"
            ],
            "ruta": "/tareas",
            "boton": "Ir a Tareas"
          },
          {
            "titulo": "Todo tu menú, abierto",
            "texto": "Tareas, Mi campus, Consultas, Subir al campus y Mi factura salen a la vista desde que entras, y Formaciones si la tienes. Con la chincheta pones arriba lo que más usas.",
            "roles": [
              "superadmin",
              "tutor_redactor"
            ],
            "ruta": "/mis-cursos/campus",
            "boton": "Ir a Mi campus"
          }
        ]
      },
      {
        "titulo": "Próximamente",
        "items": [
          {
            "titulo": "WhatsApp compartido, dentro del CRM",
            "texto": "Una misma bandeja para todas las gestoras, con cada chat asignado a quien lleva a esa persona.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": null
          },
          {
            "titulo": "Respuestas automáticas propias",
            "texto": "Contestar solo a quien pide información, con reglas que se crean y se prueban en el CRM.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": null
          },
          {
            "titulo": "Control de horas propio",
            "texto": "Empezar y parar el tiempo de trabajo desde el CRM, para Windows y Linux.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": null
          },
          {
            "titulo": "Meta, más conectado",
            "texto": "Enviar a Meta las compras cobradas y pausar o activar campañas desde el CRM.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": null
          }
        ]
      }
    ],
    "arreglos": [
      "La sesión ya no se cierra sola con dos pestañas abiertas.",
      "La factura de una cuota toma el NIF y la dirección de la factura anterior de esa venta cuando faltan en la ficha.",
      "Un cobro de Stripe que ya estaba apuntado a mano no se apunta otra vez.",
      "Los prospectos llegan a su gestora aunque un formulario mande su correo anterior.",
      "«Guardar cuotas» funciona nada más abrir la ventana."
    ]
  },
  {
    "version": "3.1.38",
    "fecha": "2026-12-30",
    "titulo": "Versión 3.1.38",
    "intro": "El botón de descargar la app de WhatsApp responde al momento.",
    "grupos": [
      {
        "titulo": "WhatsApp",
        "items": [
          {
            "titulo": "La app de WhatsApp se descarga al pulsar",
            "texto": "La descarga empieza al momento y se ve en las descargas del navegador, con lo que falta. Pesa unos 120 MB: pulsa una sola vez y espera a que termine.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/whatsapp/app-escritorio",
            "boton": "Descargar la app",
            "recorrido": "app-whatsapp"
          }
        ]
      }
    ],
    "arreglos": []
  },
  {
    "version": "3.1.37",
    "fecha": "2026-12-30",
    "titulo": "Versión 3.1.37",
    "intro": "Lo nuevo del CRM desde la última nota, con el «cómo se hace» de cada cosa y su recorrido guiado dentro del CRM.",
    "grupos": [
      {
        "titulo": "WhatsApp",
        "items": [
          {
            "titulo": "Instala ya la app de WhatsApp: es obligatoria",
            "texto": "Es para todo el equipo comercial. Descárgala en tu ordenador con Windows, entra con tu correo y contraseña del CRM y escanea el código QR con el WhatsApp del trabajo, nunca el personal. Las conversaciones se guardan en el CRM y las veis tú y quien supervisa WhatsApp.",
            "captura": "app-whatsapp.jpg",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/whatsapp/app-escritorio",
            "boton": "Descargar la app",
            "pasos": [
              "Entra en WhatsApp › App de escritorio y pulsa «Descargar para Windows».",
              "Abre el archivo e instálala. No pide permisos de administrador.",
              "En la app, elige tu CRM y entra con tu correo y contraseña del CRM.",
              "Marca «Acepto» y pulsa «Conectar»: sale un código QR.",
              "En el móvil del trabajo: WhatsApp › Dispositivos vinculados › Vincular un dispositivo, y apunta al código.",
              "Cuando ponga «Conectado», ya está."
            ],
            "recorrido": "app-whatsapp"
          },
          {
            "titulo": "Tus pendientes de WhatsApp, cada mañana",
            "texto": "En la Cola del día sale a quién toca escribir hoy, en qué se quedó cada conversación y qué puedes decirle. El CRM no envía nada: lo decides tú.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos/cola",
            "boton": "Ir a la Cola del día",
            "pasos": [
              "Abre la Cola del día.",
              "Despliega el WhatsApp de hoy: a quién contestar y a quién volver a escribir.",
              "Abre la conversación, revisa la propuesta y escríbele tú."
            ],
            "recorrido": "prioridades-ia"
          },
          {
            "titulo": "Canal «Meta · WhatsApp»",
            "texto": "Quien escribe por WhatsApp desde un anuncio de Meta entra con su propio canal. Los prospectos de antes se quedan como estaban.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          }
        ]
      },
      {
        "titulo": "Cola del día",
        "items": [
          {
            "titulo": "Prioridades según la IA: a quién atender primero",
            "texto": "La Cola del día se abre por «Prioridades según la IA»: a quién atender primero, por qué y qué hacer, y debajo los demás en orden. Al apuntar el contacto, esa persona sale de la lista. La cola de siempre, con sus filtros, está al lado, en «Toda la cola». Las tres primeras salen también en el Dashboard, y cada mañana te llega el resumen por correo. Aparece cuando tu empresa tiene Claude conectado. Es una propuesta: tú decides a quién llamas.",
            "captura": "prioridades-ia.jpg",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos/cola",
            "boton": "Ir a la Cola del día",
            "pasos": [
              "Abre la Cola del día: sale la pestaña «Prioridades según la IA».",
              "Empieza por la primera persona y pulsa «Atender».",
              "Llámala o escríbele, y apunta el contacto: sale de la lista.",
              "Sigue con las de prioridad alta, luego media y baja."
            ],
            "recorrido": "prioridades-ia"
          }
        ]
      },
      {
        "titulo": "Llamadas con Zadarma",
        "items": [
          {
            "titulo": "Llama desde el CRM y la llamada queda a tu nombre",
            "texto": "En la ficha del prospecto, pulsa «Zadarma». Al colgar, la llamada sale en tu historial: «Teléfono» › «Historial».",
            "captura": "tus-llamadas.jpg",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a tus prospectos",
            "pasos": [
              "Abre la ficha del prospecto y pulsa «Zadarma», junto a su teléfono.",
              "La primera vez, acepta el permiso del micrófono.",
              "Habla desde el ordenador y cuelga al terminar.",
              "Para otro número, pulsa «Teléfono», escríbelo y llama."
            ],
            "recorrido": "telefono"
          },
          {
            "titulo": "¿Llamas desde otra aplicación? Apúntala en la ficha",
            "texto": "Regístrala en la ficha del prospecto antes de media hora. El CRM la pone a tu nombre en unos 10 minutos. Si no la apuntas, queda sin nombre y no cuenta en tus informes.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a tus prospectos",
            "pasos": [
              "Al colgar, abre la ficha del prospecto.",
              "Pulsa «Registrar interacción», elige llamada y guarda. Tienes media hora."
            ],
            "recorrido": "telefono"
          },
          {
            "titulo": "Aviso de llamada perdida",
            "texto": "Si un prospecto tuyo llama y nadie lo coge, te llega un aviso a la campana. Púlsalo para abrir su ficha y devolverle la llamada.",
            "captura": "llamada-perdida.jpg",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": null,
            "pasos": [
              "Pulsa la campana y abre el aviso.",
              "En la ficha, pulsa «Zadarma» para devolverle la llamada."
            ]
          },
          {
            "titulo": "Cada llamada, con su comercial",
            "texto": "Las que se hacen fuera del botón del CRM pasan a nombre de quien las apuntó en la ficha. Si las apuntaron dos personas, quedan sin asignar.",
            "roles": [
              "superadmin"
            ],
            "ruta": null
          }
        ]
      },
      {
        "titulo": "Claude",
        "items": [
          {
            "titulo": "Conecta Claude con tu empresa",
            "texto": "Lo hace una sola persona por empresa, la que tiene el permiso; si no lo tienes, no hace falta que hagas nada. La pantalla te lleva paso a paso: elige la empresa, crea la conexión, descarga las instrucciones y programa la tarea. Cada mañana, Claude lee los chats de WhatsApp y la cola de esa empresa, y deja en la Cola del día los pendientes y las prioridades de cada gestora. Los criterios vienen en las instrucciones y puedes cambiarlos. No envía mensajes ni reparte prospectos.",
            "captura": "conectar-claude.jpg",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/conexion/lectura-mensajes",
            "boton": "Ir a Lectura de mensajes con IA",
            "pasos": [
              "Entra en Conexión › Lectura de mensajes con IA y elige la empresa.",
              "Pulsa «Crear la URL» y cópiala. Solo se ve una vez: no la compartas.",
              "En Claude › Ajustes › Conectores, pulsa «Agregar conector personalizado» y pégala.",
              "Vuelve al CRM y autoriza la conexión en Conexión › MCP.",
              "Descarga las instrucciones.",
              "En Claude Code › Tareas programadas, crea una tarea con esas instrucciones y el horario que te da la pantalla.",
              "Al día siguiente, mira el paso 5 de la pantalla: dice cuántos chats ha leído."
            ],
            "recorrido": "lectura-mensajes"
          }
        ]
      },
      {
        "titulo": "Impagos",
        "items": [
          {
            "titulo": "Los avisos de impago llegan también a administración",
            "texto": "Cuando una cuota vence, se suspende o se reactiva un acceso, lo reciben la comercial y el correo de facturación de la empresa.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/finanzas/impagos",
            "boton": "Ir a Impagos",
            "recorrido": "impagos"
          },
          {
            "titulo": "Botón «Suspender ahora» en la ficha",
            "captura": "suspender-ahora.jpg",
            "texto": "Para las cuotas vencidas de antes. Si la cuenta ya estaba suspendida en Moodle, se apunta y se avisa cuando pague.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/finanzas/impagos",
            "boton": "Ir a Impagos",
            "pasos": [
              "Abre la ficha del alumno y busca «Pagos y acceso al campus».",
              "En la cuota vencida, pulsa «Suspender ahora» y confirma.",
              "Cuando pague, recupera el acceso solo."
            ],
            "recorrido": "impagos"
          }
        ]
      },
      {
        "titulo": "Ventas y alumnos",
        "items": [
          {
            "titulo": "Una venta con suscripción ya no sale vencida por error",
            "texto": "Si Stripe la cobra cada mes y va al día, no sale en rojo. Cuando le falta el plan de cuotas, la ficha lo dice.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "Si el plan de cuotas no carga, se dice",
            "texto": "Antes parecía que no había plan y se podía crear otro encima. Ahora avisa y deja reintentar.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "Consultas avisa cuando no puede cargar",
            "texto": "Antes ponía «Nada pendiente» aunque hubiera fallado la carga. Ahora lo dice y tiene el botón «Reintentar».",
            "captura": "consultas-no-cargan.jpg",
            "roles": [
              "superadmin",
              "admin",
              "tutor"
            ],
            "ruta": "/consultas",
            "boton": "Ir a Consultas"
          },
          {
            "titulo": "El contrato se monta al abrirlo también con la firma de la web",
            "texto": "El CRM no reconocía la firma tal como la manda el formulario y guardaba el PDF entero. Ahora guarda solo los datos y la firma. En la ficha se ve igual.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/clientes/matriculas",
            "boton": "Ir a Solicitud de admisión"
          }
        ]
      },
      {
        "titulo": "Facturas",
        "items": [
          {
            "titulo": "Elige cuándo salen los enlaces y a quién",
            "texto": "En la pestaña «Envío de enlaces» ves, por empresa, quién va a recibir el enlace del mes. Puedes cambiar el día y la hora, quitar a alguien solo ese mes sin darle de baja y enviarlo ya, a todos los que faltan o a una persona. Si no tocas nada, salen el último día del mes a las 10:00, como siempre. Nadie lo recibe dos veces.",
            "captura": "envio-enlaces.jpg",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/finanzas/facturas-colaboradores?vista=envio",
            "boton": "Ir a Envío de enlaces",
            "pasos": [
              "Entra en Facturas de colaboradores › «Envío de enlaces».",
              "Revisa la lista de cada empresa.",
              "Para cambiar el día, pulsa «Cambiar fecha», elígelo y dale a «Guardar fecha».",
              "Si alguien no debe recibirlo, pulsa «Este mes no» en su fila.",
              "Para mandarlo ya, pulsa «Enviar ahora» y confirma la lista."
            ],
            "recorrido": "envio-enlaces"
          },
          {
            "titulo": "El correo de «Facturación pausada» llega a todos",
            "texto": "Cuando la auditoría para la facturación, el correo llega a cada administrador. También los avisos de Google Ads y Meta cuando caduca la conexión.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": null
          }
        ]
      },
      {
        "titulo": "Para administración",
        "items": [
          {
            "titulo": "La nota de cada versión, a la hora que quieras",
            "texto": "Mándate antes una prueba y, cuando la veas bien, elige si va a administradores y gestoras o a todo el equipo, y el día y la hora. La manda el CRM solo. Antes de enviarla ves la lista de quién la recibe, y puedes cancelarla.",
            "captura": "nota-programada.jpg",
            "roles": [
              "superadmin"
            ],
            "ruta": "/novedades",
            "boton": "Ir a Novedades",
            "pasos": [
              "Entra en Novedades y elige la versión.",
              "Pulsa «Mandar prueba» y revisa el correo que te llega.",
              "Elige a quién va, el día y la hora, y pulsa «Programar».",
              "Si cambias de idea, pulsa «Cancelar el envío»."
            ],
            "recorrido": "novedades"
          },
          {
            "titulo": "El profesorado se lee bien",
            "texto": "En los productos salían símbolos raros en lugar de tildes y comillas. Al editar un producto, solo se guarda lo que cambias.",
            "roles": [
              "superadmin",
              "admin"
            ]
          },
          {
            "titulo": "Moodle avisa si un campus rechaza la conexión",
            "texto": "Sale «Con error» en Integraciones, y ya no anuncia un próximo intento que no iba a funcionar.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/finanzas/integraciones",
            "boton": "Ir a Integraciones"
          },
          {
            "titulo": "Recorridos guiados nuevos",
            "texto": "El botón «Ver recorrido» está ahora también en Historial de tareas, Configurar tablero, Reportes, PayPal y banco, y Novedades.",
            "roles": [
              "superadmin",
              "admin"
            ]
          }
        ]
      }
    ],
    "arreglos": []
  },
  {
    "version": "3.1.36",
    "fecha": "2026-12-29",
    "titulo": "Versión 3.1.36",
    "intro": "La app de WhatsApp es obligatoria para todo el equipo comercial, la Cola del día te dice a quién atender primero y tus llamadas salen a tu nombre.",
    "grupos": [
      {
        "titulo": "WhatsApp",
        "items": [
          {
            "titulo": "Instala ya la app de WhatsApp: es obligatoria",
            "texto": "Es para todo el equipo comercial. Descárgala en tu ordenador con Windows, entra con tu correo y contraseña del CRM y escanea el código QR con el WhatsApp del trabajo, nunca el personal. Las conversaciones se guardan en el CRM y las veis tú y quien supervisa WhatsApp.",
            "captura": "app-whatsapp.jpg",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/whatsapp/app-escritorio",
            "boton": "Descargar la app"
          }
        ]
      },
      {
        "titulo": "Cola del día",
        "items": [
          {
            "titulo": "Prioridades según la IA: a quién atender primero",
            "texto": "La Cola del día se abre por «Prioridades según la IA»: a quién atender primero, por qué y qué hacer, y debajo los demás en orden. Al apuntar el contacto, esa persona sale de la lista. La cola de siempre, con sus filtros, está al lado, en «Toda la cola». Las tres primeras salen también en el Dashboard, y cada mañana te llega el resumen por correo. Aparece cuando tu empresa tiene Claude conectado. Es una propuesta: tú decides a quién llamas.",
            "captura": "prioridades-ia.jpg",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos/cola",
            "boton": "Ir a la Cola del día"
          }
        ]
      },
      {
        "titulo": "Llamadas",
        "items": [
          {
            "titulo": "Llama desde el CRM y la llamada queda a tu nombre",
            "texto": "En la ficha del prospecto, pulsa «Zadarma». Al colgar, la llamada sale en tu historial: «Teléfono» › «Historial».",
            "captura": "tus-llamadas.jpg",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a tus prospectos"
          },
          {
            "titulo": "¿Llamas desde otra aplicación? Apúntala en la ficha",
            "texto": "Regístrala en la ficha del prospecto antes de media hora. El CRM la pone a tu nombre en unos 10 minutos. Si no la apuntas, queda sin nombre y no cuenta en tus informes.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a tus prospectos"
          },
          {
            "titulo": "Aviso de llamada perdida",
            "texto": "Si un prospecto tuyo llama y nadie lo coge, te llega un aviso a la campana. Púlsalo para abrir su ficha y devolverle la llamada.",
            "captura": "llamada-perdida.jpg",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": null
          }
        ]
      },
      {
        "titulo": "Claude",
        "items": [
          {
            "titulo": "Conecta Claude con tu empresa",
            "texto": "Lo hace una sola persona por empresa, la que tiene el permiso; si no lo tienes, no hace falta que hagas nada. La pantalla te lleva paso a paso: elige la empresa, crea la conexión, descarga las instrucciones y programa la tarea. Cada mañana, Claude lee los chats de WhatsApp y la cola de esa empresa, y deja en la Cola del día los pendientes y las prioridades de cada gestora. Los criterios vienen en las instrucciones y puedes cambiarlos. No envía mensajes ni reparte prospectos.",
            "captura": "conectar-claude.jpg",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/conexion/lectura-mensajes",
            "boton": "Ir a Lectura de mensajes con IA"
          }
        ]
      }
    ],
    "arreglos": []
  },
  {
    "version": "3.1.35",
    "fecha": "2026-12-29",
    "titulo": "Versión 3.1.35",
    "intro": "Los correos a varios administradores vuelven a llegar a todos.",
    "grupos": [
      {
        "titulo": "Avisos",
        "items": [
          {
            "titulo": "El correo de «Facturación pausada» llega a todos",
            "texto": "Cuando la auditoría para la facturación, el correo llega a cada administrador. También los avisos de Google Ads y Meta cuando caduca la conexión.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": null
          }
        ]
      }
    ],
    "arreglos": []
  },
  {
    "version": "3.1.34",
    "fecha": "2026-12-29",
    "titulo": "Versión 3.1.34",
    "intro": "Las llamadas de Zadarma quedan con quien las hizo, y las perdidas avisan a su comercial.",
    "grupos": [
      {
        "titulo": "Llamadas",
        "items": [
          {
            "titulo": "Cada llamada, con su comercial",
            "texto": "Las que se hacen fuera del botón del CRM pasan a nombre de quien las apuntó en la ficha. Si las apuntaron dos personas, quedan sin asignar.",
            "roles": [
              "superadmin"
            ],
            "ruta": null
          },
          {
            "titulo": "Aviso de llamada perdida",
            "texto": "Si un prospecto llama y nadie lo coge, a su comercial le llega un aviso para devolverle la llamada.",
            "roles": [
              "superadmin"
            ],
            "ruta": null
          }
        ]
      }
    ],
    "arreglos": []
  },
  {
    "version": "3.1.33",
    "fecha": "2026-12-29",
    "titulo": "Versión 3.1.33",
    "intro": "La app de WhatsApp es obligatoria para el equipo comercial, y Claude prepara cada mañana los pendientes a partir de tus chats.",
    "grupos": [
      {
        "titulo": "WhatsApp",
        "items": [
          {
            "titulo": "La app de WhatsApp, obligatoria para el equipo comercial",
            "texto": "Descárgala, entra con tu usuario del CRM y vincula el WhatsApp del trabajo con el código QR. Nunca el personal.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/whatsapp/app-escritorio",
            "boton": "Descargar la app"
          },
          {
            "titulo": "Tus pendientes de WhatsApp, cada mañana",
            "texto": "En la Cola del día sale a quién toca escribir hoy, en qué se quedó cada conversación y qué puedes decirle. El CRM no envía nada: lo decides tú.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos/cola",
            "boton": "Ir a la Cola del día"
          },
          {
            "titulo": "Conectar Claude, una conexión por empresa",
            "texto": "La pantalla da los pasos, la conexión y las instrucciones de cada empresa. Un Claude no puede leer los chats de otra empresa.",
            "roles": [
              "superadmin"
            ],
            "ruta": "/conexion/lectura-mensajes",
            "boton": "Ir a Lectura de mensajes con IA"
          }
        ]
      },
      {
        "titulo": "Impagos",
        "items": [
          {
            "titulo": "Los avisos de impago llegan también a administración",
            "texto": "Cuando una cuota vence, se suspende o se reactiva un acceso, lo reciben la comercial y el correo de facturación de la empresa.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/finanzas/impagos",
            "boton": "Ir a Impagos"
          },
          {
            "titulo": "Botón «Suspender ahora» en la ficha",
            "captura": "suspender-ahora.jpg",
            "texto": "Para las cuotas vencidas de antes. Si la cuenta ya estaba suspendida en Moodle, se apunta y se avisa cuando pague.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/finanzas/impagos",
            "boton": "Ir a Impagos"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.32",
    "fecha": "2026-12-28",
    "titulo": "Versión 3.1.32",
    "intro": "Las ventas con suscripción ya no salen vencidas por error, y Consultas y el plan de cuotas avisan cuando no pueden cargar.",
    "grupos": [
      {
        "titulo": "Ventas",
        "items": [
          {
            "titulo": "Una venta con suscripción ya no sale vencida por error",
            "texto": "Si Stripe la cobra cada mes y va al día, no sale en rojo. Cuando le falta el plan de cuotas, la ficha lo dice.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "Si el plan de cuotas no carga, se dice",
            "texto": "Antes parecía que no había plan y se podía crear otro encima. Ahora avisa y deja reintentar.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          }
        ]
      },
      {
        "titulo": "Alumnos y prospectos",
        "items": [
          {
            "titulo": "Consultas avisa cuando no puede cargar",
            "texto": "Antes ponía «Nada pendiente» aunque hubiera fallado la carga. Ahora lo dice y tiene el botón «Reintentar».",
            "captura": "consultas-no-cargan.jpg",
            "roles": [
              "superadmin",
              "admin",
              "tutor"
            ],
            "ruta": "/consultas",
            "boton": "Ir a Consultas"
          },
          {
            "titulo": "Canal «Meta · WhatsApp»",
            "texto": "Quien escribe por WhatsApp desde un anuncio de Meta entra con su propio canal. Los prospectos de antes se quedan como estaban.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          }
        ]
      },
      {
        "titulo": "Productos y conexiones",
        "items": [
          {
            "titulo": "El profesorado se lee bien",
            "texto": "En los productos salían símbolos raros en lugar de tildes y comillas. Al editar un producto, solo se guarda lo que cambias.",
            "roles": [
              "superadmin",
              "admin"
            ]
          },
          {
            "titulo": "Moodle avisa si un campus rechaza la conexión",
            "texto": "Sale «Con error» en Integraciones, y ya no anuncia un próximo intento que no iba a funcionar.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/finanzas/integraciones",
            "boton": "Ir a Integraciones"
          }
        ]
      },
      {
        "titulo": "Ayuda",
        "items": [
          {
            "titulo": "Recorridos guiados nuevos",
            "texto": "El botón «Ver recorrido» está ahora también en Historial de tareas, Configurar tablero, Reportes, PayPal y banco, y Novedades.",
            "roles": [
              "superadmin",
              "admin"
            ]
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.31",
    "fecha": "2026-12-28",
    "titulo": "Versión 3.1.31",
    "intro": "Los contratos de admisión que lleguen desde ahora ocupan mucho menos.",
    "grupos": [
      {
        "titulo": "Solicitud de admisión",
        "items": [
          {
            "titulo": "El contrato se monta al abrirlo también con la firma de la web",
            "texto": "El CRM no reconocía la firma tal como la manda el formulario y guardaba el PDF entero. Ahora guarda solo los datos y la firma. En la ficha se ve igual.",
            "roles": ["superadmin", "admin"],
            "ruta": "/clientes/matriculas",
            "boton": "Ir a Solicitud de admisión"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.30",
    "fecha": "2026-12-28",
    "titulo": "Versión 3.1.30",
    "intro": "El contrato firmado del alumno ya se ve en su solicitud, y el fichero para Wasapi vuelve a salir con el curso.",
    "grupos": [
      {
        "titulo": "Solicitud de admisión",
        "items": [
          {
            "titulo": "El contrato firmado, en la ficha",
            "texto": "En «Solicitud de admisión», al abrir una solicitud, el contrato firmado sale junto al DNI, el título y la firma. Se monta al abrirlo, con los datos del alumno y su firma. Sale cuando el formulario de la web manda el contrato; hoy los de nuestros campus todavía no lo mandan.",
            "captura": "contrato.jpg",
            "roles": ["superadmin", "admin", "gestor"],
            "ruta": "/clientes/matriculas",
            "boton": "Ir a Solicitud de admisión"
          }
        ]
      },
      {
        "titulo": "Prospectos",
        "items": [
          {
            "titulo": "Exportar para Wasapi, con el curso",
            "texto": "Las columnas del curso salían vacías en todas las filas. Ahora cada prospecto sale con el suyo. Si descargaste un fichero estos días, vuelve a bajarlo. Quien no tiene curso apuntado en su ficha sigue saliendo en blanco.",
            "roles": ["superadmin", "admin", "gestor"],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.29",
    "fecha": "2026-12-28",
    "titulo": "Versión 3.1.29",
    "intro": "Cambiar el número y la fecha de una factura a la vez ya funciona desde «Editar».",
    "grupos": [
      {
        "titulo": "Facturas",
        "items": [
          {
            "titulo": "Número y fecha, en un solo guardado",
            "texto": "Al pasar una factura a un número libre con otra fecha, «Editar» respondía que la fecha no podía ser, aunque sí cabía. Ahora se guardan las dos cosas juntas.",
            "roles": ["superadmin", "admin", "gestor"],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturas"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.28",
    "fecha": "2026-12-23",
    "titulo": "Versión 3.1.28",
    "intro": "Ya se puede llamar por teléfono desde el CRM, con el micrófono del ordenador.",
    "grupos": [
      {
        "titulo": "Llamadas desde el CRM",
        "items": [
          {
            "titulo": "Llama con el botón «Teléfono»",
            "texto": "Está en el menú de la izquierda y arriba. Escribe el número con su prefijo (+34…) o abre la ficha del prospecto y pulsa «Zadarma». La primera vez, el navegador pide permiso para el micrófono: pulsa «Permitir». Llama siempre desde aquí y ten cerrada la app de Zadarma.",
            "captura": "menu.jpg",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          },
          {
            "titulo": "Si otra persona está llamando, espera",
            "texto": "La extensión es compartida y solo cabe una llamada a la vez. Si está ocupada, sale «Hay una llamada en proceso», con quién llama y desde cuándo. En cuanto termina, puedes llamar.",
            "captura": "ocupada.jpg",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos"
          },
          {
            "titulo": "Tu historial de llamadas",
            "texto": "En «Teléfono», pestaña «Historial»: a quién llamaste, cuándo, cuánto duró y si contestó. El botón verde vuelve a llamar.",
            "captura": "historial.jpg",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos"
          }
        ]
      },
      {
        "titulo": "Para administración",
        "items": [
          {
            "titulo": "Las llamadas de todo el equipo",
            "texto": "En «Historial», el botón «De todos» enseña las llamadas de tus campus, con quién llamó.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/prospectos"
          },
          {
            "titulo": "Aviso de saldo bajo en Zadarma",
            "texto": "En Integraciones › Zadarma se pone un correo y un mínimo por empresa (5 € de serie). Cuando queda eso o menos, sale un correo al día.",
            "captura": "saldo.jpg",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/finanzas/integraciones",
            "boton": "Ir a Integraciones"
          },
          {
            "titulo": "Las extensiones, por empresa",
            "texto": "En la misma tarjeta se elige la extensión de cada persona. Vale en todos los campus de la empresa y varias personas pueden compartirla.",
            "captura": "extensiones.jpg",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/finanzas/integraciones"
          },
          {
            "titulo": "Monitask: el día de cada persona",
            "texto": "Horas, tramos y capturas de cada día, en la actividad del equipo.",
            "captura": "monitask.jpg",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/equipo/actividad",
            "boton": "Ir a Actividad"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.27",
    "fecha": "2026-12-23",
    "titulo": "Versión 3.1.27",
    "intro": "Aviso por correo cuando queda poco saldo en Zadarma.",
    "grupos": [
      {
        "titulo": "Llamadas",
        "items": [
          {
            "titulo": "Aviso de saldo bajo",
            "texto": "En Integraciones › Zadarma se pone un correo y un mínimo por empresa (5 € de serie). Cuando queda eso o menos, sale un aviso al día.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/finanzas/integraciones"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.26",
    "fecha": "2026-12-23",
    "titulo": "Versión 3.1.26",
    "intro": "El historial de llamadas, en el propio teléfono.",
    "grupos": [
      {
        "titulo": "Llamadas",
        "items": [
          {
            "titulo": "Historial de llamadas",
            "texto": "En «Teléfono», pestaña «Historial»: a quién llamaste, cuándo, cuánto duró y si contestó, con un botón para volver a llamar. Cada persona ve las suyas; admin, las de sus campus.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.25",
    "fecha": "2026-12-23",
    "titulo": "Versión 3.1.25",
    "intro": "Una llamada a la vez: el teléfono avisa si alguien está llamando.",
    "grupos": [
      {
        "titulo": "Llamadas",
        "items": [
          {
            "titulo": "«Hay una llamada en proceso»",
            "texto": "Si otra persona está llamando con la misma extensión, el teléfono te dice quién y cuánto lleva, y no deja marcar hasta que termine. Con el teléfono abierto, te avisa en cuanto la línea queda libre.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.24",
    "fecha": "2026-12-23",
    "titulo": "Versión 3.1.24",
    "intro": "El teléfono, a la vista en el menú.",
    "grupos": [
      {
        "titulo": "Llamadas",
        "items": [
          {
            "titulo": "«Teléfono» en el menú lateral",
            "texto": "Debajo del buscador del menú tienes el botón «Teléfono»: púlsalo, escribe el número con su prefijo (+34…) y llama. Lo ve quien tiene extensión de Zadarma.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.23",
    "fecha": "2026-12-23",
    "titulo": "Versión 3.1.23",
    "intro": "Llama desde el propio CRM y mira el día completo de cada persona en Monitask.",
    "grupos": [
      {
        "titulo": "Llamadas",
        "items": [
          {
            "titulo": "El teléfono del CRM",
            "texto": "Pulsa «Zadarma» en la ficha de un prospecto y habla con el micrófono del ordenador, sin instalar nada. Para llamar a otro número, pulsa el teléfono de la cabecera, escríbelo con su prefijo (+34…) y llama. Al colgar, la llamada se apunta sola.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/prospectos"
          }
        ]
      },
      {
        "titulo": "Equipo",
        "items": [
          {
            "titulo": "Monitask: tramos y capturas de cada día",
            "texto": "En Actividad, abre una persona y pulsa un día: verás a qué hora empezó y acabó cada tramo, cuánto duró y sus capturas de pantalla.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/equipo/actividad"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.22",
    "fecha": "2026-12-23",
    "titulo": "Versión 3.1.22",
    "intro": "Varias personas pueden llamar con la misma extensión.",
    "grupos": [
      {
        "titulo": "Llamadas",
        "items": [
          {
            "titulo": "Zadarma: una extensión para varias personas",
            "texto": "En Integraciones puedes poner la misma extensión a todo el equipo. La llamada cuenta para quien pulsó el botón «Zadarma» en la ficha.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/finanzas/integraciones"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.21",
    "fecha": "2026-12-23",
    "titulo": "Versión 3.1.21",
    "intro": "La app de escritorio de WhatsApp.",
    "grupos": [
      {
        "titulo": "WhatsApp",
        "items": [
          {
            "titulo": "Conecta tu WhatsApp desde tu ordenador",
            "texto": "En WhatsApp › App de escritorio se descarga la app de Windows. Entras con tu correo y contraseña del CRM, escaneas el QR con el móvil y tus conversaciones del trabajo se guardan en el CRM.",
            "roles": [
              "superadmin",
              "admin",
              "gestor"
            ],
            "ruta": "/whatsapp/app-escritorio"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.20",
    "fecha": "2026-12-23",
    "titulo": "Versión 3.1.20",
    "intro": "Zadarma y Monitask, a la vista y con su tutorial.",
    "grupos": [
      {
        "titulo": "Llamadas y equipo",
        "items": [
          {
            "titulo": "Zadarma: elige la extensión de una lista",
            "texto": "La tarjeta enseña las extensiones que hay en Zadarma, de quién es cada una y si está conectada. «Ver cómo funciona» lo explica paso a paso, hasta la primera llamada.",
            "roles": ["superadmin", "admin"],
            "ruta": "/finanzas/integraciones"
          },
          {
            "titulo": "Monitask: de qué empresa es cada persona",
            "texto": "En Actividad se puede filtrar por empresa. En Integraciones, cada conexión dice con qué cuenta de Monitask se entró y avisa si está repetida en otra.",
            "roles": ["superadmin", "admin"],
            "ruta": "/equipo/actividad"
          }
        ]
      },
      {
        "titulo": "Tutores",
        "items": [
          {
            "titulo": "La apostilla no cuenta en la comisión del tutor",
            "texto": "Si se vende con la formación, la comisión del tutor sale solo de lo cobrado por la formación.",
            "roles": ["superadmin", "admin"],
            "ruta": "/tutores"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.19",
    "fecha": "2026-12-23",
    "titulo": "Versión 3.1.19",
    "intro": "Zadarma se conecta una vez por empresa.",
    "grupos": [
      {
        "titulo": "Llamadas",
        "items": [
          {
            "titulo": "Zadarma, por empresa",
            "texto": "Las claves y la extensión de cada persona se ponen una sola vez y valen en todos los campus de la empresa. La tarjeta sale en Integraciones con la empresa elegida, con un campus o con «Todos».",
            "roles": ["superadmin", "admin"],
            "ruta": "/finanzas/integraciones"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.18",
    "fecha": "2026-12-23",
    "titulo": "Versión 3.1.18",
    "intro": "Llamar por teléfono desde el CRM con Zadarma.",
    "grupos": [
      {
        "titulo": "Llamadas",
        "items": [
          {
            "titulo": "Llamar con Zadarma desde la ficha y el chat",
            "texto": "Con Zadarma conectado en el campus y tu extensión puesta, el botón «Llamar» hace sonar primero tu extensión y después al prospecto. La llamada queda apuntada sola en su ficha, con la duración y si se contestó.",
            "roles": ["superadmin", "admin", "soporte", "gestor", "lider_equipo"],
            "ruta": "/prospectos"
          },
          {
            "titulo": "Conectar Zadarma y poner las extensiones",
            "texto": "En Integraciones, la tarjeta de Zadarma guarda las claves de cada campus, enseña la dirección que hay que pegar en Zadarma y deja poner la extensión de cada persona. En Reportes salen las llamadas por asesora.",
            "roles": ["superadmin", "admin"],
            "ruta": "/finanzas/integraciones"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.17",
    "fecha": "2026-12-23",
    "titulo": "Versión 3.1.17",
    "intro": "Monitask ya se puede conectar.",
    "grupos": [
      {
        "titulo": "Monitask",
        "items": [
          {
            "titulo": "«Conectar con Monitask» ya termina la conexión",
            "texto": "Con las claves bien puestas, Monitask rechazaba el último paso y el CRM volvía con un error. Ahora la conexión se completa.",
            "roles": [
              "superadmin",
              "admin"
            ],
            "ruta": "/finanzas/integraciones"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.16",
    "fecha": "2026-12-23",
    "titulo": "Versión 3.1.16",
    "intro": "WhatsApp aguanta mejor cuando alguien vincula un número con mucho historial.",
    "grupos": [
      {
        "titulo": "WhatsApp",
        "items": [
          {
            "titulo": "Vincular un número ya no frena el WhatsApp del resto",
            "texto": "Al vincular un número, el CRM pedía la foto del contacto por cada mensaje antiguo y el WhatsApp de todos podía quedarse unos minutos sin responder. Ahora la foto se pide una sola vez, con el primer mensaje nuevo.",
            "roles": ["superadmin", "admin", "soporte", "gestor", "lider_equipo"],
            "ruta": "/whatsapp/chat"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.15",
    "fecha": "2026-12-23",
    "titulo": "Versión 3.1.15",
    "intro": "Las facturas hechas a mano de madrugada salen con el día correcto.",
    "grupos": [
      {
        "titulo": "Facturas",
        "items": [
          {
            "titulo": "La fecha de la factura es la de España",
            "texto": "Si hacías una factura a mano sin ponerle fecha entre las 00:00 y la 01:00 (hasta las 02:00 en verano), salía con el día anterior. Ahora sale con el día de España a cualquier hora. Las facturas ya emitidas no cambian.",
            "roles": ["superadmin", "admin", "soporte", "gestor", "lider_equipo"],
            "ruta": "/finanzas/facturas"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.14",
    "fecha": "2026-12-22",
    "titulo": "Versión 3.1.14",
    "intro": "Registrar un contacto tacha solo el paso del proceso de ventas.",
    "grupos": [
      {
        "titulo": "Proceso de ventas",
        "items": [
          {
            "titulo": "El paso se tacha al registrar la interacción",
            "texto": "Al registrar una llamada, un WhatsApp o un correo se tacha solo el paso que toca, aunque lo hagas antes de su día. Si registras dos el mismo día, solo cuenta uno: los pasos siguientes no se tocan. Una nota no tacha ningún paso. Los contactos que ya estaban apuntados también cuentan, así que mucha gente deja de salir atrasada.",
            "roles": ["superadmin", "admin", "soporte", "gestor", "lider_equipo"],
            "ruta": "/prospectos/cola"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.13",
    "fecha": "2026-12-22",
    "titulo": "Versión 3.1.13",
    "intro": "Los buscadores encuentran a la persona por el ID de su ficha.",
    "grupos": [
      {
        "titulo": "Buscadores",
        "items": [
          {
            "titulo": "Buscar por el ID de la ficha",
            "texto": "Escribe el número de la ficha, por ejemplo 1234 o #1234, y sale esa persona. Es el número que aparece en la dirección de su ficha. Vale en el buscador general (Ctrl K), Prospectos, Clientes, Ventas, Facturas, Matrículas, la cola del día, Seguimiento, Apostillas, los cobros de Stripe y el chat de WhatsApp.",
            "roles": ["superadmin", "admin", "soporte", "gestor", "lider_equipo"],
            "ruta": "/clientes"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.12",
    "fecha": "2026-12-21",
    "titulo": "Versión 3.1.12",
    "intro": "Cada factura con rectificativa dice con cuál está anulada.",
    "grupos": [
      {
        "titulo": "Facturas",
        "items": [
          {
            "titulo": "«Factura anulada con la rectificativa…»",
            "texto": "Una factura (o proforma) que tiene una rectificativa sale como ANULADA y dice con cuál, por ejemplo «Factura anulada con la rectificativa 2026/R-9». Si la rectificativa abona solo una parte, sale «Rectificada en parte». Una factura anulada ya no ofrece otro abono ni corregirla.",
            "roles": ["superadmin", "admin", "soporte", "gestor", "lider_equipo"],
            "ruta": "/finanzas/facturas"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.11",
    "fecha": "2026-12-21",
    "titulo": "Versión 3.1.11",
    "intro": "En el tablero de tareas cada uno entra en lo suyo, y cada tarjeta dice a quién le toca.",
    "grupos": [
      {
        "titulo": "Tablero de tareas",
        "items": [
          {
            "titulo": "Al entrar, tus tareas",
            "texto": "El tablero y el historial se abren en «Mis tareas». Para ver las de tu equipo o las de todos, cambia el selector «Ver» a «Mi equipo» o «Todo» (si tienes permiso para verlas).",
            "roles": ["admin", "soporte", "gestor", "lider_equipo"],
            "ruta": "/tareas"
          },
          {
            "titulo": "A quién le toca cada tarea",
            "texto": "Cada tarjeta muestra el nombre de quien la lleva al lado de su inicial, por ejemplo «Wendy M.».",
            "roles": ["superadmin", "admin", "soporte", "gestor", "lider_equipo"],
            "ruta": "/tareas"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.10",
    "fecha": "2026-12-18",
    "titulo": "Versión 3.1.10",
    "intro": "La líder de equipo gestiona las ventas de su equipo.",
    "grupos": [
      {
        "titulo": "Ventas",
        "items": [
          {
            "titulo": "Las ventas de tu equipo, también desde la ficha",
            "texto": "Si llevas un equipo, en la ficha del prospecto y del cliente ya puedes gestionar la venta de cualquier gestora de tu equipo (dar de baja, registrar un pago, fraccionar), no solo las tuyas. Si una venta no es tuya ni de tu equipo, el botón sigue apagado y te dice por qué.",
            "roles": ["gestor", "lider_equipo", "admin", "superadmin"]
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.9",
    "fecha": "2026-12-18",
    "titulo": "Versión 3.1.9",
    "intro": "Los abonos vuelven a su propia numeración.",
    "grupos": [
      {
        "titulo": "Facturación",
        "items": [
          {
            "titulo": "Cada abono, en la serie de los abonos",
            "texto": "Al anular una factura o una proforma, su abono se numera siempre en la serie de los abonos de la empresa (por ejemplo, R-2026/0001), nunca en la de las facturas. Así la numeración de las facturas no se salta ningún número.",
            "roles": ["admin", "superadmin"]
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.8",
    "fecha": "2026-12-16",
    "titulo": "Versión 3.1.8",
    "intro": "Los chats que llegan desde un anuncio de WhatsApp recuerdan de qué anuncio vienen.",
    "grupos": [
      {
        "titulo": "WhatsApp",
        "items": [
          {
            "titulo": "El anuncio del que viene cada chat",
            "texto": "Cuando alguien escribe pulsando un anuncio de Meta que abre WhatsApp, el CRM apunta de qué anuncio viene y lo pasa al origen del prospecto. Así se sabe qué anuncios traen conversaciones, y más adelante se le podrá contar a Meta qué ventas salieron de ellos.",
            "roles": ["admin", "superadmin"]
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.7",
    "fecha": "2026-12-16",
    "titulo": "Versión 3.1.7",
    "intro": "Se guarda mejor de qué anuncio viene cada prospecto.",
    "grupos": [
      {
        "titulo": "Prospectos",
        "items": [
          {
            "titulo": "El origen de los que entran por el botón de WhatsApp",
            "texto": "Cuando alguien llega desde un anuncio de Meta y pulsa el botón de WhatsApp de la web, ahora se guarda también el identificador del clic del anuncio. Con los formularios de la web se guardan además la IP y el navegador. Es el primer paso para contarle a Meta qué ventas salen de sus anuncios.",
            "roles": ["admin", "superadmin"]
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.6",
    "fecha": "2026-12-16",
    "titulo": "Versión 3.1.6",
    "intro": "El cobro automático acepta también los pagos hechos con Stripe Link.",
    "grupos": [
      {
        "titulo": "Ventas y cobros",
        "items": [
          {
            "titulo": "Cobro automático con Stripe Link",
            "texto": "Si el alumno paga el link de la primera cuota con Stripe Link (la cartera de pago de Stripe) en vez de escribir la tarjeta, ahora también se guarda y las demás cuotas se cobran solas. En la ficha de la venta sale como «Stripe Link».",
            "roles": ["admin", "superadmin", "gestor"]
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.5",
    "fecha": "2026-12-16",
    "titulo": "Versión 3.1.5",
    "intro": "Arreglos de lo que fallaba según el rol de cada persona, encontrados al revisar producción.",
    "grupos": [
      {
        "titulo": "Arreglos por rol",
        "items": [
          {
            "titulo": "Facturas de la venta de una compañera",
            "texto": "Desde la ficha de una venta de tu campus, aunque sea de otra gestora, el botón de facturas ya las enseña en vez de decir «Venta no encontrada».",
            "roles": ["gestor", "admin", "superadmin"]
          },
          {
            "titulo": "Soporte: Actividad comercial y Moodle de todos los campus",
            "texto": "Soporte ya ve «Actividad comercial» en Reportes y los cursos de Moodle de todos los campus, en vez de «No tienes ningún campus asignado».",
            "roles": ["soporte", "superadmin"]
          },
          {
            "titulo": "Vista previa de plantillas y mensajes de error claros",
            "texto": "La vista previa de una plantilla de correo con un prospecto vuelve a funcionar. Y cuando falta un dato en un formulario, el aviso dice cuál falta en vez de «Error interno del servidor».",
            "roles": ["admin", "superadmin"]
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.4",
    "fecha": "2026-12-16",
    "titulo": "Versión 3.1.4",
    "intro": "El cobro automático de ventas con muchas cuotas ya se programa en Stripe.",
    "grupos": [
      {
        "titulo": "Ventas y cobros",
        "items": [
          {
            "titulo": "Ventas con más de 8 cuotas en el cobro automático",
            "texto": "Stripe no admite planes tan largos y rechazaba la venta entera. Ahora se programan las 8 próximas cuotas y las demás entran solas a medida que se van cobrando. En la ficha de la venta, esas cuotas dicen «Se programa sola más adelante».",
            "roles": [
              "admin",
              "superadmin",
              "gestor"
            ]
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.3",
    "fecha": "2026-12-16",
    "titulo": "Versión 3.1.3",
    "intro": "Arreglo del cobro automático de cuotas: el plan vuelve a llegar a Stripe.",
    "grupos": [
      {
        "titulo": "Ventas y cobros",
        "items": [
          {
            "titulo": "El cobro automático de cuotas vuelve a programarse en Stripe",
            "texto": "Al encender el cobro automático de una venta con la tarjeta ya guardada, Stripe rechazaba el plan de cuotas y no se programaba ningún cobro. Ya se programa: las próximas cuotas se cobrarán solas en su fecha. Si dos cuotas vencen el mismo día, se programa la primera y la ficha avisa de la otra para que le cambies la fecha.",
            "roles": [
              "admin",
              "superadmin",
              "gestor"
            ]
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.2",
    "fecha": "2026-12-16",
    "titulo": "Versión 3.1.2",
    "intro": "Qué roles de Moodle cuentan como tutora, elegido campus a campus desde la pantalla, y los cursos de Moodle de cada tutor en su ficha.",
    "grupos": [
      {
        "titulo": "Moodle y tutores",
        "items": [
          {
            "titulo": "Qué roles cuentan como tutora",
            "texto": "En Integraciones › Moodle, cada campus elige qué roles de sus cursos cuentan como tutora, además de «Profesor» y «Profesor sin edición». Por ejemplo, «Gestor»: quien está así en un curso ya ve en «Mi campus» sus alumnos y lo que tiene por corregir.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/integraciones?seccion=moodle",
            "boton": "Ir a Integraciones"
          },
          {
            "titulo": "Los cursos de Moodle de cada tutor",
            "texto": "En la ficha de un tutor, campus a campus, los cursos de Moodle en los que está matriculado, con su rol en cada uno y si ese rol cuenta como tutora.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/tutores",
            "boton": "Ir a Tutores"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.1",
    "fecha": "2026-12-15",
    "titulo": "Versión 3.1.1",
    "intro": "De qué web entró cada prospecto, en su ficha y en Reportes; el país del formulario cuando la dirección no lo dice, y una fecha propuesta cuando se teclea mal el mes de una factura.",
    "grupos": [
      {
        "titulo": "Prospectos",
        "items": [
          {
            "titulo": "De qué web entró",
            "texto": "En la ficha del prospecto, debajo del nombre, pone por qué web entró: «entró por mx.fonoaprende.com». Sale de la dirección del formulario; si no la hay (Make, WhatsApp o la carga inicial), no se pone nada.",
            "roles": [
              "gestor",
              "lider_equipo",
              "admin",
              "superadmin"
            ],
            "ruta": null
          },
          {
            "titulo": "Reportes por subdominio",
            "texto": "En Reportes, «Por subdominio de entrada» cuenta prospectos, convertidos, ventas, vendido y cobrado de cada web (psikoaprende.com, mxn.psikoaprende.com, col.…). Con el botón de al lado se vuelve a verlo por país.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/informes",
            "boton": "Ir a Reportes"
          },
          {
            "titulo": "El país, también desde el formulario",
            "texto": "Si la dirección por la que entró no dice el país, se toma el que puso el prospecto en el formulario. Y los que entran por mxn.psikoaprende.com cuentan como México.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": null
          }
        ]
      },
      {
        "titulo": "Facturas",
        "items": [
          {
            "titulo": "«¿Querías poner…?» al cambiar la fecha",
            "texto": "Si al cambiar la fecha de una factura se teclea mal el mes (13/02 en vez de 13/12) y no cabe en la serie, el CRM propone la fecha que sí cabe y la pone con un botón. También en la última factura de la serie.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturas"
          }
        ]
      }
    ]
  },
  {
    "version": "3.1.0",
    "fecha": "2026-12-09",
    "titulo": "Versión 3.1.0",
    "intro": "Impagos con suspensión en Moodle (de serie apagada), cada cobro a su cuota, disputas con quién las lleva y facturas con la fecha del pago, sin esperar al DNI y sin huecos en la numeración.",
    "grupos": [
      {
        "titulo": "Cobros e impagos",
        "items": [
          {
            "titulo": "Impagos y suspensiones",
            "texto": "El día que vence una cuota sin pagar le llega un aviso a su comercial. Si pasan los días de margen (2 de serie) sin pago ni acuerdo, se suspende su cuenta del campus: no puede entrar, pero no se desmatricula ni se borra nada. Al pagar, vuelve a entrar solo. Cada campus se enciende aparte y todos empiezan apagados; arriba, «Cómo funciona» lo explica en tres pasos.",
            "captura": "impagos.jpg",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/impagos",
            "boton": "Ir a Impagos",
            "recorrido": "impagos"
          },
          {
            "titulo": "El correo que recibe el alumno",
            "texto": "En Impagos › Campus, «Ver el correo» enseña el correo que le llega al alumno el día que se le suspende y el día que vuelve a entrar, con la marca del campus y el correo de facturación al que tiene que escribir.",
            "captura": "correo-alumno.jpg",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/impagos",
            "boton": "Ver el correo"
          },
          {
            "titulo": "Acordar otra fecha de pago desde la ficha",
            "texto": "En la ficha del alumno, la tarjeta «Pagos y acceso al campus» dice si está suspendido, qué cuotas debe y su historial. «Acordar otra fecha» aplaza el aviso y la suspensión hasta ese día y, si ya estaba suspendido, le devuelve el acceso.",
            "captura": "acordar-fecha.jpg",
            "roles": [
              "gestor",
              "lider_equipo",
              "admin",
              "superadmin"
            ],
            "ruta": null
          },
          {
            "titulo": "Cada cobro a su cuota",
            "texto": "Cada pago de Stripe se enlaza solo a su venta y a la cuota pendiente más antigua. Admite que pague otra persona (un familiar, una empresa) y una pequeña diferencia de importe, y si un pago parece de una de tus ventas te llega un aviso. Los reembolsos y las disputas se marcan en su cuota. Si al registrar la venta ya pagó por Stripe, escribe lo pagado en la misma pregunta o pulsa «Lo pagó todo»: no se le vuelve a cobrar.",
            "captura": "cobro-cuota.jpg",
            "roles": [
              "gestor",
              "lider_equipo",
              "admin",
              "superadmin"
            ],
            "ruta": null
          },
          {
            "titulo": "Disputas, con quién la lleva",
            "texto": "El panel de disputas de todos los campus, con filtros, quién la lleva, notas y «respondida». A dirección le llega un aviso por correo de cada disputa nueva.",
            "captura": "disputas.jpg",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/disputas",
            "boton": "Ir a Disputas"
          },
          {
            "titulo": "Dar de baja al alumno desde su ficha",
            "texto": "Con «No pagará más» se cierran sus cuotas pendientes, y si hay una disputa abierta se ve ahí mismo.",
            "captura": "baja.jpg",
            "roles": [
              "gestor",
              "lider_equipo",
              "admin",
              "superadmin"
            ],
            "ruta": null
          }
        ]
      },
      {
        "titulo": "Facturas",
        "items": [
          {
            "titulo": "Sin DNI ni dirección se factura; sin ellos no sale",
            "texto": "Sin el DNI/NIF ni la dirección del cliente ya puedes registrar la venta y el cobro, emitir la factura (basta el nombre), editarla y cambiarle la fecha. Lo único que se bloquea es que la factura salga: para descargarla o enviarla al cliente, «Completar datos» con un NIF de verdad (nada de «0000» ni valores de relleno).",
            "captura": "nif.jpg",
            "roles": [
              "gestor",
              "lider_equipo",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturas"
          },
          {
            "titulo": "La numeración en orden, y huecos si hacen falta",
            "texto": "Si falta un número en una serie, lo avisa (con «Refrescar»), y antes de emitir te dice si vas a dejar un hueco. ¿Una fecha mal? «Cambiar fecha» en la fila de la factura, sin pedir el DNI: si choca con la factura anterior de la serie, te ofrece moverla también. Y si la fecha no cabe en su número pero sí en un hueco, te ofrece «Usar la 2026/0348 con fecha 08/12»: número y fecha en un solo guardado. ¿Te faltan facturas por meter? Pon a mano un número más alto, hasta 20 por delante, y quedan libres los de en medio: el CRM solo comprueba que la fecha quepa entre la anterior y la siguiente.",
            "captura": "numeracion.jpg",
            "roles": [
              "gestor",
              "lider_equipo",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturas"
          },
          {
            "titulo": "Cada factura, con la fecha de su pago",
            "texto": "La fecha de la factura es la del pago, salvo en la proforma. El cobro de Stripe se factura solo al momento y sin enviarse; a la cola solo va si algo lo impide. El manual sale de la cola con su fecha aunque lo registres días después (los del fin de semana, el lunes). Si la serie ya va por un día posterior, sale con la fecha de la última y te lo dice.",
            "captura": "automatica.jpg",
            "roles": [
              "gestor",
              "lider_equipo",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas/automatica",
            "boton": "Ir a Factura automática"
          },
          {
            "titulo": "Conciliación más lista",
            "texto": "Propone el cobro del mismo importe y el mismo día, y al fusionar dos fichas sus cargos se mueven con ellas.",
            "captura": "conciliacion.jpg",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/conciliacion",
            "boton": "Ir a Conciliación"
          }
        ]
      },
      {
        "titulo": "Equipo y conexiones",
        "items": [
          {
            "titulo": "Monitask, una conexión por sociedad",
            "texto": "Cada sociedad conecta su propia cuenta de Monitask en Integraciones, con los pasos explicados en la misma tarjeta.",
            "captura": "monitask.jpg",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/integraciones?seccion=monitask",
            "boton": "Ir a Monitask"
          },
          {
            "titulo": "Integraciones, más clara",
            "texto": "Un panel con todas las conexiones a la vista y en qué estado está cada una.",
            "captura": "integraciones.jpg",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/integraciones?seccion=moodle",
            "boton": "Ir a Integraciones"
          },
          {
            "titulo": "Las mismas pantallas en los dos CRM",
            "texto": "Mi cuenta, Notificaciones, Tutores, la Cola del día, el Proceso y el menú de usuario se ven y funcionan igual en los dos CRM.",
            "captura": "pantallas.jpg",
            "roles": [
              "gestor",
              "lider_equipo",
              "admin",
              "superadmin"
            ],
            "ruta": null
          }
        ]
      },
      {
        "titulo": "Tutoras y campus",
        "items": [
          {
            "titulo": "Subir al campus",
            "texto": "Las tutoras redactoras montan el contenido de sus cursos de Moodle desde el CRM: eligen el curso y el módulo, y suben un archivo, un vídeo (archivo o enlace de YouTube o Vimeo), un enlace, una página, una tarea con fecha de entrega, un H5P o un SCORM, visible ya u oculto hasta revisarlo. «Ver recorrido» lo explica paso a paso.",
            "captura": "subir-campus.jpg",
            "roles": [
              "tutor_redactor",
              "soporte",
              "admin",
              "superadmin"
            ],
            "ruta": "/moodle/subir",
            "boton": "Ir a Subir al campus"
          }
        ]
      }
    ],
    "arreglos": [
      "Las fechas de cobros y facturas van en hora de España.",
      "Prospectos: «No tiene nombre» y la importación de hasta 500 filas.",
      "El resumen semanal de cursos pendientes sale el lunes a su hora.",
      "Tutores, Mi campus y avisos: tres fallos menores corregidos.",
      "«Asignar pendientes» y la baja de una gestora solo reparten prospectos abiertos: nunca ventas ni descartados.",
      "Una compra automática en la web ya no se apunta a ninguna gestora: queda «sin gestora»."
    ]
  },
  {
    "version": "3.0.0",
    "fecha": "2026-11-24",
    "titulo": "Versión 3.0.0",
    "intro": "Moodle dentro del CRM, tutoras redactoras, recorridos que solo se abren al pulsar (y «Ver recorrido» en cada novedad) y facturación más clara.",
    "grupos": [
      {
        "titulo": "Moodle",
        "items": [
          {
            "titulo": "Aviso si un Moodle se queda a medio actualizar",
            "texto": "Si el Moodle de un campus se actualiza solo y se queda con la actualización a medias (y el campus sin entrar), te llega un aviso en la campana y la tarjeta Moodle de Integraciones dice desde cuándo, de qué versión a cuál y qué hay que hacer para terminarla.",
            "roles": ["admin", "superadmin"],
            "ruta": "/finanzas/integraciones?seccion=moodle",
            "boton": "Ir a la conexión del campus"
          },
          {
            "titulo": "Todo lo de Moodle, en un solo sitio del menú",
            "texto": "Un apartado «Moodle» en el menú con Mi campus, Consultas, los cursos y alumnos de cada campus, el curso de Moodle de cada producto, los cursos pendientes, los diplomas y la conexión del campus. Cada uno ve lo mismo que antes: solo cambia de sitio. «Cursos y alumnos» enseña los cursos del campus elegido arriba (con «Todos», la lista de campus) y ya cuenta los campus conectados en Integraciones.",
            "roles": ["admin", "superadmin"],
            "ruta": "/conexion/moodle",
            "boton": "Ir a Cursos y alumnos",
            "recorrido": "menu-bloques"
          },
          {
            "titulo": "«Mi campus» para las tutoras",
            "texto": "Tus alumnos con su % hecho, las dudas por contestar, las entregas por corregir y los cursos por desarrollar, en una sola pantalla.",
            "roles": ["tutor", "tutor_redactor", "admin", "superadmin"],
            "ruta": "/mis-cursos/campus",
            "boton": "Ir a Mi campus",
            "recorrido": "mi-campus"
          },
          {
            "titulo": "Responder y corregir desde Mi campus",
            "texto": "Arriba, las consultas por responder, que se contestan ahí mismo, y las entregas por corregir, la más antigua primero: «Corregir» abre la entrega para poner la nota y el comentario. Con varios campus, se ven todos juntos o se eligen uno o varios. También para las tutoras redactoras.",
            "roles": ["tutor", "tutor_redactor", "admin", "superadmin"],
            "ruta": "/mis-cursos/campus",
            "boton": "Ir a Mi campus",
            "recorrido": "mi-campus"
          },
          {
            "titulo": "El chat del campus, en Consultas",
            "texto": "Las dudas que el alumno escribe en el chat de Moodle llegan a Consultas y se contestan desde el CRM; la respuesta sale en Moodle a nombre de la tutora. Se enciende campus a campus, al conectar el plugin.",
            "roles": ["tutor", "admin", "superadmin"],
            "ruta": "/consultas",
            "boton": "Ir a Consultas",
            "recorrido": "consultas-chat"
          },
          {
            "titulo": "Cada producto con su curso de Moodle",
            "texto": "En «Cursos de Moodle» eliges el curso de cada producto, y avisa de los vendidos sin curso. «Probar conexión» dice qué le falta al Moodle de cada campus.",
            "roles": ["admin", "superadmin", "soporte"],
            "ruta": "/productos/cursos-moodle",
            "boton": "Ir a Cursos de Moodle",
            "recorrido": "cursos-producto"
          },
          {
            "titulo": "Matrícula automática",
            "texto": "Con el primer pago, el CRM programa la matrícula del alumno en su curso para el día antes del inicio. Por eso la fecha de inicio del curso es obligatoria al cerrar la venta. Llega campus a campus: hasta entonces, la matrícula sigue a mano.",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas",
            "recorrido": "cursos-producto"
          },
          {
            "titulo": "El avance del alumno en su ficha",
            "texto": "En la pestaña «Campus» de la ficha del cliente: último acceso, % hecho, notas y estado de cada curso. Su recorrido, con «Ver recorrido» dentro de la pestaña.",
            "roles": ["gestor", "admin", "superadmin"]
          }
        ]
      },
      {
        "titulo": "Formaciones y alumnos",
        "items": [
          {
            "titulo": "Formaciones con sus módulos",
            "texto": "En Productos › Formaciones se crea y se edita cada formación: tipo, horas, precio, fechas, sus módulos con el temario y sus tutoras. Los módulos son los que imprime el diploma.",
            "roles": ["admin", "superadmin", "soporte"],
            "ruta": "/productos/formaciones",
            "boton": "Ir a Formaciones"
          },
          {
            "titulo": "Alumnos activos por formación",
            "texto": "En cada formación, sus alumnos activos, terminados y de baja; de los activos, quién va al día, quién tiene cuotas pendientes y quién está en impago. En la lista, las columnas «Activos» y «Con impago». Cada gestora ve los suyos.",
            "roles": ["gestor", "lider_equipo", "admin", "superadmin"],
            "ruta": "/productos/formaciones",
            "boton": "Ir a Formaciones"
          },
          {
            "titulo": "Dar de baja al alumno",
            "texto": "En la ficha de la venta: fecha, motivo (desistimiento, baja voluntaria, impago u otro) y nota. Desde esa fecha deja de contar como activo. Se puede deshacer y queda en el historial. No anula facturas ni cobros, ni le da de baja en Moodle.",
            "roles": ["gestor", "lider_equipo", "admin", "superadmin"],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "El curso de Moodle, desde la formación (preparado)",
            "texto": "En Integraciones › Moodle se elige la categoría de cursos, diplomados y másteres de cada campus, y la ficha de la formación enseña el nombre corto y las secciones que tendrá el curso. El botón «Crear en Moodle» se enciende cuando el plugin nuevo llegue a los campus.",
            "roles": ["admin", "superadmin"],
            "ruta": "/productos/formaciones",
            "boton": "Ir a Formaciones"
          }
        ]
      },
      {
        "titulo": "Equipo",
        "items": [
          {
            "titulo": "Tutoras redactoras",
            "texto": "Las tutoras redactoras tienen su tablero aparte y su ficha; el tablero se filtra por equipo.",
            "roles": ["admin", "superadmin", "tutor_redactor"],
            "ruta": "/tareas",
            "boton": "Ir a Tareas",
            "recorrido": "tablero"
          },
          {
            "titulo": "Rol nuevo: Líder de equipo",
            "texto": "Para quien lleva un equipo comercial sin ser administradora: ve lo suyo y lo de las gestoras de su equipo (prospectos, ventas, la cola y el ranking en «Cómo voy», con su propio puesto) puede pasar un prospecto a otra de su equipo, repartir una venta entre su equipo y ve el informe mensual de su equipo. Nada de administración. Se da en Usuarios, y su equipo se elige en su ficha.",
            "roles": ["lider_equipo", "admin", "superadmin"],
            "ruta": "/",
            "boton": "Ir al Dashboard"
          },
          {
            "titulo": "Recorridos, solo cuando los pides",
            "texto": "Ningún recorrido se abre solo. «Recorrido», arriba, abre el de la pantalla en la que estás o el general de tu rol, y «Ver recorrido» está en Ventas, Finanzas, Clientes, la ficha del prospecto y La cola del día.",
            "roles": ["gestor", "admin", "superadmin"]
          },
          {
            "titulo": "Lo completado, en «Qué ha pasado hoy»",
            "texto": "Los recordatorios que se completan salen en la actividad del día.",
            "roles": ["gestor", "admin", "superadmin"]
          },
          {
            "titulo": "Soporte: abrir, responder y resolver un ticket",
            "texto": "Pulsa un ticket y se abre su ficha: lo que se contó, la URL, los adjuntos y la conversación, con su caja para responder (y «Nota interna», que solo lee el equipo). El estado se cambia con un desplegable y, al pasarlo a «Resuelto», pide la solución, que queda en el ticket y le llega a quien lo reportó. La página Soporte ya tiene la lista, con filtros, buscador y los tiempos de respuesta y de cierre. Al abrir uno se ve y se elige el campus (o «General»), y quien lo apunta por otra persona dice quién lo reporta.",
            "roles": ["gestor", "lider_equipo", "admin", "superadmin", "soporte"],
            "ruta": "/soporte",
            "boton": "Ir a Soporte",
            "recorrido": "soporte"
          }
        ]
      },
      {
        "titulo": "Facturas",
        "items": [
          {
            "titulo": "Facturación automática, encendida",
            "texto": "Desde el 24/11, en todos los campus. Al entrar un cobro, el alumno recibe un correo con un formulario para sus datos fiscales. Al contestarlo, la factura sale sola, con el número siguiente de la serie, y le llega en PDF. A los 7 días sin respuesta sale con su ficha si está completa; si no, el cobro se queda en la cola y te avisamos. Las cuotas reutilizan los mismos datos.",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/finanzas/facturas/automatica",
            "boton": "Ir a Facturación automática",
            "recorrido": "facturacion-automatica"
          },
          {
            "titulo": "«Enviar factura automáticamente: Sí / No» y «Enviar a este correo»",
            "texto": "Al registrar la venta (también al crear un link de pago), en la ficha de la venta y en la cola de facturación. Sí, de serie: el CRM le manda el PDF. No: la factura se emite igual, pero no se manda y lleva «No se envía automáticamente: la envía la gestora». El correo del alumno sale ya relleno: «Confirmar» o «Editar»; el formulario y el PDF van a ese.",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "Dónde se ve: Facturas › Facturación automática",
            "texto": "Los formularios enviados, contestados y vencidos; las facturas que salieron solas, con su número y a qué correo fue el PDF; y las que necesitan a una persona (en revisión, posible duplicada…), con su motivo y qué hacer. La administración ve además la auditoría y su «Pasada en seco».",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/finanzas/facturas/automatica",
            "boton": "Ir a Facturación automática"
          },
          {
            "titulo": "Aviso de posible duplicada más claro",
            "texto": "Dice de quién es la otra factura y en qué se parece: la misma venta, el mismo NIF o el mismo nombre. Si es otra, «Es otra, emitir igualmente».",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturación"
          },
          {
            "titulo": "Nadie valida ni paga su propia factura",
            "texto": "En las facturas del mes de vendedoras y colaboradores, quien la emite no puede validarla ni marcarla como pagada: lo hace otra persona.",
            "roles": ["admin", "superadmin"],
            "ruta": "/finanzas/facturas-colaboradores",
            "boton": "Ir a Facturas de colaboradores",
            "recorrido": "facturas-colaboradores"
          },
          {
            "titulo": "El envío de la factura, solo administración",
          "texto": "«Enviar factura automáticamente: Sí / No» y «Enviar a este correo» ya solo los ven las administradoras. La gestora carga en la venta los datos de la persona para la factura (documento, dirección, ciudad, código postal y país; si llegaron por la admisión, salen rellenos). Sin cobro no sale ninguna factura: la factura es siempre de lo cobrado.",
          "roles": ["gestor", "lider_equipo", "admin", "superadmin"],
          "ruta": "/finanzas/ventas",
          "boton": "Ir a Ventas"
        },
        {
          "titulo": "La cola de facturación, por campus",
            "texto": "Con «Todos los proyectos» la cola sale separada por campus, y lo que no factura la automática sale marcado «A mano». Si un cobro anterior frena el turno, la cola dice cuál. Al registrar un cobro, la ficha de la venta ya no se cierra y sigue el botón «Emitir ya la factura de este cobro».",
            "roles": ["gestor", "lider_equipo", "admin", "superadmin"],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturas"
          },
          {
            "titulo": "«Devolver a la cola de facturación»",
            "texto": "Si emitiste mal una factura de tus ventas (datos del cliente vacíos, a quien no era) y todavía no se ha enviado, «Devolver a la cola» la borra con su motivo, que queda en el Registro. Su cobro vuelve a «Pendientes de facturar» y la factura automática de esa venta queda en pausa («En pausa: corrige los datos y emítela»): al corregir los datos fiscales en la venta, la buena sale sola con el mismo número. Solo si es la última de su serie; si no, pide a administración que la anule.",
            "roles": ["gestor", "lider_equipo", "admin", "superadmin"],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturas",
            "recorrido": "devolver-factura-a-cola"
          },
          {
            "titulo": "La apostilla, en la venta y en la factura",
            "texto": "Al crear la venta, en «Adicionales», marca «Apostilla de La Haya» y su precio (lo puedes cambiar). Suma al total de la venta, sin descuento, cuenta en lo cobrado y en tu comisión, y sale en la factura como una línea aparte de la formación, con el mismo IVA. Se puede añadir luego desde la ficha de la venta; si la venta ya tenía facturas, se cobra aparte («Registrar su cobro») y lleva su propia factura. Su ficha en «Apostillas» se abre sola, y esa pantalla ya explica cada paso y qué toca hacer.",
            "roles": ["gestor", "lider_equipo", "admin", "superadmin"],
            "ruta": "/clientes/apostillas",
            "boton": "Ir a Apostillas",
            "recorrido": "apostillas"
          }
        ]
      },
      {
        "titulo": "La web y Google",
        "items": [
          {
            "titulo": "Google Analytics: lo que pasa antes del prospecto",
            "texto": "Una pantalla nueva en Publicidad › Google Analytics: las visitas de la web de cada campus por día, por canal y por página de entrada, junto a los prospectos y las ventas que salen de ellas. Así se ve si un curso no vende porque no lo visita nadie o porque entran y no piden información.",
            "roles": ["admin", "superadmin"],
            "ruta": "/google-analytics",
            "boton": "Ir a Google Analytics"
          },
          {
            "titulo": "Tráfico orgánico con Search Console",
            "texto": "En Publicidad › Tráfico orgánico, lo que Google enseña de cada web: clics, impresiones y posición, por página y por búsqueda, y si las páginas de las formaciones están indexadas.",
            "roles": ["admin", "superadmin"],
            "ruta": "/trafico-organico",
            "boton": "Ir a Tráfico orgánico"
          },
          {
            "titulo": "Conectar Google desde Integraciones",
            "texto": "En Integraciones, cada campus tiene su tarjeta de Google Analytics y de Search Console: se sube la cuenta de Google del campus, se elige la propiedad y se prueba. La clave nunca se vuelve a enseñar.",
            "roles": ["admin", "superadmin"],
            "ruta": "/finanzas/integraciones?seccion=moodle",
            "boton": "Ir a Integraciones"
          }
        ]
      },
      {
        "titulo": "Ventas, prospectos y facturas",
        "items": [
          {
            "titulo": "Ventas compartidas, también en Ventas",
            "texto": "El filtro «Reparto» (solo las compartidas o sin compartir) está también en Ventas, y lo siguen todas las tarjetas: el resumen, los cursos más vendidos, la evolución y los países. Una venta compartida le sigue contando la mitad a cada gestora.",
            "roles": [
              "gestor",
              "lider_equipo",
              "admin",
              "superadmin"
            ],
            "ruta": "/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "Los filtros se quedan al volver",
            "texto": "En Finanzas › Ventas, Ventas y Análisis de ventas, los filtros se guardan en la dirección de la página: al recargar, al volver de la ficha de una venta o al pasar el enlace a otra persona, se abre con los mismos filtros.",
            "roles": [
              "gestor",
              "lider_equipo",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "De dónde viene cada prospecto",
            "texto": "Al entrar por un formulario, por el botón de WhatsApp o por Make, el prospecto guarda de dónde viene (las UTM, la página de la que llega y el clic de Google, Meta o TikTok) y sale ya con su canal. En Reportes los canales son siempre los mismos, y en la ficha, «Origen y UTMs» enseña también el clic de TikTok.",
            "roles": [
              "gestor",
              "lider_equipo",
              "admin",
              "superadmin"
            ],
            "ruta": "/informes",
            "boton": "Ir a Reportes"
          },
          {
            "titulo": "Eliminar una factura emitida por error",
            "texto": "Si una factura se emitió por error, no se ha enviado, no tiene cobro y es la última de su serie, administración la puede eliminar con su motivo, y queda en el Registro. Si no cumple todo eso, se anula con su abono, como siempre.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturas"
          }
        ]
      },
      {
        "titulo": "Webs de otros países",
        "items": [
          {
            "titulo": "Prospectos de webs de otros países, con su país y su programa",
            "texto": "Si un campus tiene webs en otros países o idiomas, se añaden en Productos › WooCommerce, en «Otras webs del catálogo», cada una con su país, e «Importar ahora» trae sus programas. El prospecto que entra por una de esas webs sale con su país y con su programa, aunque llegue en inglés o en francés. En el Catálogo y en la ficha, cada programa de esas webs lleva su país.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/productos/woocommerce",
            "boton": "Ir a WooCommerce"
          },
          {
            "titulo": "Cada país, a su propio flujo",
            "texto": "En Conexión › Asignación de leads, cada país puede tener su propio destino: el escenario de Make que contesta al alumno en su idioma. El prospecto de ese país va a su destino con la misma gestora; los demás siguen como hasta ahora. Si el formulario no dice de qué web viene, el país sale de la sede («Enviado desde …»). Mientras no se configure nada, todo funciona igual que hoy.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/conexion/asignacion-leads",
            "boton": "Ir a Asignación de leads"
          }
        ]
      },
      {
        "titulo": "Moodle y tutores",
        "items": [
          {
            "titulo": "Supervisión de tutores",
            "texto": "Con el permiso «Supervisar tutores», en Mi campus sale la pestaña «Supervisión de tutores»: la carga de cada tutor de tus campus, su Mi campus (consultas por responder, entregas por corregir y lo que tiene por desarrollar), lo que redactan en Moodle y sus tareas. Solo se mira: no se puede tocar nada.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/mis-cursos/campus",
            "boton": "Ir a Mi campus"
          },
          {
            "titulo": "«Avisar al tutor», con la marca del campus",
            "texto": "En Comisiones de tutores, «Avisar al tutor» manda el correo con la plantilla y la marca del campus, deja anotado quién lo mandó y cuándo, y avisa si ya se le mandó ese mes. Si los correos a tutores están parados, se ve la vista previa y no sale nada.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/tutores/comisiones",
            "boton": "Ir a Comisiones"
          },
          {
            "titulo": "Mi campus cuenta como Moodle",
            "texto": "Las entregas por corregir y los alumnos de cada tutora salen como los enseña Moodle: según los grupos del curso y de cada tarea, y sin contar como alumnas a las personas del equipo.",
            "roles": [
              "tutor",
              "tutor_redactor",
              "admin",
              "superadmin"
            ],
            "ruta": "/mis-cursos/campus",
            "boton": "Ir a Mi campus"
          },
          {
            "titulo": "Los avisos se retiran solos",
            "texto": "El aviso de entregas de 48 h, el de la carga, los de consultas «cerca del plazo» y «fuera de plazo», y el de un Moodle a medio actualizar desaparecen de la campana en cuanto ya están atendidos.",
            "roles": [
              "tutor",
              "admin",
              "superadmin"
            ]
          }
        ]
      },
      {
        "titulo": "Diplomas",
        "items": [
          {
            "titulo": "El diploma, en la ficha del alumno",
            "texto": "En la ficha del cliente, la tarjeta «Diploma» dice si se le pidieron los datos y hasta cuándo, si los ha contestado y si el diploma ya está emitido y enviado. En Diplomas › Pendientes, a quien aún no ha contestado se le ve «Esperando al alumno».",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/clientes/matriculas/diplomas",
            "boton": "Ir a Diplomas"
          },
          {
            "titulo": "Enviar varios diplomas a la vez",
            "texto": "En Diplomas › Emitidos se marcan varios y «Enviar al alumno» los manda de una vez. Los que ya se enviaron, los revertidos y los que no tienen correo se quedan fuera, y se dice por qué.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/clientes/matriculas/diplomas",
            "boton": "Ir a Diplomas"
          }
        ]
      },
      {
        "titulo": "Usuarios y correo",
        "items": [
          {
            "titulo": "El cambio de correo, en la ficha del usuario",
            "texto": "En la ficha del usuario se ve si tiene un cambio de correo pendiente (a qué dirección, hasta cuándo vale y cuántos intentos lleva) y los anteriores, y se puede anular. El código no se ve nunca.",
            "roles": [
              "soporte",
              "superadmin"
            ],
            "ruta": "/configuracion",
            "boton": "Ir a Configuración"
          },
          {
            "titulo": "Varios buzones de correo",
            "texto": "En Correos › Buzones se conectan, se prueban y se quitan los buzones que lee la Bandeja (facturación, soporte, admisiones…), sin tocar el servidor. La contraseña se guarda cifrada y no se vuelve a ver. En la Bandeja se elige de qué buzón leer.",
            "roles": [
              "admin",
              "superadmin",
              "soporte"
            ],
            "ruta": "/correos",
            "boton": "Ir a Correos",
            "recorrido": "correos"
          }
        ]
      },
      {
        "titulo": "Marketing y Claude",
        "items": [
          {
            "titulo": "Meta Ads dice qué pasa",
            "texto": "Si los datos no se pueden cargar, lo dice y ofrece «Reintentar», en vez de enseñar «Sin campañas». Y se distingue «no hay cuenta conectada» de «todavía no hay datos».",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/meta-ads",
            "boton": "Ir a Meta Ads"
          },
          {
            "titulo": "El aviso de Meta, a quien puede arreglarlo",
            "texto": "El aviso de que la conexión con Meta falla o está a punto de caducar ya solo llega a quien puede volver a conectar la cuenta de ese campus.",
            "roles": [
              "admin",
              "superadmin"
            ]
          },
          {
            "titulo": "Aviso los lunes si una web cae en Google",
            "texto": "Cada lunes, si los clics o las impresiones de Google de una web caen mucho contra la semana anterior, llega un aviso a la campana. En Tráfico orgánico se ve arriba la semana contra la anterior, y las búsquedas y las páginas se bajan en CSV.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/trafico-organico",
            "boton": "Ir a Tráfico orgánico"
          },
          {
            "titulo": "Feedback, en CSV",
            "texto": "En el panel de Feedback, las respuestas filtradas por campus y periodo se bajan en CSV: fecha, campus, gestora, motivo, puntuación y comentario, sin datos de contacto.",
            "roles": [
              "gestor",
              "lider_equipo",
              "admin",
              "superadmin"
            ],
            "ruta": "/informes/feedback",
            "boton": "Ir a Feedback"
          },
          {
            "titulo": "Claude lee Search Console y Google Analytics",
            "texto": "Desde el conector del CRM, Claude consulta lo que guarda Search Console (lo más buscado, la evolución por semanas y la comparación con el periodo anterior) y Google Analytics 4 de cada campus.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/conexion/mcp",
            "boton": "Ir a Conexión → MCP"
          }
        ]
      },
      {
        "titulo": "Links de pago",
        "items": [
          {
            "titulo": "La venta nace con el link",
            "texto": "Al crear un link desde un prospecto, su venta queda creada a tu nombre, pendiente de cobro (en cuotas, con su plan), y el prospecto pasa a «Convertido». Si caduca o se anula sin pagarse, te avisamos y decides tú. En la venta, «Link de pago usado» une el cobro de Stripe aunque pagara con otro correo.",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/links-pago",
            "boton": "Ir a Links de pago",
            "recorrido": "links-pago"
          }
        ]
      },
      {
        "titulo": "Recorridos",
        "items": [
          {
            "titulo": "«Ver recorrido» desde Novedades",
            "texto": "Cada novedad que tiene recorrido trae su botón «Ver recorrido»: te lleva a la pantalla y te la enseña paso a paso. Solo se abre al pulsarlo.",
            "roles": ["gestor", "admin", "superadmin", "tutor", "tutor_redactor"]
          },
          {
            "titulo": "Consultas y el chat del campus",
            "texto": "Recorrido nuevo: las pendientes y su color, buscar, contestar y «Leer el campus ahora».",
            "roles": ["tutor", "admin", "superadmin"],
            "ruta": "/consultas",
            "boton": "Ir a Consultas",
            "recorrido": "consultas-chat"
          },
          {
            "titulo": "Conciliación de facturas y cobros",
            "texto": "Recorrido nuevo: campus y mes, facturas sin cobro, cobros sin factura y «Enlazar todas las seguras».",
            "roles": ["admin", "superadmin"],
            "ruta": "/finanzas/conciliacion/facturas",
            "boton": "Ir a Conciliación",
            "recorrido": "conciliacion-facturas"
          },
          {
            "titulo": "Códigos promocionales y links creados en Stripe",
            "texto": "El recorrido de Links de pago enseña ya los links creados directamente en Stripe y sus cobros por vincular, y el de Integraciones, los códigos promocionales.",
            "roles": ["admin", "superadmin"],
            "ruta": "/links-pago",
            "boton": "Ir a Links de pago",
            "recorrido": "links-pago"
          },
          {
            "titulo": "El tablero, también de las redactoras, y el avance del alumno",
            "texto": "El recorrido del tablero enseña el filtro «Equipo de trabajo» (desarrollo o tutoras redactoras), y la pestaña «Campus» de la ficha del cliente tiene el suyo.",
            "roles": ["admin", "superadmin", "tutor_redactor"],
            "ruta": "/tareas",
            "boton": "Ir a Tareas",
            "recorrido": "tablero"
          },
          {
            "titulo": "Más pantallas con «Ver recorrido»",
            "texto": "Tienen su recorrido Seguimiento de fin de mes, Conexión, Banco y Actividad de WhatsApp, Correos, Tutores, el proceso comercial, Convocatorias, Duplicados, Solicitud de admisión y las pantallas de Consultas (alumnos, carga, tutores, métricas y respuestas).",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos/seguimiento",
            "boton": "Ir a Seguimiento",
            "recorrido": "seguimiento-fin-de-mes"
          }
        ]
      },
      {
        "titulo": "Lo nuevo del 3 de diciembre",
        "items": [
          {
            "titulo": "Cada cuota, con su factura",
            "texto": "En la ficha de la venta, el plan de cuotas enseña la factura de cada cuota (se abre en PDF), «Emitir factura» si falta, o «Sin factura hasta que se cobre». Al cobrar una cuota o registrar un abono, antes de guardar, el CRM dice qué documento va a salir y por qué.",
            "roles": [
              "gestor",
              "lider_equipo",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "Lo que no puedes hacer, en gris",
            "texto": "Un botón para el que no tienes permiso ya no desaparece: sale apagado y, al pulsarlo, dice qué permiso falta y quién te lo puede dar.",
            "roles": [
              "gestor",
              "lider_equipo",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          },
          {
            "titulo": "Moodle avisa si un campus se desconecta",
            "texto": "Si el Moodle de un campus deja de aceptar la conexión con el CRM, llega un aviso a la campana. Lleva a la tarjeta del campus en Integraciones, que dice qué pasó y cómo renovar la conexión ahí mismo.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/integraciones?seccion=moodle",
            "boton": "Ir a la conexión del campus"
          },
          {
            "titulo": "Un solo aviso por tutora",
            "texto": "Las consultas de alumnos cerca del plazo ya no llenan la campana con un aviso por consulta: llega uno solo por tutora y campus, con cuántas le quedan, y baja al responder.",
            "roles": [
              "tutor",
              "tutor_redactor",
              "admin",
              "superadmin"
            ],
            "ruta": "/consultas",
            "boton": "Ir a Consultas"
          },
          {
            "titulo": "La cuenta de Moodle, en la ficha de cada persona",
            "texto": "En Usuarios, la ficha de cada persona tiene el bloque «Cuenta de Moodle por campus»: si tiene cuenta en cada campus, y si su correo del CRM no es el de Moodle, la cuenta se busca por su correo de Moodle y se enlaza desde ahí.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/configuracion",
            "boton": "Ir a Configuración"
          },
          {
            "titulo": "Copia de las facturas que se envían",
            "texto": "Cada factura o presupuesto que sale al cliente, con «Enviar factura» o con la factura automática, manda además una copia con el mismo PDF al correo de facturación de su empresa.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturas"
          },
          {
            "titulo": "«Ver recorrido» en Email, Formularios, Widget web, Meta Ads y Google Analytics",
            "texto": "Esas cinco pantallas tienen ya su recorrido: pulsa «Ver recorrido» arriba y te explica cada parte paso a paso.",
            "roles": [
              "admin",
              "superadmin"
            ]
          }
        ]
      }
    ],
    "arreglos": [
      "La paginación de Prospectos cabe en el móvil.",
      "Una factura hecha a mano se une sola al cobro del mismo importe, y ese cobro ya no frena la cola.",
      "Feedback: una fecha imposible en el filtro ya no da error, los días se cuentan en hora de Madrid, los campus de pruebas no suman y ya no se escribe a prospectos de campus desactivados.",
      "Feedback: la encuesta se puede rellenar con el teclado y con lector de pantalla, el correo sale también en texto plano y el CSV dice cuándo se envió cada uno.",
      "Los avisos de Moodle de una cuenta o una matrícula suspendida ya no hablan en masculino de todas.",
      "En el móvil, el botón del rayo ya no tapa lo último de la ficha del cliente.",
      "En Diplomas, «Aprobar y emitir», «Rechazar» y «Editar» se ven siempre, aunque la tabla no quepa.",
      "La tabla de Actividad (Monitask) cabe en el móvil.",
      "El CRM ya no satura los campus: las consultas a Moodle salen poco a poco, para que el campus no se caiga con «Database connection failed».",
      "En el Registro, un admin de campus ya no puede saber si un correo es de otra persona al pedir un cambio de correo.",
      "En Reportes, «Campus y país de entrada» cuenta a cada gestora su mitad de una venta compartida, no la venta entera.",
      "La líder de equipo ve «Eliminar» en los prospectos de su equipo que no tienen venta.",
      "Formaciones: el orden de los módulos se guarda 1, 2, 3… y ya no cambia al volver a guardar.",
      "Tareas, Usuarios y el Manual usan los colores del diseño, también en modo oscuro.",
      "Links de pago: al añadir cuotas, las nuevas vuelven a su día (29, 30 o 31) después de febrero en vez de quedarse en el 28, y con ellas las fechas de cobro en Stripe.",
      "En Ventas, toda la fila abre la venta, y las cifras ya no se cortan en pantallas de 1280 px.",
      "En la ficha del prospecto, la cabecera ya no aplasta el nombre: se lee entero a cualquier tamaño.",
      "Una venta creada con un link de pago cuenta el día de su primer cobro, no el del link: ya no sale «500 € cobrados y 0 ventas».",
      "Ventas compartidas: los cuatro informes que aún daban la venta entera a las dos gestoras cuentan ya solo la parte de cada una.",
      "Abrir por enlace la venta, la cuota o el pago de otra gestora responde «no encontrada», como si no existiera.",
      "Entrar en el chat de WhatsApp sin tenerlo activado dice «No tienes acceso», sin errores; y el superadmin sin WhatsApp ya no ve su tarjeta ni provoca errores en Webhooks y Links de pago.",
      "Los iconos de la aplicación cargan bien desde cualquier pantalla."
    ]
  },
  {
    "version": "2.9.8",
    "fecha": "2026-11-23",
    "titulo": "Versión 2.9.8",
    "intro": "Links de pago completos: cuotas con sus fechas, moneda y códigos, links de Stripe, embudo y seguimiento.",
    "grupos": [
      {
        "titulo": "Links de pago",
        "items": [
          {
            "titulo": "Cuotas con las fechas que elijas",
            "texto": "Al crear un link «En cuotas» eliges la fecha de cada cuota, y puedes poner otro importe, un descuento o una inicial más las cuotas. Con Stripe conectado para cobros automáticos, Stripe cobra cada cuota en su fecha; si no, el asistente te dice por qué.",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/links-pago",
            "boton": "Ir a Links de pago",
            "recorrido": "links-pago"
          },
          {
            "titulo": "La moneda de cada campus y códigos promocionales",
            "texto": "Cada link sale en la moneda de su campus. Los códigos de campaña, con su fecha límite, se encienden campus a campus en Integraciones › Links de pago.",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/links-pago",
            "boton": "Ir a Links de pago",
            "recorrido": "integraciones-stripe"
          },
          {
            "titulo": "Links creados directamente en Stripe",
            "texto": "Los links hechos en Stripe también entran al CRM, en «Creados en Stripe». Sus cobros que no se sabe de qué venta son esperan en «Cobros de Stripe por vincular» hasta que eliges la venta.",
            "roles": ["admin", "superadmin"],
            "ruta": "/links-pago",
            "boton": "Ir a Links de pago",
            "recorrido": "links-pago"
          },
          {
            "titulo": "Embudo y seguimiento de los links sin pagar",
            "texto": "El embudo cuenta los links creados, abiertos y pagados, y las cuotas cobradas, por gestora y por campus. Un link que no se paga avisa a su gestora y se puede renovar; cada link enseña su estado. Se manda también desde el chat de WhatsApp o en una secuencia de correo.",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/links-pago",
            "boton": "Ir a Links de pago",
            "recorrido": "links-pago"
          },
          {
            "titulo": "«FALTA CONECTAR STRIPE»",
            "texto": "En un campus sin la clave de Stripe, el asistente lo dice nada más abrirlo y lleva a Integraciones para conectarla.",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/links-pago",
            "boton": "Ir a Links de pago",
            "recorrido": "links-pago"
          }
        ]
      },
      {
        "titulo": "Facturas y Conciliación",
        "items": [
          {
            "titulo": "«Emitir ya la factura de este cobro»",
            "texto": "Al registrar una venta o un cobro puedes emitir su factura en el momento, sin esperar a la cola.",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturación",
            "recorrido": "cola-facturacion"
          },
          {
            "titulo": "Conciliación de facturas, cobros y cargos de Stripe",
            "texto": "Facturas sin cobro, cobros sin factura y cargos de Stripe sin enlazar, por campus y mes, para enlazarlos o crear la venta.",
            "roles": ["admin", "superadmin"],
            "ruta": "/finanzas/conciliacion",
            "boton": "Ir a Conciliación",
            "recorrido": "conciliacion-facturas"
          }
        ]
      }
    ],
    "arreglos": [
      "Un webhook de Stripe sin cuerpo ya no se anota como rechazo de Stripe."
    ]
  },
  {
    "version": "2.9.7",
    "fecha": "2026-11-23",
    "titulo": "Versión 2.9.7",
    "intro": "El menú, por permiso.",
    "grupos": [],
    "arreglos": [
      "El menú enseña cada pantalla a quien tiene su permiso, sea cual sea su rol.",
      "Productos: se ven los de todos los campus, para registrar la venta o el link de pago de un alumno de otro campus. Crear y editar productos sigue siendo solo en los campus de cada uno."
    ]
  },
  {
    "version": "2.9.6",
    "fecha": "2026-11-23",
    "titulo": "Versión 2.9.6",
    "intro": "Versión de paridad con ISEIE.",
    "grupos": [],
    "arreglos": ["Misma versión que el CRM de ISEIE, que arregla allí el menú de «Links de pago». Aquí no cambia nada."]
  },
  {
    "version": "2.9.5",
    "fecha": "2026-11-23",
    "titulo": "Versión 2.9.5",
    "intro": "El país de los clientes, de verdad.",
    "grupos": [],
    "arreglos": [
      "Un prospecto nuevo ya no nace «de España»: el país lo pone su ficha, el formulario de datos fiscales o el prefijo de su teléfono; si no se sabe, se pide al facturar.",
      "Corregido el país de los prospectos que figuraban como España con teléfono de otro país y sin DNI ni código postal español."
    ]
  },
  {
    "version": "2.9.4",
    "fecha": "2026-11-23",
    "titulo": "Versión 2.9.4",
    "intro": "El país del cliente en las facturas.",
    "grupos": [],
    "arreglos": [
      "Las facturas ya no ponen «España» al final de la dirección de un cliente de otro país: el país sale de su ficha o, si no lo tiene, del prefijo de su teléfono; si no hay ninguno, se pide al emitir.",
      "Corregidas las facturas ya emitidas que salieron con «España» siendo de clientes de fuera."
    ]
  },
  {
    "version": "2.9.3",
    "fecha": "2026-11-20",
    "titulo": "Versión 2.9.3",
    "intro": "Arreglo del enlace a la venta al registrarla.",
    "grupos": [],
    "arreglos": [
      "Al registrar una venta con link de pago, «Verlos en la venta» abre la ficha de la venta (antes llevaba a una página que no existía)."
    ]
  },
  {
    "version": "2.9.2",
    "fecha": "2026-11-20",
    "titulo": "Versión 2.9.2",
    "intro": "El link de pago, en tres pasos: curso, pago único o cuotas, y crear.",
    "grupos": [
      {
        "titulo": "Links de pago",
        "items": [
          {
            "titulo": "Crear un link de pago sin buscar a nadie",
            "texto": "«Crear link de pago»: eliges el curso, «Pago único» o «En cuotas» (cuántas) y pulsas «Crear link». No hace falta poner el nombre: cuando el alumno paga, el CRM busca su ficha por el correo (o la crea, a tu nombre) y le apunta la venta.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/links-pago",
            "boton": "Ir a Links de pago"
          },
          {
            "titulo": "En cuotas, Stripe cobra solo cada mes",
            "texto": "Con «En cuotas», el link cobra la primera y guarda la tarjeta del alumno; las demás las cobra Stripe sola una vez al mes, y cada cobro salda su cuota en la venta. Si el campus aún no puede cobrar cuotas solas, el asistente te dice por qué.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/links-pago",
            "boton": "Ir a Links de pago"
          }
        ]
      }
    ],
    "arreglos": []
  },
  {
    "version": "2.9.1",
    "fecha": "2026-11-20",
    "titulo": "Versión 2.9.1",
    "intro": "Arreglo de facturación de cuotas.",
    "grupos": [],
    "arreglos": [
      "Una cuota cobrada por Stripe en una venta a plazos sale otra vez en la cola de facturación aunque la venta tuviera una factura por el total: si las cuotas ya llevan su factura, cada cobro lleva la suya."
    ]
  },
  {
    "version": "2.9.0",
    "fecha": "2026-11-19",
    "titulo": "Versión 2.9.0",
    "intro": "Cobro automático de las cuotas con Stripe: el alumno paga la primera y Stripe cobra las demás en las fechas que pactaste.",
    "grupos": [
      {
        "titulo": "Links de pago",
        "items": [
          {
            "titulo": "Cobro automático de las cuotas",
            "texto": "Al registrar una venta a plazos o en «Generar plan de pago», marca «Cobrar automáticamente con Stripe en las fechas de las cuotas». Solo se manda el link de la primera cuota: al pagarlo, Stripe guarda la tarjeta y cobra las demás solas en las fechas que hayas puesto con el alumno. Cada cobro salda su cuota en el CRM. Si cambias una fecha o un importe, se cambia también en Stripe.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "Si un cobro falla",
            "texto": "Te avisa el CRM y al alumno le llega por correo el link de esa cuota. Si fue por falta de fondos, se reintenta una vez a los pocos días. En la ficha de la venta ves la tarjeta (las últimas cifras), qué cuotas cobrará Stripe y cuáles fallaron.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "Se enciende por campus",
            "texto": "Un admin lo activa en Integraciones › Links de pago, «Cobro automático de las cuotas con Stripe», y elige a los cuántos días se reintenta un cobro fallido.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/integraciones?seccion=moodle",
            "boton": "Ir a Integraciones"
          }
        ]
      }
    ],
    "arreglos": []
  },
  {
    "version": "2.8.4",
    "fecha": "2026-11-19",
    "titulo": "Versión 2.8.4",
    "intro": "Resumen de todo lo nuevo de hoy: links de pago de Stripe con plan de cuotas, facturación más fácil de corregir y recorridos guiados al día.",
    "grupos": [
      {
        "titulo": "Links de pago de Stripe",
        "items": [
          {
            "titulo": "El link sale al registrar la venta",
            "texto": "Al registrar una venta («Convertir lead»), deja marcado «Generar link de pago de Stripe». Si paga de una vez, sale un link por lo que queda por pagar. Si va a plazos, sale un link por cada cuota, con su importe y la fecha que pongas tú. Al terminar te los da todos listos para copiar y mandar al alumno.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "La inicial también por link",
            "texto": "Con «Parcial», marca «La inicial se paga con link de pago» si el alumno aún no la ha pagado: la inicial va como cuota 1 de hoy con su link, y cada cuota lleva el suyo. Cuando paga un link, se salda esa cuota.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "«Generar plan de pago» en cada venta",
            "texto": "En la ficha de la venta y en la lista de Ventas («Link» y «Plan»): un link por cada cuota pendiente, y «Copiar todos» con el mensaje para el alumno. Los links quedan guardados en la ficha de la venta y del prospecto para volver a buscarlos.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "«Links de pago» en el menú",
            "texto": "Todos tus links con su estado (pendiente, abierto, pagado, caducado o anulado), para copiarlos o anularlos. Todo link va con su venta: si el prospecto no tiene ninguna, primero se registra la venta.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/links-pago",
            "boton": "Ir a Links de pago"
          }
        ]
      },
      {
        "titulo": "Facturación",
        "items": [
          {
            "titulo": "Las gestoras corrigen cualquier factura de su campus",
            "texto": "Ves todas las facturas de tus campus y puedes editarlas (datos del cliente, concepto, IVA y fechas), anularlas con su abono y borrarlas. Una factura emitida solo se borra si se emitió por error; si era buena, se anula y sale su abono. El número no cambia.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturación"
          },
          {
            "titulo": "La numeración, siempre seguida",
            "texto": "El número de la factura o proforma al registrar una venta sigue el de las facturas y no se puede saltar ningún número de la serie.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturación"
          },
          {
            "titulo": "«Ventas sin factura», sin las que ya tienen proforma",
            "texto": "Una venta con su proforma ya cuenta como facturada y no sale en la lista de ventas sin factura.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturación"
          }
        ]
      },
      {
        "titulo": "Recorridos guiados",
        "items": [
          {
            "titulo": "Links de pago y facturas, con su recorrido al día",
            "texto": "En «Links de pago», en la ficha de la venta y en Facturación, «Ver recorrido» enseña paso a paso lo nuevo: el link al registrar la venta, el plan de pago y cómo corregir, anular o borrar una factura.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/links-pago",
            "boton": "Ver el recorrido"
          }
        ]
      }
    ],
    "arreglos": [
      "El aviso de prospecto nuevo trae lo que rellenó en el formulario (programa, mensaje y página).",
      "«Links de pago» sale activo en el menú (antes, «Próximamente»)."
    ]
  },
  {
    "version": "2.8.3",
    "fecha": "2026-11-19",
    "titulo": "Versión 2.8.3",
    "intro": "La inicial también por link de pago, y cada link con su venta.",
    "grupos": [
      {
        "titulo": "Links de pago",
        "items": [
          {
            "titulo": "La inicial, con su link, y las cuotas, con el suyo",
            "texto": "Al registrar una venta a plazos, en «Parcial» deja marcado «La inicial se paga con link de pago»: la inicial va como cuota 1 de hoy con su link y cada cuota con el suyo, en la fecha que pongas (por ejemplo, el 25 de cada mes). Al registrar la venta te los da todos para copiar.",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "Todo link de pago va con su venta",
            "texto": "Ya no se crean links «sin venta»: si el prospecto no tiene ninguna, primero se registra la venta (y al registrarla sale el link).",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/links-pago",
            "boton": "Ir a Links de pago"
          }
        ]
      }
    ],
    "arreglos": [
      "El número de la factura o proforma al registrar una venta sigue la numeración de las facturas y no se puede saltar: la serie de CEDIA se había quedado en 27500 y ya está otra vez en su número."
    ]
  },
  {
    "version": "2.8.2",
    "fecha": "2026-11-19",
    "titulo": "Versión 2.8.2",
    "intro": "El link de pago sale al registrar la venta.",
    "grupos": [
      {
        "titulo": "Links de pago",
        "items": [
          {
            "titulo": "Genera el link de pago al registrar la venta",
            "texto": "Al registrar una venta, deja marcado «Generar link de pago de Stripe»: si va fraccionada, sale un link por cada cuota con su importe y su fecha; si no, un link por lo que queda por pagar. Al terminar te los da listos para copiar y mandar al alumno, y quedan en la ficha de la venta y en la del prospecto para volver a buscarlos.",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          }
        ]
      }
    ],
    "arreglos": [
      "«Links de pago» sale activo en el menú (antes, «Próximamente»)."
    ]
  },
  {
    "version": "2.8.0",
    "fecha": "2026-11-19",
    "titulo": "Versión 2.8.0",
    "intro": "Links de pago de Stripe a mano: en el menú, en cada venta y con plan de pago por cuotas.",
    "grupos": [
      {
        "titulo": "Links de pago",
        "items": [
          {
            "titulo": "«Links de pago» en el menú",
            "texto": "Una pantalla con todos tus links (creados, abiertos, pagados, caducados) y el botón «Crear link de pago». El asistente busca al alumno, te deja elegir a cuál de sus ventas va el link y te propone lo que le queda por pagar.",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/links-pago",
            "boton": "Ir a Links de pago"
          },
          {
            "titulo": "Generar plan de pago",
            "texto": "En una venta con cuotas, «Generar plan de pago» crea un link de Stripe por cada cuota pendiente, con su importe y su fecha. «Copiar todos» te deja el mensaje listo para mandárselo al alumno. Cuando paga un link, se salda esa cuota.",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "Los botones, donde los buscas",
            "texto": "«Crear link de pago» arriba en la ficha del prospecto y en la de la venta, y «Link» y «Plan» en cada venta por cobrar de la lista de Ventas.",
            "roles": ["gestor", "admin", "superadmin"],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          }
        ]
      }
    ],
    "arreglos": []
  },
  {
    "version": "2.7.7",
    "fecha": "2026-11-19",
    "titulo": "Versión 2.7.7",
    "intro": "Las gestoras corrigen, anulan y borran cualquier factura de su campus.",
    "grupos": [
      {
        "titulo": "Facturación",
        "items": [
          {
            "titulo": "Las gestoras corrigen cualquier factura",
            "texto": "Las gestoras ven todas las facturas de su campus y pueden editarlas (datos del cliente, concepto, IVA y fechas), anularlas con su abono y borrarlas. Borra una factura emitida solo si se emitió por error; si era buena, anúlala. El número de la factura no cambia.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturación"
          }
        ]
      }
    ],
    "arreglos": [
      "El recorrido «Anular una factura» ya enseña «Editar» y la papelera, en vez de decir que una factura emitida no se toca."
    ]
  },
  {
    "version": "2.7.5",
    "fecha": "2026-11-19",
    "titulo": "Versión 2.7.5",
    "intro": "Quien lleva la facturación ve todas las facturas, y administración corrige también las emitidas.",
    "grupos": [
      {
        "titulo": "Facturación",
        "items": [
          {
            "titulo": "Quien tiene acceso a Facturación ve todas las facturas",
            "texto": "Si tienes acceso a Facturación, ves todas las facturas de tus campus, no solo las de tus ventas: la lista, las tarjetas de arriba, cada factura y su PDF. Las tarjetas suman lo mismo que ves en la lista.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturación"
          },
          {
            "titulo": "Administración corrige las facturas emitidas y sus fechas",
            "texto": "Admin y superadmin tienen «Editar» y «Cambiar fechas» también en las facturas ya emitidas, para poner la fecha en que se registró cada una. El número de la factura no cambia.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturación"
          }
        ]
      }
    ],
    "arreglos": []
  },
  {
    "version": "2.7.3",
    "fecha": "2026-11-19",
    "titulo": "Versión 2.7.3",
    "intro": "El aviso de prospecto nuevo trae lo que rellenó en el formulario.",
    "grupos": [
      {
        "titulo": "Prospectos",
        "items": [
          {
            "titulo": "El aviso de prospecto nuevo trae lo que rellenó en el formulario",
            "texto": "El correo que te avisa de un prospecto nuevo dice ahora el programa que le interesa, su mensaje, la página desde la que escribió, por dónde entró y el resto de lo que rellenó. Si solo dejó su teléfono por WhatsApp, también lo dice.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          }
        ]
      }
    ],
    "arreglos": []
  },
  {
    "version": "2.7.2",
    "fecha": "2026-11-19",
    "titulo": "Versión 2.7.2",
    "intro": "Llegan los links de pago de Stripe y las disputas, cada cobro salda su cuota, las facturas emitidas se anulan con su motivo, las vendedoras tienen su factura del mes y hay recorridos guiados en las pantallas de cobros. Desde esta versión, MultiCRM y CRM ISEIE llevan el mismo número.",
    "grupos": [
      {
        "titulo": "Cobros con Stripe",
        "items": [
          {
            "titulo": "Links de pago",
            "texto": "Desde la ficha del prospecto o de la venta puedes crear un link de pago de Stripe, copiarlo y mandárselo al alumno. Cuando paga, el cobro entra solo en su venta. Si la venta no existe, se crea a tu nombre. Los links caducan solos y se pueden anular. Cada campus ya tiene su clave de Stripe puesta: no hay que configurar nada para empezar.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          },
          {
            "titulo": "Configurar los links de pago",
            "texto": "En Integraciones, cada campus tiene su apartado «Links de pago»: la clave de Stripe con la que se crean, sus reglas (caducidad, moneda) y la dirección del aviso de Stripe, con un botón para copiarla.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/integraciones?seccion=moodle",
            "boton": "Ir a Integraciones"
          },
          {
            "titulo": "Disputas de Stripe",
            "texto": "Cuando un alumno reclama un pago a su banco, aparece en Finanzas › Disputas de Stripe, por empresa y campus, con el plazo para responder. Los admins reciben un aviso en la campana al entrar una y cuando quedan pocos días.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/disputas",
            "boton": "Ir a Disputas"
          },
          {
            "titulo": "Cada cobro salda su cuota",
            "texto": "Al apuntar un cobro, se salda la primera cuota pendiente, con su fecha y su importe. Si el cobro parece repetido, avisa antes de guardarlo. En la ficha de la venta puedes enlazar un pago de Stripe con su cobro, para que no quede suelto.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "Pagos de Stripe, solo de tus campus",
            "texto": "Pagos Stripe enseña, sincroniza y deja asociar solo los cargos de los campus que llevas.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/pagos-stripe",
            "boton": "Ir a Pagos Stripe"
          }
        ]
      },
      {
        "titulo": "Ventas y facturas",
        "items": [
          {
            "titulo": "Aviso de venta repetida",
            "texto": "Si vas a crear una venta del mismo alumno y el mismo programa que otra que ya existe, el CRM te avisa antes. Si de verdad es otra venta, puedes seguir, y queda apuntado quién lo decidió.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "Una factura emitida ya no se borra ni se cambia",
            "texto": "Una factura emitida no se puede borrar ni cambiar. Si hay que dejarla sin efecto, se anula indicando el motivo y sale su abono. Queda apuntado quién la anuló y por qué.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturas"
          },
          {
            "titulo": "Tu factura del mes",
            "texto": "Los colaboradores, y las vendedoras que facturan a la empresa, tienen su factura del mes en «Mi factura»: la revisan y la suben desde ahí.",
            "roles": [
              "colaborador",
              "tutor_redactor"
            ],
            "ruta": "/mi-factura",
            "boton": "Ir a Mi factura"
          },
          {
            "titulo": "Validar antes de pagar",
            "texto": "Las facturas de colaboradores y vendedoras se validan antes de pagarlas: se ve cuáles están validadas y cuáles esperan.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas-colaboradores",
            "boton": "Ir a Facturas de colaboradores"
          }
        ]
      },
      {
        "titulo": "Para todos",
        "items": [
          {
            "titulo": "Recorridos guiados",
            "texto": "En Integraciones, en la ficha de la venta, en Facturas y en Pagos Stripe hay un botón «Ver recorrido» que te enseña la pantalla paso a paso. La primera vez sale solo. También funciona en el móvil.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/integraciones?seccion=moodle",
            "boton": "Ver en Integraciones"
          },
          {
            "titulo": "El menú, por bloques",
            "texto": "El menú está ordenado por bloques de uso: Hoy, Comercial, Captación y publicidad, Académico, Finanzas… Cada uno sigue viendo lo mismo que antes, solo que más fácil de encontrar.",
            "roles": [],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "Mi campus",
            "texto": "Las tutoras tienen en «Mi campus» sus alumnos, el % hecho, las dudas, las entregas por corregir y los cursos por desarrollar.",
            "roles": [
              "tutor",
              "tutor_redactor"
            ],
            "ruta": "/mis-cursos/campus",
            "boton": "Ir a Mi campus"
          }
        ]
      }
    ],
    "arreglos": [
      "Las direcciones de los avisos (webhooks) que enseña Integraciones llevan la dirección completa del CRM.",
      "Reportes, Comisiones y Por cobrar cuentan lo cobrado a partir de los pagos apuntados.",
      "El CRM ya no pide al servidor lo que cada uno no puede ver: menos errores en segundo plano."
    ]
  },
  {
    "version": "2.6.0",
    "fecha": "2026-11-18",
    "titulo": "Versión 2.6.0",
    "intro": "Las consultas de los alumnos llegan al CRM, Soporte guarda los tickets, los cursos pendientes tienen su pantalla y Claude ya consulta los Moodle de los campus. Además, casi todas las pantallas se abren con «Todos los proyectos» o con una empresa, cada uno puede cambiar su correo con un código, lo cobrado de cada venta es exacto y hay una tanda de arreglos de seguridad y de cobros. Esto es lo que llega después de la 2.5.39.",
    "grupos": [
      {
        "titulo": "Para todos",
        "items": [
          {
            "titulo": "Cambiar tu correo",
            "texto": "Desde tu perfil puedes cambiar tu correo: te llega un código al correo nuevo y, al ponerlo, queda cambiado.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/perfil",
            "boton": "Ir a mi perfil"
          },
          {
            "titulo": "El buscador encuentra más",
            "texto": "El buscador (Ctrl K) encuentra sin acentos y por teléfono aunque tenga espacios, y también tutores, facturas de colaboradores, diplomas y cursos de Moodle. Solo enseña lo que cada uno puede abrir.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          }
        ]
      },
      {
        "titulo": "Consultas de alumnos",
        "items": [
          {
            "titulo": "Las dudas del campus, en el CRM",
            "texto": "Lo que los alumnos escriben al tutor en el campus (Moodle) entra en el menú Consultas: la bandeja, los alumnos sin mensajes, la carga de cada tutor y lo que se tarda en responder. Se responde desde el CRM y la respuesta llega al campus. Avisa cuando una consulta se acerca al plazo o se pasa de él.",
            "roles": [
              "tutor",
              "admin",
              "superadmin"
            ],
            "ruta": "/consultas",
            "boton": "Ir a Consultas"
          },
          {
            "titulo": "Cada campus, conectado una vez",
            "texto": "El campus se conecta en Finanzas → Integraciones con la dirección y la clave de su Moodle, marcando «Leer las consultas de este campus». Desde ese momento entran las consultas nuevas; lo anterior no se importa.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/integraciones?seccion=moodle",
            "boton": "Ir a Integraciones"
          }
        ]
      },
      {
        "titulo": "Soporte y cursos pendientes",
        "items": [
          {
            "titulo": "Los tickets de Soporte se guardan",
            "texto": "Lo que se manda desde Soporte queda guardado con sus pasos, lo que esperabas y lo que pasó, y llega a quien lo tiene que mirar con un aviso en la campana. Se ve el estado de cada ticket y cuánto se tarda en responder y en cerrarlo.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/soporte",
            "boton": "Ir a Soporte"
          },
          {
            "titulo": "Cursos pendientes",
            "texto": "Los cursos vendidos que aún no tienen fecha, por campus, con su tutora, la fecha comprometida y las alumnas que esperan. Avisa antes de la fecha y los lunes manda un resumen.",
            "roles": [
              "gestor",
              "tutor",
              "admin",
              "superadmin"
            ],
            "ruta": "/productos/pendientes",
            "boton": "Ir a Cursos pendientes"
          }
        ]
      },
      {
        "titulo": "«Todos los proyectos» y empresas",
        "items": [
          {
            "titulo": "Casi todas las pantallas, con «Todos» o una empresa",
            "texto": "Con «Todos los proyectos» o una empresa arriba ya se abren Seguimiento, Reportes, Facturas, Pagos Stripe, Nóminas y muchas más, sumando los campus que te tocan. Las que trabajan con un solo campus (Duplicados, Proceso comercial, Meta Ads, Moodle, Chat IA) te dejan elegirlo dentro de la propia pantalla, sin cambiar el de arriba.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "El filtro de campus sigue a la empresa",
            "texto": "En Prospectos, el filtro de campus enseña solo los de la empresa elegida arriba, y con «Todos» deja fuera los campus de pruebas.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          },
          {
            "titulo": "«Nuevo tutor» con una empresa arriba",
            "texto": "Ya no hace falta cambiar a un campus para dar de alta a un tutor: el formulario pide el campus y enseña los cursos de su catálogo.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/tutores",
            "boton": "Ir a Tutores"
          }
        ]
      },
      {
        "titulo": "Reportes y cifras",
        "items": [
          {
            "titulo": "Actividad por comercial",
            "texto": "En Reportes y en el Dashboard: lo que ha hecho cada gestora en el periodo (contactos, pasos y ventas) y de dónde llegó cada prospecto, ChatGPT incluido.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/informes",
            "boton": "Ir a Reportes"
          },
          {
            "titulo": "Una sola tasa de cierre",
            "texto": "La tasa de cierre se calcula igual en todas partes, con su «¿de dónde sale?», y el baremo que dice si es buena o mala se puede cambiar. Además, «¿dónde ponemos el dinero?» compara canales y campañas, y Meta Ads llega del gasto hasta la venta cobrada.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/informes",
            "boton": "Ir a Reportes"
          },
          {
            "titulo": "«El equipo este mes», cada cifra con lo suyo",
            "texto": "Lo cobrado va con el número de cobros, y las ventas nuevas van aparte con lo vendido. El Dashboard enseña lo facturado y, al lado, lo cobrado: la misma cifra que en Prospectos y Clientes.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/",
            "boton": "Ir al Dashboard"
          },
          {
            "titulo": "«Productos vendidos», con los abonos aparte",
            "texto": "Cada programa enseña lo facturado, y las facturas rectificativas salen en su propia línea. Antes restaban dentro del programa y alguno salía en negativo o a cero. El total no cambia.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/",
            "boton": "Ir al Dashboard"
          },
          {
            "titulo": "«Programas más vendidos» dice su periodo",
            "texto": "La tarjeta dice el periodo que enseña («Este mes», «Últimos 30 días» o las fechas), en vez de «Histórico».",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          }
        ]
      },
      {
        "titulo": "Claude y la IA",
        "items": [
          {
            "titulo": "Claude consulta los Moodle",
            "texto": "El Claude conectado al CRM ve los cursos, los alumnos y los recursos de cada campus con su Moodle conectado, además de matrículas, catálogo, correos, WhatsApp, nóminas, clientes y la publicidad de Meta. Si un Moodle deja de responder, avisa.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/conexion/moodle",
            "boton": "Ir a Moodle"
          }
        ]
      },
      {
        "titulo": "Usuarios y accesos",
        "items": [
          {
            "titulo": "Dar de alta sin sorpresas",
            "texto": "Al dar de alta a alguien, el formulario dice antes qué roles no puedes dar y qué les falta, en vez de avisar al guardar.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/configuracion",
            "boton": "Ir a Configuración"
          },
          {
            "titulo": "El admin ve Claves, Documentos y Plantillas de email",
            "texto": "En Configuración, el admin ya entra en Claves (las de sus campus), Documentos y Plantillas de email. Guardar o borrar una clave sigue siendo de soporte.",
            "roles": [
              "admin"
            ],
            "ruta": "/configuracion/claves",
            "boton": "Ir a Claves"
          }
        ]
      },
      {
        "titulo": "Ventas, cobros y diplomas",
        "items": [
          {
            "titulo": "Lo cobrado de cada venta, exacto",
            "texto": "Lo cobrado de una venta es la suma de sus pagos registrados. Se han quitado los cobros que estaban apuntados dos veces (a mano y por Stripe), así que «lo cobrado» de Ventas y de los rankings baja: era dinero contado dos veces. Lo que no estaba claro queda en una lista para revisarlo, sin borrar nada.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "Ventas de varios cursos, con su nombre",
            "texto": "Las ventas con varios cursos se llaman por sus cursos («A + B»), sin «2x», y las que salen sin formación tienen su lista en Ventas.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/ventas",
            "boton": "Ir a Ventas"
          },
          {
            "titulo": "Pedidos de WooCommerce en el CRM",
            "texto": "Los pedidos de la tienda de cada campus pueden llegar al CRM y se enlazan con su prospecto. Se enciende campus a campus.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "«Pasar a pendientes» pregunta antes",
            "texto": "En Diplomas, si el alumno no tiene nota o le falta avance, «Pasar a pendientes» pide confirmarlo. Cada fila enseña cuántas tareas ha entregado.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/clientes/matriculas/diplomas",
            "boton": "Ir a Diplomas"
          },
          {
            "titulo": "Facturas de colaboradores: «No lo he recibido»",
            "texto": "El correo de factura pagada lleva el botón «No lo he recibido», y el enlace para subir la factura vale hasta el día 6 del mes siguiente.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "Tablero: historial por integrante",
            "texto": "El historial de tareas se puede ver persona a persona.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/tareas/historial",
            "boton": "Ir al historial"
          }
        ]
      }
    ],
    "arreglos": [
      "«Contactar» en la cola del día marca hecho el paso que enseñaba: la persona ya no vuelve a salir al recargar.",
      "El aviso de Stripe se acepta firmado: los cobros entran al momento, sin esperar al sondeo, y un mismo cargo solo se suma una vez.",
      "Cada uno ve y toca solo lo de sus campus también en Seguimiento, Reportes, Convocatorias, Duplicados, ventas, matrículas, facturas, metas, comisiones y tutores.",
      "El tutor ve solo lo suyo: sus cursos, sus consultas, sus mensajes y Novedades.",
      "La marca de arriba dice «360 CRM», y el Dashboard lleva sus tildes («Tu día de hoy», «Distribución», «Orígenes»…).",
      "Ningún enlace de dentro de las pantallas lleva a «Página no encontrada».",
      "Soporte sigue viendo Finanzas → Facturación.",
      "Los formularios del CRM avisan de todo lo que falta en un solo mensaje, y Escape cierra las ventanas.",
      "El programa de una venta es el del catálogo, no el nombre del cliente; las ventas viejas que lo tenían mal se han corregido, y las de varias líneas del mismo curso ya dicen de qué curso son.",
      "El tutorial de Plantillas de WhatsApp enseña sus cuatro pasos.",
      "Ventas ya no abre el submenú de Finanzas, y la cabecera se ve bien en el móvil.",
      "El enlace para subir la factura de colaborador vale hasta el día 6 del mes siguiente."
    ]
  },
  {
    "version": "2.5.19",
    "fecha": "2026-11-02",
    "titulo": "Versión 2.5.19",
    "intro": "El reparto de prospectos por actividad, las pulsaciones del botón de WhatsApp de las webs, las facturas de colaboradores en su moneda, el buscador nuevo y más seguridad: cada uno ve solo lo de sus campus. Esto es lo que ha llegado de la 2.5.0 a la 2.5.19.",
    "grupos": [
      {
        "titulo": "Prospectos y reparto",
        "items": [
          {
            "titulo": "Los prospectos se reparten por actividad",
            "texto": "Un prospecto nuevo va a una gestora que esté trabajando: la que ha tenido actividad en los últimos 5 minutos. Cada campus reparte aparte, y vale igual para lo que llega por Make que para los formularios que entran directos al CRM. Se mira y se ajusta en Conexión → Asignación de leads, por empresa o por campus.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/conexion/asignacion-leads",
            "boton": "Ir a Asignación de leads"
          },
          {
            "titulo": "Los formularios marcan los duplicados",
            "texto": "Si la persona ya estaba en el CRM, el prospecto nuevo sale unido al anterior como duplicado, también cuando entra por un formulario del propio CRM.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "De dónde llegó cada prospecto",
            "texto": "El correo «Resumen del día» dice si cada prospecto entró por un formulario, por WhatsApp o lo dio de alta alguien a mano.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "La gestora que está trabajando, sombreada",
            "texto": "En Prospectos se ve sombreada la gestora que está activa ahora mismo.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          }
        ]
      },
      {
        "titulo": "WhatsApp",
        "items": [
          {
            "titulo": "Cuántas veces se pulsa el botón de cada web",
            "texto": "Captación → WhatsApp cuenta las pulsaciones del botón de WhatsApp de cada web y las cruza con las altas que llegan por WhatsApp. Con una empresa o «Todos» arriba, salen sumadas.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/captacion/whatsapp",
            "boton": "Ir al botón de WhatsApp"
          },
          {
            "titulo": "Apuntar un contacto desde el chat",
            "texto": "Desde el chat se apunta una llamada, un correo, un WhatsApp o una nota. Lo que no es nota cuenta como contacto con la persona y como actividad para el reparto.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/whatsapp",
            "boton": "Abrir WhatsApp"
          },
          {
            "titulo": "WhatsApp → Actividad",
            "texto": "Si cada gestora responde: los chats que tiene, los respondidos, los que esperan respuesta y lo que tarda en contestar.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/whatsapp/actividad",
            "boton": "Ver la actividad"
          },
          {
            "titulo": "El saludo del botón de la web",
            "texto": "El mensaje que se escribe solo al pulsar el botón saluda a la gestora, en vez de «Hola, soy …».",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          }
        ]
      },
      {
        "titulo": "Finanzas",
        "items": [
          {
            "titulo": "Facturas de colaboradores en su moneda",
            "texto": "Cada empresa de la ficha del colaborador lleva su moneda, euros o dólares, y la factura del mes la hereda; al subirla se puede cambiar. Los totales se suman cada moneda por su lado, sin convertir.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas-colaboradores",
            "boton": "Ir a Facturas de colaboradores"
          },
          {
            "titulo": "«Este mes no facturo a esta empresa»",
            "texto": "Desde el enlace del correo, el colaborador avisa de que este mes no factura a una empresa. Ya no le llega el recordatorio del día 5 ni cuenta como pendiente. Se deshace desde el mismo enlace o subiendo la factura.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas-colaboradores",
            "boton": "Ir a Facturas de colaboradores"
          },
          {
            "titulo": "Facturación respeta las fechas",
            "texto": "Las tarjetas de arriba y «Ventas sin factura» cuentan solo lo de las fechas elegidas.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturación"
          }
        ]
      },
      {
        "titulo": "Buscar y pantallas",
        "items": [
          {
            "titulo": "El buscador (Ctrl K), nuevo",
            "texto": "Encuentra personas, productos, ventas por su número, facturas, tareas y usuarios. Da igual escribir con o sin tildes («gonzalez» encuentra «González») y los teléfonos se encuentran por sus cifras. Cada uno solo encuentra lo que puede abrir.",
            "roles": [
              "gestor",
              "admin",
              "superadmin",
              "soporte"
            ],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "Feedback abre con todo",
            "texto": "El panel de Feedback abre en «Desde siempre», también con «Todos los proyectos» arriba. Antes abría en «Este mes» y a principio de mes parecía vacío.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/informes/feedback",
            "boton": "Ir a Feedback"
          },
          {
            "titulo": "El tablero de tareas, por empresa",
            "texto": "Con una empresa o un campus arriba, el tablero, «Por revisar» y las cifras del equipo enseñan solo las tareas de esa empresa.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/tareas",
            "boton": "Abrir el tablero"
          },
          {
            "titulo": "Análisis IA para cualquier campus",
            "texto": "El análisis con IA sale para cualquier campus, y las pantallas ya no enseñan datos de ejemplo cuando no hay datos de verdad.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/informes/ia",
            "boton": "Ir a Análisis IA"
          }
        ]
      },
      {
        "titulo": "Seguridad",
        "items": [
          {
            "titulo": "Cada uno, solo lo de sus campus",
            "texto": "Prospectos, facturas y sus cifras enseñan solo los campus de quien mira: pedir los de otro campus da «sin acceso». El project manager y quien tiene la gestora como rol de más ven solo lo suyo.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          }
        ]
      }
    ],
    "arreglos": [
      "El botón de la cola del día ya no apunta contactos que la gestora no ha hecho.",
      "El PDF de una factura con caracteres raros en la dirección (como «n⁰») ya se descarga, se genera y se envía.",
      "La ficha de un producto ya carga: decía siempre «Producto no encontrado».",
      "Diplomas ya no desaparece del menú después de una actualización.",
      "Cada diploma de Certifex sale con el centro exacto de su campus.",
      "En el proceso comercial, las plantillas de cada paso salen al pulsarlo.",
      "En Facturas de colaboradores, una leyenda explica cada estado."
    ]
  },
  {
    "version": "2.4.5",
    "fecha": "2026-10-28",
    "titulo": "Versión 2.4.5",
    "intro": "Un permiso para cada acción, como en Shopify, y un solo tablero de tareas con filtros. Esto es lo que ha llegado de la 2.4.0 a la 2.4.5.",
    "grupos": [
      {
        "titulo": "Roles y permisos",
        "items": [
          {
            "titulo": "Un permiso para cada acción",
            "texto": "En Roles cada pantalla tiene sus casillas: ver, crear, editar, borrar… Cada rol trae las suyas de serie y a una persona se le pueden dar o quitar sueltas. Nadie puede dar un permiso que no tiene.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/configuracion/roles",
            "boton": "Ir a Roles"
          }
        ]
      },
      {
        "titulo": "Tareas",
        "items": [
          {
            "titulo": "Un solo tablero, con filtros",
            "texto": "Un tablero de cuatro columnas, sin bloques por persona. Arriba se elige Mis tareas, Mi equipo o Todo, y se filtra por persona, equipo, área, etiqueta, prioridad, campus o solo las vencidas. El periodo, por día, semana o mes.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/tareas",
            "boton": "Abrir el tablero"
          },
          {
            "titulo": "Cuándo se creó y cuándo se terminó",
            "texto": "Cada tarjeta lo dice, y la ficha de la tarea dice también quién la cerró y su fecha límite.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/tareas",
            "boton": "Abrir el tablero"
          },
          {
            "titulo": "«Todo» del mes para admin y superadmin",
            "texto": "Admin y superadmin ven todas las tareas del mes, y lo que no se cerró pasa solo al mes siguiente.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/tareas",
            "boton": "Abrir el tablero"
          },
          {
            "titulo": "El equipo de una tarea es el de quien la lleva",
            "texto": "Una tarea cuenta en el equipo de la persona que la lleva, no en el de quien la creó.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          }
        ]
      }
    ],
    "arreglos": [
      "El recorrido guiado ya no tapa la ficha de una tarea: «Crear tarea» vuelve a guardar, y los avisos dicen qué falta.",
      "«Nuevo proyecto» vuelve a dejar elegir la empresa."
    ]
  },
  {
    "version": "2.3.1",
    "fecha": "2026-10-26",
    "titulo": "Versión 2.3.1",
    "intro": "El tablero de tareas por empresa y con equipos, los correos de las tareas y más datos para el Claude conectado al CRM. Esto es lo que ha llegado con la 2.3.0 y la 2.3.1.",
    "grupos": [
      {
        "titulo": "Tareas",
        "items": [
          {
            "titulo": "Equipos con cargos y supervisor",
            "texto": "El tablero es por empresa. Cada equipo tiene cargos por nivel y un supervisor: cada uno se crea sus tareas y las puede dar a quien está por debajo en su equipo. Mover y comentar una tarea lo hacen quien la lleva, su supervisor y el superadmin.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/tareas",
            "boton": "Abrir el tablero"
          },
          {
            "titulo": "«Mi tablero»",
            "texto": "Junta lo que llevas, lo que supervisas y lo que creaste.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/tareas",
            "boton": "Abrir Mi tablero"
          },
          {
            "titulo": "Correo al cambiar de estado",
            "texto": "Cuando una tarea cambia de columna, avisa a quien la lleva, a su supervisor y a quien la creó. Varios cambios seguidos llegan en un solo correo.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "El resumen de la tarde",
            "texto": "De lunes a viernes, a las 18:00 de Venezuela, un correo con lo que hiciste hoy y lo que te falta, con lo vencido primero.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          }
        ]
      },
      {
        "titulo": "Claude conectado al CRM",
        "items": [
          {
            "titulo": "Publicidad y actividad por comercial",
            "texto": "Claude puede consultar las cuentas y las campañas de publicidad (solo admin y superadmin, y nunca enseña el token) y lo que ha hecho cada comercial entre dos fechas. Quien no es admin solo se ve a sí misma.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/conexion/mcp",
            "boton": "Ir a Conexión → MCP"
          }
        ]
      }
    ],
    "arreglos": [
      "La tabla de Usuarios ya no se sale por la derecha y la columna «Acciones» queda siempre a la vista."
    ]
  },
  {
    "version": "2.2.21",
    "fecha": "2026-10-26",
    "titulo": "Versión 2.2.21",
    "intro": "El DNI en los diplomas, emitir sin ser admin, los webhooks de cada empresa por separado y una tanda de arreglos en Facturación y en las sesiones. Esto es lo que ha llegado de la 2.2.9 a la 2.2.21.",
    "grupos": [
      {
        "titulo": "Diplomas de Certifex",
        "items": [
          {
            "titulo": "El DNI, obligatorio para emitir",
            "texto": "Se rellena en «Revisar datos antes de aprobar» o en «Nuevo diploma». Sin DNI, el diploma no se emite.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/clientes/matriculas/diplomas",
            "boton": "Ir a Diplomas"
          },
          {
            "titulo": "Emitir sin ser admin",
            "texto": "El permiso «Diplomas (Certifex) · Emitir» deja emitir a quien se le dé, por ejemplo a una gestora. Se da en Roles o en la ficha de la persona.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/configuracion/roles",
            "boton": "Ir a Roles"
          },
          {
            "titulo": "«Pasar a pendientes»",
            "texto": "En Diplomas y en Emisiones, para devolver una solicitud a pendientes sin perderla.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/clientes/matriculas/diplomas",
            "boton": "Ir a Diplomas"
          },
          {
            "titulo": "Diplomas sin ser admin",
            "texto": "Ver Diplomas ya no pide ser admin, y a una tutora se le pueden añadir formaciones de otro campus.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/clientes/matriculas/diplomas",
            "boton": "Ir a Diplomas"
          }
        ]
      },
      {
        "titulo": "Webhooks y Make",
        "items": [
          {
            "titulo": "Los envíos de cada empresa, aparte",
            "texto": "Los webhooks de una empresa no se ven desde otra, y desde un campus se ven los de los demás campus de su empresa.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/conexion/webhook-transferencias",
            "boton": "Abrir el webhook"
          },
          {
            "titulo": "«Enviar prueba» con datos reales",
            "texto": "La prueba sale con la misma forma que un aviso de verdad: campus, empresa, cuenta, quien la lanza y el importe de la transferencia. El aviso trae también los campos sueltos que esperan los escenarios de Make.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/conexion/webhook-transferencias",
            "boton": "Abrir el webhook"
          }
        ]
      },
      {
        "titulo": "Facturación",
        "items": [
          {
            "titulo": "Proforma y cola por campus",
            "texto": "«Emitir proforma» usa el campus de cada venta, y con una empresa arriba hay una cola por cada campus. Una venta con cobros dice «Cobrada · factúrala desde la cola».",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturación"
          },
          {
            "titulo": "«¿Ha pagado?» hay que elegirlo",
            "texto": "Al convertir un prospecto en venta ya no viene puesto «Sin pago»: hay que elegirlo, porque la forma de pago sola no apunta el cobro.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          }
        ]
      },
      {
        "titulo": "Meta Ads",
        "items": [
          {
            "titulo": "Solo ver, para el equipo",
            "texto": "Con el permiso «Meta Ads · Ver», se ven los anuncios de sus campus. Conectar, sincronizar y asociar siguen siendo de admin.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/meta-ads",
            "boton": "Ir a Meta Ads"
          }
        ]
      }
    ],
    "arreglos": [
      "Filtrar por gestora en el resumen de Ventas ya no da error.",
      "En «Editar» de un diploma ya no salen horas por módulo, solo las totales.",
      "Facturación vuelve al menú de las gestoras que facturan.",
      "Al cambiar el rol de alguien o desactivarlo, su sesión de antes deja de valer al momento.",
      "El Claude conectado como antes de la última actualización avisa una vez de que hay que volver a conectarlo."
    ]
  },
  {
    "version": "2.2.0",
    "fecha": "2026-10-16",
    "titulo": "Versión 2.2.0",
    "intro": "Los diplomas de Certifex, ya desde el CRM y con la firma del alumno, y una tanda de mejoras en Finanzas, reportes, usuarios y correos. Aquí está todo lo nuevo, con un botón para ir a cada pantalla.",
    "grupos": [
      {
        "titulo": "Diplomas de Certifex",
        "items": [
          {
            "titulo": "Aprobar, emitir y enviar los diplomas",
            "texto": "En Clientes → Diplomas ves lo que piden los alumnos desde Moodle y lo apruebas; Certifex emite el diploma con el temario de la formación. Emitir no escribe al alumno: el correo sale cuando pulsas «Enviar al alumno», después de ver el PDF. Las consultas de la web y las emisiones están en Matrículas → Certificaciones.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/clientes/matriculas/diplomas",
            "boton": "Ir a Diplomas"
          },
          {
            "titulo": "La firma del alumno, en el diploma",
            "texto": "Va impresa sobre «El interesado». Se coge la de su solicitud de admisión y, si no la tiene, la subes en «Revisar datos antes de aprobar»: una foto o un escaneo, y el CRM le quita el fondo y la recorta. En «Por decidir» cada fila dice «Con firma» o «Sin firma · Subir».",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/clientes/matriculas/diplomas",
            "boton": "Ir a Diplomas"
          },
          {
            "titulo": "Diploma nuevo de Psiko Aprende",
            "texto": "Los diplomas de Psiko Aprende salen con su diseño nuevo: el certificado con las firmas de dirección y de formación, y el plan de estudios con los módulos del curso, sus horas y el sello de ISEIE. Llevan su QR y su código de verificación.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/clientes/matriculas/diplomas",
            "boton": "Ir a Diplomas"
          },
          {
            "titulo": "Cada empresa numera sus diplomas",
            "texto": "El número de expediente lleva el prefijo de la empresa que expide y cuenta desde 000001: CEDIA-2026-000001 (Psiko, ISEIH, Fono, ISAEG, ISECD, ISEF e ISSLOGG), ISEIE-2026-000001, ICTESS-2026-000001 y LTS-2026-000001 (Academia IA).",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "El temario, desde la página del curso",
            "texto": "Antes de aprobar, «Sincronizar módulos con el producto» copia los módulos de la página del curso, y se pueden retocar a mano. Un nombre mal escrito se corrige sin revocar: mismo número de expediente y mismo QR, y queda anotado quién y por qué.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/clientes/matriculas/diplomas",
            "boton": "Ir a Diplomas"
          },
          {
            "titulo": "Nuevo diploma, desde el CRM",
            "texto": "Para quien no lo pide desde Moodle: «Nuevo diploma», eliges el campus, el cliente y la formación vendida, y queda en «Por decidir» para aprobarlo y emitirlo como los demás.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/clientes/matriculas/diplomas",
            "boton": "Ir a Diplomas"
          },
          {
            "titulo": "Diploma nuevo de ISEIH",
            "texto": "Los diplomas de ISEIH salen con su diseño nuevo: el certificado con las firmas de dirección y de formación, y el plan de estudios con sus módulos, sus horas y el sello de ISEIE, con su QR y su código de verificación.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/clientes/matriculas/diplomas",
            "boton": "Ir a Diplomas"
          },
          {
            "titulo": "Horas y temario en todo el catálogo",
            "texto": "Las formaciones ya traen sus horas y su temario, sacados de la página de cada curso. Si a alguna le faltan los módulos, el panel lo avisa en rojo para escribirlos antes de aprobar.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/clientes/matriculas/diplomas",
            "boton": "Ir a Diplomas"
          }
        ]
      },
      {
        "titulo": "Nuevo en el CRM",
        "items": [
          {
            "titulo": "El tablero del equipo",
            "texto": "Equipo de Desarrollo → Tablero: las tareas del equipo por áreas, con «Por revisar» para aprobar o devolver y «Configurar tablero» para las columnas, las áreas y los proyectos. Quién puede qué se cambia en Configuración → Roles.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/tareas",
            "boton": "Abrir el tablero"
          },
          {
            "titulo": "Facturas de colaboradores",
            "texto": "Los colaboradores suben su factura del mes en «Mi factura». En Finanzas → Facturas de colaboradores se revisan: enviadas, por pagar, pagadas e historial, con el desglose de cada una, «marcar pagada» y el ZIP del mes para administración.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas-colaboradores",
            "boton": "Ir a Facturas de colaboradores"
          },
          {
            "titulo": "Convocatorias",
            "texto": "Prospectos → Convocatorias: cada convocatoria de becas como una campaña, con su embudo y sus topes, y la beca de cada persona en su ficha.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos/convocatorias",
            "boton": "Ir a Convocatorias"
          }
        ]
      },
      {
        "titulo": "Finanzas",
        "items": [
          {
            "titulo": "El Dashboard cuenta lo facturado",
            "texto": "Las cifras del Dashboard, también las del equipo, son lo facturado, con una fila «Sin gestora» para las ventas que no tienen. En Ventas, las que aún no tienen ningún cobro salen aparte.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/",
            "boton": "Ir al Dashboard"
          },
          {
            "titulo": "Egresos, por empresa",
            "texto": "Un egreso puede ser de un campus, de toda una empresa o general (este, solo el super admin). La pantalla funciona igual en los dos CRM y cada uno ve solo lo de sus campus.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/egresos",
            "boton": "Ir a Egresos"
          },
          {
            "titulo": "Ingresos más limpio",
            "texto": "Los nombres de los cursos ya no salen con «&amp;», y los atajos de fecha («Hoy · Ayer · …») salen una sola vez.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/ingresos",
            "boton": "Ir a Ingresos"
          },
          {
            "titulo": "Una factura tapa un solo cobro",
            "texto": "Una factura sin cobro enganchado ya no da por facturados todos los cobros del mismo importe: solo uno.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "Buscar una factura por el alumno",
            "texto": "El buscador de Facturas encuentra también por el nombre y el correo del alumno de la venta: una factura a nombre de su empresa ya sale buscando a la persona.",
            "roles": [
              "admin",
              "superadmin",
              "gestor"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturas"
          },
          {
            "titulo": "El ranking separa de dónde viene lo cobrado",
            "texto": "En Reportes → Asesoras, «Cómo voy» y el correo semanal, cada gestora tiene su vendido, facturado, cobrado y pendiente por separado, y lo cobrado se parte en ventas del periodo, ventas anteriores (con la venta y su fecha) y cuotas. Las filas «Sin gestora» y «Total» cuadran con la tarjeta de cobrado.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/informes",
            "boton": "Ir a Reportes"
          },
          {
            "titulo": "«Tu semana», con lo tuyo",
            "texto": "El correo de cada lunes te enseña tus prospectos y tus ventas, no los del equipo, y de dónde viene lo que cobraste: ventas de la semana, ventas anteriores y cuotas.",
            "roles": [
              "gestor"
            ],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "Un cobro de Stripe no se queda suelto",
            "texto": "Si se borra un cobro y se vuelve a apuntar, el cargo de Stripe se engancha al nuevo al pulsar «Sincronizar».",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          }
        ]
      },
      {
        "titulo": "Conexión",
        "items": [
          {
            "titulo": "Aviso de cobros por transferencia o depósito",
            "texto": "En Conexión → «Webhook de transferencias» pulsas «Nuevo webhook» y pones la dirección que debe recibir los datos (Make, tu contabilidad, otro programa). Desde entonces, cada cobro apuntado por transferencia o depósito bancario manda sus datos ahí, solo. Se configura por empresa, y arriba se ve si ahora mismo se avisa a alguien. Con tarjeta, Stripe, Bizum o efectivo no sale nada.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/conexion/webhook-transferencias",
            "boton": "Abrir el webhook"
          }
        ]
      },
      {
        "titulo": "Usuarios y tutores",
        "items": [
          {
            "titulo": "Un admin con toda su empresa",
            "texto": "Al dar de alta o editar un admin, el super admin puede marcar «Todos los campus de esta empresa, también los que se creen». Sigue sin ver otras empresas ni gestionar usuarios.",
            "roles": [
              "superadmin"
            ],
            "ruta": "/configuracion",
            "boton": "Ir a Configuración"
          },
          {
            "titulo": "Contraseña de tutor y correo de un super admin",
            "texto": "La contraseña de un tutor la pueden poner el super admin y el admin (este, solo de sus campus). Un super admin puede cambiar el correo de otro super admin, y queda registrado.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/tutores",
            "boton": "Ir a Tutores"
          },
          {
            "titulo": "«Cobra desde» en Editar tutor",
            "texto": "La fecha desde la que cobra un tutor se cambia en «Editar tutor», también hacia atrás para que cuadre. Y lo que factura avisa cuando ya está todo pagado.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/tutores",
            "boton": "Ir a Tutores"
          }
        ]
      },
      {
        "titulo": "Correos y detalles",
        "items": [
          {
            "titulo": "Cada correo con la marca de su campus",
            "texto": "Los avisos al equipo (bienvenida, prospecto asignado o sin contactar, solicitudes de cambio, Google Ads…) usan la plantilla común con el logo del campus y salen con el nombre de su marca.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "Ningún enlace a «Página no encontrada»",
            "texto": "El buscador (Ctrl+K), los atajos y los avisos de la campana llevan siempre a una pantalla que existe. El filtro «Hoy» de Prospectos ya no salta a mañana por la noche en Latinoamérica.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          }
        ]
      }
    ]
  },
  {
    "version": "2.1.0",
    "fecha": "2026-10-07",
    "titulo": "Versión 2.1.0",
    "intro": "Facturas que no pasan de lo cobrado, cada pantalla dentro de tus campus y una conexión con Claude más segura. Aquí está todo lo nuevo, con un botón para ir a cada pantalla.",
    "grupos": [
      {
        "titulo": "Facturas y ventas",
        "items": [
          {
            "titulo": "La factura no pasa de lo cobrado",
            "texto": "Al facturar una venta, «Nueva factura» propone lo cobrado que falta por facturar, no el precio entero. Si pones más, te dice cuánto queda; si la diferencia es justo el IVA, te pide marcar «IVA incluido». Para un caso de verdad, como una empresa que paga a 30 días, se puede emitir igualmente.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/facturas",
            "boton": "Ir a Facturas"
          },
          {
            "titulo": "La cola de facturación, sin cobros ya cubiertos",
            "texto": "Un cobro deja de pedir factura si la venta ya tiene una que la cubre entera. Y el botón de factura de una venta ya enseña los errores, que antes se perdían sin aviso.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas/pendiente-facturar",
            "boton": "Ver pendientes de facturar"
          },
          {
            "titulo": "Borrar una venta devuelve la ficha",
            "texto": "Si se borra la única venta de una persona, su ficha vuelve al estado que tenía antes (o a «Contactado») y vuelve a salir en Prospectos. Antes se quedaba en «convertido» y no salía ni en Prospectos ni en Clientes.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          }
        ]
      },
      {
        "titulo": "Prospectos y la cola del día",
        "items": [
          {
            "titulo": "La cola del día, de un vistazo",
            "texto": "Arriba, cómo va el día: «3 de 7 llegan tarde» y una barra con lo atrasado, lo de hoy, lo de mañana y lo de la semana. Cada fila lleva su campus y su paso en una pastilla («Paso 2»).",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos/cola",
            "boton": "Abrir la cola del día"
          },
          {
            "titulo": "Aplazar o saltar un paso",
            "texto": "En la ficha, «Ahora le toca» tiene botones para aplazar el paso (mañana, en 3 días o en una semana) o para saltarlo. La fecha se cuenta desde hoy.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          },
          {
            "titulo": "Ficha rápida o completa, desde la lista",
            "texto": "Cada fila de Prospectos tiene dos atajos: uno abre la ficha rápida sin salir de la lista y otro la ficha completa, que también se puede abrir en otra pestaña.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          }
        ]
      },
      {
        "titulo": "Clientes",
        "items": [
          {
            "titulo": "Próximos cobros, mirando hacia delante",
            "texto": "La tarjeta enseña los cobros que vienen, del más cercano en adelante («mañana», «en 4 d»), con su importe. Se filtra por Mañana, 7 días, 30 días o Vencidas, y lo vencido se cuenta arriba con un enlace para verlo.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/clientes",
            "boton": "Ir a Clientes"
          }
        ]
      },
      {
        "titulo": "Usuarios y accesos",
        "items": [
          {
            "titulo": "Cada uno, dentro de sus campus",
            "texto": "Con «Todos» o con una empresa elegida, cada pantalla enseña solo los campus que tienes asignados: ventas, facturas, comisiones, nóminas, tutores, WhatsApp, correos… Un campus que no es tuyo no se abre. Super admin y soporte lo siguen viendo todo.",
            "roles": [
              "gestor",
              "admin"
            ],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "Cambiar el correo o la contraseña de alguien",
            "texto": "En Configuración → Usuarios, el super admin cambia el correo o la contraseña de cualquiera, menos de otro super admin. Al cambiar el correo se cierran sus sesiones, a la dirección vieja le llega un aviso y, con «Reenviar enlace de acceso», a la nueva el enlace para poner contraseña. Si esa persona recibe prospectos por Make, se avisa antes de guardar: hay que cambiarlo también allí. Todo queda en el Registro.",
            "roles": [
              "superadmin"
            ],
            "ruta": "/configuracion",
            "boton": "Ir a Configuración"
          },
          {
            "titulo": "Tutores: correo y contraseña, solo el super admin",
            "texto": "Cambiar el correo o la contraseña de un tutor pasa a ser solo del super admin; antes podían también admin y colaboraciones. La contraseña nueva se escribe dos veces y pide 8 caracteres, una mayúscula y un número.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/tutores",
            "boton": "Ir a Tutores"
          }
        ]
      },
      {
        "titulo": "Claude (MCP), más seguro",
        "items": [
          {
            "titulo": "Las conexiones de Claude, en un solo sitio",
            "texto": "En Conexión → MCP, super admin y admin trabajan con «Conexiones de Claude»: el nombre, para quién es, y cada persona saca ahí su URL. Si te queda una URL personal suelta, sale aparte para revocarla. Las gestoras con acceso siguen con «Tu URL personal».",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/conexion/mcp",
            "boton": "Abrir Conexión → MCP"
          },
          {
            "titulo": "Las URLs de Claude caducan",
            "texto": "Cada URL dura 90 días y 7 días antes te llega un correo para sacar una nueva. Una URL que no se usa en 30 días se anula sola, y al desactivar a una persona se anulan las suyas. En pantalla ves cuándo caduca cada una y desde dónde se usó por última vez.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/conexion/mcp",
            "boton": "Ver mis URLs"
          },
          {
            "titulo": "Actividad y alertas",
            "texto": "En Conexión → MCP → Actividad: quién preguntó qué a Claude, cuándo, desde dónde y con qué resultado. Un admin ve lo de sus empresas. Ante algo raro (muchas consultas seguidas, un equipo o una red nuevos, consultas de madrugada) llega una alerta por correo.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/conexion/mcp",
            "boton": "Ver la actividad"
          },
          {
            "titulo": "Interruptor y datos protegidos",
            "texto": "El super admin puede apagar Claude para todos con un botón y volver a encenderlo. En las listas, Claude ya no enseña correos ni teléfonos completos y abrevia los nombres; los datos completos, solo si se piden, y queda registrado. Como mucho, 100 filas por respuesta.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/conexion/mcp",
            "boton": "Abrir Conexión → MCP"
          },
          {
            "titulo": "Claude conoce el catálogo",
            "texto": "Pregúntale por las formaciones de tus campus: precio, moneda, enlace, plazas, cierre de convocatoria, dossier y tutor, o un resumen de precios por campus. Nunca da enlaces de pago, y si un dato no está en el CRM, lo dice.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "Claude y las entregas de los tutores",
            "texto": "Claude dice qué ha entregado cada tutor (foto, vídeo y porcentaje de módulos), igual que la columna «Entregado» de Comisiones, y qué comisiones se pueden pagar ya.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/tutores/comisiones",
            "boton": "Ir a Comisiones"
          },
          {
            "titulo": "Correos con el diseño del CRM",
            "texto": "Los correos de Claude (URL a punto de caducar, conexión bloqueada y alertas) y el aviso «Ha cambiado tu correo de acceso» llevan ya el mismo diseño que el resto de correos del CRM: cabecera, botón y modo oscuro.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          }
        ]
      }
    ],
    "arreglos": [
      "Los prospectos que entran por un formulario del CRM (Elementor, correo o el incrustado) ya tienen sus pasos y salen en la cola del día. Antes solo los de Make y los dados de alta a mano.",
      "Al borrar la última factura de una serie, la siguiente ya no se salta números.",
      "La fecha de un paso del proceso ya no sale un día antes.",
      "El «Resumen del día» de Prospectos sale cerrado al entrar. Si lo dejaste abierto, sigue abierto.",
      "Los accesos del «Resumen del día» solo enseñan lo que puedes abrir: la gestora ya no ve Duplicados, Reportes ni Audiencias.",
      "Clientes, como Prospectos: arriba solo el buscador, y la gestora, el estado de pago y el orden dentro de «Filtros».",
      "El asunto del correo «¿por qué has desistido?» lleva el nombre de la persona, bien escrito.",
      "El logo de la cabecera de los correos se reconoce en el móvil.",
      "Los documentos de una matrícula (DNI, título, firma) se abren con un enlace que vale 15 minutos. Si «Ver documento» no abre, recarga la ficha.",
      "La letra se lee mejor, en modo claro y en oscuro.",
      "Los correos de Claude (la URL que caduca, el bloqueo y las alertas) y el de «ha cambiado tu correo» llevan ya el mismo formato que el resto de correos del CRM, con su marca."
    ]
  },
  {
    "version": "2.0.0",
    "fecha": "2026-09-29",
    "titulo": "Versión 2.0.0",
    "intro": "El proceso comercial completo, la encuesta a quien no compra con la marca de cada campus, pantallas renovadas y muchos arreglos. Aquí está todo lo nuevo, con un botón para ir a cada pantalla.",
    "grupos": [
      {
        "titulo": "Proceso comercial",
        "items": [
          {
            "titulo": "La cola del día, para trabajarla sin salir",
            "texto": "Al pulsar a una persona se abre su panel con el mensaje del paso ya escrito con sus datos. Lo copias, apuntas el contacto y pasas a la siguiente con «Siguiente». La lista se agrupa por paso (día 1, día 2…) y enseña a todo el mundo, por páginas.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos/cola",
            "boton": "Abrir la cola del día"
          },
          {
            "titulo": "Buscar y filtrar en la cola",
            "texto": "Encima de la lista hay buscador por nombre, correo o teléfono, y filtros por formación, estado y fechas. El filtro de formación solo ofrece las formaciones que tiene la gente de la lista. Cada fila dice su estado, su campus y su gestora, y dentro del panel se despliega el historial de la persona.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos/cola",
            "boton": "Ir a la cola"
          },
          {
            "titulo": "Seguimiento de fin de mes",
            "texto": "Pantalla nueva dentro de Prospectos. Reúne a quien entró hace más de 15 días, no ha comprado ni ha dicho que no, y nadie ha tocado en el último mes. Primero sale quien nunca recibió un contacto; cada fila trae su estado, su teléfono y su correo.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos/seguimiento",
            "boton": "Abrir el seguimiento"
          },
          {
            "titulo": "El seguimiento, en bloque y para Wasapi",
            "texto": "Marca a varias personas y apúntales el contacto de una vez, o copia sus teléfonos o correos para una difusión. También puedes descargar la lista entera en el formato de Wasapi, con la opción de sacar solo a quien tiene formación apuntada.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos/seguimiento",
            "boton": "Ir al seguimiento"
          },
          {
            "titulo": "El proceso dentro de la ficha",
            "texto": "Al abrir un prospecto hay una pestaña «Proceso»: qué paso le toca, cuáles lleva hechos y el mensaje del paso listo para copiar, más un botón para escribir el correo del paso con su plantilla. En «Recordatorios» se ven las fechas de cada paso, y el Historial recoge ya llamadas, WhatsApp, notas y pasos dados.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          },
          {
            "titulo": "Tachar pasos, y el estado se pone solo",
            "texto": "Un paso se puede marcar como hecho aunque no haya un mensaje apuntado, y queda quién lo marcó y cuándo. Al apuntar el primer contacto, el prospecto pasa solo a «Contactado», y con el siguiente a «En seguimiento».",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          },
          {
            "titulo": "Filtro por paso y acciones en bloque en Prospectos",
            "texto": "En «Filtros» puedes elegir en qué paso del proceso va cada persona. Y al marcar varias, además de cambiar el estado o reasignar, les apuntas el contacto a todas o copias sus teléfonos y correos.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          },
          {
            "titulo": "Ajustar los pasos del proceso",
            "texto": "En «Proceso comercial» se dice claramente si un cambio vale para toda la empresa o para un solo campus. Cada paso puede llevar el aviso «comprueba las plazas», que sale en la cola, en la ficha y en la plantilla.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos/proceso",
            "boton": "Ver el proceso comercial"
          }
        ]
      },
      {
        "titulo": "«¿Por qué has desistido?» y la marca de cada campus",
        "items": [
          {
            "titulo": "El correo y la encuesta",
            "texto": "Cuando alguien pasa a «No interesado» le llega un correo con la marca de su campus y un enlace a una encuesta corta de seis preguntas. También a quien, 7 días después de su primer contacto, no ha comprado (cuenta desde el 29/09). Solo llega una vez por persona. Si pone Regular, Mal o Muy mal a la atención se le pide un comentario, y al final puede dejar los suyos. Lo que conteste queda en su ficha, pregunta a pregunta, y su gestora recibe un aviso.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "Descartar con motivo",
            "texto": "Al descartar a alguien del seguimiento se abre una ventana grande: quién es, qué va a pasar y el motivo en botones. Puedes confirmar y enviar, o elegir «Quiero verlo antes»: el correo espera en su ficha con «Enviar» o «No enviar».",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos/seguimiento",
            "boton": "Ir al seguimiento"
          },
          {
            "titulo": "«Que me contacte más adelante»",
            "texto": "Si en la encuesta pide que le volvamos a contactar, elige cuándo: en dos semanas, en un mes… o el año que viene. A su gestora le aparece un recordatorio ese día.",
            "roles": [
              "gestor"
            ],
            "ruta": null,
            "boton": null
          },
          {
            "titulo": "Panel de Feedback",
            "texto": "En Análisis → Feedback: cuántos correos salieron, cuántos contestaron, los motivos que más se repiten, la nota media de atención de cada gestora y todo lo que escribieron: en «Otro», el porqué de una nota baja y sus comentarios. En «Mes a mes», cada cifra abre la lista de personas.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/informes/feedback",
            "boton": "Abrir Feedback"
          },
          {
            "titulo": "El feedback, también en Reportes",
            "texto": "Reportes tiene un bloque con esas cifras para las fechas elegidas y un botón para descargar todas las respuestas. Las cifras van también en la descarga general del informe.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/informes",
            "boton": "Abrir Reportes"
          },
          {
            "titulo": "Configurar esta marca: correos y formularios",
            "texto": "En «Configurar esta marca → General» hay una sección nueva: el fondo sobre el que va el logo, con vista previa, y el remitente «no contestar». El logo y los colores de la marca salen en el correo de feedback y en su encuesta. La cuenta de envío de correos de cada marca se cambia desde el panel, sin pedírselo a nadie.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": null,
            "boton": null
          }
        ]
      },
      {
        "titulo": "Pantallas nuevas y renovadas",
        "items": [
          {
            "titulo": "Un aspecto nuevo",
            "texto": "Colores más suaves y una cabecera fija con el nombre de la pantalla, la marca en la que estás y la campana. La marca o la empresa se cambia desde esa cabecera. El menú lleva un icono por sección y todos los formularios tienen el mismo formato.",
            "roles": [
              "gestor",
              "admin",
              "superadmin",
              "soporte",
              "tutor"
            ],
            "ruta": "/",
            "boton": null
          },
          {
            "titulo": "Prospectos, con sus cifras arriba",
            "texto": "Arriba, cuántos hay en cada estado y los avisos vencidos. Todos los filtros están en el botón «Filtros» y lo que tengas puesto se ve en píldoras al lado. Los tramos «hoy», «mañana» y «vencidos» están a la vista, sin abrir nada.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          },
          {
            "titulo": "Clientes, igual que Prospectos",
            "texto": "Cuatro cifras arriba: clientes, facturado, cobrado y pendiente. Debajo, la salud de cobro (vencido, esta semana, este mes), los próximos cobros y accesos directos.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/clientes",
            "boton": "Ir a Clientes"
          },
          {
            "titulo": "«Cómo voy»",
            "texto": "Cada gestora ve su puesto del mes, sus ventas y su tasa de conversión al lado de la media del equipo. Quien dirige ve un podio con las tres primeras y un desplegable con el ranking completo. Sale en el Dashboard, en Prospectos y en Clientes.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/",
            "boton": "Ir al Dashboard"
          },
          {
            "titulo": "Dashboard: «Lo que toca» y «Ayer y hoy»",
            "texto": "«Lo que toca» cuenta lo atrasado, lo de hoy, lo de mañana y lo de esta semana; cada número abre la cola ya filtrada, y también sale en Prospectos. «Ayer y hoy» da leads, contactados y ventas, contados igual que en Reportes.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/",
            "boton": "Ir al Dashboard"
          },
          {
            "titulo": "Último lead de cada gestora",
            "texto": "En Prospectos, quien dirige ve cuándo recibió cada gestora su último lead y cuántos días lleva sin recibir uno. Sirve para ver a tiempo si el reparto se está torciendo.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/prospectos",
            "boton": "Ir a Prospectos"
          }
        ]
      },
      {
        "titulo": "WhatsApp",
        "items": [
          {
            "titulo": "Plantillas por paso, desde cualquier sitio del chat",
            "texto": "Las plantillas se filtran por paso del proceso (Día 1, Día 2…). Ahora se abren también desde la barra de arriba del chat, aunque todavía no tengas una conversación abierta. Elegir una plantilla no la envía.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/whatsapp/chat",
            "boton": "Abrir el chat"
          },
          {
            "titulo": "Tus propias plantillas",
            "texto": "Con «Nueva mía» guardas una plantilla sin salir del chat, a partir de lo que estás escribiendo, y el filtro «Mías» te enseña solo las tuyas. Son del número de WhatsApp, no de quien entra. Desde la ficha también puedes escribir una propia para un paso concreto.",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/whatsapp/chat",
            "boton": "Abrir el chat"
          }
        ]
      },
      {
        "titulo": "Reportes y avisos",
        "items": [
          {
            "titulo": "Tus correos del CRM, con datos y con la marca",
            "texto": "Cada noche te llega «Tu día y lo de mañana»: lo que hiciste hoy, lo que te toca mañana en la cola, tus recordatorios con enlace y cómo va tu mes. Los lunes, «Tu semana»: tus números contra la semana anterior y la media del equipo, y tu puesto. Se apagan en «Mis preferencias».",
            "roles": [
              "gestor",
              "admin",
              "superadmin"
            ],
            "ruta": "/preferencias",
            "boton": "Ver mis avisos"
          },
          {
            "titulo": "Resumen del día y reporte semanal, por empresa",
            "texto": "Dirección recibe cada tarde el resumen del día y los lunes el reporte de la semana, con una sección por empresa —su logo, sus cifras, cada gestora y cada campus—. Quien lleva varias empresas recibe un solo correo con todas.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/informes",
            "boton": "Abrir Reportes"
          },
          {
            "titulo": "Escrito o nota de voz",
            "texto": "En Reportes, el bloque «Trabajo hecho en el periodo» separa cuántos mensajes de WhatsApp manda cada gestora por escrito, cuántos en nota de voz y cuántos adjuntos. Va también en la descarga y en el PDF.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/informes",
            "boton": "Abrir Reportes"
          },
          {
            "titulo": "El ranking del mes, en barras",
            "texto": "Dentro de «Asesoras», el ranking del mes en barras. Se elige qué comparar: ventas, vendido, cobrado o tasa. La tabla de siempre sigue debajo.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/informes",
            "boton": "Abrir Reportes"
          },
          {
            "titulo": "La campana, ordenada",
            "texto": "Los avisos repetidos se juntan en una fila («×6»). Lo que pide hacer algo va separado de lo informativo, y el número de la campana solo cuenta lo primero. Cada persona puede apagar los tipos de aviso que no quiera, y vale también para los correos. La gestora recibe aviso cuando se le asigna un prospecto nuevo, y cuando se reasigna uno se avisa a las dos.",
            "roles": [
              "gestor",
              "admin",
              "superadmin",
              "soporte"
            ],
            "ruta": "/notificaciones",
            "boton": "Ver mis avisos"
          },
          {
            "titulo": "El correo de la noche, con enlaces",
            "texto": "El «plan de mañana» que recibe cada gestora trae enlaces que abren el CRM con la lista ya filtrada. Y una vez al mes llega un repaso de su base, con la pestaña «Por validar» en Prospectos para marcar lo revisado.",
            "roles": [
              "gestor"
            ],
            "ruta": null,
            "boton": null
          }
        ]
      },
      {
        "titulo": "Finanzas y tutores",
        "items": [
          {
            "titulo": "Finanzas por empresa",
            "texto": "Con una empresa elegida (por ejemplo CEDIA), todas las pantallas de Finanzas suman sus campus: el panel, Ingresos, Egresos, Cuentas por cobrar y por pagar, Comisiones, Pagos Stripe y Pendientes de facturar. Nóminas enseña la lista de todos los campus; para crear una sigue pidiendo uno.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/finanzas",
            "boton": "Abrir Finanzas"
          },
          {
            "titulo": "«Avisar tutor»",
            "texto": "En Comisiones de tutores, un botón prepara el correo del mes para el tutor con sus formaciones y la cuenta hecha (comisión, IVA, retención y total), con forma de factura, y se puede retocar. De momento solo la vista previa: el envío a los tutores sigue en pausa hasta que se active.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/tutores/comisiones",
            "boton": "Ir a Comisiones"
          },
          {
            "titulo": "Sin tutor: también lo de antes del corte",
            "texto": "La casilla «Incluir ventas anteriores al corte» enseña también las formaciones sin tutor vendidas antes del 1 de agosto. Salen marcadas para no mezclarlas con las de ahora.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/tutores/sin-tutor",
            "boton": "Ver formaciones sin tutor"
          }
        ]
      },
      {
        "titulo": "Administración",
        "items": [
          {
            "titulo": "Registro",
            "texto": "Pantalla nueva en Sistema: qué ha pasado en el CRM y quién lo hizo. Junta cambios en fichas, documentos, entradas al sistema, errores, envíos de formularios y de Make, tareas automáticas y correos enviados. Se filtra por fecha y se descarga.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/registro",
            "boton": "Abrir el Registro"
          },
          {
            "titulo": "Correos",
            "texto": "Pantalla nueva en Sistema: todo lo que manda el CRM, con su texto, y lo que llega al buzón. Tiene «Enviados» y «Recibidos», y un botón «Traer del buzón» para no esperar.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/correos",
            "boton": "Abrir Correos"
          },
          {
            "titulo": "Conectores",
            "texto": "Pantalla nueva en la sección Conexión. Los conectores traen datos de otra web, por ejemplo los cursos de una tienda; las conexiones de Claude, que dan una URL para preguntarle por prospectos, ventas, facturas o informes (solo consulta), están en Conexión → MCP. Cada uno puede ser de un campus, de una empresa entera o, para super admin, de todo el sistema.",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/conexion/conectores",
            "boton": "Abrir Conectores"
          },
          {
            "titulo": "Más de un rol por persona",
            "texto": "Al editar un usuario, «Y además es…» le suma otro rol. Por ejemplo, una gestora que también da clase ve Prospectos y además sus cursos de tutora.",
            "roles": [
              "superadmin"
            ],
            "ruta": "/configuracion",
            "boton": "Ir a Configuración"
          },
          {
            "titulo": "Árbol de categorías, al alcance",
            "texto": "El árbol de categorías tiene entrada propia en Catálogo. Al elegir la categoría de un producto se baja por todos los niveles, y el buscador encuentra sin acentos: «adiccion» encuentra «Adicciones».",
            "roles": [
              "admin",
              "superadmin"
            ],
            "ruta": "/productos/categorias",
            "boton": "Abrir el árbol"
          }
        ]
      }
    ],
    "arreglos": [
      "La cola del día enseña a todas las personas, por páginas. Antes se cortaba en 300 sin avisar.",
      "Los prospectos dados de alta a mano o por carga masiva ya entran en la cola del día.",
      "Una interacción sin nota ya se guarda. Antes se perdía sin avisar.",
      "El filtro de formación ya no se queda vacío al cambiar de campus o de empresa.",
      "«Sin contactar nunca» ya no cuenta a quien tiene el estado cambiado a mano.",
      "Las plantillas de WhatsApp se ven con una empresa puesta, y la tuya desde la ficha se guarda a tu nombre.",
      "Las plantillas de correo del proceso ya rellenan el nombre, la formación y la firma de quien lo manda.",
      "Un formulario enviado dos veces por la misma persona ya no da error.",
      "Se puede registrar la venta de alguien dado de alta hoy que compró antes (si no vino de la web).",
      "Las notas admiten textos largos: hasta 10.000 caracteres.",
      "Un móvil español escrito sin +34 ya se guarda como español.",
      "Con «Todos» o una empresa elegida, el buscador rápido (Ctrl+K) y la campana ya funcionan.",
      "Al repartir los prospectos sin dueño ya no se cuelan fichas borradas ni spam.",
      "En la cola de facturación, un cobro ya facturado desde la venta deja de pedir factura, y no sale repetido como «Stripe sin asociar».",
      "Las facturas de ICTESS y Solvenic se ven con su numeración seguida, sin huecos falsos.",
      "Ya no se puede emitir una factura con un CIF provisional. CEDIA e ICTESS llevan sus datos fiscales reales.",
      "«Exportar PDF» del informe con IA descarga un PDF de verdad.",
      "Reportes ya no repite tablas y carga más rápido.",
      "El menú marca la pantalla en la que estás (en Conectores se encendía Formularios).",
      "Once pantallas que se quedaban en blanco si algo fallaba ahora enseñan un aviso.",
      "El menú de acciones de Usuarios se despliega bien.",
      "En los proyectos de IA, Clientes y Ventas dicen «Planes» en vez de «Cursos».",
      "«Chat IA» sale del menú mientras no esté activo. Antes llevaba a una pantalla de «Próximamente»."
    ]
  }
];

/**
 * Cada versión con sus listas aunque no traiga alguna. La 2.2.0 no tenía
 * `arreglos`, y la pantalla, el PDF, el correo y la campana hacían
 * `v.arreglos.length`: Novedades salía en «Algo se ha roto», en `staging` y en
 * producción. Una versión sin arreglos es una lista vacía, no un fallo.
 */
export const VERSIONES = LISTA.map((v) => ({
  ...v,
  grupos: (v.grupos || []).map((g) => ({ ...g, items: g.items || [] })),
  arreglos: v.arreglos || [],
}));

export const ACTUAL = VERSIONES[0];

export function versionDe(version) {
  return VERSIONES.find((v) => v.version === version) || null;
}
