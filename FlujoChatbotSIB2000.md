# Chatbot SIB 2000 — Documentación del Flujo

**Workflow ID:** `DtfauAtrQ9AVg4Cv8Qnuz`
**URL:** `https://n8n.sib-2000.com.ar/workflow/DtfauAtrQ9AVg4Cv8Qnuz`
**Webhook:** `https://n8n.sib-2000.com.ar/webhook/sib2000-gateway`
**Última actualización:** 2026-09-01

---

## Resumen

Chatbot de WhatsApp para **SIB 2000** (servicios informáticos en Bragado, Argentina). Recibe mensajes via WAAPI, los procesa y responde automáticamente. Maneja textos, audios, imágenes y documentos (PDFs).

---

## Configuración

| Setting | Valor |
|---------|-------|
| WAAPI Instance | `88418` |
| Timezone | `America/Argentina/Buenos_Aires` |
| Horario laboral | Lun-Vie 9:30-13:00 / 16:30-20:00 |
| Fuente de config | Google Sheets `s2kn8n`, tab `config` |
| Modelo principal | GPT-4o-mini (agente Cerebro) |
| Modelo documentos | GPT-4o (análisis de PDFs/ imágenes) |
| Transcripción | OpenAI Whisper |

---

## Nodos (35 total)

### Entrada y Configuración

| Nodo | Tipo | Descripción |
|------|------|-------------|
| **Webhook SIB 2000** | Webhook | Punto de entrada. POST en `/sib2000-gateway` |
| **Leer Config** | Google Sheets | Lee pares clave-valor de la tab `config` |
| **Merge Config** | Code | Consolida config en un solo objeto JSON |

### Filtros y Router

| Nodo | Tipo | Descripción |
|------|------|-------------|
| **Filtros WAAPI** | Code | Filtra mensajes: dedup (60s), fromMe, broadcasts, grupos, `nb X` (mute), horario. Resuelve @lid → teléfono via WAAPI API. Detecta credenciales en chat abierto. |
| **Filtrar skips** | Filter | Elimina items con `_skip: true` |
| **¿Procesar?** | IF | Si `_skip === false` → procesa, si no → fin |
| **Filtrar skip final** | Code | Filtra skips residuales antes del agente AI |

### Procesamiento de Media

| Nodo | Tipo | Descripción |
|------|------|-------------|
| **Adaptar numero y armar imagen** | Code | Detecta imagen/documento, crea objetos binary con MIME correcto |
| **Unificar datos** | Code | Fusiona datos de Google Sheets con datos del mensaje |

### Rama de Audio

| Nodo | Tipo | Descripción |
|------|------|-------------|
| **Es audio?** | IF | `tipo === 'audio' \|\| tipo === 'ptt'` |
| **audiob64 a binario** | Code | Convierte base64 → binary (`audio/ogg`) |
| **Transcribe a recording1** | OpenAI Whisper | Transcribe audio a texto |
| **Tomar transcripto** | Code | Guarda transcripción en `audiorecibido` |
| **¿Audio cerrado?** | IF | `estado === 'cerrado'` |
| **Code in JavaScript** | Code | Formatea transcripción con 🎙️ para horario cerrado |
| **Transcripción directa** | Code | Formatea transcripción para horario abierto |
| **Detectar credenciales** | Code | Detecta keywords: `clave`, `contraseña`, `usuario`, `acceso`, `credencial`, `password`, `login`, `cred` |
| **¿Credenciales?** | IF | `tieneCredenciales === true` |

### Rama de Imágenes

| Nodo | Tipo | Descripción |
|------|------|-------------|
| **Es Imagen?** | IF | `isImage === true` |
| **Analizar comprobante** | OpenAI GPT-4o-mini | Analiza imagen con vision. Retorna `{esComprobante, fecha, hora, monto}` |
| **Es comprobante** | IF | Respuesta contiene `"esComprobante"` |
| **Aviso comprobante** | Code | Construye mensaje de ack de comprobante |
| **Aviso no comprobante** | Code | Construye mensaje "será revisado en breve" |

### Rama de Documentos

| Nodo | Tipo | Descripción |
|------|------|-------------|
| **Es Documento?** | IF | `isDocument === true` |
| **Analizar PDF** | OpenAI GPT-4o | Analiza PDF con file/base64. Retorna `{esComprobante, fecha, hora, monto}` |
| **Es comprobante PDF?** | IF | Respuesta contiene `"esComprobante"` |

### Agente AI Principal

| Nodo | Tipo | Descripción |
|------|------|-------------|
| **Cerebro SIB 2000** | Agent (LangChain) | Agente principal. GPT-4o-mini con system prompt en español |
| **GPT-4o-Mini** | LM Chat OpenAI | Modelo que alimenta al agente |
| **consultar_servicios** | Google Sheets Tool | Catálogo de servicios (tab `servicios`) |
| **soporte_tecnico** | Google Sheets Tool | Info de soporte técnico (tab `soporte_tecnico`) |
| **gestion_credenciales** | Google Sheets Tool | Lookup de credenciales por teléfono (tab `Vendedor Federico`) |

### Salida

| Nodo | Tipo | Descripción |
|------|------|-------------|
| **formatear solucion** | Code | Limpia output del AI: newlines, URLs, espacios |
| **Prepara respuesta final** | Code | Ensambla `{destinatario, mensaje}`. Agrega `msgclosed` si aplica |
| **Enviar WAAPI** | HTTP Request | POST a WAAPI `send-message` |
| **Mark Unread** | HTTP Request | POST a WAAPI `mark-chat-unread` |

---

## Mapa de Conexiones

```
Webhook SIB 2000 → Leer Config → Merge Config → Filtrar skips → Filtros WAAPI
→ ¿Procesar? → Adaptar numero y armar imagen → Unificar datos → Es audio?

Es audio? [true] → audiob64 a binario → Transcribe a recording1 → Tomar transcripto
→ ¿Audio cerrado?
   ├─ [cerrado] → Code in JavaScript → Filtrar skip final → Cerebro SIB 2000
   └─ [abierto] → Transcripción directa → Detectar credenciales → ¿Credenciales?
        ├─ [true] → Cerebro SIB 2000
        └─ [false] → Prepara respuesta final

Es audio? [false] → Es Imagen?

Es Imagen? [true] → Analizar comprobante → Es comprobante?
   ├─ [true] → Aviso comprobante → Prepara respuesta final
   └─ [false] → Aviso no comprobante → Prepara respuesta final

Es Imagen? [false] → Es Documento?

Es Documento? [true] → Analizar PDF → Es comprobante PDF?
   ├─ [true] → Aviso comprobante → Prepara respuesta final
   └─ [false] → Aviso no comprobante → Prepara respuesta final

Es Documento? [false] → Filtrar skip final → Cerebro SIB 2000

Cerebro SIB 2000 → formatear solucion → Prepara respuesta final → Enviar WAAPI → Mark Unread
```

---

## Herramientas del Agente AI

| Tool | Hoja de cálculo | Uso |
|------|-----------------|-----|
| `consultar_servicios` | `servicios` (gid=0) | Catálogo de servicios de SIB 2000 |
| `soporte_tecnico` | `soporte_tecnico` (gid=639893208) | Procedimientos de soporte técnico |
| `gestion_credenciales` | `Vendedor Federico` (gid=841100121) | Lookup de credenciales por `contacton8n`. Filtra filas donde columna T ≠ "no" |

---

## Flujo por Tipo de Mensaje

### Texto
```
Webhook → Config → Filtros → Audio? [no] → Imagen? [no] → Documento? [no]
→ Filtrar skip final → Cerebro SIB 2000 → formatear → Responder
```

### Audio / Nota de voz
```
Webhook → Config → Filtros → Audio? [sí] → Transcribir → ¿Audio cerrado?
  ├─ [cerrado] → Formatear con 🎙️ → Cerebro → Responder
  └─ [abierto] → Detectar credenciales → ¿Credenciales?
       ├─ [sí] → Cerebro (usa herramientas) → Responder
       └─ [no] → Prepara respuesta final → Responder
```

### Imagen
```
Webhook → Config → Filtros → Audio? [no] → Imagen? [sí]
→ Analizar comprobante (GPT-4o-mini vision) → ¿Es comprobante?
  ├─ [sí] → Aviso comprobante → Responder
  └─ [no] → Aviso no comprobante → Responder
```

### PDF / Documento
```
Webhook → Config → Filtros → Audio? [no] → Imagen? [no] → Documento? [sí]
→ Analizar PDF (GPT-4o) → ¿Es comprobante PDF?
  ├─ [sí] → Aviso comprobante → Responder
  └─ [no] → Aviso no comprobante → Responder
```

---

## Lógica de Filtros (Filtros WAAPI)

1. **Deduplicación:** Ventana de 60s via `S.p` (workflow static data)
2. **Mute:** `nb X` silencia X minutos. `bot` reactiva
3. **Horario:** Lun-Vie 9:30-13:00 / 16:30-20:00 (Argentina). `fecha_especial` fuerza cerrado
4. **Chat abierto sin credenciales:** Si el chat está abierto y el usuario pide credenciales sin mencionar keywords → se procesa
5. **@lid resolution:** Llama a WAAPI `get-contact-by-id` via `this.helpers.httpRequest()` para obtener el teléfono real
6. **Normalización de teléfono:** Elimina prefijos `549`/`54`. Si tiene 10 dígitos, agrega `549`

---

## Credenciales

| Tipo | ID | Uso |
|------|----|-----|
| OpenAI API | `lLi30c8NgBV0eHSw` | Cerebro, Analizar comprobante, Analizar PDF, Transcripción |
| Google Service Account | `khCimgs5nwT1g3A1` | Leer Config, herramientas AI |
| Google Gemini | `Hy5zl230MlghlW84` | (备用, actualmente no usado) |

---

## WAAPI API

| Endpoint | Método | Uso |
|----------|--------|-----|
| `/client/action/send-message` | POST | Enviar mensajes de WhatsApp |
| `/client/action/mark-chat-unread` | POST | Marcar chat como no leído |
| `/client/action/get-contact-by-id` | POST | Resolver @lid → teléfono |

---

## Notas Técnicas

- **fetch() no funciona** en Code nodes de n8n. Usar `this.helpers.httpRequest()`
- **Dedup en memoria:** Se pierde al reiniciar n8n. Ventana de 60s
- **Mute persistente:** Se mantiene en `S.m` (workflow static data)
- **Cierre de chat:** Se envía cada 4 horas máximo (`S.c`)
- **Binary mode:** `separate` (archivos binarios en campo separado)

---

*Este documento se actualiza cuando se modifican nodos del flujo.*
