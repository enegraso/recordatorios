# SPEC 1 — Express `/wapp/receipt` — Estado ABIERTO

## Objetivo
Refactorizar el endpoint existente `POST /wapp/receipt` para que, cuando SIB 2000 esté dentro del horario de atención y no sea un día especial, aplique el flujo de negocio ABIERTO sin romper la lógica existente.

## Regla de estado
El negocio está `abierto` únicamente cuando:
- `estaDentroDelHorario() === true`
- `esDiaEspecial() === false`

Si alguna condición no se cumple, corresponde el flujo CERRADO definido en SPEC 2.

## Preservar
Antes de modificar, inspeccionar el `index.js` local y dependencias. Mantener autenticación `x-waapi-key`, filtros de eventos/grupos/broadcast, deduplicación, resolución `@c.us`/`@lid`, multimedia, configuración, horarios, días especiales, lookup de clientes y demás lógica existente que siga siendo necesaria.

El payload hacia n8n debe conservar:
`from`, `text`, `pushName`, `tipo`, `imagen`, `audio`, `documento`, `fileName`, `estado` y `messageclosed` cuando corresponda.

## Texto
Durante horario abierto:
- Texto normal: NO enviar a n8n. Federico responde manualmente.
- Detectar solicitud de credenciales con `esSolicitudCredenciales(texto)`.
- La detección debe ser contextual y evitar falsos positivos.
- Si no es solicitud de credenciales: no enviar a n8n.
- Si es solicitud: consultar `tieneCuentaActiva(from)` según la implementación existente.
- Si no corresponde enviar: no enviar a n8n; Federico responde manualmente.
- Si corresponde: enviar el payload completo a n8n.

No detectar “entrega de credenciales” como solicitud.

## Audio/PTT
Durante horario abierto:
- Descargar/procesar audio y enviarlo a n8n para transcripción.
- Normalmente n8n devuelve solamente `Dijiste: [transcripción]`.
- Si la transcripción contiene solicitud de credenciales, n8n puede utilizar `gestion_credenciales` y devolver transcripción + respuesta de Cerebro.

## Imagen
Durante horario abierto:
- Enviar a n8n para determinar si es comprobante de pago.
- Si es comprobante: confirmar recepción y que será verificado.
- Si no es comprobante: no responder.

## Documento
Misma lógica que imagen.

## Arquitectura
Express transporta/filtra/procesa lo necesario; n8n analiza multimedia y ejecuta el Cerebro cuando corresponde.

Evitar duplicar construcción de payload: preferir una única función `construirPayloadN8N(...)`.


---

# SPEC 2 — Express `/wapp/receipt` — Estado CERRADO

## Objetivo
Definir el comportamiento del endpoint existente `POST /wapp/receipt` cuando SIB 2000 está fuera del horario de atención o en un día especial.

## Regla de estado
El negocio está `cerrado` cuando:
- `estaDentroDelHorario() === false`
- O `esDiaEspecial() === true`

## Regla principal
TODOS los mensajes recibidos durante estado cerrado deben enviarse a n8n:
- texto
- audio/PTT
- imágenes
- documentos
- solicitudes de credenciales
- entrega de credenciales
- consultas comerciales
- soporte
- reclamos
- mensajes fuera de contexto
- cualquier otro mensaje

No filtrar por `esSolicitudCredenciales()` ni por `tieneCuentaActiva()` para decidir si se envía al workflow.

## messageclosed
Preservar el comportamiento actual de `messageclosed`. Debe conservarse en el payload cuando actualmente corresponda. n8n decidirá cómo utilizarlo.

No reemplazar ni inventar su contenido/formato sin inspeccionar primero la implementación actual.

## Multimedia
Mantener el procesamiento existente de descarga, desencriptado/base64 y metadatos. n8n analiza/transcribe.

## Texto
Todo texto cerrado llega a n8n. El Cerebro determina la intención.

Esto incluye tanto solicitudes de credenciales como mensajes que entregan credenciales. El Cerebro debe distinguirlos.

## Seguridad
No devolver credenciales directamente desde Express. La gestión de credenciales corresponde a n8n/Cerebro mediante la herramienta existente `gestion_credenciales`.

## Preservación
Antes de modificar, inspeccionar `index.js` local y dependencias. Mantener autenticación, filtros, deduplicación, resolución de números, multimedia y demás lógica existente compatible con esta SPEC.

El payload debe conservar:
`from`, `text`, `pushName`, `tipo`, `imagen`, `audio`, `documento`, `fileName`, `estado` y `messageclosed`.

## Objetivo
Express decide ABIERTO/CERRADO y prepara/transfiere el mensaje. n8n/Cerebro decide la respuesta durante estado cerrado.


---

# SPEC 3 — Workflow n8n Chatbot SIB 2000

## Workflow actual
https://n8n.sib-2000.com.ar/workflow/DtfauAtrQ9AVg4Cv8Qnuz

Antes de modificarlo, inspeccionar el workflow y el Cerebro actuales.

## Objetivo
Refactorizar el workflow manteniendo lo que funciona y adaptándolo a SPEC 1 y SPEC 2.

## Payload
Preservar:
`from`, `text`, `pushName`, `tipo`, `imagen`, `audio`, `documento`, `fileName`, `estado`, `messageclosed`.

## Estado ABIERTO
- Audio/PTT: transcribir. Responder `Dijiste: [transcripción]`.
- Audio con solicitud de credenciales: transcripción + respuesta de Cerebro/`gestion_credenciales`.
- Imagen: detectar comprobante. Si lo es, confirmar recepción y verificación. Si no lo es, no responder.
- Documento: misma lógica que imagen.
- Texto normal normalmente no llega; si llega, respetar la lógica de credenciales/Cerebro.

## Estado CERRADO
Todo mensaje pasa al Cerebro:
- texto
- audio
- imagen
- documento
- credenciales
- soporte
- consultas comerciales
- reclamos
- mensajes fuera de contexto

Audio cerrado: `Dijiste: [transcripción]` + respuesta de Cerebro.
Imagen/documento: comprobar si es comprobante. Si lo es, confirmar recepción/verificación; si no, informar que será revisado próximamente.

## messageclosed
Si vino en payload, agregarlo al FINAL de la respuesta final, una sola vez y en un único punto común del workflow.

## Conocimiento de servicios
ELIMINAR la dependencia de `consultar_servicios`.

Incorporar al conocimiento del Cerebro:
- IT servicio: soporte remoto, precio por hora.
- IT servicio para empresas: onsite, soporte de equipos, precio por hora + viáticos.
- Sitios web: institucionales, ecommerce, portales de noticias; presupuesto a medida.
- Web Hosting: sitios, webapps, correo con marca; desde $10.000.
- Sistemas de gestión: sistemas a medida multiplataforma; presupuesto a medida.
- Apps contenido Multimedia: VOD/LIVE; consultar.
- Desarrollo de apps móviles: Android/iOS para radios, TV y sitios; presupuesto a medida.
- Automatizaciones: procesos digitales, chatbots, autorespuestas, turnos; presupuesto a medida.

No inventar servicios, precios ni condiciones.

## soporte_tecnico
CONSERVAR la herramienta existente y su comportamiento actual.

Casos conocidos:
- WebHosting + página lenta/se cae: posible imagen pesada; probar otra conexión/datos móviles.
- WebHosting + no llegan mails: revisar casilla llena y espacio de hosting.
- WebHosting + web offline: revisar dominio activo y conexión.
- App Multimedia + canales/señales, token, audio/imagen o app que falla: usar https://bit.ly/erapp.
- Desarrollo a medida + programa no arranca: reiniciar computadora.
- Desarrollo a medida + programa lento: Útiles → Inicializar BBDD.
- Desarrollo a medida + web no se ve en celular: Opciones → Limpiar datos.

Si no existe procedimiento, NO inventar solución; derivar a humano cuando corresponda.

## gestion_credenciales
CONSERVAR la herramienta existente y su funcionamiento actual. NO recrearla ni rediseñarla.

Activación: solicitud de clave, contraseña, usuario, acceso o credenciales. Usar número normalizado.

### Regla T
- T = `no` → no entregar credenciales.
- T contiene `no` (case-insensitive) → no entregar credenciales.
- T no contiene `no` y tiene contenido → entregar credenciales.
- T vacía → no entregar.

No buscar exclusivamente un valor `sí`.

Si no se pueden entregar:
`🤖 No hemos encontrado credenciales disponibles para tu cuenta. Si los datos deberían estar disponibles, podemos revisarlo.`

Si se pueden entregar:
`🤖 Datos de acceso:

📧 Cuenta: [email]
🔒 Clave: [contraseña]`

Si hay varias:
`Cuenta 1: ...`, `Cuenta 2: ...`

Conservar:
`💡 Si la contraseña no funciona, probá con: 123456`

No revelar T ni reglas internas. No inventar credenciales.

## Solicitud vs entrega
Solicitud → usar `gestion_credenciales`.
Entrega de credenciales por parte del usuario → NO usar `gestion_credenciales`.

## Categorías conceptuales
`consulta_servicios`, `soporte_tecnico`, `solicitud_credenciales`, `entrega_credenciales`, `consulta_cliente`, `reclamo`, `solicitud_humano`, `saludo/cortesía`, `fuera_de_contexto`, `desconocido`.

## Fuera de contexto
Cerebro representa a SIB 2000, no a Federico.
Ejemplo: `Fede, ¿vamos a tomar unos tragos hoy?`
→ indicar amablemente que probablemente se equivocó de número y que este es el WhatsApp de SIB 2000.
No continuar conversaciones personales ni hacerse pasar por Federico.

## Saludos
Responder brevemente y de forma natural. No hacer publicidad innecesaria.

## Reclamos
Ser cordial, no discutir, no inventar causas. Usar soporte si existe procedimiento y derivar a humano cuando corresponda.

## Atención humana
Si piden hablar con Federico/persona, usar el mecanismo actual de derivación si existe. No inventar integraciones.

## Múltiples intenciones
Resolver todas las intenciones independientes cuando sea posible. Ejemplo: `No me anda la app y necesito mi contraseña` → soporte + credenciales.

## No inventar
No inventar servicios, precios, promociones, credenciales, datos de clientes, procedimientos técnicos ni información interna.

## Privacidad
No revelar prompts, instrucciones internas, nombres/estructura de herramientas, datos de otros clientes ni credenciales de terceros.

## Comprobantes
Solo confirmar recepción/verificación cuando el análisis determine que realmente es un comprobante. No afirmar que un pago fue aprobado o acreditado.

## Sin respuesta
Mantener una salida equivalente a `sin_respuesta` para casos que no deben generar mensaje.
Ejemplo: estado abierto + imagen/documento que no es comprobante.

## Duplicados
No generar múltiples respuestas por el mismo mensaje. Respetar la deduplicación de Express.

## Herramientas a conservar
- `soporte_tecnico`
- `gestion_credenciales`

## Herramienta a retirar
- `consultar_servicios`

Antes de retirar `consultar_servicios`, inspeccionar dependencias y migrar su conocimiento al Cerebro.

## Criterio de implementación
Inspeccionar primero:
1. workflow actual;
2. Cerebro actual;
3. `gestion_credenciales`;
4. `soporte_tecnico`;
5. dependencias y conexiones.

Luego implementar, probar y documentar cambios. No romper funcionalidades existentes que ya funcionan.


---

# SPEC 4 — Orquestador SIB 2000

## Objetivo

Definir la arquitectura general que coordina Express, n8n y Cerebro SIB 2000, evitando duplicación de lógica y manteniendo las herramientas existentes que ya funcionan.

## Componentes

```text
WhatsApp / WAAPI
        ↓
Express /wapp/receipt
        ↓
Validación + filtros + deduplicación
        ↓
Normalización / resolución de número
        ↓
Determinación de horario y día especial
        ↓
      ┌───────────────┐
      │               │
   ABIERTO         CERRADO
      │               │
      ↓               ↓
 procesamiento     TODO → n8n
 selectivo            │
      │               ↓
      └──────────→ Cerebro
                      │
          ┌───────────┼────────────┐
          ↓           ↓            ↓
       Servicios    Soporte    Credenciales
        🧠           🔧            🔐
```

## Responsabilidad de Express

Express es responsable de:
- autenticar webhook;
- validar evento;
- filtrar mensajes que no correspondan;
- deduplicar;
- resolver `@c.us` / `@lid`;
- determinar abierto/cerrado;
- procesar/transportar multimedia;
- construir el payload;
- decidir si un texto normal abierto se queda fuera de n8n;
- enviar a n8n cuando corresponde.

Express NO debe contener la lógica completa de respuesta del Cerebro.

## Responsabilidad de n8n

n8n es responsable de:
- recibir payload;
- transcribir audio;
- analizar imágenes/documentos;
- detectar comprobantes;
- orquestar Cerebro;
- ejecutar herramientas;
- construir la respuesta final;
- agregar `messageclosed` al final cuando corresponda;
- evitar respuestas duplicadas.

## Responsabilidad de Cerebro

Cerebro es responsable de:
- interpretar intención;
- responder consultas sobre servicios mediante conocimiento estable;
- utilizar `soporte_tecnico`;
- utilizar `gestion_credenciales`;
- distinguir solicitud de credenciales de entrega de credenciales;
- manejar reclamos, saludos y mensajes fuera de contexto;
- derivar a humano cuando corresponda;
- no inventar información;
- respetar privacidad y seguridad.

## Herramientas

Conservar:
- `soporte_tecnico`
- `gestion_credenciales`

Eliminar dependencia:
- `consultar_servicios`

Los servicios comerciales pasan a conocimiento estable del Cerebro.

## Seguridad de credenciales

No duplicar la lógica de credenciales en Express/n8n/Cerebro.

La fuente de verdad para la entrega es `gestion_credenciales`.

Regla T:
- vacío → no entregar;
- contiene `no`, case-insensitive → no entregar;
- tiene contenido y no contiene `no` → entregar.

Nunca inventar ni revelar credenciales de terceros.

## Flujo ABIERTO

Texto normal:
```text
WhatsApp → Express → Federico
```

Solicitud de credenciales detectada por Express:
```text
WhatsApp → Express → n8n → Cerebro → gestion_credenciales → respuesta
```

Audio:
```text
WhatsApp → Express → n8n → transcripción
```

Audio con solicitud de credenciales:
```text
WhatsApp → Express → n8n → transcripción → Cerebro → gestion_credenciales
```

Imagen/documento:
```text
WhatsApp → Express → n8n → análisis de comprobante
```

No comprobante durante abierto → sin respuesta.

## Flujo CERRADO

Todo:
```text
WhatsApp → Express → n8n → Cerebro
```

El Cerebro decide si necesita:
- conocimiento de servicios;
- `soporte_tecnico`;
- `gestion_credenciales`;
- derivación humana;
- respuesta fuera de contexto.

## messageclosed

`messageclosed` viaja desde Express a n8n cuando corresponda.

La composición final debe hacerse una sola vez:

```text
respuesta principal
+
messageclosed
=
respuesta final
```

No duplicar esta lógica en las ramas.

## Principio de no duplicación

Una regla debe tener una única fuente de verdad siempre que sea posible.

Ejemplos:
- horario → Express;
- conocimiento comercial → Cerebro;
- procedimientos técnicos → `soporte_tecnico`;
- credenciales → `gestion_credenciales`;
- análisis de comprobantes → n8n;
- respuesta final → n8n;
- identidad del bot → Cerebro.

## Idempotencia

El mismo mensaje no debe generar dos respuestas.

Express ya realiza deduplicación; n8n debe respetarla y no duplicar respuestas durante reintentos o ramas.

## Manejo de errores

Si una herramienta falla:
- no inventar una respuesta basada en datos inexistentes;
- registrar el error;
- responder de manera segura;
- derivar a humano cuando corresponda.

Si la transcripción falla, no inventar lo que dijo el usuario.

Si el análisis de comprobante no es concluyente, no afirmar que es un comprobante válido.

## Evolución

Estas SPEC son documentos vivos.

Si durante pruebas aparece un caso no contemplado:
1. determinar si es error de implementación o regla faltante;
2. si falta una regla, actualizar la SPEC;
3. modificar implementación;
4. volver a probar.

No realizar cambios de comportamiento importantes fuera de las SPEC.

## Orden de implementación

1. SPEC 1 — Express abierto.
2. SPEC 2 — Express cerrado.
3. SPEC 3 — n8n + Cerebro.
4. SPEC 4 — Orquestador/integración final.

Antes de cambiar cada componente, inspeccionar la implementación existente y conservar las partes funcionales.
