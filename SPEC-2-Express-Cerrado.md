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
