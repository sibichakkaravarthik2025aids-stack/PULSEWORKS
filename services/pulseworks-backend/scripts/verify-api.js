const assert = require('node:assert/strict')
const { createServer } = require('node:http')
const path = require('node:path')

const backendDirectory = path.join(__dirname, '..')
const mongoose = require(path.join(backendDirectory, 'node_modules', 'mongoose'))
const bcrypt = require(path.join(backendDirectory, 'node_modules', 'bcryptjs'))
const app = require(path.join(backendDirectory, 'server.js'))
const User = require(path.join(backendDirectory, 'models', 'User.js'))
const Task = require(path.join(backendDirectory, 'models', 'Task.js'))
const Activity = require(path.join(backendDirectory, 'models', 'Activity.js'))
const ChatMessage = require(path.join(backendDirectory, 'models', 'ChatMessage.js'))
const errorMiddleware = require(path.join(backendDirectory, 'middleware', 'errorMiddleware.js'))
const cloudinary = require(path.join(backendDirectory, 'node_modules', 'cloudinary')).v2
const { io: connectSocket } = require(path.join(backendDirectory, 'node_modules', 'socket.io-client'))
const { attachRealtime } = require(path.join(backendDirectory, 'utils', 'realtime.js'))
const frontendOrigin = new URL(process.env.FRONTEND_URL).origin
const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/pulseworks'
const email = `pulseworks-verify-${process.pid}-${Date.now()}@example.test`
const adminEmail = `pulseworks-admin-${process.pid}-${Date.now()}@example.test`
const passed = []
let server
let socketServer
let realtimeSocket
let authCookie
let userId
let adminId
let taskId
let activityTaskId
let chatMessageId

async function verify(label, test) {
  await test()
  passed.push(label)
  console.log(`PASS ${label}`)
}

async function request(baseUrl, route, options = {}) {
  const headers = {}
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  if (options.origin) {
    headers.Origin = options.origin
  }
  if (options.authenticated !== false && authCookie) {
    headers.Cookie = authCookie
  }

  const response = await fetch(`${baseUrl}${route}`, {
    method: options.method || 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  const payload = response.status === 204 ? null : await response.json()
  return { response, payload }
}

async function uploadRequest(baseUrl, route, file) {
  const form = new FormData()
  if (file) {
    form.append('image', new Blob([file.buffer], { type: file.type }), file.name)
  }
  const headers = authCookie ? { Cookie: authCookie } : {}
  const response = await fetch(`${baseUrl}${route}`, { method: 'POST', headers, body: form })
  return { response, payload: await response.json() }
}

function captureErrorResponse(error) {
  const response = {
    headersSent: false,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
  errorMiddleware(error, {}, response, () => {})
  return response
}

async function run() {
  await mongoose.connect(mongoUri)
  await Promise.all([User.init(), Task.init(), Activity.init(), ChatMessage.init()])
  server = await new Promise((resolve, reject) => {
    const listener = createServer(app)
    listener.once('error', reject)
    socketServer = attachRealtime(listener, frontendOrigin)
    app.set('io', socketServer)
    listener.listen(0, () => resolve(listener))
  })
  const baseUrl = `http://127.0.0.1:${server.address().port}`

  await verify('admin login, protected history, and authenticated realtime chat', async () => {
    const admin = await User.create({ name: 'Verification Admin', email: adminEmail, password: 'admin-pass-123', role: 'admin' })
    adminId = admin._id.toString()

    let result = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: adminEmail, password: 'admin-pass-123' },
    })
    assert.equal(result.response.status, 200)
    authCookie = result.response.headers.get('set-cookie')?.split(';', 1)[0]
    assert.match(authCookie || '', /^pulseworks_auth=/)

    result = await request(baseUrl, '/api/auth/me')
    assert.equal(result.response.status, 200)
    assert.equal(result.payload.data._id, adminId)

    const deniedActivity = await request(baseUrl, '/api/activity', { authenticated: false })
    const deniedChat = await request(baseUrl, '/api/chat/messages', { authenticated: false })
    assert.equal(deniedActivity.response.status, 401)
    assert.equal(deniedChat.response.status, 401)

    const rejectedSocket = connectSocket(baseUrl, {
      forceNew: true,
      reconnection: false,
      transports: ['websocket'],
      extraHeaders: { Origin: 'https://untrusted.example', Cookie: authCookie },
    })
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Untrusted socket origin was not rejected.')), 5000)
      rejectedSocket.once('connect_error', () => { clearTimeout(timeout); resolve() })
      rejectedSocket.once('connect', () => { clearTimeout(timeout); reject(new Error('Untrusted socket origin was accepted.')) })
    })
    rejectedSocket.close()

    realtimeSocket = connectSocket(baseUrl, {
      forceNew: true,
      reconnection: false,
      transports: ['websocket'],
      extraHeaders: { Origin: frontendOrigin, Cookie: authCookie },
    })
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Authenticated socket connection timed out.')), 5000)
      realtimeSocket.once('connect', () => { clearTimeout(timeout); resolve() })
      realtimeSocket.once('connect_error', (error) => { clearTimeout(timeout); reject(error) })
    })

    const incomingMessage = new Promise((resolve) => realtimeSocket.once('chat:new', resolve))
    const acknowledgement = await new Promise((resolve) => {
      realtimeSocket.emit('chat:send', { message: 'Realtime verification message' }, resolve)
    })
    assert.equal(acknowledgement.ok, true)
    const received = await incomingMessage
    chatMessageId = received.id
    assert.equal(received.message, 'Realtime verification message')

    result = await request(baseUrl, '/api/chat/messages')
    assert.ok(result.payload.data.some((message) => message.id === chatMessageId))
  })

  await verify('Helmet headers and x-powered-by removal', async () => {
    const { response } = await request(baseUrl, '/api/users')
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
    assert.ok(response.headers.get('x-frame-options'))
    assert.equal(response.headers.get('x-powered-by'), null)
  })

  await verify('restricted CORS and no-Origin requests', async () => {
    const allowed = await request(baseUrl, '/api/users', { origin: frontendOrigin })
    const denied = await request(baseUrl, '/api/users', { origin: 'https://untrusted.example' })
    const serverSide = await request(baseUrl, '/api/users')
    assert.equal(allowed.response.headers.get('access-control-allow-origin'), frontendOrigin)
    assert.equal(denied.response.headers.get('access-control-allow-origin'), null)
    assert.equal(serverSide.response.status, 200)
  })

  await verify('global error middleware hides internal details', async () => {
    const originalConsoleError = console.error
    console.error = () => {}
    let response
    let validationResponse
    let databaseResponse
    try {
      response = captureErrorResponse(new Error('private database detail'))
      validationResponse = captureErrorResponse(new mongoose.Error.ValidationError())
      const databaseError = new Error('private connection detail')
      databaseError.name = 'MongoNetworkError'
      databaseResponse = captureErrorResponse(databaseError)
    } finally {
      console.error = originalConsoleError
    }
    assert.equal(response.statusCode, 500)
    assert.equal(response.body.message, 'Internal server error.')
    assert.equal(JSON.stringify(response.body).includes('private database detail'), false)
    assert.equal(validationResponse.statusCode, 400)
    assert.equal(databaseResponse.statusCode, 503)
    assert.equal(databaseResponse.body.message, 'Database is temporarily unavailable.')
  })

  await verify('404, malformed JSON, and oversized body handling', async () => {
    let result = await request(baseUrl, '/route-that-does-not-exist')
    assert.equal(result.response.status, 404)
    result = await fetch(`${baseUrl}/api/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid json',
    })
    assert.equal(result.status, 400)
    result = await fetch(`${baseUrl}/api/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: 'x'.repeat(12 * 1024) }),
    })
    assert.equal(result.status, 413)
  })

  await verify('user input validation and Mongo operator sanitization', async () => {
    let result = await request(baseUrl, '/api/users', {
      method: 'POST',
      body: { name: 'Test User', email: 'not-an-email', password: 'valid-pass-123' },
    })
    assert.equal(result.response.status, 400)
    result = await request(baseUrl, '/api/users', {
      method: 'POST',
      body: { name: 'Test User', email, password: 'short' },
    })
    assert.equal(result.response.status, 400)
    result = await request(baseUrl, '/api/users', {
      method: 'POST',
      body: { name: 'Test User', email, password: 'valid-pass-123', isAdmin: true },
    })
    assert.equal(result.response.status, 400)
    result = await request(baseUrl, '/api/users', {
      method: 'POST',
      body: { $where: 'this.password' },
    })
    assert.equal(result.response.status, 400)
    result = await request(baseUrl, '/api/users/not-an-object-id')
    assert.equal(result.response.status, 400)
  })

  await verify('user create and duplicate-email conflict', async () => {
    const created = await request(baseUrl, '/api/users', {
      method: 'POST',
      body: { name: ' Verification User ', email: email.toUpperCase(), password: 'initial-pass-123' },
    })
    assert.equal(created.response.status, 201)
    assert.equal(created.payload.data.name, 'Verification User')
    assert.equal(created.payload.data.email, email)
    assert.equal(Object.hasOwn(created.payload.data, 'password'), false)
    userId = created.payload.data._id

    const duplicate = await request(baseUrl, '/api/users', {
      method: 'POST',
      body: { name: 'Duplicate User', email, password: 'initial-pass-123' },
    })
    assert.equal(duplicate.response.status, 409)
  })

  await verify('user list and read-by-id never expose passwords', async () => {
    const list = await request(baseUrl, '/api/users')
    const listedUser = list.payload.data.find((user) => user._id === userId)
    assert.ok(listedUser)
    assert.equal(Object.hasOwn(listedUser, 'password'), false)

    const read = await request(baseUrl, `/api/users/${userId}`)
    assert.equal(read.response.status, 200)
    assert.equal(Object.hasOwn(read.payload.data, 'password'), false)
  })

  await verify('user update hashes passwords and data persists after reconnect', async () => {
    const updated = await request(baseUrl, `/api/users/${userId}`, {
      method: 'PUT',
      body: { name: 'Updated Verification User', password: 'replacement-pass-456' },
    })
    assert.equal(updated.response.status, 200)
    assert.equal(updated.payload.data.name, 'Updated Verification User')
    assert.equal(Object.hasOwn(updated.payload.data, 'password'), false)

    const storedUser = await User.findById(userId).select('+password')
    assert.ok(await bcrypt.compare('replacement-pass-456', storedUser.password))
    await mongoose.disconnect()
    await mongoose.connect(mongoUri)
    assert.equal((await User.findById(userId)).name, 'Updated Verification User')
  })

  await verify('task create, list, and read-by-id', async () => {
    const activityEvent = new Promise((resolve) => realtimeSocket.once('activity:new', resolve))
    const created = await request(baseUrl, '/api/tasks', {
      method: 'POST',
      body: {
        title: ' Verify task ',
        description: 'Temporary API verification task',
        priority: 'High',
        status: 'Pending',
        dueDate: '2026-12-05',
      },
    })
    assert.equal(created.response.status, 201)
    assert.equal(created.payload.data.title, 'Verify task')
    assert.equal(created.payload.data.creator, adminId)
    assert.equal(created.payload.data.assignee, adminId)
    assert.equal(created.payload.data.user, adminId)
    taskId = created.payload.data._id
    activityTaskId = taskId

    const emittedActivity = await activityEvent
    assert.equal(emittedActivity.type, 'task.created')
    assert.equal(emittedActivity.taskId, taskId)
    const activityHistory = await request(baseUrl, '/api/activity')
    assert.ok(activityHistory.payload.data.some((activity) => activity.id === emittedActivity.id))

    await mongoose.disconnect()
    await mongoose.connect(mongoUri)
    assert.equal((await Task.findById(taskId)).title, 'Verify task')

    const list = await request(baseUrl, '/api/tasks')
    assert.ok(list.payload.data.some((task) => task._id === taskId))
    const read = await request(baseUrl, `/api/tasks/${taskId}`)
    assert.equal(read.response.status, 200)
    assert.equal(read.payload.data.status, 'Pending')
  })

  await verify('cross-account workspace sharing and realtime delivery', async () => {
    const adminCookie = authCookie
    const assigneeEmail = `pulseworks-assignee-${process.pid}-${Date.now()}@example.test`
    const unrelatedEmail = `pulseworks-unrelated-${process.pid}-${Date.now()}@example.test`
    const assignee = await User.create({ name: 'Verification Assignee', email: assigneeEmail, password: 'assignee-pass-123', role: 'member' })
    await User.create({ name: 'Verification Unrelated', email: unrelatedEmail, password: 'unrelated-pass-123', role: 'member' })

    const assigneeLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: assigneeEmail, password: 'assignee-pass-123' },
    })
    assert.equal(assigneeLogin.response.status, 200)
    const assigneeCookie = assigneeLogin.response.headers.get('set-cookie')?.split(';', 1)[0]

    const assigneeSocket = connectSocket(baseUrl, {
      forceNew: true,
      reconnection: false,
      transports: ['websocket'],
      extraHeaders: { Origin: frontendOrigin, Cookie: assigneeCookie },
    })
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Assignee socket connection timed out.')), 5000)
      assigneeSocket.once('connect', () => { clearTimeout(timeout); resolve() })
      assigneeSocket.once('connect_error', (error) => { clearTimeout(timeout); reject(error) })
    })

    authCookie = adminCookie

    const incomingTask = new Promise((resolve) => assigneeSocket.once('task:new', resolve))
    authCookie = adminCookie

    const createdFromAdmin = await request(baseUrl, '/api/tasks', {
      method: 'POST',
      authenticated: true,
      body: {
        title: 'Assigned verification task',
        description: 'Task assigned from account A to account B',
        priority: 'High',
        status: 'Pending',
        dueDate: '2026-12-08',
        assigneeEmail,
      },
    })

    const receivedTask = await incomingTask
    assert.equal(receivedTask.id, createdFromAdmin.payload.data._id)

    const unrelatedLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: unrelatedEmail, password: 'unrelated-pass-123' },
    })
    authCookie = unrelatedLogin.response.headers.get('set-cookie')?.split(';', 1)[0]
    const unrelatedList = await request(baseUrl, '/api/tasks')
    assert.equal(unrelatedList.payload.data.some((task) => task._id === receivedTask.id), true)

    authCookie = assigneeLogin.response.headers.get('set-cookie')?.split(';', 1)[0]
    const assigneeList = await request(baseUrl, '/api/tasks')
    assert.equal(assigneeList.payload.data.some((task) => task._id === receivedTask.id), true)

    const rejected = await request(baseUrl, '/api/tasks', {
      method: 'POST',
      body: {
        title: 'Rejected assignment',
        description: 'Task assigned to an unregistered email',
        priority: 'Low',
        status: 'Pending',
        dueDate: '2026-12-09',
        assigneeEmail: 'missing@example.test',
      },
    })
    assert.equal(rejected.response.status, 404)
    assert.match(rejected.payload.message, /No registered account/) 

    authCookie = adminCookie
    assigneeSocket.close()
  })

  await verify('task validation, referenced user, and protected fields', async () => {
    let result = await request(baseUrl, '/api/tasks', {
      method: 'POST',
      body: { title: 'Invalid priority', user: userId, priority: 'Urgent' },
    })
    assert.equal(result.response.status, 400)
    result = await request(baseUrl, '/api/tasks', {
      method: 'POST',
      body: { title: 'Invalid date', user: userId, dueDate: '2026-02-31' },
    })
    assert.equal(result.response.status, 400)
    result = await request(baseUrl, '/api/tasks', {
      method: 'POST',
      body: { title: 'Missing assignee', description: 'Assignee validation task', assigneeEmail: 'missing@example.test' },
    })
    assert.equal(result.response.status, 404)
    result = await request(baseUrl, `/api/tasks/${taskId}`, {
      method: 'PUT',
      body: { user: '000000000000000000000000' },
    })
    assert.equal(result.response.status, 400)
    result = await request(baseUrl, `/api/tasks/${taskId}`, {
      method: 'PUT',
      body: { _id: '000000000000000000000000' },
    })
    assert.equal(result.response.status, 400)
    result = await request(baseUrl, `/api/tasks/${taskId}`, {
      method: 'PUT',
      body: { title: 'x'.repeat(101) },
    })
    assert.equal(result.response.status, 400)
  })

  await verify('task image attachment validation and HTTPS persistence', async () => {
    const route = `/api/tasks/${taskId}/attachments`
    let result = await uploadRequest(baseUrl, route)
    assert.equal(result.response.status, 400)

    result = await uploadRequest(baseUrl, route, {
      buffer: Buffer.from('not an image'),
      type: 'text/plain',
      name: 'notes.txt',
    })
    assert.equal(result.response.status, 400)

    result = await uploadRequest(baseUrl, route, {
      buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
      type: 'image/png',
      name: 'large.png',
    })
    assert.equal(result.response.status, 413)

    result = await uploadRequest(baseUrl, route, {
      buffer: Buffer.from('not a PNG'),
      type: 'image/png',
      name: 'spoofed.png',
    })
    assert.equal(result.response.status, 400)

    const originalUploadStream = cloudinary.uploader.upload_stream
    const originalCredentials = {
      CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
      CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
      CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
    }
    cloudinary.uploader.upload_stream = (options, callback) => {
      const { Writable } = require('node:stream')
      const stream = new Writable({ write(chunk, encoding, done) { done() } })
      stream.on('finish', () => callback(null, {
        secure_url: 'https://res.cloudinary.com/pulseworks/image/upload/task-image.png',
      }))
      return stream
    }
    process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud'
    process.env.CLOUDINARY_API_KEY = 'test-key'
    process.env.CLOUDINARY_API_SECRET = 'test-secret'
    try {
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2cAAAAASUVORK5CYII=', 'base64')
      result = await uploadRequest(baseUrl, route, {
        buffer: png,
        type: 'image/png',
        name: 'pixel.png',
      })
      assert.equal(result.response.status, 201)
      const secureUrl = 'https://res.cloudinary.com/pulseworks/image/upload/task-image.png'
      assert.ok(result.payload.data.attachments.includes(secureUrl))
      const storedTask = await Task.findById(taskId)
      assert.ok(storedTask.attachments.includes(secureUrl))
    } finally {
      cloudinary.uploader.upload_stream = originalUploadStream
      for (const [name, value] of Object.entries(originalCredentials)) {
        if (value === undefined) delete process.env[name]
        else process.env[name] = value
      }
    }
  })

  await verify('task update, delete, and safe user deletion policy', async () => {
    const updated = await request(baseUrl, `/api/tasks/${taskId}`, {
      method: 'PUT',
      body: { title: 'Updated verification task', status: 'Completed' },
    })
    assert.equal(updated.response.status, 200)
    assert.equal(updated.payload.data.status, 'Completed')

    let result = await request(baseUrl, `/api/users/${userId}`, { method: 'DELETE' })
    assert.equal(result.response.status, 204)
    result = await request(baseUrl, `/api/tasks/${taskId}`, { method: 'DELETE' })
    assert.equal(result.response.status, 204)
    taskId = undefined
    result = await request(baseUrl, `/api/tasks/${updated.payload.data._id}`)
    assert.equal(result.response.status, 404)

    result = await request(baseUrl, `/api/users/${userId}`)
    assert.equal(result.response.status, 404)
    userId = undefined
  })
}

run()
  .then(() => {
    console.log(`\n${passed.length} verification groups passed.`)
  })
  .catch((error) => {
    console.error(`FAIL ${error.stack || error.message}`)
    process.exitCode = 1
  })
  .finally(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(mongoUri).catch(() => {})
    }
    if (activityTaskId) await Activity.deleteMany({ taskId: activityTaskId }).catch(() => {})
    if (chatMessageId) await ChatMessage.deleteOne({ _id: chatMessageId }).catch(() => {})
    if (taskId) await Task.deleteOne({ _id: taskId }).catch(() => {})
    if (userId) await User.deleteOne({ _id: userId }).catch(() => {})
    if (adminId) await User.deleteOne({ _id: adminId }).catch(() => {})
    if (realtimeSocket) realtimeSocket.close()
    if (socketServer) await new Promise((resolve) => socketServer.close(resolve))
    else if (server) await new Promise((resolve) => server.close(resolve))
    await mongoose.disconnect().catch(() => {})
  })