import { mockClient } from './mockClient'
import { createExternalClient } from './externalClient'

/** @type {import('./types').ApiClient} */
let selectedClient = mockClient

if (import.meta.env.VITE_DEMO_MODE === 'false') {
	try {
		selectedClient = createExternalClient(import.meta.env.VITE_TASKS_API_URL || '')
	} catch {
		selectedClient = {
			canReset: false,
			mode: import.meta.env.VITE_TASKS_API_URL ? 'invalid' : 'unconfigured',
			async listTasks() { throw new Error('Configure a valid external tasks API URL.') },
			async createTask() { throw new Error('Configure a valid external tasks API URL.') },
			async summarizeTask() { throw new Error('Configure a valid external tasks API URL.') },
			async chatWithAssistant() { throw new Error('Configure a valid external tasks API URL.') },
			async listDocuments() { throw new Error('Configure a valid external tasks API URL.') },
			async uploadDocument() { throw new Error('Configure a valid external tasks API URL.') },
			async askDocument() { throw new Error('Configure a valid external tasks API URL.') },
			async resetTasks() { throw new Error('Reset is only available in demo mode.') },
		}
	}
}

export const api = selectedClient
