import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { User } from '../models.js'
import { wrap, bad, HttpError } from '../errors.js'
import { hashToken, randomToken, signSession } from '../lib/tokens.js'
import { publicUser, requireAuth } from '../middleware/auth.js'
import { sendEmail } from '../lib/email.js'
import { inviteEmail, resetEmail } from '../lib/templates.js'
import { clientUrl } from '../config.js'

export const router = Router()

const pw = z.string().min(8, 'Use at least 8 characters.').max(100)
const parse = (schema, data) => {
  const r = schema.safeParse(data)
  if (!r.success) throw bad(r.error.issues[0].message)
  return r.data
}

router.post('/login', wrap(async (req, res) => {
  const { email, password } = parse(z.object({ email: z.string().email('Enter a valid email.'), password: z.string().min(1, 'Enter your password.') }), req.body)
  const user = await User.findOne({ email: email.toLowerCase() })
  const generic = new HttpError(401, 'Wrong email or password.')
  if (!user || !user.active) throw generic
  if (user.lockUntil && user.lockUntil > new Date()) throw new HttpError(429, 'Too many attempts. Try again in 15 minutes.')
  if (!user.passwordHash) throw new HttpError(401, 'This account is not set up yet. Open the invite link from your email, or use "Forgot password".')
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    user.failedAttempts += 1
    if (user.failedAttempts >= 8) { user.lockUntil = new Date(Date.now() + 15 * 60e3); user.failedAttempts = 0 }
    await user.save()
    throw generic
  }
  user.failedAttempts = 0; user.lockUntil = undefined; user.lastLoginAt = new Date()
  await user.save()
  res.json({ token: signSession(user), user: publicUser(user) })
}))

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }))

router.get('/invite/:token', wrap(async (req, res) => {
  const user = await User.findOne({ inviteTokenHash: hashToken(req.params.token), inviteExpires: { $gt: new Date() } })
  if (!user) throw new HttpError(404, 'This invite link is not valid or has expired.')
  res.json({ name: user.name, email: user.email, role: user.role })
}))

router.post('/invite/:token', wrap(async (req, res) => {
  const { password } = parse(z.object({ password: pw }), req.body)
  const user = await User.findOne({ inviteTokenHash: hashToken(req.params.token), inviteExpires: { $gt: new Date() } })
  if (!user) throw new HttpError(404, 'This invite link is not valid or has expired.')
  user.passwordHash = await bcrypt.hash(password, 11)
  user.inviteTokenHash = undefined; user.inviteExpires = undefined
  user.lastLoginAt = new Date()
  await user.save()
  res.json({ token: signSession(user), user: publicUser(user) })
}))

router.post('/forgot', wrap(async (req, res) => {
  const { email } = parse(z.object({ email: z.string().email('Enter a valid email.') }), req.body)
  const user = await User.findOne({ email: email.toLowerCase(), active: true })
  if (user) {
    const token = randomToken()
    if (user.passwordHash) {
      user.resetTokenHash = hashToken(token); user.resetExpires = new Date(Date.now() + 36e5)
      await user.save()
      await sendEmail({ to: user.email, ...resetEmail({ name: user.name, link: `${clientUrl()}/reset/${token}` }) })
    } else {
      user.inviteTokenHash = hashToken(token); user.inviteExpires = new Date(Date.now() + 7 * 864e5)
      await user.save()
      await sendEmail({ to: user.email, ...inviteEmail({ name: user.name, link: `${clientUrl()}/invite/${token}` }) })
    }
  }
  res.json({ ok: true }) // same answer whether or not the email exists
}))

router.post('/reset/:token', wrap(async (req, res) => {
  const { password } = parse(z.object({ password: pw }), req.body)
  const user = await User.findOne({ resetTokenHash: hashToken(req.params.token), resetExpires: { $gt: new Date() } })
  if (!user) throw new HttpError(404, 'This reset link is not valid or has expired.')
  user.passwordHash = await bcrypt.hash(password, 11)
  user.resetTokenHash = undefined; user.resetExpires = undefined
  user.tokenVersion += 1; user.failedAttempts = 0; user.lockUntil = undefined
  await user.save()
  res.json({ token: signSession(user), user: publicUser(user) })
}))

router.post('/change-password', requireAuth, wrap(async (req, res) => {
  const { current, password } = parse(z.object({ current: z.string().min(1, 'Enter your current password.'), password: pw }), req.body)
  if (!(await bcrypt.compare(current, req.user.passwordHash))) throw bad('Your current password is wrong.')
  req.user.passwordHash = await bcrypt.hash(password, 11)
  req.user.tokenVersion += 1
  await req.user.save()
  res.json({ token: signSession(req.user), user: publicUser(req.user) })
}))
