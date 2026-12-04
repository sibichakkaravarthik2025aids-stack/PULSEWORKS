const ChatMessage = require('../models/ChatMessage')
const asyncHandler = require('../middleware/asyncHandler')

const getChatMessages = asyncHandler(async (req, res) => {
  const requestedLimit = Number(req.query.limit || 50)
  const limit = Number.isInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 100) : 50
  const messages = await ChatMessage.find().sort({ createdAt: -1 }).limit(limit).lean()

  return res.json({
    success: true,
    data: messages.reverse().map((message) => ({
      id: message._id.toString(),
      sender: { id: message.sender.toString(), name: message.senderName },
      message: message.message,
      createdAt: message.createdAt.toISOString(),
    })),
  })
})

module.exports = { getChatMessages }