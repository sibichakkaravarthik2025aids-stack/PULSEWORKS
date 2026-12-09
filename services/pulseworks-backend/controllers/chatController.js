const ChatMessage = require('../models/ChatMessage')
const asyncHandler = require('../middleware/asyncHandler')
const { assertAllowedFields, badRequest, readString } = require('../utils/validation')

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

const sendChatMessage = asyncHandler(async (req, res) => {
  assertAllowedFields(req.body, ['content'], { requiredFields: ['content'] })
  const content = readString(req.body, 'content', { required: true, maxLength: 1000 })

  const message = await ChatMessage.create({
    sender: req.user._id,
    senderName: req.user.name,
    message: content,
  })

  const payload = {
    id: message._id.toString(),
    sender: { id: message.sender.toString(), name: message.senderName },
    message: message.message,
    createdAt: message.createdAt.toISOString(),
  }

  const io = req.app.get('io')
  if (io) io.to('workspace:chat').emit('chat:new', payload)

  return res.status(201).json({ success: true, data: payload })
})

module.exports = { getChatMessages, sendChatMessage }