import { z } from 'zod'
import { connectRealtime } from './realtime'
import { taskSchema } from '../taskSchema'

const backendTaskSchema = z.object({
  _id: z.string().min(1),
  title: z.string(),
  description: z.string(),
  priority: z.enum(['Low', 'Medium', 'High']),
  status: z.enum(['Pending', 'In progress', 'Completed']),
  dueDate: z.string().nullable().optional(),
  createdAt: z.string().optional(),
})
const normalizedTaskSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(100),
  description: z.string().max(1000),
  priority: z.enum(['Low', 'Medium', 'High']),
  status: z.enum(['To do', 'In progress', 'Done']),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).strict()
const taskListResponseSchema = z.array(backendTaskSchema).max(500)
const activitySchema = z.object({
  id: z.string(),
  type: z.enum(['task.created', 'task.updated', 'task.completed', 'task.deleted']),
  actor: z.object({ id: z.string(), name: z.string() }),
  taskId: z.string(),
  taskTitle: z.string(),
  createdAt: z.string(),
}).strict()
const chatMessageSchema = z.object({
  id: z.string(),
  sender: z.object({ id: z.string(), name: z.string() }),
  message: z.string(),
  createdAt: z.string(),
}).strict()
const activityListSchema = z.array(activitySchema).max(100)
const chatMessageListSchema = z.array(chatMessageSchema).max(100)
const summaryResponseSchema = z.object({
  summary: z.string().trim().min(1).max(500),
  taskId: z.string().optional(),
}).strict()
const chatResponseSchema = z.object({
  reply: z.string().trim().min(1).max(4000),
}).strict()
const documentSchema = z.object({
  id: z.string().min(1), filename: z.string(), mimeType: z.string(), size: z.number(), chunkCount: z.number(), status: z.enum(['processing', 'ready', 'failed']), createdAt: z.string().optional(),
}).strict()
const documentAnswerSchema = z.object({ answer: z.string(), sources: z.array(z.object({ index: z.number(), score: z.number(), preview: z.string() }).strict()) }).strict()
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

export function normalizeExternalTask(task) {
  const parsed = backendTaskSchema.parse(task)
  const status = parsed.status === 'Pending' ? 'To do' : parsed.status === 'Completed' ? 'Done' : parsed.status
  const date = parsed.dueDate || parsed.createdAt || new Date().toISOString()
  return normalizedTaskSchema.parse({
    id: parsed._id,
    title: parsed.title,
    description: parsed.description,
    priority: parsed.priority,
    status,
    dueDate: date.slice(0, 10),
  })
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
      throw new Error(`Cannot reach the PulseWorks backend at ${endpoint.origin}. Start the backend and check VITE_TASKS_API_URL.`)
    } finally {
      window.clearTimeout(timeoutId)
    }

    if (!response.ok) {
      let message = 'External API returned an unsuccessful response.'
      try {
        const payload = await response.clone().json()
        message = payload.error?.message || payload.error || payload.message || message
      } catch {}
      throw new Error(message)
    }
    if (response.status === 204) return null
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
      return parseResponse(taskListResponseSchema, response.data).map(normalizeExternalTask)
    },
    async deleteTask(taskId) {
      await request(`tasks/${encodeURIComponent(taskId)}`, { method: 'DELETE' })
      return { success: true }
    },
    async summarizeTask(taskId) {
      const response = await request(`tasks/${encodeURIComponent(taskId)}/summarize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      return parseResponse(summaryResponseSchema, response.data)
    },
    async chatWithAssistant(message, history = []) {
      const response = await request('ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, history }),
      })
      return parseResponse(chatResponseSchema, response.data)
    },
    async listDocuments() {
      const response = await request('documents')
      return parseResponse(z.array(documentSchema), response.data)
    },
    async uploadDocument(file) {
      const body = new FormData()
      body.append('document', file)
      const response = await request('documents/upload', { method: 'POST', body })
      return documentSchema.parse(response.data)
    },
    async askDocument(question, documentId) {
      const response = await request('documents/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, ...(documentId ? { documentId } : {}) }) })
      return documentAnswerSchema.parse(response.data)
    },
    async createTask(input) {
      const validatedInput = taskSchema.parse(input)
      const response = await request('tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...validatedInput,
          status: validatedInput.status === 'To do' ? 'Pending' : validatedInput.status === 'Done' ? 'Completed' : validatedInput.status,
        }),
      })
      return normalizeExternalTask(response.data)
    },
    async listActivity() {
      const response = await request('activity?limit=50')
      return parseResponse(activityListSchema, response.data)
    },
    async listChatMessages() {
      const response = await request('chat?limit=50')
      return parseResponse(chatMessageListSchema, response.data)
    },
    async sendChatMessage(content) {
      const response = await request('chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      })
      return parseResponse(chatMessageSchema, response.data)
    },
    async connectRealtime() {
      return connectRealtime(import.meta.env.VITE_TASKS_API_URL || '')
    },
    async resetTasks() {
      throw new Error('Reset is only available in demo mode.')
    },
  }
}
