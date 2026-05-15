const fs = require('fs/promises');
const path = require('path');
const QRCode = require('qrcode');
const { UPLOAD_ROOT, publicUrlForStoredPath, safeExt } = require('./files');
const { getPublicTeacherCardUrl } = require('./teacherQr');

async function persistTeacherUploads(teacherId, files) {
  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
  const base = path.join(UPLOAD_ROOT, 'teachers', String(teacherId));
  await fs.mkdir(base, { recursive: true });

  const out = {};
  const write = async (key, diskName, file) => {
    if (!file?.buffer || !Buffer.isBuffer(file.buffer)) return;
    const ext = safeExt(file.originalname);
    const rel = path.join('teachers', String(teacherId), `${diskName}${ext}`).replace(/\\/g, '/');
    const abs = path.join(UPLOAD_ROOT, rel);
    await fs.writeFile(abs, file.buffer);
    out[key] = rel;
  };

  await write('bachelorCertPath', 'bachelor', files.bachelorDegree);
  await write('masterCertPath', 'master', files.masterDegree);
  await write('phdCertPath', 'phd', files.phdDegree);
  await write('idCardFrontPath', 'id-front', files.idCardFront);
  await write('idCardBackPath', 'id-back', files.idCardBack);
  await write('avatarPath', 'avatar', files.avatar);

  return out;
}

async function removeTeacherUploadDir(teacherId) {
  const dir = path.join(UPLOAD_ROOT, 'teachers', String(teacherId));
  await fs.rm(dir, { recursive: true, force: true });
}

const qrFileOpts = { type: 'png', width: 320, margin: 2, errorCorrectionLevel: 'H' };

/**
 * Tạo QR PNG mở trang xác minh công khai /gv/:code (PUBLIC_APP_URL). Không chứa thông tin đăng nhập.
 * @param {number} teacherId
 * @param {string} teacherCode
 * @returns {Promise<string>} đường dẫn tương đối trong uploads/
 */
async function writeTeacherQrPng(teacherId, teacherCode) {
  const payload = getPublicTeacherCardUrl(teacherCode);
  const rel = path.join('teachers', String(teacherId), 'qr.png').replace(/\\/g, '/');
  const abs = path.join(UPLOAD_ROOT, rel);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await QRCode.toFile(abs, payload, qrFileOpts);
  return rel;
}

/**
 * @param {string|null|undefined} qrCodePath
 * @param {string} teacherCode
 */
async function getTeacherQrPngBuffer(qrCodePath, teacherCode) {
  const payload = getPublicTeacherCardUrl(teacherCode);
  if (qrCodePath) {
    const abs = path.join(UPLOAD_ROOT, ...String(qrCodePath).split('/'));
    try {
      return await fs.readFile(abs);
    } catch {
      /* regenerate below */
    }
  }
  return QRCode.toBuffer(payload, qrFileOpts);
}

module.exports = {
  publicUrlForStoredPath,
  persistTeacherUploads,
  removeTeacherUploadDir,
  writeTeacherQrPng,
  getTeacherQrPngBuffer,
};
