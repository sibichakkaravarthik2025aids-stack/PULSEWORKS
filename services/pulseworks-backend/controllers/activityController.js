const Activity = require('../models/Activity')
const asyncHandler = require('../middleware/asyncHandler')

const getActivity = asyncHandler(async (req, res) => {
  const requestedLimit = Number(req.query.limit || 50)
  const limit = Number.isInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 100) : 50
  const filter = req.user.role === 'admin' ? {} : { recipient: req.user._id }
  const activities = await Activity.find(filter).sort({ createdAt: -1 }).limit(limit).lean()

  return res.json({
    success: true,
    data: activities.map((activity) => ({
      id: activity._id.toString(),
      type: activity.type,
      actor: { id: activity.actor.toString(), name: activity.actorName },
      taskId: activity.taskId.toString(),
      taskTitle: activity.taskTitle,
      createdAt: activity.createdAt.toISOString(),
    })),
  })
})

module.exports = { getActivity }