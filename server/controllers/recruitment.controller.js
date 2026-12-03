import express from 'express';
import mongoose from 'mongoose';
import { auth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { Candidate } from '../models/candidate.model.js';
import { JobOpening } from '../models/job-opening.model.js';

const router = express.Router();
const jobStatuses = ['Open', 'On hold', 'Closed'];
const candidateStages = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired', 'Rejected'];
const jobFields = (body) => ({
  title: body.title, dept: body.dept, location: body.location,
  description: body.description || '', status: body.status || 'Open'
});
const validateJob = (body, res) => {
  for (const field of ['title', 'dept', 'location']) {
    if (typeof body[field] !== 'string' || !body[field].trim())
      return res.status(400).json({ error: `${field} is required` });
  }
  if (!jobStatuses.includes(body.status || 'Open'))
    return res.status(400).json({ error: 'Job status must be Open, On hold, or Closed' });
  if (typeof (body.description || '') !== 'string')
    return res.status(400).json({ error: 'Job description must be text' });
};
router.get('/jobs', auth(), asyncHandler(async (req, res) =>
  res.json(await JobOpening.find().sort({ createdAt: -1 }))));
router.post('/jobs', auth('admin', 'manager'), asyncHandler(async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const error = validateJob(body, res);
  if (error) return error;
  res.status(201).json(await JobOpening.create(jobFields(body)));
}));
router.put('/jobs/:id', auth('admin', 'manager'), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ error: 'A valid job ID is required' });
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const error = validateJob(body, res);
  if (error) return error;
  const job = await JobOpening.findByIdAndUpdate(req.params.id, jobFields(body), { new: true, runValidators: true });
  if (!job) return res.status(404).json({ error: 'Job was not found' });
  res.json(job);
}));
router.delete('/jobs/:id', auth('admin', 'manager'), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ error: 'A valid job ID is required' });
  if (!(await JobOpening.exists({ _id: req.params.id })))
    return res.status(404).json({ error: 'Job was not found' });
  if (await Candidate.exists({ job: req.params.id }))
    return res.status(409).json({ error: 'Move or delete this job\'s candidates before deleting the job' });
  await JobOpening.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
}));
const candidateFields = (body) => ({
  name: body.name, email: typeof body.email === 'string' ? body.email.trim().toLowerCase() : body.email,
  job: body.job, stage: body.stage || 'Applied'
});
const validateCandidate = async (body, res) => {
  if (typeof body.name !== 'string' || !body.name.trim())
    return res.status(400).json({ error: 'Candidate name is required' });
  if (typeof body.email !== 'string' || !/^\S+@\S+\.\S+$/.test(body.email))
    return res.status(400).json({ error: 'Enter a valid candidate email address' });
  if (!mongoose.isValidObjectId(body.job))
    return res.status(400).json({ error: 'A valid job is required' });
  if (!candidateStages.includes(body.stage || 'Applied'))
    return res.status(400).json({ error: 'Choose a valid recruitment stage' });
  if (!(await JobOpening.exists({ _id: body.job })))
    return res.status(404).json({ error: 'Job was not found' });
};
router.get('/candidates', auth('admin', 'manager'), asyncHandler(async (req, res) =>
  res.json(await Candidate.find().populate('job', 'title dept').sort({ createdAt: -1 }))));
router.post('/candidates', auth('admin', 'manager'), asyncHandler(async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const error = await validateCandidate(body, res);
  if (error) return error;
  const candidate = await Candidate.create(candidateFields(body));
  await candidate.populate('job', 'title dept');
  res.status(201).json(candidate);
}));
router.put('/candidates/:id', auth('admin', 'manager'), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ error: 'A valid candidate ID is required' });
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const error = await validateCandidate(body, res);
  if (error) return error;
  const candidate = await Candidate.findByIdAndUpdate(req.params.id, candidateFields(body), { new: true, runValidators: true })
    .populate('job', 'title dept');
  if (!candidate) return res.status(404).json({ error: 'Candidate was not found' });
  res.json(candidate);
}));
router.delete('/candidates/:id', auth('admin', 'manager'), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ error: 'A valid candidate ID is required' });
  const candidate = await Candidate.findByIdAndDelete(req.params.id);
  if (!candidate) return res.status(404).json({ error: 'Candidate was not found' });
  res.json({ ok: true });
}));

export default router;