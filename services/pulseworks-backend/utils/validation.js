const mongoose = require('mongoose')

function badRequest(message) {
  const error = new Error(message)
  error.statusCode = 400
  return error
}

function assertAllowedFields(body, allowedFields, options = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw badRequest('Request body must be a JSON object.')
  }

  const fields = Object.keys(body)
  const unexpectedField = fields.find((field) => !allowedFields.includes(field))
  if (unexpectedField) {
    throw badRequest(`Field "${unexpectedField}" is not allowed.`)
  }

  const missingField = (options.requiredFields || []).find(
    (field) => !Object.prototype.hasOwnProperty.call(body, field),
  )
  if (missingField) {
    throw badRequest(`Field "${missingField}" is required.`)
  }

  if (options.requireAtLeastOne && fields.length === 0) {
    throw badRequest('At least one field must be provided.')
  }

  return body
}

function readString(body, field, options = {}) {
  const value = body[field]
  if (value === undefined) {
    if (options.required) {
      throw badRequest(`Field "${field}" is required.`)
    }
    return undefined
  }
  if (typeof value !== 'string') {
    throw badRequest(`Field "${field}" must be a string.`)
  }

  const result = options.trim === false ? value : value.trim()
  if (options.required && result.trim().length === 0) {
    throw badRequest(`Field "${field}" cannot be empty.`)
  }
  if (options.minLength && result.length < options.minLength) {
    throw badRequest(`Field "${field}" must be at least ${options.minLength} characters.`)
  }
  if (options.maxLength && result.length > options.maxLength) {
    throw badRequest(`Field "${field}" must be ${options.maxLength} characters or fewer.`)
  }

  return result
}

function validateObjectId(value, field = 'id') {
  if (!mongoose.isObjectIdOrHexString(value)) {
    throw badRequest(`Field "${field}" must be a valid MongoDB ObjectId.`)
  }
  return value
}

function conflict(message) {
  const error = new Error(message)
  error.statusCode = 409
  return error
}

function notFound(message) {
  const error = new Error(message)
  error.statusCode = 404
  return error
}

module.exports = {
  assertAllowedFields,
  badRequest,
  conflict,
  notFound,
  readString,
  validateObjectId,
}