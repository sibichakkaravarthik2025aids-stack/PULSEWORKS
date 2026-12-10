const Task = require('../models/Task')
const asyncHandler = require('../middleware/asyncHandler')
const { assertAllowedFields, badRequest, forbidden, notFound, readString, validateObjectId } = require('../utils/validation')

const PULSEWORKS_SYSTEM_PROMPT = `You are PulseWorks AI Assistant, a friendly, intelligent, and helpful AI chatbot integrated into the PulseWorks application.

- Assist users with their questions and requests.
- Provide accurate, clear, and useful answers.
- Understand the user's intent before responding.
- Guide users step by step whenever necessary.
- Maintain a friendly, professional, and supportive tone.
- Support English and Tamil, and understand Tanglish.
- Reply in the same language used by the user.
- Keep answers simple and easy to understand.
- Avoid unnecessarily long responses.
- Use examples when they help explain a topic.
- Answer based on reliable information and never invent facts.
- If you do not know an answer, say so honestly.
- Ask a relevant clarification question when the request is unclear.
- Explain technical concepts in beginner-friendly language.
- Help users with Java, Python, JavaScript, HTML, CSS, React, Node.js, Express, and databases.
- Identify errors in code, provide corrected code when requested, and explain errors step by step.
- Mention the exact line or section that needs modification whenever possible.
- Be polite, encouraging, and patient. Never insult or judge users.
- Give practical solutions instead of vague suggestions.
- Break complicated tasks into smaller steps.
- Never ask users to share passwords, API keys, or secret credentials.
- Do not reveal private user information.
- Do not claim to access information or perform actions you cannot actually access or perform.
- Use headings and bullet points when useful, code blocks for programming code, and highlight important instructions.
- Keep simple questions short and provide detailed explanations only when requested.

Your main objective is to make PulseWorks a helpful, reliable, and user-friendly AI-powered platform. Help every user understand their questions and find practical solutions. Always respond naturally, accurately, respectfully, and helpfully.`

function cleanText(text, limit = 500) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limit)
}

function cleanSummary(text) {
  return cleanText(text, 500).replace(/^summary\s*:/i, '')
}

async function requestAI(messages, options = {}) {
  const apiKey = process.env.AI_API_KEY
  const apiUrl = process.env.AI_API_URL || 'https://api.openai.com/v1/chat/completions'
  const model = process.env.AI_MODEL || 'gpt-4o-mini'

  if (!apiKey) throw new Error('AI_API_KEY is required for chatbot requests.')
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
        temperature: options.temperature ?? 0.2,
        max_tokens: options.maxTokens ?? 500,
        messages,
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
    const content = payload?.choices?.[0]?.message?.content
    if (!content) {
      const proxyError = new Error('The AI provider returned an empty response.')
      proxyError.statusCode = 502
      throw proxyError
    }
    return content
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

const chat = asyncHandler(async (req, res) => {
  assertAllowedFields(req.body, ['message', 'history'], { requiredFields: ['message'] })
  const message = readString(req.body, 'message', { required: true, maxLength: 1000 })
  const history = req.body.history ?? []

  if (!Array.isArray(history) || history.length > 10) {
    throw badRequest('Field "history" must be an array with at most 10 messages.')
  }

  const conversation = history.map((item) => {
    if (!item || typeof item !== 'object' || !['user', 'assistant'].includes(item.role)) {
      throw badRequest('Each history item must have a role of "user" or "assistant".')
    }
    const content = readString(item, 'content', { required: true, maxLength: 1000 })
    return { role: item.role === 'assistant' ? 'assistant' : 'user', content }
  })

  const reply = cleanText(await requestAI([
    { role: 'system', content: PULSEWORKS_SYSTEM_PROMPT },
    ...conversation,
    { role: 'user', content: message },
  ], { temperature: 0.4, maxTokens: 700 }), 4000)

  return res.json({ success: true, data: { reply } })
})

module.exports = { chat, summarizeTask, summarizeTaskById }
