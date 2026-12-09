const express = require('express')
const cookieParser = require('cookie-parser')
const request = require('supertest')

jest.mock('bcryptjs', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}))

jest.mock('../models/User', () => ({
  exists: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
  findOne: jest.fn(),
  findById: jest.fn(),
}))

jest.mock('../models/Task', () => ({
  create: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  findByIdAndDelete: jest.fn(),
}))

jest.mock('../utils/activity', () => ({
  recordTaskActivity: jest.fn().mockResolvedValue(undefined),
}))

jest.mock('../config/cloudinary', () => jest.fn().mockResolvedValue('https://res.cloudinary.com/test/image/upload/task.png'))

jest.mock('../middleware/taskImageUpload', () => ({
  uploadTaskImage: (req, res, next) => next(),
  validateImageContent: (req, res, next) => next(),
}))

jest.mock('../controllers/aiController', () => ({
  summarizeTaskById: (req, res) => res.json({ success: true, data: { summary: 'Test summary' } }),
}))

jest.mock('../middleware/auth', () => {
  const unauthorized = (message = 'Authentication required.') => Object.assign(new Error(message), { statusCode: 401 })
  return {
    clearAuthCookie: jest.fn((res) => res.clearCookie('pulseworks_auth')),
    setAuthCookie: jest.fn((res) => res.cookie('pulseworks_auth', 'test-token', { httpOnly: true })),
    signAuthToken: jest.fn(() => 'test-token'),
    unauthorized,
    forbidden: (message = 'Forbidden') => Object.assign(new Error(message), { statusCode: 403 }),
    requireAuth: (req, res, next) => {
      if (req.headers['x-test-user'] !== 'authenticated') return next(unauthorized())
      req.user = { _id: { toString: () => '507f1f77bcf86cd799439011' }, name: 'Test User', role: 'admin' }
      req.auth = { userId: '507f1f77bcf86cd799439011', role: 'admin' }
      next()
    },
  }
})

const bcrypt = require('bcryptjs')
const User = require('../models/User')
const Task = require('../models/Task')
const authRoutes = require('../routes/authRoutes')
const taskRoutes = require('../routes/taskRoutes')
const errorMiddleware = require('../middleware/errorMiddleware')

function createApp() {
  const app = express()
  app.use(express.json())
  app.use(cookieParser())
  app.use('/api/auth', authRoutes)
  app.use('/api/tasks', taskRoutes)
  app.use(errorMiddleware)
  return app
}

const app = createApp()
const authenticated = { 'x-test-user': 'authenticated' }

beforeEach(() => {
  jest.clearAllMocks()
})

describe('Authentication routes', () => {
  test('register creates a new account and sets an auth cookie', async () => {
    User.exists.mockResolvedValue(false)
    User.countDocuments.mockResolvedValue(0)
    User.create.mockResolvedValue({
      _id: { toString: () => '507f1f77bcf86cd799439011' },
      name: 'Test User',
      email: 'test@example.test',
      role: 'admin',
    })

    const response = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.test',
      password: 'secure-pass-123',
    })

    expect(response.status).toBe(201)
    expect(response.body.success).toBe(true)
    expect(response.body.data.email).toBe('test@example.test')
    expect(response.headers['set-cookie'][0]).toContain('pulseworks_auth=test-token')
  })

  test('register rejects duplicate email', async () => {
    User.exists.mockResolvedValue(true)

    const response = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.test',
      password: 'secure-pass-123',
    })

    expect(response.status).toBe(409)
  })

  test('login succeeds with valid credentials', async () => {
    const user = {
      _id: { toString: () => '507f1f77bcf86cd799439011' },
      name: 'Test User',
      email: 'test@example.test',
      role: 'member',
      password: 'hashed-password',
    }
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(user) })
    bcrypt.compare.mockResolvedValue(true)

    const response = await request(app).post('/api/auth/login').send({
      email: 'test@example.test',
      password: 'secure-pass-123',
    })

    expect(response.status).toBe(200)
    expect(response.body.data.email).toBe('test@example.test')
  })

  test('login rejects invalid credentials', async () => {
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(null) })

    const response = await request(app).post('/api/auth/login').send({
      email: 'missing@example.test',
      password: 'wrong-password',
    })

    expect(response.status).toBe(401)
  })

  test('me requires authentication', async () => {
    const response = await request(app).get('/api/auth/me')
    expect(response.status).toBe(401)
  })

  test('me returns the authenticated user', async () => {
    const response = await request(app).get('/api/auth/me').set(authenticated)
    expect(response.status).toBe(200)
    expect(response.body.data.email).toBeUndefined()
  })

  test('logout clears the auth cookie', async () => {
    const response = await request(app).post('/api/auth/logout')
    expect(response.status).toBe(200)
    expect(response.body.success).toBe(true)
  })
})

describe('Task CRUD routes', () => {
  const taskId = '507f191e810c19729de860ea'
  const baseTask = {
    _id: { toString: () => taskId },
    title: 'Create reports',
    description: 'Prepare the monthly report',
    priority: 'High',
    status: 'Pending',
    dueDate: new Date('2026-12-10T00:00:00.000Z'),
  }

  test('create rejects an unregistered assignee email', async () => {
    User.findOne.mockResolvedValue(null)

    const response = await request(app).post('/api/tasks').set(authenticated).send({
      title: 'Create reports',
      description: 'Prepare the monthly report',
      priority: 'High',
      status: 'Pending',
      dueDate: '2026-12-10',
      assigneeEmail: 'missing@example.test',
    })

    expect(response.status).toBe(404)
  })

  test('create persists a task and returns 201', async () => {
    User.findOne.mockResolvedValue({ _id: { toString: () => '507f1f77bcf86cd799439012' } })
    Task.create.mockResolvedValue(baseTask)

    const response = await request(app).post('/api/tasks').set(authenticated).send({
      title: 'Create reports',
      description: 'Prepare the monthly report',
      priority: 'High',
      status: 'Pending',
      dueDate: '2026-12-10',
      assigneeEmail: 'assignee@example.test',
    })

    expect(response.status).toBe(201)
    expect(response.body.data.title).toBe('Create reports')
  })

  test('list returns tasks for an authenticated user', async () => {
    Task.find.mockReturnValue({ sort: jest.fn().mockResolvedValue([baseTask]) })

    const response = await request(app).get('/api/tasks').set(authenticated)

    expect(response.status).toBe(200)
    expect(response.body.data).toHaveLength(1)
  })

  test('read returns a task by id', async () => {
    Task.findById.mockResolvedValue(baseTask)

    const response = await request(app).get(`/api/tasks/${taskId}`).set(authenticated)

    expect(response.status).toBe(200)
    expect(response.body.data.title).toBe('Create reports')
  })

  test('update changes task fields', async () => {
    Task.findById.mockResolvedValue(baseTask)
    Task.findByIdAndUpdate.mockResolvedValue({ ...baseTask, title: 'Updated reports', status: 'Completed' })

    const response = await request(app).put(`/api/tasks/${taskId}`).set(authenticated).send({
      title: 'Updated reports',
      status: 'Completed',
    })

    expect(response.status).toBe(200)
    expect(response.body.data.title).toBe('Updated reports')
  })

  test('delete removes a task and returns 204', async () => {
    Task.findByIdAndDelete.mockResolvedValue(baseTask)

    const response = await request(app).delete(`/api/tasks/${taskId}`).set(authenticated)

    expect(response.status).toBe(204)
  })

  test('protected routes reject unauthenticated requests', async () => {
    const response = await request(app).get('/api/tasks')
    expect(response.status).toBe(401)
  })

  test('invalid task fields are rejected', async () => {
    const response = await request(app).post('/api/tasks').set(authenticated).send({
      title: 'X',
      description: 'Short',
      priority: 'Urgent',
    })

    expect(response.status).toBe(400)
  })
})
