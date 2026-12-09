const express = require('express')
const { getChatMessages, sendChatMessage } = require('../controllers/chatController')
const { requireAuth } = require('../middleware/auth')

const router = express.Router()

router.use(requireAuth)
router.route('/').get(getChatMessages).post(sendChatMessage)

module.exports = router