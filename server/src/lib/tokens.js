import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { config } from '../config.js'

export const randomToken = () => crypto.randomBytes(32).toString('hex')
export const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex')

export const signSession = (user) => jwt.sign({ sub: String(user._id), tv: user.tokenVersion || 0 }, config.jwtSecret, { expiresIn: '7d' })
export const verifySession = (t) => jwt.verify(t, config.jwtSecret)
