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
 * @typedef {object} ApiClient
 * @property {() => Promise<Task[]>} listTasks
 * @property {(input: CreateTaskInput) => Promise<Task>} createTask
 * @property {(taskId: number | string) => Promise<{summary: string}>} summarizeTask
 * @property {() => Promise<Task[]>} resetTasks
 */
