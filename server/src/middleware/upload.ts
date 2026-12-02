import multer from 'multer';
import fs from 'node:fs';
import { generateStoredName } from '../utils/files';

export function createUploadMiddleware(storageDir: string, maxUploadBytes: number) {
  fs.mkdirSync(storageDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, callback) => {
      callback(null, storageDir);
    },
    filename: (_req, _file, callback) => {
      callback(null, generateStoredName());
    },
  });

  return multer({
    storage,
    limits: {
      fileSize: maxUploadBytes,
      files: 1,
      fields: 8,
      fieldSize: 4 * 1024,
    },
  });
}
