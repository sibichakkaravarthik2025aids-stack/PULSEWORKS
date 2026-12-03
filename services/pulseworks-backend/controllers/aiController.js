const Task = require('../models/Task')
const asyncHandler = require('../middleware/asyncHandler')
const { assertAllowedFields, badRequest, forbidden, notFound, readString, validateObjectId } = require('../utils/validation')

function cleanSummary(text) {
  return String(text || '')
    .replace(/^summary\s*:/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 500)
}

async function createSummary(title, description) {
  const apiKey = process.env.AI_API_KEY
  const apiUrl = process.env.AI_API_URL || 'https://api.openai.com/v1/chat/completions'
  const model = process.env.AI_MODEL || 'gpt-4o-mini'

  if (!apiKey) {
    const source = [title, description].filter(Boolean).join(': ').trim()
    if (!source) throw badRequest('A task title or description is required.')
    const words = source.split(/\s+/).filter(Boolean)
    const summary = words.slice(0, 32).join(' ')
    return summary.length < source.length ? `${summary}${summary.endsWith('.') ? '' : '.'}` : summary
  }

  if (typeof fetch !== 'function') {
    throw new Error('AI provider proxy is unavailable in this Node.js runtime.')
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), Number(process.env.AI_REQUEST_TIMEOUT_MS) || 15000)

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 180,
        messages: [
          { role: 'system', content: 'Summarize the task clearly in at most two short sentences. Preserve dates, priorities, and action items. Return only the summary.' },
          { role: 'user', content: `Title: ${title || 'Untitled'}\nDescription: ${description || 'No description'}` },
        ],
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      let providerMessage = 'The AI provider request failed.'
      try {
        const error = await response.json()
        providerMessage = error?.error?.message || providerMessage
      } catch {}
      const proxyError = new Error(providerMessage)
      proxyError.statusCode = 502
      throw proxyError
    }

    const payload = await response.json()
    const summary = cleanSummary(payload?.choices?.[0]?.message?.content)
    if (!summary) {
      const proxyError = new Error('The AI provider returned an empty summary.')
      proxyError.statusCode = 502
      throw proxyError
    }
    return summary
  } catch (error) {
    if (error.statusCode) throw error
    if (error.name === 'AbortError') {
      const timeoutError = new Error('The AI provider timed out.')
      timeoutError.statusCode = 504
      throw timeoutError
    }
    throw error
  } finally {
    clearTimeout(timeout)
  }
}

const summarizeTask = asyncHandler(async (req, res) => {
  assertAllowedFields(req.body, ['title', 'description'], { requiredFields: ['title'] })
  const title = readString(req.body, 'title', { required: true, maxLength: 100 })
  const description = readString(req.body, 'description', { maxLength: 1000 })
  const summary = await createSummary(title, description)
  return res.json({ success: true, data: { summary } })
})

const summarizeTaskById = asyncHandler(async (req, res) => {
  const id = validateObjectId(req.params.id)
  const task = await Task.findById(id)
  if (!task) throw notFound('Task not found.')
  if (req.user.role !== 'admin' && task.user.toString() !== req.user._id.toString()) {
    throw forbidden()
  }
  const summary = await createSummary(task.title, task.description)
  return res.json({ success: true, data: { summary, taskId: task._id } })
})

module.exports = { summarizeTask, summarizeTaskById }
