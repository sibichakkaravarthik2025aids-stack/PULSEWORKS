import { initialTasks } from '../mocks/data'
import { getPreviewState } from './previewState'

let tasks = initialTasks.map((task) => ({ ...task }))

const users = [
  { id: 'user-alex', name: 'Alex Morgan', email: 'alex@pulseworks.test' },
  { id: 'user-maya', name: 'Maya Chen', email: 'maya@pulseworks.test' },
  { id: 'user-liam', name: 'Liam Patel', email: 'liam@pulseworks.test' },
  { id: 'user-noor', name: 'Noor Rahman', email: 'noor@pulseworks.test' },
]

const activity = [
  { id: 'activity-1', type: 'task.completed', description: 'Noor completed the accessibility audit', createdAt: '2026-12-07T10:38:00.000Z' },
  { id: 'activity-2', type: 'chat.message', description: 'Liam moved roadmap notes into the shared task', createdAt: '2026-12-07T10:31:00.000Z' },
  { id: 'activity-3', type: 'task.updated', description: 'Maya prepared the launch checklist for review', createdAt: '2026-12-07T10:24:00.000Z' },
]

let messages = [
  { id: 'message-1', sender: users[1], message: 'The launch checklist is ready for final review.', createdAt: '2026-12-07T10:24:00.000Z' },
  { id: 'message-2', sender: users[2], message: 'I moved the roadmap notes into the shared task.', createdAt: '2026-12-07T10:31:00.000Z' },
  { id: 'message-3', sender: users[3], message: 'The accessibility audit is complete.', createdAt: '2026-12-07T10:38:00.000Z' },
]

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
  async listUsers() {
    return await applyState(users.map((user) => ({ ...user })))
  },
  async getCurrentUser() {
    return await applyState({ ...users[0] })
  },
  async createAccount(input) {
    await delay()
    if (getPreviewState() === 'error') throw new Error('A simulated demo state error occurred')
    const user = { id: `user-${Date.now()}`, name: input.name, email: input.email }
    users.push(user)
    return user
  },
  async login(input) {
    await delay()
    if (getPreviewState() === 'error') throw new Error('A simulated demo state error occurred')
    return users.find((user) => user.email === input.email) || users[0]
  },
  async logout() {
    await delay()
  },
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
  async summarizeTask(taskId) {
    await delay()
    const task = tasks.find((item) => String(item.id) === String(taskId))
    if (!task) throw new Error('Task not found.')
    const text = [task.title, task.description].filter(Boolean).join(': ')
    const words = text.split(/\s+/).filter(Boolean)
    const summary = words.slice(0, 32).join(' ')
    return { summary: summary.length < text.length ? `${summary}.` : summary }
  },
  async resetTasks() {
    tasks = initialTasks.map((task) => ({ ...task }))
    return await applyState(tasks.map((task) => ({ ...task })))
  },
  async listActivity() {
    return await applyState(activity.map((item) => ({ ...item })))
  },
  async listMessages() {
    return await applyState(messages.map((message) => ({ ...message, sender: { ...message.sender } })))
  },
  async sendMessage(content) {
    await delay()
    if (getPreviewState() === 'error') throw new Error('A simulated demo state error occurred')
    const message = {
      id: `message-${Date.now()}`,
      sender: { ...users[0] },
      message: content,
      createdAt: new Date().toISOString(),
    }
    messages = [...messages, message]
    return message
  },
}
