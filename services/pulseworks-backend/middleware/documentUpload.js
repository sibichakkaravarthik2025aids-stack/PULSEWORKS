const multer = require('multer')
const { badRequest } = require('../utils/validation')

const allowedTypes = new Set([
  'text/plain', 'text/markdown', 'text/csv', 'application/json',
  'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
])

const uploadDocument = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 1, fields: 0, parts: 1 },
  fileFilter(req, file, callback) {
    if (!allowedTypes.has(file.mimetype)) return callback(badRequest('Only PDF, DOCX, TXT, Markdown, CSV, or JSON documents are supported.'))
    callback(null, true)
  },
}).single('document')

module.exports = { uploadDocument }
