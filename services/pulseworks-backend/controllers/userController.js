const Task = require('../models/Task')
const User = require('../models/User')
const asyncHandler = require('../middleware/asyncHandler')
const {
  assertAllowedFields,
  badRequest,
  conflict,
  notFound,
  readString,
  validateObjectId,
} = require('../utils/validation')

const userFields = ['name', 'email', 'password', 'role']
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function safeUser(user) {
  return {
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}

function parseUserFields(body, options = {}) {
  assertAllowedFields(body, userFields, options)
  const updates = {}

  if (Object.prototype.hasOwnProperty.call(body, 'name')) {
    updates.name = readString(body, 'name', { required: true, minLength: 2, maxLength: 100 })
  }
  if (Object.prototype.hasOwnProperty.call(body, 'email')) {
    updates.email = readString(body, 'email', { required: true, maxLength: 254 }).toLowerCase()
    if (!emailPattern.test(updates.email)) {
      throw badRequest('Field "email" must be a valid email address.')
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'password')) {
    updates.password = readString(body, 'password', {
      required: true,
      trim: false,
      minLength: 8,
      maxLength: 72,
    })
    if (Buffer.byteLength(updates.password, 'utf8') > 72) {
      throw badRequest('Field "password" must be no more than 72 bytes.')
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'role')) {
    updates.role = readString(body, 'role', { required: true })
    if (!['admin', 'member'].includes(updates.role)) {
      throw badRequest('Field "role" must be admin or member.')
    }
  }

  return updates
}

const createUser = asyncHandler(async (req, res) => {
  const fields = parseUserFields(req.body, {
    requiredFields: ['name', 'email', 'password'],
  })
  const user = await User.create(fields)
  return res.status(201).json({ success: true, data: safeUser(user) })
})

const getUsers = asyncHandler(async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 })
  return res.json({ success: true, data: users.map(safeUser) })
})

const getUserById = asyncHandler(async (req, res) => {
  const id = validateObjectId(req.params.id)
  const user = await User.findById(id)
  if (!user) {
    throw notFound('User not found.')
  }
  return res.json({ success: true, data: safeUser(user) })
})

const updateUser = asyncHandler(async (req, res) => {
  const id = validateObjectId(req.params.id)
  const updates = parseUserFields(req.body, { requireAtLeastOne: true })
  const user = await User.findById(id)
  if (!user) {
    throw notFound('User not found.')
  }

  Object.assign(user, updates)
  await user.save()
  return res.json({ success: true, data: safeUser(user) })
})

const deleteUser = asyncHandler(async (req, res) => {
  const id = validateObjectId(req.params.id)
  const user = await User.findById(id)
  if (!user) {
    throw notFound('User not found.')
  }
  if (await Task.exists({ user: id })) {
    throw conflict('Delete or reassign this user’s tasks before deleting the user.')
  }

  await user.deleteOne()
  return res.status(204).end()
})

module.exports = {
  createUser,
  deleteUser,
  getUserById,
  getUsers,
  updateUser,
}