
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
const userRoutes = require('./routes/userRoutes');
const aiRoutes = require('./routes/aiRoutes');
const activityRoutes = require('./routes/activityRoutes');
const chatRoutes = require('./routes/chatRoutes');
const documentRoutes = require('./routes/documentRoutes');

const { attachRealtime } = require('./utils/realtime');

// Frontend URL configuration
const frontendUrl = process.env.FRONTEND_URL;

if (!frontendUrl) {
  throw new Error('FRONTEND_URL is required.');
}

let frontendOrigins;

try {
  const parsedFrontendUrl = new URL(frontendUrl);

  if (parsedFrontendUrl.username || parsedFrontendUrl.password) {
    throw new Error('Invalid frontend URL.');
  }

  frontendOrigins = [parsedFrontendUrl.origin];

  if (parsedFrontendUrl.hostname === 'localhost') {
    frontendOrigins.push(
      `http://127.0.0.1:${parsedFrontendUrl.port || '5173'}`
    );
  } else if (parsedFrontendUrl.hostname === '127.0.0.1') {
    frontendOrigins.push(
      `http://localhost:${parsedFrontendUrl.port || '5173'}`
    );
  }
} catch {
  throw new Error('FRONTEND_URL must be a valid URL.');
}

// Express application
const app = express();

app.disable('x-powered-by');
app.use(helmet());

// CORS
app.use(
  cors({
    origin(origin, callback) {
      callback(null, !origin || frontendOrigins.includes(origin));
    },
    credentials: true,
  })
);

// Middleware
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
app.use('/api/documents', documentRoutes);

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'PulseWorks Backend is running!'
  });
});

app.get(/^(?!\/api(?:\/|$)).*/, (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// Error handling
app.use(notFound);
app.use(errorMiddleware);

// Start server
async function startServer() {
  try {
    console.log('Connecting to MongoDB...');

    await connectDB();

    console.log('MongoDB connected successfully.');

    const PORT = Number(process.env.PORT) || 5000;

    const server = createServer(app);

    const io = attachRealtime(server, frontendOrigins);

    app.set('io', io);

    server.on('error', (error) => {
      console.error('Server error:', error);
      process.exit(1);
    });

    server.listen(PORT, '0.0.0.0', () => {
      console.log('-----------------------------------');
      console.log('PulseWorks Application Started!');
      console.log(`Server running on port ${PORT}`);
      console.log(`Backend API: /api`);
      console.log('-----------------------------------');
    });

  } catch (error) {
    console.error('Unable to start PulseWorks API:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
