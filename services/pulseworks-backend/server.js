
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { createServer } = require('node:http');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const express = require('express');
const helmet = require('helmet');
const mongoSanitize = require('express-mongo-sanitize');

const connectDB = require('./config/db');
const errorMiddleware = require('./middleware/errorMiddleware');
const notFound = require('./middleware/notFound');

const authRoutes = require('./routes/authRoutes');
const taskRoutes = require('./routes/taskRoutes');
const userRoutes = require('./routes/userRoutes');const aiRoutes = require('./routes/aiRoutes')
const activityRoutes = require('./routes/activityRoutes')
const chatRoutes = require('./routes/chatRoutes')
const { attachRealtime } = require('./utils/realtime')
const frontendUrl = process.env.FRONTEND_URL;

if (!frontendUrl) {
  throw new Error('FRONTEND_URL is required.');
}

let frontendOrigin;

try {
  const parsedFrontendUrl = new URL(frontendUrl);

  if (parsedFrontendUrl.username || parsedFrontendUrl.password) {
    throw new Error('Invalid frontend URL.');
  }

  frontendOrigin = parsedFrontendUrl.origin;
} catch {
  throw new Error('FRONTEND_URL must be a valid URL.');
}

const app = express();

// Security middleware
app.disable('x-powered-by');
app.use(helmet());

// CORS restriction
app.use(
  cors({
    origin(origin, callback) {
      callback(null, !origin || origin === frontendOrigin);
    },
    credentials: true,
  })
);

// Request parsing and sanitization
app.use(cookieParser());
app.use(express.json({ limit: '10kb' }));
app.use(mongoSanitize());

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/chat', chatRoutes);

// Welcome route
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to PulseWorks Backend API'
  });
});

// 404 middleware - keep this after all routes
app.use(notFound);

// Global error middleware - keep this last
app.use(errorMiddleware);

// Start server
async function startServer() {
  try {
    await connectDB();

    const port = Number(process.env.PORT) || 5000;
    const server = createServer(app);
    const io = attachRealtime(server, frontendOrigin);
    app.set('io', io);

    server.listen(port, () => {
      console.log('-----------------------------------');
      console.log('PulseWorks Backend Started!');
      console.log(`Server URL: http://localhost:${port}`);
      console.log(`Users API: http://localhost:${port}/api/users`);
      console.log(`Tasks API: http://localhost:${port}/api/tasks`);
      console.log('-----------------------------------');
    });

  } catch (error) {
    console.error(
      'Unable to start PulseWorks API because the database connection failed.'
    );

    process.exitCode = 1;
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
