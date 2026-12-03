import express from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { auth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { Employee } from '../models/employee.model.js';
import { EmployeeDocument } from '../models/employee-document.model.js';
import { DOCUMENT_TYPES } from '../documents.config.js';

const MAX_FILE_BYTES = 1 * 1024 * 1024;
const TOTAL_CAP_BYTES = 0;
const TYPES = DOCUMENT_TYPES;
const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_BYTES } });
const documentUpload = (req, res, next) => upload.single('file')(req, res, (error) => {
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
    req.documentFileTooLarge = true;
    return next();
  }
  if (error) return next(error);
  next();
});
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'documents' });
const employeeDocumentData = (document) => ({
  _id: document._id,
  type: document.type,
  title: document.title,
  originalName: document.originalName,
  mimeType: document.mimeType,
  size: document.size,
  uploadedAt: document.uploadedAt
});
const safeOriginalName = (name) => {
  const baseName = String(name || '').split(/[\\/]/).pop().replace(/[^a-zA-Z0-9._\- ]/g, '').slice(0, 120);
  return baseName || 'document';
};
const detectedFileType = (buffer) => {
  if (buffer.subarray(0, 5).toString() === '%PDF-') return 'application/pdf';
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  return null;
};
const saveUpload = async (file, employeeId, type, title) => {
  const originalName = safeOriginalName(file.originalname);
  const mimeType = detectedFileType(file.buffer);
  if (!mimeType) return null;
  const uploadStream = bucket().openUploadStream(originalName, { contentType: mimeType });
  await pipeline(Readable.from([file.buffer]), uploadStream);
  try {
    return await EmployeeDocument.create({
      employee: employeeId,
      type,
      title: title.trim() || undefined,
      originalName,
      mimeType,
      size: file.size,
      fileId: uploadStream.id
    });
  } catch (error) {
    await bucket().delete(uploadStream.id);
    throw error;
  }
};
const getAuthorizedDocument = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ error: 'Document was not found' });
    return null;
  }
  const document = await EmployeeDocument.findById(req.params.id);
  if (!document || (req.user.role !== 'admin' && (!req.user.employee || document.employee.toString() !== req.user.employee.toString()))) {
    res.status(404).json({ error: 'Document was not found' });
    return null;
  }
  return document;
};

router.get('/documents/me', auth(), asyncHandler(async (req, res) => {
  if (!req.user.employee) return res.status(403).json({ error: 'No employee profile linked to this login' });
  const documents = await EmployeeDocument.find({ employee: req.user.employee }).sort({ uploadedAt: -1 });
  res.json(documents.map(employeeDocumentData));
}));
router.get('/documents/summary', auth('admin'), asyncHandler(async (req, res) => {
  const [employees, counts] = await Promise.all([
    Employee.find({ status: { $ne: 'Inactive' } }).select('name dept').sort({ name: 1 }).lean(),
    EmployeeDocument.aggregate([{ $group: { _id: '$employee', count: { $sum: 1 } } }])
  ]);
  const countByEmployee = new Map(counts.map((item) => [item._id.toString(), item.count]));
  res.json(employees.map((employee) => ({
    _id: employee._id,
    name: employee.name,
    dept: employee.dept,
    count: countByEmployee.get(employee._id.toString()) || 0
  })));
}));
router.get('/documents/usage', auth('admin'), asyncHandler(async (req, res) => {
  const [usage] = await EmployeeDocument.aggregate([{ $group: { _id: null, usedBytes: { $sum: '$size' } } }]);
  res.json({ usedBytes: usage?.usedBytes || 0, capBytes: TOTAL_CAP_BYTES });
}));
router.get('/documents', auth('admin'), asyncHandler(async (req, res) => {
  if (typeof req.query.employee !== 'string' || !mongoose.isValidObjectId(req.query.employee))
    return res.status(400).json({ error: 'A valid employee ID is required' });
  const documents = await EmployeeDocument.find({ employee: req.query.employee }).sort({ uploadedAt: -1 });
  res.json(documents.map(employeeDocumentData));
}));
router.post('/documents', auth(), documentUpload, asyncHandler(async (req, res) => {
  if (!req.user.employee) return res.status(403).json({ error: 'No employee profile linked to this login' });
  const { type, title = '' } = req.body || {};
  if (!TYPES.includes(type)) return res.status(400).json({ error: 'Choose a valid document type' });
  if (type === 'Other' && (typeof title !== 'string' || !title.trim()))
    return res.status(400).json({ error: 'Enter a name for this document' });
  if (typeof title !== 'string' || title.trim().length > 100)
    return res.status(400).json({ error: 'Document name must be 100 characters or fewer' });
  if (!req.file && !req.documentFileTooLarge) return res.status(400).json({ error: 'Choose a file to upload' });
  if (req.documentFileTooLarge) return res.status(400).json({ error: 'File is too large. The limit is 1 MB.' });
  if (TOTAL_CAP_BYTES > 0) {
    const [usage] = await EmployeeDocument.aggregate([{ $group: { _id: null, usedBytes: { $sum: '$size' } } }]);
    if ((usage?.usedBytes || 0) + req.file.size > TOTAL_CAP_BYTES)
      return res.status(409).json({ error: 'Document storage is full. Please contact your administrator.' });
  }
  const mimeType = detectedFileType(req.file.buffer);
  if (!mimeType) return res.status(400).json({ error: 'Only PDF, JPG and PNG files are allowed' });
  const document = await saveUpload(req.file, req.user.employee, type, title);
  res.status(201).json(employeeDocumentData(document));
}));
router.get('/documents/:id/file', auth(), asyncHandler(async (req, res) => {
  const document = await getAuthorizedDocument(req, res);
  if (!document) return;
  res.set({
    'Content-Type': document.mimeType,
    'Content-Length': document.size,
    'Content-Disposition': `attachment; filename="${document.originalName}"`
  });
  const stream = bucket().openDownloadStream(document.fileId);
  stream.on('error', (error) => {
    if (!res.headersSent) res.status(404).json({ error: 'Document was not found' });
    else res.destroy(error);
  });
  stream.pipe(res);
}));
router.delete('/documents/:id', auth(), asyncHandler(async (req, res) => {
  const document = await getAuthorizedDocument(req, res);
  if (!document) return;
  await bucket().delete(document.fileId);
  await EmployeeDocument.findByIdAndDelete(document._id);
  res.json({ ok: true });
}));

export async function deleteEmployeeDocuments(employeeId) {
  const documents = await EmployeeDocument.find({ employee: employeeId }).select('fileId').lean();
  if (!documents.length) return;
  const fileIds = documents.map((document) => document.fileId);
  const files = await bucket().find({ _id: { $in: fileIds } }).toArray();
  await Promise.all(files.map((file) => bucket().delete(file._id)));
  await EmployeeDocument.deleteMany({ employee: employeeId });
}

export default router;
