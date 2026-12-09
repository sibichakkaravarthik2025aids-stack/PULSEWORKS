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
 *
 * @typedef {Omit<Task, 'id'>} CreateTaskInput
 *
 * @typedef {object} User
 * @property {string} id
 * @property {string} name
 * @property {string} email
 *
 * @typedef {object} ChatMessage
 * @property {string} id
 * @property {User} sender
 * @property {string} message
 * @property {string} createdAt
 *
 * @typedef {object} Activity
 * @property {string} id
 * @property {string} type
 * @property {string} description
 * @property {string} createdAt
 *
 * @typedef {object} ApiClient
 * @property {() => Promise<User[]>} listUsers
 * @property {() => Promise<User>} getCurrentUser
 * @property {(input: {name: string, email: string, password: string}) => Promise<User>} createAccount
 * @property {(input: {email: string, password: string}) => Promise<User>} login
 * @property {() => Promise<void>} logout
 * @property {() => Promise<Task[]>} listTasks
 * @property {(input: CreateTaskInput) => Promise<Task>} createTask
 * @property {(taskId: number | string) => Promise<{summary: string}>} summarizeTask
 * @property {() => Promise<Task[]>} resetTasks
 * @property {() => Promise<Activity[]>} listActivity
 * @property {() => Promise<ChatMessage[]>} listMessages
 * @property {(content: string) => Promise<ChatMessage>} sendMessage
 */
