import { User } from '../models.js'
import { verifySession } from '../lib/tokens.js'
import { HttpError, forbidden } from '../errors.js'

export async function requireAuth(req, _res, next) {
  try {
    const h = req.headers.authorization || ''
    const token = h.startsWith('Bearer ') ? h.slice(7) : null
    if (!token) throw new HttpError(401, 'Please sign in.')
    let payload
    try { payload = verifySession(token) } catch { throw new HttpError(401, 'Your session has expired. Please sign in again.') }
    const user = await User.findById(payload.sub)
    if (!user || !user.active || (user.tokenVersion || 0) !== payload.tv) throw new HttpError(401, 'Your session has expired. Please sign in again.')
    req.user = user
    next()
  } catch (e) { next(e) }
}

export const requireRole = (...roles) => (req, _res, next) => (roles.includes(req.user.role) ? next() : next(forbidden()))

export const publicUser = (u) => ({ id: String(u._id), role: u.role, refId: u.refId || null, name: u.name, email: u.email })
