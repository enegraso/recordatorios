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
