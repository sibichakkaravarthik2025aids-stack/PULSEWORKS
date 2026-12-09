const Activity = require('../models/Activity')
const User = require('../models/User')

async function recordTaskActivity(req, type, task) {
  const users = await User.find({}, { _id: 1 }).lean()
  const recipients = users.map((user) => user._id)
  const activities = await Activity.create(recipients.map((recipient) => ({
    type,
    actor: req.user._id,
    actorName: req.user.name,
    recipient,
    taskId: task._id,
    taskTitle: task.title,
  })))
  const activity = Array.isArray(activities) ? activities[0] : activities
  const payload = {
    id: activity._id.toString(),
    type: activity.type,
    actor: { id: req.user._id.toString(), name: req.user.name },
    taskId: task._id.toString(),
    taskTitle: task.title,
    createdAt: activity.createdAt.toISOString(),
  }
  const io = req.app.get('io')
  if (io) {
    io.to('workspace:chat').emit('activity:new', payload)
  }
  return activity
}

module.exports = { recordTaskActivity }