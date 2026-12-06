const cloudinary = require('../../services/cloudinary.service');
const sharp = require('sharp');
const { validateMagicBytes } = require('../../middleware/upload.middleware');

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const DATA_URL_IMAGE = /^data:(image\/(?:jpeg|jpg|png|webp|gif|heic|heif));base64,([A-Za-z0-9+/=\s]+)$/i;

function errorImagen(mensaje) {
  const err = new Error(mensaje);
  err.status = 400;
  return err;
}

async function parsearImagenBase64(file) {
  const match = typeof file === 'string' ? file.trim().match(DATA_URL_IMAGE) : null;
  if (!match) {
    throw errorImagen('Formato de imagen inválido. Envía un data URL de imagen (JPEG, PNG, WebP, GIF o HEIC).');
  }

  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const base64 = match[2].replace(/\s+/g, '');
  if (!base64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    throw errorImagen('Contenido base64 inválido.');
  }

  const buffer = Buffer.from(base64, 'base64');
  if (!buffer.length) {
    throw errorImagen('La imagen está vacía.');
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw errorImagen('La imagen no debe superar 5 MB.');
  }
  if (!validateMagicBytes(buffer, mimeType)) {
    throw errorImagen('El contenido de la imagen no coincide con el tipo declarado.');
  }

  const normalizada = await normalizarHeic(buffer, mimeType);
  if (!esHeic(buffer, mimeType)) {
    try {
      await sharp(normalizada.buffer).metadata();
    } catch {
      throw errorImagen('No se pudo procesar la imagen.');
    }
  }
  return normalizada;
}

function esHeic(buffer, mimeType) {
  if (mimeType === 'image/heic' || mimeType === 'image/heif') return true;
  if (!buffer || buffer.length < 12) return false;
  return buffer[4] === 0x66 && buffer[5] === 0x74 && buffer[6] === 0x79 && buffer[7] === 0x70;
}

// iPhone (HEIC) → JPEG para compatibilidad universal
async function normalizarHeic(buffer, mimeType) {
  if (!esHeic(buffer, mimeType)) return { buffer, mimeType };
  try {
    const jpeg = await sharp(buffer).rotate().jpeg({ quality: 85 }).toBuffer();
    return { buffer: jpeg, mimeType: 'image/jpeg' };
  } catch (e) {
    const err = new Error('No se pudo procesar la imagen HEIC. Prueba con JPG o PNG.');
    err.status = 400;
    throw err;
  }
}

exports.uploadImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No se envió ninguna imagen' });
    }
    const { buffer } = await normalizarHeic(req.file.buffer, req.file.mimetype);
    const result = await cloudinary.upload(buffer, 'domicilios');
    res.json({ url: result.url, publicId: result.publicId });
  } catch (error) {
    next(error);
  }
};

exports.uploadBase64 = async (req, res, next) => {
  try {
    const { file } = req.body;
    if (!file) {
      return res.status(400).json({ error: 'No se envió ninguna imagen (campo file requerido)' });
    }
    const { buffer } = await parsearImagenBase64(file);
    const result = await cloudinary.upload(buffer, 'domicilios/productos');
    res.json({ url: result.url, publicId: result.publicId });
  } catch (error) {
    next(error);
  }
};
