const jwt = require('jsonwebtoken')
const User = require('../models/User')
const asyncHandler = require('./asyncHandler')

function unauthorized(message = 'Authentication required.') {
  const error = new Error(message)
  error.statusCode = 401
  return error
}

function forbidden(message = 'You do not have permission to perform this action.') {
  const error = new Error(message)
  error.statusCode = 403
  return error
}

function getJwtConfig() {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new Error('JWT_SECRET is required.')
  }
  return {
    secret,
    issuer: process.env.JWT_ISSUER || 'pulseworks',
    audience: process.env.JWT_AUDIENCE || 'pulseworks-api',
  }
}

function signAuthToken(user) {
  const { secret, issuer, audience } = getJwtConfig()
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    secret,
    { algorithm: 'HS256', expiresIn: '8h', issuer, audience }
  )
}

function setAuthCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production'
  res.cookie('pulseworks_auth', token, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    maxAge: 8 * 60 * 60 * 1000,
  })
}

function clearAuthCookie(res) {
  const secure = process.env.NODE_ENV === 'production'
  res.clearCookie('pulseworks_auth', {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
  })
}

function verifyAuthToken(token) {
  if (typeof token !== 'string' || !token) throw unauthorized()

  const { secret, issuer, audience } = getJwtConfig()
  try {
    return jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer,
      audience,
    })
  } catch {
    throw unauthorized('Your session is invalid or has expired.')
  }
}

const requireAuth = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.pulseworks_auth
  if (!token) throw unauthorized()

  const payload = verifyAuthToken(token)

  const user = await User.findById(payload.sub)
  if (!user) throw unauthorized('Your session is invalid.')

  req.user = user
  req.auth = { userId: user._id.toString(), role: user.role }
  next()
})

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(forbidden())
    }
    return next()
  }
}

module.exports = {
  clearAuthCookie,
  forbidden,
  requireAuth,
  requireRole,
  setAuthCookie,
  signAuthToken,
  unauthorized,
  verifyAuthToken,
}
