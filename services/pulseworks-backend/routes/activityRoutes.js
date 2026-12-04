const express = require('express')
const { getActivity } = require('../controllers/activityController')
const { requireAuth } = require('../middleware/auth')

const router = express.Router()

router.use(requireAuth)
router.get('/', getActivity)

module.exports = router