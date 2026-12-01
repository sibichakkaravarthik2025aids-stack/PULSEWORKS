const Task = require('../models/Task')
const User = require('../models/User')
const uploadImage = require('../config/cloudinary')
const asyncHandler = require('../middleware/asyncHandler')
const {
  assertAllowedFields,
  badRequest,
  notFound,
  readString,
  validateObjectId,
} = require('../utils/validation')

const createFields = ['title', 'description', 'priority', 'status', 'user']
const updateFields = ['title', 'description', 'priority', 'status']
const priorities = ['Low', 'Medium', 'High']
const statuses = ['Pending', 'Completed']

function parseTaskFields(body, allowedFields, options = {}) {
  assertAllowedFields(body, allowedFields, options)
  const updates = {}

  if (Object.prototype.hasOwnProperty.call(body, 'title')) {
    updates.title = readString(body, 'title', { required: true, maxLength: 100 })
  }
  if (Object.prototype.hasOwnProperty.call(body, 'description')) {
    updates.description = readString(body, 'description', { maxLength: 1000 })
  }
  if (Object.prototype.hasOwnProperty.call(body, 'priority')) {
    updates.priority = readString(body, 'priority', { required: true })
    if (!priorities.includes(updates.priority)) {
      throw badRequest('Field "priority" must be Low, Medium, or High.')
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'status')) {
    updates.status = readString(body, 'status', { required: true })
    if (!statuses.includes(updates.status)) {
      throw badRequest('Field "status" must be Pending or Completed.')
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'user')) {
    updates.user = validateObjectId(body.user, 'user')
  }

  return updates
}

const createTask = asyncHandler(async (req, res) => {
  const fields = parseTaskFields(req.body, createFields, {
    requiredFields: ['title', 'user'],
  })
  if (!(await User.exists({ _id: fields.user }))) {
    throw notFound('Referenced user not found.')
  }

  const task = await Task.create(fields)
  return res.status(201).json({ success: true, data: task })
})

const getTasks = asyncHandler(async (req, res) => {
  const tasks = await Task.find().sort({ createdAt: -1 })
  return res.json({ success: true, data: tasks })
})

const getTaskById = asyncHandler(async (req, res) => {
  const id = validateObjectId(req.params.id)
  const task = await Task.findById(id)
  if (!task) {
    throw notFound('Task not found.')
  }
  return res.json({ success: true, data: task })
})

const updateTask = asyncHandler(async (req, res) => {
  const id = validateObjectId(req.params.id)
  const updates = parseTaskFields(req.body, updateFields, { requireAtLeastOne: true })
  const task = await Task.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true,
  })
  if (!task) {
    throw notFound('Task not found.')
  }
  return res.json({ success: true, data: task })
})

const addTaskAttachment = asyncHandler(async (req, res) => {
  const id = validateObjectId(req.params.id)
  const task = await Task.findById(id)
  if (!task) {
    throw notFound('Task not found.')
  }
  if (!req.file) {
    throw badRequest('An image file is required.')
  }

  const attachmentUrl = await uploadImage(req.file.buffer)
  task.attachments.push(attachmentUrl)
  await task.save()
  return res.status(201).json({ success: true, data: task })
})

const deleteTask = asyncHandler(async (req, res) => {
  const id = validateObjectId(req.params.id)
  const task = await Task.findByIdAndDelete(id)
  if (!task) {
    throw notFound('Task not found.')
  }
  return res.status(204).end()
})

module.exports = {
  createTask,
  addTaskAttachment,
  deleteTask,
  getTaskById,
  getTasks,
  updateTask,
}