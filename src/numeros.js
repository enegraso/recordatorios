// src/numeros.js
// Lista de números a los que el back NO envía mensajes a n8n.
// Info sensible: numeros.txt está en .gitignore y no se commitea.
//
// Formato por línea del archivo:
//   5492213057933@c.us - Nombre
// El back usa SOLO el número (parte antes de " - "); el nombre es solo referencia.

const fs = require('fs');
const path = require('path');

const numerosPath = path.join(__dirname, '..', 'numeros.txt');

// Un número válido: 7 a 15 dígitos, con o sin sufijo @c.us
const RE_NUMERO = /^\d{7,15}(@c\.us)?$/;
// Línea válida del archivo: número [+ " - " + nombre]
const RE_LINEA = /^\d{7,15}(@c\.us)?(\s+-\s+.+)?$/;

// Parsea una línea y devuelve { numero, digitos, nombre } o null si es inválida.
// El nombre (aunque contenga dígitos) nunca se mezcla con el número.
function parsearLinea(linea) {
  const cruda = String(linea ?? '').trim();
  if (!cruda) return null;
  const i = cruda.indexOf(' - ');
  const parteNumero = (i === -1 ? cruda : cruda.slice(0, i)).trim();
  if (!RE_NUMERO.test(parteNumero)) return null;
  const digitos = parteNumero.replace(/\D/g, '');
  const nombre = i === -1 ? '' : cruda.slice(i + 3).trim();
  return { numero: `${digitos}@c.us`, digitos, nombre };
}

// Devuelve [] si el archivo no existe (fail-open: sin archivo, nada se bloquea).
function leerNumeros(filePath = numerosPath) {
  let data;
  try {
    data = fs.readFileSync(filePath, 'utf8');
  } catch {
    return [];
  }
  return data
    .split('\n')
    .map(parsearLinea)
    .filter(Boolean);
}

// ¿Este remitente está en la lista? Compara solo dígitos:
// acepta el número con/sin @c.us y tolera diferencias de prefijo del país
// comparando el sufijo local de 10 dígitos.
function estaBloqueado(remitente, remitenteBase, filePath = numerosPath) {
  const digitos = String(remitente ?? '').replace(/\D/g, '');
  const base = String(remitenteBase ?? '').replace(/\D/g, '');
  if (!digitos && !base) return false;

  return leerNumeros(filePath).some((n) => {
    const d = n.digitos;
    if (d === digitos) return true;
    if (base && d === base) return true;
    if (d.length >= 10 && base.length >= 10) {
      return d.slice(-10) === base.slice(-10);
    }
    return false;
  });
}

// Agrega una línea "numero[@c.us] - nombre" al archivo. Evita duplicados por número.
function agregarNumero(numero, nombre, filePath = numerosPath) {
  const bruto = String(numero ?? '').trim();
  if (!RE_NUMERO.test(bruto)) {
    throw new Error('Número inválido (ej: 5492213057933@c.us)');
  }
  const digitos = bruto.replace(/\D/g, '');

  if (leerNumeros(filePath).some((n) => n.digitos === digitos)) {
    return { agregado: false, yaExistia: true };
  }

  const nombreLimpio = String(nombre ?? '').trim();
  const linea = `${digitos}@c.us${nombreLimpio ? ` - ${nombreLimpio}` : ''}`;

  let actual = '';
  try {
    actual = fs.readFileSync(filePath, 'utf8');
  } catch {
    actual = '';
  }
  const prefijo = actual === '' || actual.endsWith('\n') ? actual : `${actual}\n`;
  fs.writeFileSync(filePath, `${prefijo}${linea}\n`, 'utf8');
  return { agregado: true, yaExistia: false };
}

// Elimina del archivo las líneas que coincidan con el número recibido.
// Acepta el número con/sin @c.us, con "+", espacios o guiones
// (ej: "5492342457137" o "+54 9 2342 45-7137").
// Mismo criterio de coincidencia que estaBloqueado: igualdad exacta de
// dígitos o igualdad del sufijo local de 10 dígitos (tolerancia de prefijo).
// Devuelve { eliminado, lineas } sin tocar el archivo si no hay coincidencias.
function eliminarNumero(numero, filePath = numerosPath) {
  const digitos = String(numero ?? '').trim().replace(/\D/g, '');
  if (!/^\d{7,15}$/.test(digitos)) {
    throw new Error('Número inválido (ej: 5492213057933 o +54 9 2342 45-7137)');
  }

  let contenido = '';
  try {
    contenido = fs.readFileSync(filePath, 'utf8');
  } catch {
    return { eliminado: false, lineas: [] }; // sin archivo: nada que borrar
  }

  const coincide = (d) =>
    d === digitos ||
    (d.length >= 10 && digitos.length >= 10 && d.slice(-10) === digitos.slice(-10));

  const conservadas = [];
  const eliminadas = [];
  for (const linea of contenido.split('\n')) {
    const parsed = parsearLinea(linea);
    if (parsed && coincide(parsed.digitos)) eliminadas.push(linea.trim());
    else if (linea.trim()) conservadas.push(linea.trim());
  }

  if (!eliminadas.length) return { eliminado: false, lineas: [] };

  fs.writeFileSync(
    filePath,
    conservadas.length ? `${conservadas.join('\n')}\n` : '',
    'utf8'
  );
  return { eliminado: true, lineas: eliminadas };
}

// Reemplaza todo el contenido del archivo validando cada línea.
// Si alguna línea es inválida lanza error SIN escribir nada.
function reemplazarContenido(contenido, filePath = numerosPath) {
  if (typeof contenido !== 'string') {
    throw new Error('Contenido inválido: debe ser un string');
  }
  const lineas = contenido
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const mala = lineas.find((l) => !RE_LINEA.test(l));
  if (mala) {
    throw new Error(
      `Contenido inválido: línea "${mala}" (formato: 5492213057933@c.us - nombre)`
    );
  }

  fs.writeFileSync(filePath, lineas.length ? `${lineas.join('\n')}\n` : '', 'utf8');
  return { total: lineas.length };
}

module.exports = { numerosPath, parsearLinea, leerNumeros, estaBloqueado, agregarNumero, eliminarNumero, reemplazarContenido };
