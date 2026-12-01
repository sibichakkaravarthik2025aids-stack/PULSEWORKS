const cloudinary = require('cloudinary').v2

async function uploadImage(buffer) {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    const error = new Error('Image uploads are not configured.')
    error.statusCode = 503
    throw error
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  })

  const secureUrl = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'pulseworks/tasks',
        resource_type: 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
      },
      (error, result) => {
        if (error || !result || typeof result.secure_url !== 'string') {
          const uploadError = new Error('Image upload failed.')
          uploadError.statusCode = 502
          reject(uploadError)
          return
        }
        resolve(result.secure_url)
      },
    )
    stream.end(buffer)
  })

  let url
  try {
    url = new URL(secureUrl)
  } catch {
    const error = new Error('Image storage returned an invalid URL.')
    error.statusCode = 502
    throw error
  }
  if (url.protocol !== 'https:' || !url.hostname) {
    const error = new Error('Image storage returned an invalid URL.')
    error.statusCode = 502
    throw error
  }

  return url.toString()
}

module.exports = uploadImage