const Task = require('../models/Task')
const User = require('../models/User')
const uploadImage = require('../config/cloudinary')
const asyncHandler = require('../middleware/asyncHandler')
const { forbidden } = require('../middleware/auth')
const { recordTaskActivity } = require('../utils/activity')
const {
  assertAllowedFields,
  badRequest,
  notFound,
  readString,
  validateObjectId,
} = require('../utils/validation')

const createFields = ['title', 'description', 'priority', 'status', 'dueDate', 'user']
const updateFields = ['title', 'description', 'priority', 'status', 'dueDate']
const priorities = ['Low', 'Medium', 'High']
const statuses = ['Pending', 'In progress', 'Completed']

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
      throw badRequest('Field "status" must be Pending, In progress, or Completed.')
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'dueDate')) {
    const dueDate = readString(body, 'dueDate', { required: true })
    const parsedDate = new Date(`${dueDate}T00:00:00.000Z`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== dueDate) {
      throw badRequest('Field "dueDate" must be a valid YYYY-MM-DD date.')
    }
    updates.dueDate = parsedDate
  }
  if (Object.prototype.hasOwnProperty.call(body, 'user')) {
    updates.user = validateObjectId(body.user, 'user')
  }

  return updates
}

const createTask = asyncHandler(async (req, res) => {
  const fields = parseTaskFields(req.body, createFields, {
    requiredFields: ['title'],
  })
  if (req.user.role === 'member') {
    fields.user = req.user._id
  } else if (!fields.user) {
    fields.user = req.user._id
  }
  if (!(await User.exists({ _id: fields.user }))) {
    throw notFound('Referenced user not found.')
  }

  const task = await Task.create(fields)
  await recordTaskActivity(req, 'task.created', task).catch((error) => console.error('Unable to record task activity.', error))
  return res.status(201).json({ success: true, data: task })
})

const getTasks = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { user: req.user._id }
  const tasks = await Task.find(filter).sort({ createdAt: -1 })
  return res.json({ success: true, data: tasks })
})

const getTaskById = asyncHandler(async (req, res) => {
  const id = validateObjectId(req.params.id)
  const task = await Task.findById(id)
  if (!task) {
    throw notFound('Task not found.')
  }
  if (req.user.role !== 'admin' && task.user.toString() !== req.user._id.toString()) {
    throw forbidden()
  }
  return res.json({ success: true, data: task })
})

const updateTask = asyncHandler(async (req, res) => {
  const id = validateObjectId(req.params.id)
  const updates = parseTaskFields(req.body, updateFields, { requireAtLeastOne: true })
  const existingTask = await Task.findById(id)
  if (!existingTask) throw notFound('Task not found.')
  if (req.user.role !== 'admin' && existingTask.user.toString() !== req.user._id.toString()) {
    throw forbidden()
  }
  const task = await Task.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true,
  })
  if (!task) {
    throw notFound('Task not found.')
  }
  await recordTaskActivity(
    req,
    task.status === 'Completed' && existingTask.status !== 'Completed' ? 'task.completed' : 'task.updated',
    task,
  ).catch((error) => console.error('Unable to record task activity.', error))
  return res.json({ success: true, data: task })
})

const addTaskAttachment = asyncHandler(async (req, res) => {
  const id = validateObjectId(req.params.id)
  const task = await Task.findById(id)
  if (!task) {
    throw notFound('Task not found.')
  }
  if (req.user.role !== 'admin' && task.user.toString() !== req.user._id.toString()) {
    throw forbidden()
  }
  if (!req.file) {
    throw badRequest('An image file is required.')
  }

  const attachmentUrl = await uploadImage(req.file.buffer)
  task.attachments.push(attachmentUrl)
  await task.save()
  await recordTaskActivity(req, 'task.updated', task).catch((error) => console.error('Unable to record task activity.', error))
  return res.status(201).json({ success: true, data: task })
})

const deleteTask = asyncHandler(async (req, res) => {
  const id = validateObjectId(req.params.id)
  const existingTask = await Task.findById(id)
  if (!existingTask) throw notFound('Task not found.')
  if (req.user.role !== 'admin' && existingTask.user.toString() !== req.user._id.toString()) {
    throw forbidden()
  }
  const task = await Task.findByIdAndDelete(id)
  if (!task) {
    throw notFound('Task not found.')
  }
  await recordTaskActivity(req, 'task.deleted', existingTask).catch((error) => console.error('Unable to record task activity.', error))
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