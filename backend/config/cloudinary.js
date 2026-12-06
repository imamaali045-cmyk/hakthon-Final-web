import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const UPLOAD_DIR = path.resolve('/tmp/sahulat-uploads');

export function isCloudinaryConfigured() {
  const name = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const key = process.env.CLOUDINARY_API_KEY?.trim();
  const secret = process.env.CLOUDINARY_API_SECRET?.trim();
  return Boolean(
    name &&
      key &&
      secret &&
      name !== 'MY_CLOUDINARY_CLOUD_NAME' &&
      key !== 'MY_CLOUDINARY_API_KEY' &&
      secret !== 'MY_CLOUDINARY_API_SECRET'
  );
}

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export function getUploadDir() {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
  return UPLOAD_DIR;
}

export async function uploadProviderDocument(file) {
  if (!file || !file.buffer) {
    throw new Error('Invalid file upload payload');
  }

  if (isCloudinaryConfigured()) {
    const resourceType = file.mimetype === 'application/pdf' ? 'raw' : 'image';
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'sahulat/provider-documents',
          resource_type: resourceType,
          use_filename: true,
          unique_filename: true,
        },
        (error, result) => {
          if (error || !result) {
            return reject(error || new Error('Cloudinary upload failed'));
          }
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            storage: 'cloudinary',
          });
        }
      );
      uploadStream.end(file.buffer);
    });
  }

  // Safe confined local upload fallback when Cloudinary env keys are unset
  const dir = getUploadDir();
  const extMap = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'application/pdf': '.pdf',
  };
  const safeExt = extMap[file.mimetype] || '.bin';
  const safeFilename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${safeExt}`;
  const targetPath = path.resolve(dir, safeFilename);

  if (!targetPath.startsWith(dir + path.sep)) {
    throw new Error('Invalid file path');
  }

  await fs.promises.writeFile(targetPath, file.buffer);
  return {
    url: `/api/uploads/${safeFilename}`,
    publicId: safeFilename,
    storage: 'local',
  };
}

export { cloudinary };
