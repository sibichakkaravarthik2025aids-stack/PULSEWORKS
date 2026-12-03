const express = require('express')
const {
  addTaskAttachment,
  createTask,
  deleteTask,
  getTaskById,
  getTasks,
  updateTask,
} = require('../controllers/taskController')
const { uploadTaskImage, validateImageContent } = require('../middleware/taskImageUpload')
const { requireAuth } = require('../middleware/auth')
const rateLimit = require('express-rate-limit')
const { summarizeTaskById } = require('../controllers/aiController')

const router = express.Router()

router.use(requireAuth)

const aiLimiter = rateLimit({
  windowMs: Number(process.env.AI_RATE_LIMIT_WINDOW_MS) || 60 * 1000,
  limit: Number(process.env.AI_RATE_LIMIT_REQUESTS) || 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, error: 'AI request limit reached. Please try again shortly.' },
})

router.route('/').post(createTask).get(getTasks)
router.post('/:id/summarize', aiLimiter, summarizeTaskById)
router.post('/:id/attachments', uploadTaskImage, validateImageContent, addTaskAttachment)
router.route('/:id').get(getTaskById).put(updateTask).delete(deleteTask)

module.exports = router