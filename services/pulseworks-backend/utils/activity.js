const Activity = require('../models/Activity')

async function recordTaskActivity(req, type, task) {
  const recipientId = task.user?._id || task.user
  const activity = await Activity.create({
    type,
    actor: req.user._id,
    actorName: req.user.name,
    recipient: recipientId,
    taskId: task._id,
    taskTitle: task.title,
  })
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
    io.to(`user:${recipientId.toString()}`)
      .to('workspace:admins')
      .emit('activity:new', payload)
  }
  return activity
}

module.exports = { recordTaskActivity }