import { initialTasks } from '../mocks/data'
import { getPreviewState } from './previewState'

let tasks = initialTasks.map((task) => ({ ...task }))

const delay = () => new Promise((resolve) => window.setTimeout(resolve, 450))

async function applyState(result) {
  await delay()
  const state = getPreviewState()
  if (state === 'loading') throw new Error('Loading preview')
  if (state === 'error') throw new Error('A simulated demo state error occurred')
  if (state === 'empty') return Array.isArray(result) ? [] : null
  return result
}

/** @type {import('./types').ApiClient} */
export const mockClient = {
  canReset: true,
  mode: 'demo',
  async listTasks() {
    try {
      return await applyState(tasks.map((task) => ({ ...task })))
    } catch (error) {
      if (error.message === 'Loading preview') throw error
      throw error
    }
  },
  async createTask(input) {
    await delay()
    if (getPreviewState() === 'error') throw new Error('A simulated demo state error occurred')
    const task = { id: Date.now(), ...input }
    tasks = [task, ...tasks]
    return task
  },
  async deleteTask(taskId) {
    await delay()
    const exists = tasks.some((task) => String(task.id) === String(taskId))
    if (!exists) throw new Error('Task not found.')
    tasks = tasks.filter((task) => String(task.id) !== String(taskId))
    return { success: true }
  },
  async summarizeTask(taskId) {
    await delay()
    const task = tasks.find((item) => String(item.id) === String(taskId))
    if (!task) throw new Error('Task not found.')
    const text = [task.title, task.description].filter(Boolean).join(': ')
    const words = text.split(/\s+/).filter(Boolean)
    const summary = words.slice(0, 32).join(' ')
    return { summary: summary.length < text.length ? `${summary}.` : summary }
  },
  async chatWithAssistant(message) {
    await delay()
    const response = message.trim().toLowerCase()
    if (response.includes('hello') || response.includes('hi')) {
      return { reply: 'Hello! I am the PulseWorks AI Assistant. How can I help you?' }
    }
    return { reply: 'I can help with PulseWorks tasks, coding questions, and technical explanations. Tell me what you need.' }
  },
  async listDocuments() { return [] },
  async uploadDocument(file) { return { id: String(Date.now()), filename: file.name, mimeType: file.type || 'text/plain', size: file.size, chunkCount: 1, status: 'ready' } },
  async askDocument() { return { answer: 'Document questions are available when the external PulseWorks backend is connected.', sources: [] } },
  async resetTasks() {
    tasks = initialTasks.map((task) => ({ ...task }))
    return await applyState(tasks.map((task) => ({ ...task })))
  },
}
