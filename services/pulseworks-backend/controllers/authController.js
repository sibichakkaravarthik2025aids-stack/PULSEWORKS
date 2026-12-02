const bcrypt = require('bcryptjs')
const User = require('../models/User')
const asyncHandler = require('../middleware/asyncHandler')
const { clearAuthCookie, setAuthCookie, signAuthToken, unauthorized } = require('../middleware/auth')
const { assertAllowedFields, badRequest, conflict, readString } = require('../utils/validation')

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function safeUser(user) {
  return {
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  }
}

const register = asyncHandler(async (req, res) => {
  assertAllowedFields(req.body, ['name', 'email', 'password'], { requiredFields: ['name', 'email', 'password'] })
  const name = readString(req.body, 'name', { required: true, minLength: 2, maxLength: 100 })
  const email = readString(req.body, 'email', { required: true, maxLength: 254 }).toLowerCase()
  const password = readString(req.body, 'password', { required: true, trim: false, minLength: 8, maxLength: 72 })

  if (!emailPattern.test(email)) throw badRequest('Field "email" must be a valid email address.')
  if (Buffer.byteLength(password, 'utf8') > 72) throw badRequest('Field "password" must be no more than 72 bytes.')
  if (await User.exists({ email })) throw conflict('A user with that email address already exists.')

  const isFirstUser = (await User.countDocuments()) === 0
  const user = await User.create({ name, email, password, role: isFirstUser ? 'admin' : 'member' })
  setAuthCookie(res, signAuthToken(user))
  return res.status(201).json({ success: true, data: safeUser(user) })
})

const login = asyncHandler(async (req, res) => {
  assertAllowedFields(req.body, ['email', 'password'], { requiredFields: ['email', 'password'] })
  const email = readString(req.body, 'email', { required: true, maxLength: 254 }).toLowerCase()
  const password = readString(req.body, 'password', { required: true, trim: false, minLength: 1, maxLength: 72 })

  const user = await User.findOne({ email }).select('+password')
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw unauthorized('Email or password is incorrect.')
  }

  setAuthCookie(res, signAuthToken(user))
  return res.json({ success: true, data: safeUser(user) })
})

const me = asyncHandler(async (req, res) => {
  return res.json({ success: true, data: safeUser(req.user) })
})

const logout = asyncHandler(async (req, res) => {
  clearAuthCookie(res)
  return res.json({ success: true, message: 'Logged out.' })
})

module.exports = { login, logout, me, register }
