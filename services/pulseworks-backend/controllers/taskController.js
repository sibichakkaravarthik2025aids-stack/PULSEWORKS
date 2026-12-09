const Task = require('../models/Task')
const User = require('../models/User')
const uploadImage = require('../config/cloudinary')
const asyncHandler = require('../middleware/asyncHandler')
const { recordTaskActivity } = require('../utils/activity')
const {
  assertAllowedFields,
  badRequest,
  notFound,
  readString,
  validateObjectId,
} = require('../utils/validation')

const createFields = ['title', 'description', 'priority', 'status', 'dueDate', 'assigneeEmail', 'user']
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
  if (Object.prototype.hasOwnProperty.call(body, 'assigneeEmail')) {
    updates.assigneeEmail = readString(body, 'assigneeEmail', { required: true, maxLength: 254 }).toLowerCase()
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
  const assignee = fields.assigneeEmail
    ? await User.findOne({ email: fields.assigneeEmail })
    : req.user
  delete fields.assigneeEmail
  if (!assignee) {
    throw notFound('No registered account uses that assignee email.')
  }

  fields.creator = req.user._id
  fields.assignee = assignee._id
  fields.user = assignee._id

  const task = await Task.create(fields)
  await recordTaskActivity(req, 'task.created', task).catch((error) => console.error('Unable to record task activity.', error))
  const io = req.app.get('io')
  if (io) {
    const payload = {
      id: task._id.toString(),
      task,
    }
    io.to('workspace:chat').emit('task:new', payload)
  }
  return res.status(201).json({ success: true, data: task })
})

const getTasks = asyncHandler(async (req, res) => {
  const tasks = await Task.find({}).sort({ createdAt: -1 })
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
  const existingTask = await Task.findById(id)
  if (!existingTask) throw notFound('Task not found.')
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
  const io = req.app.get('io')
  if (io) io.to('workspace:chat').emit('task:updated', { id: task._id.toString(), task })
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
  await recordTaskActivity(req, 'task.updated', task).catch((error) => console.error('Unable to record task activity.', error))
  const io = req.app.get('io')
  if (io) io.to('workspace:chat').emit('task:updated', { id: task._id.toString(), task })
  return res.status(201).json({ success: true, data: task })
})

const deleteTask = asyncHandler(async (req, res) => {
  const id = validateObjectId(req.params.id)
  const existingTask = await Task.findById(id)
  if (!existingTask) throw notFound('Task not found.')
  const task = await Task.findByIdAndDelete(id)
  if (!task) {
    throw notFound('Task not found.')
  }
  await recordTaskActivity(req, 'task.deleted', existingTask).catch((error) => console.error('Unable to record task activity.', error))
  const io = req.app.get('io')
  if (io) io.to('workspace:chat').emit('task:deleted', { id: existingTask._id.toString() })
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