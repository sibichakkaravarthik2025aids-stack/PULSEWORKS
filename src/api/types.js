/**
 * @typedef {'To do' | 'In progress' | 'Done'} TaskStatus
 * @typedef {'Low' | 'Medium' | 'High'} TaskPriority
 *
 * @typedef {object} Task
 * @property {number} id
 * @property {string} title
 * @property {string} description
 * @property {TaskStatus} status
 * @property {TaskPriority} priority
 * @property {string} dueDate
 * @property {string} [assigneeEmail]
 *
 * @typedef {Omit<Task, 'id'>} CreateTaskInput
 *
 * @typedef {{_id: string, name: string, email: string, role: 'admin' | 'member'}} User
 * @typedef {{name: string, email: string, password: string}} RegisterInput
 * @typedef {{email: string, password: string}} LoginInput
 *
 * @typedef {object} ApiClient
 * @property {() => Promise<User>} getCurrentUser
 * @property {(input: RegisterInput) => Promise<User>} register
 * @property {(input: LoginInput) => Promise<User>} login
 * @property {() => Promise<{success: boolean}>} logout
 * @property {() => Promise<Task[]>} listTasks
 * @property {(input: CreateTaskInput) => Promise<Task>} createTask
 * @property {(taskId: number | string) => Promise<{success: boolean}>} deleteTask
 * @property {() => Promise<Activity[]>} listActivity
 * @property {() => Promise<ChatMessage[]>} listChatMessages
 * @property {(content: string) => Promise<ChatMessage>} sendChatMessage
 * @property {() => import('socket.io-client').Socket} connectRealtime
 * @property {(taskId: number | string) => Promise<{summary: string, taskId?: string}>} summarizeTask
 * @property {(message: string, history?: AssistantMessage[]) => Promise<{reply: string}>} chatWithAssistant
 * @property {() => Promise<Task[]>} resetTasks
 * @property {boolean} canReset
 * @property {'demo' | 'external' | 'unconfigured' | 'invalid'} mode
 */

/**
 * @typedef {object} Activity
 * @property {string} id
 * @property {'task.created' | 'task.updated' | 'task.completed' | 'task.deleted'} type
 * @property {{id: string, name: string}} actor
 * @property {string} taskId
 * @property {string} taskTitle
 * @property {string} createdAt
 *
 * @typedef {object} ChatMessage
 * @property {string} id
 * @property {{id: string, name: string}} sender
 * @property {string} message
 * @property {string} createdAt
 *
 * @typedef {object} AssistantMessage
 * @property {'user' | 'assistant'} role
 * @property {string} content
 */
