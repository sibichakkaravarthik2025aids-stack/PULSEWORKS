const mongoose = require('mongoose')

const activitySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['task.created', 'task.updated', 'task.completed', 'task.deleted'],
      required: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actorName: { type: String, required: true, maxlength: 100 },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    taskTitle: { type: String, required: true, maxlength: 100 },
  },
  { timestamps: true },
)

activitySchema.index({ recipient: 1, createdAt: -1 })

module.exports = mongoose.model('Activity', activitySchema)