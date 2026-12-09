const { parse } = require('cookie')
const { Server } = require('socket.io')
const ChatMessage = require('../models/ChatMessage')
const User = require('../models/User')
const { verifyAuthToken } = require('../middleware/auth')

const chatRoom = 'workspace:chat'

function attachRealtime(server, origins) {
  const allowedOrigins = Array.isArray(origins) ? origins : [origins]
  const io = new Server(server, {
    cors: { origin: allowedOrigins, credentials: true },
  })

  io.use(async (socket, next) => {
    try {
      if (!allowedOrigins.includes(socket.handshake.headers.origin)) {
        return next(new Error('Authentication required.'))
      }
      const cookies = parse(socket.handshake.headers.cookie || '')
      const payload = verifyAuthToken(cookies.pulseworks_auth)
      const user = await User.findById(payload.sub)
      if (!user) return next(new Error('Authentication required.'))
      socket.data.user = {
        id: user._id.toString(),
        name: user.name,
        role: user.role,
      }
      return next()
    } catch {
      return next(new Error('Authentication required.'))
    }
  })

  io.on('connection', (socket) => {
    const user = socket.data.user
    socket.join(`user:${user.id}`)
    socket.join(chatRoom)
    if (user.role === 'admin') socket.join('workspace:admins')

    let messageWindowStartedAt = Date.now()
    let messagesInWindow = 0

    socket.on('chat:send', async (input, acknowledge) => {
      const respond = typeof acknowledge === 'function' ? acknowledge : () => {}
      const now = Date.now()
      if (now - messageWindowStartedAt >= 60_000) {
        messageWindowStartedAt = now
        messagesInWindow = 0
      }
      if (messagesInWindow >= 20) {
        return respond({ ok: false, error: 'Please wait before sending another message.' })
      }
      if (!input || typeof input.message !== 'string') {
        return respond({ ok: false, error: 'A message is required.' })
      }
      const message = input.message.trim()
      if (!message || message.length > 1000) {
        return respond({ ok: false, error: 'Messages must be between 1 and 1000 characters.' })
      }

      messagesInWindow += 1
      try {
        const saved = await ChatMessage.create({
          sender: user.id,
          senderName: user.name,
          message,
        })
        const payload = {
          id: saved._id.toString(),
          sender: { id: user.id, name: user.name },
          message: saved.message,
          createdAt: saved.createdAt.toISOString(),
        }
        io.to(chatRoom).emit('chat:new', payload)
        return respond({ ok: true, data: payload })
      } catch {
        return respond({ ok: false, error: 'Message could not be saved.' })
      }
    })
  })

  return io
}

module.exports = { attachRealtime }