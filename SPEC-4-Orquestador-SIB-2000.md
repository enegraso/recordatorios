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
