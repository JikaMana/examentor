export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
export const bad = (m) => new HttpError(400, m)
export const forbidden = (m = 'You do not have access to this.') => new HttpError(403, m)
export const notFound = (m = 'Not found.') => new HttpError(404, m)
export const conflict = (m) => new HttpError(409, m)

export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
