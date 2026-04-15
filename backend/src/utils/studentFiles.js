const fs = require('fs/promises');
const path = require('path');

const UPLOAD_ROOT = path.join(__dirname, '..', '..', 'uploads');

const ALLOWED_EXT = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp']);

function getUploadRoot() {
  return UPLOAD_ROOT;
}

/** URL public (app serves /uploads) */
function publicUrlForStoredPath(storedRelative) {
  if (!storedRelative) return null;
  const s = String(storedRelative).replace(/\\/g, '/');
  return `/uploads/${s}`;
}

function safeExt(originalname) {
  const ext = path.extname(String(originalname || '')).toLowerCase();
  if (!ext || !ALLOWED_EXT.has(ext)) {
    throw new Error(`Định dạng file không hợp lệ (chấp nhận: ${[...ALLOWED_EXT].join(', ')})`);
  }
  return ext;
}

/**
 * @param {number} studentId
 * @param {Record<string, { buffer: Buffer, originalname: string } | undefined>} files
 * @returns {Promise<{
 *   graduationCertPath?: string,
 *   birthCertPath?: string,
 *   idCardFrontPath?: string,
 *   idCardBackPath?: string,
 *   avatarPath?: string,
 * }>}
 */
async function persistStudentUploads(studentId, files) {
  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
  const base = path.join(UPLOAD_ROOT, 'students', String(studentId));
  await fs.mkdir(base, { recursive: true });

  const out = {};

  const write = async (key, diskName, file) => {
    if (!file?.buffer || !Buffer.isBuffer(file.buffer)) return;
    const ext = safeExt(file.originalname);
    const rel = path.join('students', String(studentId), `${diskName}${ext}`).replace(/\\/g, '/');
    const abs = path.join(UPLOAD_ROOT, rel);
    await fs.writeFile(abs, file.buffer);
    out[key] = rel;
  };

  await write('graduationCertPath', 'graduation', files.graduationCertificate);
  await write('birthCertPath', 'birth', files.birthCertificate);
  await write('idCardFrontPath', 'id-front', files.idCardFront);
  await write('idCardBackPath', 'id-back', files.idCardBack);
  await write('avatarPath', 'avatar', files.avatar);

  return out;
}

async function removeStudentUploadDir(studentId) {
  const dir = path.join(UPLOAD_ROOT, 'students', String(studentId));
  await fs.rm(dir, { recursive: true, force: true });
}

module.exports = {
  UPLOAD_ROOT,
  getUploadRoot,
  publicUrlForStoredPath,
  persistStudentUploads,
  removeStudentUploadDir,
  ALLOWED_EXT,
};
