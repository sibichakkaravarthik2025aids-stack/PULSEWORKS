const express = require('express')
const { getChatMessages } = require('../controllers/chatController')
const { requireAuth } = require('../middleware/auth')

const router = express.Router()

router.use(requireAuth)
router.get('/messages', getChatMessages)

module.exports = router