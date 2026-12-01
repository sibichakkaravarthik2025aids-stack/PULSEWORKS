const multer = require('multer')
const { fromBuffer } = require('file-type')
const { badRequest } = require('../utils/validation')

const maxImageSize = 5 * 1024 * 1024
const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp'])

const uploadTaskImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxImageSize, files: 1, fields: 0, parts: 1 },
  fileFilter(req, file, callback) {
    if (!allowedImageTypes.has(file.mimetype)) {
      callback(badRequest('Only JPEG, PNG, GIF, or WebP images are allowed.'))
      return
    }
    callback(null, true)
  },
}).single('image')

function validateImageContent(req, res, next) {
  if (!req.file) {
    next(badRequest('An image file is required.'))
    return
  }

  fromBuffer(req.file.buffer).then((fileType) => {
    if (!fileType || !allowedImageTypes.has(fileType.mime) || req.file.mimetype !== fileType.mime) {
      next(badRequest('Uploaded file content must match a supported image type.'))
      return
    }
    next()
  }).catch(next)
}

module.exports = { uploadTaskImage, validateImageContent }