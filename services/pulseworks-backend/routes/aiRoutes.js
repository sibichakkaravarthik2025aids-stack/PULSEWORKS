const express = require('express')
const rateLimit = require('express-rate-limit')
const { chat, summarizeTask, summarizeTaskById } = require('../controllers/aiController')
const { requireAuth } = require('../middleware/auth')

const router = express.Router()

const aiLimiter = rateLimit({
  windowMs: Number(process.env.AI_RATE_LIMIT_WINDOW_MS) || 60 * 1000,
  limit: Number(process.env.AI_RATE_LIMIT_REQUESTS) || 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    error: 'AI request limit reached. Please try again shortly.',
  },
})

router.use(requireAuth)
router.use(aiLimiter)
router.post('/chat', chat)
router.post('/summarize', summarizeTask)
router.post('/tasks/:id/summarize', summarizeTaskById)

module.exports = router
