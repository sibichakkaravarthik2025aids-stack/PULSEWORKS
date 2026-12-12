const express = require('express')
const rateLimit = require('express-rate-limit')
const { requireAuth } = require('../middleware/auth')
const { uploadDocument } = require('../middleware/documentUpload')
const { askDocument, listDocuments, uploadDocument: createDocument } = require('../controllers/documentController')

const router = express.Router()
router.use(requireAuth)
router.use(rateLimit({ windowMs: 60 * 1000, limit: Number(process.env.DOCUMENT_RATE_LIMIT_REQUESTS) || 20, standardHeaders: 'draft-7', legacyHeaders: false }))
router.get('/', listDocuments)
router.post('/upload', uploadDocument, createDocument)
router.post('/ask', askDocument)
module.exports = router
