const mongoose = require('mongoose')

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High'],
      default: 'Medium',
    },
    status: {
      type: String,
      enum: ['Pending', 'In progress', 'Completed'],
      default: 'Pending',
    },
    dueDate: {
      type: Date,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    attachments: {
      type: [String],
      default: [],
      validate: {
        validator: (attachments) => attachments.every((url) => {
          try {
            return new URL(url).protocol === 'https:'
          } catch {
            return false
          }
        }),
        message: 'Task attachments must be HTTPS URLs.',
      },
    },
  },
  { timestamps: true },
)

module.exports = mongoose.model('Task', taskSchema)