const mongoose = require('mongoose')

const chatMessageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    senderName: { type: String, required: true, maxlength: 100 },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { timestamps: true },
)

chatMessageSchema.index({ createdAt: -1 })

module.exports = mongoose.model('ChatMessage', chatMessageSchema)