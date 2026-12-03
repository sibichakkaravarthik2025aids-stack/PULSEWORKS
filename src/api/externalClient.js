import { z } from 'zod'
import { taskSchema } from '../taskSchema'

const taskResponseSchema = taskSchema.extend({ id: z.number().int().positive() }).strict()
const taskListResponseSchema = z.array(taskResponseSchema).max(500)
const summaryResponseSchema = z.object({
  summary: z.string().trim().min(1).max(500),
  taskId: z.string().optional(),
}).strict()
const requestTimeoutMs = 10000

function parseBaseUrl(value) {
  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error('External API configuration is invalid.')
  }

  const isLocalHttp = import.meta.env.DEV && url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if ((!isLocalHttp && url.protocol !== 'https:') || url.username || url.password || url.search || url.hash) {
    throw new Error('External API configuration is invalid.')
  }

  url.pathname = `${url.pathname.replace(/\/+$/, '')}/`
  return url
}

function parseResponse(schema, payload) {
  const result = schema.safeParse(payload)
  if (!result.success) throw new Error('External API returned data in an unsupported format.')
  return result.data
}

export function createExternalClient(baseUrl) {
  const endpoint = parseBaseUrl(baseUrl)

  async function request(path, options = {}) {
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), requestTimeoutMs)
    let response
    try {
      response = await fetch(new URL(path, endpoint), {
        ...options,
        credentials: 'include',
        headers: { Accept: 'application/json', ...options.headers },
        redirect: 'error',
        signal: controller.signal,
      })
    } catch {
      throw new Error('External API request failed or timed out.')
    } finally {
      window.clearTimeout(timeoutId)
    }

    if (!response.ok) {
      let message = 'External API returned an unsuccessful response.'
      try {
        const payload = await response.clone().json()
        message = payload.error || payload.message || message
      } catch {}
      throw new Error(message)
    }
    if (!/^application\/(?:[\w.+-]+\+)?json\b/i.test(response.headers.get('content-type') || '')) {
      throw new Error('External API must return JSON.')
    }

    try {
      return await response.json()
    } catch {
      throw new Error('External API returned invalid JSON.')
    }
  }

  return {
    canReset: false,
    mode: 'external',
    async getCurrentUser() {
      const response = await request('auth/me')
      return response.data
    },
    async register(input) {
      const response = await request('auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      return response.data
    },
    async login(input) {
      const response = await request('auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      return response.data
    },
    async logout() {
      return await request('auth/logout', { method: 'POST' })
    },
    async listTasks() {
      const response = await request('tasks')
      return parseResponse(taskListResponseSchema, response.data)
    },
    async summarizeTask(taskId) {
      const response = await request(`tasks/${encodeURIComponent(taskId)}/summarize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      return parseResponse(summaryResponseSchema, response.data)
    },
    async createTask(input) {
      const validatedInput = taskSchema.parse(input)
      const response = await request('tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validatedInput),
      })
      return parseResponse(taskResponseSchema, response.data)
    },
    async resetTasks() {
      throw new Error('Reset is only available in demo mode.')
    },
  }
}