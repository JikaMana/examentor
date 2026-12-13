import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import {
  Alert, Assignment, Attendance, Class, FileDoc, MockDef, Student, Submission, TestDef, TestResult, Tutor, User,
} from '../models.js'
import { wrap, bad, forbidden, notFound, conflict } from '../errors.js'
import { requireRole, publicUser } from '../middleware/auth.js'
import { buildDataset, loadSettings } from '../services/dataset.js'
import { saveFile, readFile, deleteFile } from '../lib/storage.js'
import { readCbt } from '../lib/reader.js'
import { sendEmail } from '../lib/email.js'
import { unreadableEmail } from '../lib/templates.js'
import { config } from '../config.js'

export const router = Router()

const parse = (schema, data) => {
  const r = schema.safeParse(data)
  if (!r.success) throw bad(r.error.issues[0].message)
  return r.data
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 6 },
  fileFilter: (_req, file, cb) => (/^image\/(jpeg|png|webp)$/.test(file.mimetype) ? cb(null, true) : cb(bad('Upload a JPG, PNG or WebP photo.'))),
})

// ---------- everything the signed-in person may see ----------
router.get('/bootstrap', wrap(async (req, res) => {
  res.json({ user: publicUser(req.user), serverTime: new Date().toISOString(), ...(await buildDataset(req.user)) })
}))

router.patch('/tutor/profile', requireRole('tutor'), wrap(async (req, res) => {
  const b = parse(z.object({
    name: z.string().trim().min(2).optional(),
    email: z.string().trim().email().transform((value) => value.toLowerCase()).optional(),
    phone: z.string().trim().max(40).optional(),
    bankName: z.string().trim().max(100).optional(),
    accountNumber: z.string().trim().max(50).optional(),
    accountName: z.string().trim().max(100).optional(),
  }).refine((value) => Object.keys(value).length > 0, 'Enter at least one profile change.'), req.body)
  const tutor = await Tutor.findById(req.user.refId)
  if (!tutor) throw notFound('Tutor profile not found.')
  if (b.email && b.email !== req.user.email && await User.exists({ email: b.email, _id: { $ne: req.user._id } }))
    throw conflict('An account with this email already exists.')
  for (const key of ['name', 'email', 'phone', 'bankName', 'accountNumber', 'accountName']) {
    if (b[key] != null) tutor[key] = b[key]
  }
  await tutor.save()
  if (b.name || b.email) {
    if (b.name) req.user.name = b.name
    if (b.email) req.user.email = b.email
    await req.user.save()
  }
  res.json({ tutor: tutor.toJSON() })
}))

// ---------- helpers ----------
async function ownClass(user, classId) {
  const c = await Class.findById(classId)
  if (!c) throw notFound('Class not found.')
  if (user.role === 'tutor' && c.tutorId !== user.refId) throw forbidden('This is not your class.')
  return c
}

// ---------- attendance (tutor or admin) ----------
router.put('/attendance/:classId', requireRole('tutor', 'admin'), wrap(async (req, res) => {
  const c = await ownClass(req.user, req.params.classId)
  if (new Date(c.start) > new Date()) throw bad('This class has not started yet.')
  const marks = parse(z.record(z.object({ status: z.enum(['full', 'part', 'absent']), part: z.enum(['1/3', '1/2', '2/3']).optional() })), req.body.marks)
  const clean = {}
  for (const sid of c.studentIds) {
    const m = marks[sid]
    if (!m) throw bad('Mark every student in the class.')
    if (m.status === 'part' && !m.part) throw bad('Choose 1/3, 1/2 or 2/3 for part attendance.')
    clean[sid] = m.status === 'part' ? { status: 'part', part: m.part } : { status: m.status }
  }
  const a = await Attendance.findOneAndUpdate({ classId: String(c._id) }, { markedBy: req.user.refId || 'admin', markedAt: new Date(), marks: clean }, { upsert: true, new: true })
  res.json({ attendance: a.toJSON() })
}))

// ---------- assignments ----------
router.post('/assignments', requireRole('tutor', 'admin'), wrap(async (req, res) => {
  const b = parse(z.object({ classId: z.string(), title: z.string().trim().min(2, 'Enter a title.'), deadline: z.coerce.date() }), req.body)
  const c = await ownClass(req.user, b.classId)
  const a = await Assignment.create({ classId: String(c._id), week: c.week, subject: c.subject, title: b.title, deadline: b.deadline })
  res.status(201).json({ assignment: a.toJSON() })
}))

router.patch('/assignments/:id', requireRole('tutor', 'admin'), wrap(async (req, res) => {
  const b = parse(z.object({ title: z.string().trim().min(2).optional(), deadline: z.coerce.date().optional() }), req.body)
  const a = await Assignment.findById(req.params.id)
  if (!a) throw notFound()
  await ownClass(req.user, a.classId)
  if (b.title) a.title = b.title
  if (b.deadline) a.deadline = b.deadline
  await a.save()
  res.json({ assignment: a.toJSON() })
}))

router.patch('/submissions/:id/grade', requireRole('tutor', 'admin'), wrap(async (req, res) => {
  const b = parse(z.object({ score: z.coerce.number().min(0), total: z.coerce.number().positive('The total marks must be more than 0.') }), req.body)
  if (b.score > b.total) throw bad('The score cannot be more than the total marks.')
  const sub = await Submission.findById(req.params.id)
  if (!sub) throw notFound('Submission not found.')
  const a = await Assignment.findById(sub.assignmentId)
  await ownClass(req.user, a.classId)
  sub.score = b.score; sub.total = b.total; sub.gradedBy = req.user.refId || 'admin'; sub.gradedAt = new Date()
  await sub.save()
  res.json({ submission: sub.toJSON() })
}))

// ---------- student: assignment photos ----------
router.post('/assignments/:id/submit', requireRole('student'), upload.array('photos', 6), wrap(async (req, res) => {
  if (!req.files?.length) throw bad('Add at least one photo.')
  const a = await Assignment.findById(req.params.id)
  if (!a) throw notFound('Assignment not found.')
  const cls = await Class.findById(a.classId)
  if (!cls?.studentIds.includes(req.user.refId)) throw forbidden('This assignment is not for you.')
  if (a.createdAt > new Date()) throw bad('This assignment is not open yet.')
  const prev = await Submission.findOne({ assignmentId: String(a._id), studentId: req.user.refId })
  if (prev && prev.score != null) throw conflict('This assignment has already been graded.')

  const ids = []
  for (const f of req.files) {
    const saved = await saveFile(f.buffer, { folder: 'assignments', mime: f.mimetype })
    const doc = await FileDoc.create({ ownerStudentId: req.user.refId, kind: 'assignment', provider: saved.provider, key: saved.key, mime: f.mimetype, size: f.size, uploadedBy: String(req.user._id) })
    ids.push(String(doc._id))
  }
  const late = new Date() > a.deadline
  if (prev) {
    const old = await FileDoc.find({ _id: { $in: prev.photos } })
    for (const o of old) { await deleteFile(o); await o.deleteOne() }
    prev.photos = ids; prev.submittedAt = new Date(); prev.late = late
    await prev.save()
    return res.json({ submission: prev.toJSON() })
  }
  const sub = await Submission.create({ assignmentId: String(a._id), studentId: req.user.refId, photos: ids, late })
  res.status(201).json({ submission: sub.toJSON() })
}))

// ---------- student: CBT result screenshot ----------
router.post('/tests/upload', requireRole('student'), upload.single('image'), wrap(async (req, res) => {
  if (!req.file) throw bad('Choose a screenshot.')
  const { type, defId } = parse(z.object({ type: z.enum(['weekly', 'mock']), defId: z.string() }), req.body)
  const student = await Student.findById(req.user.refId)
  const def = type === 'weekly' ? await TestDef.findById(defId) : await MockDef.findById(defId)
  if (!def) throw notFound('That test was not found.')
  const now = new Date()
  if (now > def.deadline) throw bad('The deadline for this test has passed.')
  if (type === 'weekly' && !student.subjects.includes(def.subject)) throw forbidden('This test is not for your subjects.')
  if (type === 'mock') {
    if (student.subjects.length < 4) throw forbidden('Full mocks are for students taking four subjects.')
    if (now < new Date(def.date.getTime() - 24 * 36e5)) throw bad('This mock is not open yet.')
  }
  const existing = await TestResult.findOne({ defId, studentId: req.user.refId })
  if (existing && existing.status !== 'unreadable') throw conflict('You already uploaded this result. Ask Burhan Tutors if a number needs correcting.')

  const read = await readCbt(req.file.buffer, req.file.mimetype, { type, subjects: student.subjects })
  const saved = await saveFile(req.file.buffer, { folder: 'cbt', mime: req.file.mimetype })
  const file = await FileDoc.create({ ownerStudentId: req.user.refId, kind: 'cbt', provider: saved.provider, key: saved.key, mime: req.file.mimetype, size: req.file.size, uploadedBy: String(req.user._id) })
  if (existing?.image) {
    const old = await FileDoc.findById(existing.image)
    if (old) { await deleteFile(old); await old.deleteOne() }
  }
  const base = { defId, studentId: req.user.refId, type, subject: type === 'weekly' ? def.subject : 'Full mock', week: def.week, uploadedAt: now, image: String(file._id) }
  const fields = read.ok
    ? { ...base, status: 'read', readBy: read.readBy, questions: read.questions, score: read.score, ...(read.mock ? { mock: read.mock } : {}) }
    : { ...base, status: 'unreadable', questions: null, score: null }
  const test = await TestResult.findOneAndUpdate({ defId, studentId: req.user.refId }, fields, { upsert: true, new: true, setDefaultsOnInsert: true })

  if (!read.ok) {
    await Alert.create({ type: 'unreadable', testId: String(test._id), studentId: req.user.refId })
    if (config.email.adminAlert) await sendEmail({ to: config.email.adminAlert, ...unreadableEmail({ student: student.name, title: def.title }) })
    return res.json({ ok: false, test: test.toJSON() })
  }
  res.json({ ok: true, test: test.toJSON() })
}))

// ---------- private files ----------
async function canSee(user, file) {
  if (user.role === 'admin') return true
  const owner = await Student.findById(file.ownerStudentId)
  if (!owner) return false
  if (user.role === 'student') return user.refId === file.ownerStudentId
  if (user.role === 'parent') return owner.parentId === user.refId
  if (user.role === 'tutor') return !!(await Class.exists({ tutorId: user.refId, studentIds: file.ownerStudentId }))
  return false
}

router.get('/files/:id', wrap(async (req, res) => {
  const file = await FileDoc.findById(req.params.id).catch(() => null)
  if (!file) throw notFound('File not found.')
  if (!(await canSee(req.user, file))) throw forbidden()
  const buf = await readFile(file)
  res.set({ 'Content-Type': file.mime || 'image/jpeg', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' })
  res.send(buf)
}))
