import path from 'path';
import express, { NextFunction, Request, RequestHandler, Response } from 'express';
import multer from 'multer';
import {
  uploadImage, uploadMultipleImages, uploadDocuments, listFiles, downloadFile, deleteFile, deleteImage, listLibraryImages,
} from '../controllers/uploadController';
import { protect, admin, staff } from '../middleware/auth';

const router = express.Router();

const MB = 1024 * 1024;
/** Quotation cover and intro photos fill a whole page, so they may be larger. */
const COVER_IMAGE_MAX_MB = 5;
/** Every other photo. */
const IMAGE_MAX_MB = 2;
/** Supporting documents. */
const DOCUMENT_MAX_MB = 5;

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);
const DOCUMENT_TYPES: Record<string, string[]> = {
  '.pdf': ['application/pdf'],
  '.doc': ['application/msword'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.xls': ['application/vnd.ms-excel'],
  '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  '.csv': ['text/csv', 'application/vnd.ms-excel'],
  '.txt': ['text/plain'],
};

class FileTypeError extends Error {}

const imageFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  if (IMAGE_TYPES.has(file.mimetype)) cb(null, true);
  else cb(new FileTypeError(`${file.originalname}: only JPG, PNG, WEBP, GIF or AVIF images are allowed`));
};

/** Both the extension and the declared type must be an allowed document type. */
const documentFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  const allowed = DOCUMENT_TYPES[path.extname(file.originalname).toLowerCase()];
  if (allowed?.includes(file.mimetype)) cb(null, true);
  else cb(new FileTypeError(`${file.originalname}: only PDF, Word, Excel, CSV or text files are allowed`));
};

const uploader = (maxMb: number, fileFilter: multer.Options['fileFilter']) =>
  multer({ storage: multer.memoryStorage(), limits: { fileSize: maxMb * MB }, fileFilter });
const coverUpload = uploader(COVER_IMAGE_MAX_MB, imageFilter);
const imageUpload = uploader(IMAGE_MAX_MB, imageFilter);
const documentUpload = uploader(DOCUMENT_MAX_MB, documentFilter);

/** Runs multer and turns a size or type error into a clear 400 instead of a generic 500. */
const withLimit = (handler: RequestHandler, maxMb: number): RequestHandler => (req: Request, res: Response, next: NextFunction) => {
  handler(req, res, (err?: unknown) => {
    if (err instanceof multer.MulterError) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? `File is too large. Maximum size is ${maxMb} MB.` : err.message;
      res.status(400).json({ success: false, message });
      return;
    }
    if (err instanceof FileTypeError) {
      res.status(400).json({ success: false, message: err.message });
      return;
    }
    next(err);
  });
};

// Images: ?quotation=<id> attaches them to that quotation.
router.post('/cover', protect, withLimit(coverUpload.single('image'), COVER_IMAGE_MAX_MB), uploadImage);
router.post('/single', protect, withLimit(imageUpload.single('image'), IMAGE_MAX_MB), uploadImage);
router.post('/multiple', protect, withLimit(imageUpload.array('images', 10), IMAGE_MAX_MB), uploadMultipleImages);
router.post('/documents', protect, staff, withLimit(documentUpload.array('files', 10), DOCUMENT_MAX_MB), uploadDocuments);

// The signed-in account's own files.
router.get('/library', protect, staff, listLibraryImages);
router.get('/files', protect, staff, listFiles);
router.get('/files/:id/download', protect, staff, downloadFile);
router.delete('/files/:id', protect, staff, deleteFile);

router.delete('/', protect, admin, deleteImage);

export default router;
