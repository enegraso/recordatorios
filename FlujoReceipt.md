# Consideraciones iniciales para armar el flujo de n8n Chatbot SIB 2000

- Atraves de las consideraciones siguientes te cuento como armar el flujo para el chatbot, considerando el flujo actual, habria que cambiar la logica de los nodos webhook sib 2000 hasta unificar datos, de modo tal que los datos lleguen correctos al nodo unificar datos.

# Como precesar el mensaje recibido desde waapi

- Ir en el siguiente orden 
primero: Paso A
segundo: Paso B
tercero: Paso C
cuarto:  Paso D
quinto:  Paso E
sexto:   Paso F
septimo: Paso G
octavo:  Paso H
para preparar  el flujo de respuestas automaticas en caso de ser necesario.

- Entonces, si se detecta que estado: abierto, solo procesar mensajes de audio, imagen, documentos, ptt, chat con sus nodos actuales SIN pasar por Cerebro sib 2000, a excepcion de aquellos que consulten, por sus credenciales de acceso y,
- Si se detcta que estado: cerrado, procesar solo 1 vez cada tipo de  mensaje permitido y pasarlo por Cerebro SIB 2000
- Elemental es el armado del mensaje de Cerrado, se debe mandar 1 vez cada 4 horas (siempre que el horario/estado sea cerrado) debe ser algo así:
    mensaje = 
          ( parte1
        Hola! 👋 Soy *BOT-In*, tu asistente virtual.\n\n
            linea 3 de archivo/sheet config si la tuviera
            linea 5 de archivo/sheet config si la tuviera
        😞 *Ahora está CERRADO*
        ‼️ Horario de Atención:
        🗓️  *Lunes a viernes:*
        🕤 *9,30* a 🕐 *13,00*
        🕟 *16,30* a 🕗 *20,00*
        🚫 Feriados, Sábados y domingos *CERRADO*
          ===============
          parte2
         aqui respuesta de cerebro sib 2000
         )
    O sea, la parte1 del mensaje debe aparecer 1 sola vez cada 4 horas, si esta fuera de horario.

# Recibir mensaje de Whatsapp mediante Waapi

- Paso A. Al recibir un evento de waapi lo guardo en variable event: tipo de evento, tomo instaceId: mi instancia en waapi y data: para los valores del evento.

- Revisar de quien viene el mensaje, para su posterior respuesta, si es mensaje de grupo o mio NO responder

# Evitar duplicacion de  proceso

- Paso B. Con el codigo siguiente evitamos la duplicacion del flujo, ya que a veces waapi procesa mas de 1 vez el mismo mensaje, o sea si id._serialized es igual a uno anterior, NO precesar de nuevo

      // =========================
      // DEDUPLICACIÓN
      // =========================

      const messageId = msg?.id?._serialized;

      if (messageId) {

        if (processedMessages.has(messageId)) {

          console.log("Mensaje duplicado ignorado:", messageId);

          return res.sendStatus(200);
        }

        processedMessages.add(messageId);

        setTimeout(() => {
          processedMessages.delete(messageId);
        }, 60000);
      }

# Revisar los mensajes que no vamos a procesar

- Paso C. Con el siguiente codigo evitamos procesar mensajes Mios from === "5492342513085@c.us" ||, difusiones from === "status@broadcast" || y de grupos: from.includes("@g.us")

      // =========================
      // FILTROS
      // =========================

      if (
        msg.from === "5492342513085@c.us" ||
        msg.from === "status@broadcast" ||
        msg.from.includes("@g.us")
      ) return res.sendStatus(200);

      console.log("Evento recibido:", { event, instanceId, msg: msg ? { from: msg.from, type: msg.type, body: msg.body } : null });

# Tipos de mensaje recibidos, permitidos o no

- Paso D. con el siguiente codigo detectamos que mensajes se procesaran y cuales no

      // =========================
      // TIPOS PERMITIDOS
      // =========================

      const tiposPermitidos = [
        'chat',
        'image',
        'audio',
        'ptt',
        'document'
      ];

      if (!tiposPermitidos.includes(msg.type)) {

        console.log("Tipo ignorado:", {
          tipo: msg.type,
          from: msg.from,
          body: msg.body
        });

        return res.sendStatus(200);
      }

      // =========================
      // DETECCIÓN RÁPIDA
      // =========================

      const esAudio =
        msg.type === 'ptt' ||
        msg.type === 'audio';

      const esImagen =
        msg.type === 'image';

      const esDocumento =
        msg.type === 'document';

      // =========================
      // LOG DOCUMENTO (debug)
      // =========================

      if (esDocumento) {
        console.log("=== DOCUMENTO RECIBIDO ===", JSON.stringify({
          from: msg.from,
          type: msg.type,
          fileName: msg.fileName,
          body: msg.body,
          mimetype: msg.mimetype,
          _data: {
            deprecatedMms3Url: msg._data?.deprecatedMms3Url,
            mediaKey: msg._data?.mediaKey ? "[PRESENTE]" : "[AUSENTE]",
            fileLength: msg._data?.fileLength,
            fileName: msg._data?.fileName,
            mimetype: msg._data?.mimetype,
            ObjectKeys: Object.keys(msg._data || {})
          }
        }, null, 2));
      }

      // =========================
      // VALIDAR CONTENIDO ÚTIL
      // =========================

      const tieneTexto =
        typeof msg.body === 'string' &&
        msg.body.trim().length > 0;

      if (!tieneTexto && !esAudio && !esImagen && !esDocumento) {

        console.log("Mensaje ignorado sin contenido útil:", {
          tipo: msg.type,
          from: msg.from
        });

        return res.sendStatus(200);
      }

# Lectura de config txt que ahora no sirve y lo cambiamos por hoja config en sheet n8ns2k, para tomar valores que formaran el mensaje de cerrado

- Paso E. codigo para tomar variables para armar mensaje de cerrado, en caso de ser necesario

      // =========================
      // CONFIG
      // =========================

      function leerConfiguracion() {
        const contenido = fs.readFileSync("config.txt", "utf-8").split("\n");

        return {
          fechaEspecial: contenido[0]?.trim() || "",
          linea3: contenido[2]?.trim() || "",
          linea5: contenido[4]?.trim() || ""
        };
      }

      const { fechaEspecial, linea3, linea5 } = leerConfiguracion();

# Activar bot de respuestas automaticas

- Paso F. con el siguiente codigo activamos el bot automatico

      const hoy = dayjs().tz(TZ).format("DD/MM");

      // =========================
      // HORARIO
      // =========================

      function estaDentroDelHorario() {

        const ahora = dayjs().tz(TZ);
        const dia = ahora.day();

        if (dia === 0 || dia === 6) return false;

        const hora = ahora.format("HH:mm");

        return (
          (hora >= "09:30" && hora <= "13:00") ||
          (hora >= "16:30" && hora <= "20:00")
        );
      }

      const fueraDeHorario =
        hoy === fechaEspecial ||
        !estaDentroDelHorario();

      const estado = fueraDeHorario ? "cerrado" : "abierto";

       // 👉 MENSAJE CERRADO (cada 4h) ======

        if (!ultimo || (ahora - ultimo) >= cuatroHoras) {

          ultimoMensajeFueraHorario.set(chatId, ahora);
          console.log("Mensaje fuera de horario a:", msg.from);
          const numero = await resolverNumero(msg.from, instanceId);
          console.log("Número resuelto desde LID:", numero);
          const tieneCuenta = await tieneCuentaActiva(numero);

          console.log({
            msgFrom: msg.from,
            numero,
            tieneCuenta
          }, color = "yellow");


          let mensaje = `Hola! 👋 Soy *BOT-In*, tu asistente virtual.\n\n`;

          if (tieneCuenta) {
            mensaje += `
            ${linea3}
            ${linea5}`;
          } else {
            mensaje +=`
            ${linea5}`;
          }
          mensaje += `😞 *Ahora está CERRADO*
          ‼️ Horario de Atención:
          🗓️  *Lunes a viernes:*
          🕤 *9,30* a 🕐 *13,00*
          🕟 *16,30* a 🕗 *20,00*
          🚫 Feriados, Sábados y domingos *CERRADO*`;
        }


# el remitente puede Silenciar el bot, en caso de que este habilitado, para no recibir mensajes, por lo cual no se procesaran mensajes recibidos por él, hasta la proxima vez que vuelva a activarse el bot

- Paso G. codigo para que el usuario pueda silenciar el bot, el bot volvera a activarse a las 4 horas si esta fuera del horario

      // =========================
      // SILENCIO BOT (nb)
      // =========================

      if (mutedUsers.has(chatId)) {
        const expire = mutedUsers.get(chatId);

        if (Date.now() < expire) return res.sendStatus(200);
        else mutedUsers.delete(chatId);
      }

      if (texto.startsWith("nb")) {

        const partes = texto.split(" ");
        const minutos = parseInt(partes[1]) || 60;

        mutedUsers.set(chatId, Date.now() + minutos * 60000);

        console.log("Bot silenciado:", chatId);
        return res.sendStatus(200);
      }

      if (texto === "bot") {
        mutedUsers.delete(chatId);
      }

# Aqui definiamos cuando ibamos a enviar a n8n para procesar una respuesta automatica

- Paso H. Con el codigo siguiente detectamos cuando procesar por n8n

      // =========================
      // 🔴 Fuera DE HORARIO, si recibimos un mensaje fuera del horario de atencion
      // procesamos con n8n
      // =========================

        // 👉 SIEMPRE enviar a n8n
        // const remitente = await resolverNumero(msg.from, instanceId) // chatId.replace('@c.us', '');

        const remitenteBase = String(await resolverNumero(msg.from, instanceId)).replace(/\D/g, '');

        let remitente = remitenteBase;

        // número argentino local (10 dígitos)
        if (/^\d{10}$/.test(remitenteBase)) {
          remitente = `549${remitenteBase}`;
        }

        console.log({
          msgFrom: msg.from,
          remitente,
          remitenteBase
        });


        let audioBase64 = null;
        let imageBase64 = null;
        let pdfBase64 = null;

        if (esAudio) {
          const audioBuffer = await decryptWhatsAppAudio(
            msg._data.deprecatedMms3Url,
            msg._data.mediaKey
          );
          audioBase64 = audioBuffer.toString("base64");
        }

        if (esImagen) {
          imageBase64 = msg._data?.body || null;
        }

        if (esDocumento) {
          try {
            const docBuffer = await decryptWhatsAppDocument(
              msg._data.deprecatedMms3Url,
              msg._data.mediaKey
            );
            pdfBase64 = docBuffer.toString("base64");
            console.log("PDF descifrado OK, tamaño:", pdfBase64.length);
          } catch (e) {
            console.error("Error descifrando documento:", e.message);
          }
        }

        const payloadcerrado = {
          from: remitente,
          text: msg.body || null,
          pushName: await resolverPushName(msg, instanceId),
          tipo: msg.type,
          imagen: imageBase64,
          audio: audioBase64,
          documento: pdfBase64,
          fileName: esDocumento ? (msg.body || null) : (msg.fileName || msg._data?.fileName || null),
          estado
        }
        await axios.post(n8nurl, payloadcerrado).catch(e => console.error("Error n8n:", e.message));

        console.log("Enviado a n8n (horario cerrado):", payloadcerrado);

        return res.sendStatus(200);
      }

      // =========================
      // 🟢 DENTRO DE HORARIO
      // =========================

      if (esAudio || esImagen || esDocumento || pideCredenciales) {

        const remitenteBase = String(await resolverNumero(msg.from, instanceId)).replace(/\D/g, '');

        let remitente = remitenteBase;

        // número argentino local (10 dígitos)
        if (/^\d{10}$/.test(remitenteBase)) {
          remitente = `549${remitenteBase}`;
        }

        // const remitente = chatId.replace('@c.us', '');

        let audioBase64 = null;
        let imageBase64 = null;
        let pdfBase64 = null;

        if (esAudio) {
          const audioBuffer = await decryptWhatsAppAudio(
            msg._data.deprecatedMms3Url,
            msg._data.mediaKey
          );
          audioBase64 = audioBuffer.toString("base64");
        }

        if (esImagen) {
          imageBase64 = msg._data?.body || null;
        }

        if (esDocumento) {
          try {
            const docBuffer = await decryptWhatsAppDocument(
              msg._data.deprecatedMms3Url,
              msg._data.mediaKey
            );
            pdfBase64 = docBuffer.toString("base64");
            console.log("PDF descifrado OK, tamaño:", pdfBase64.length);
          } catch (e) {
            console.error("Error descifrando documento:", e.message);
          }
        }

        const payloadabierto = {
          from: remitente,
          text: msg.body || null,
          pushName: await resolverPushName(msg, instanceId),
          tipo: msg.type,
          imagen: imageBase64,
          audio: audioBase64,
          documento: pdfBase64,
          fileName: esDocumento ? (msg.body || null) : (msg.fileName || msg._data?.fileName || null),
          estado
        }
        await axios.post(n8nurl, payloadabierto).catch(e => console.error("Error n8n:", e.message));

        console.log("Enviado a n8n (horario abierto):", payloadabierto);
      }

