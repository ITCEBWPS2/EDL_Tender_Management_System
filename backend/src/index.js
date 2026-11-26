const path = require('path');
const dotenv = require('dotenv');

// Load environment variables: check backend/.env first, then root .env
dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config({ path: path.join(__dirname, '../../.env') });

const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const connectMongoDB = require('./config/mongodb');

const apiRouter = require('./routes');
const errorHandler = require('./middleware/errorHandler');

const { verifySmtpConnection, isSmtpConfigured } = require('./utils/mailer');
const { startPendingEmailScheduler } = require('./utils/emailRetryService');

const app = express();
const PORT = process.env.PORT || 5010;

app.set('trust proxy', true);

connectMongoDB();

// Verify SMTP at startup
(async () => {
  if (isSmtpConfigured()) {
    try {
      const result = await verifySmtpConnection();
      if (result.ready) {
        console.log('SMTP ready');
      } else {
        console.warn(`[SMTP Warning] Verification failed: ${result.message}`);
      }
    } catch (smtpErr) {
      console.warn(`[SMTP Warning] Error during startup verification: ${smtpErr.message}`);
    }
  } else {
    console.log('[SMTP] SMTP settings not configured in .env (emails will be flagged as not_sent)');
  }
})();

// Start automatic retry scheduler (checks for pending emails every 5 minutes, max 5 attempts)
startPendingEmailScheduler(5);

app.use(helmet());

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
      return callback(null, true);
    }
    if (process.env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true
}));

const { MAX_FILE_SIZE_MB } = require('./config/upload');

app.use(express.json({ limit: `${MAX_FILE_SIZE_MB + 5}mb` }));
app.use(express.urlencoded({ extended: true, limit: `${MAX_FILE_SIZE_MB + 5}mb` }));
app.use(morgan('dev'));

app.use('/api', apiRouter);

// Serve the React production build from the same server.
const frontendDistPath = path.join(__dirname, '../../frontend/dist');

app.use(express.static(frontendDistPath));

// React SPA fallback.
// API requests are handled above and are never redirected to index.html.
app.get(/^(?!\/api(?:\/|$)).*/, (req, res) => {
  res.sendFile(path.join(frontendDistPath, 'index.html'));
});

app.use(errorHandler);

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Run: netstat -ano | findstr :${PORT} then taskkill /PID <pid> /F`);
    process.exit(1);
  } else {
    console.error('Server error:', err.message);
    process.exit(1);
  }
});

let isShuttingDown = false;
const gracefulShutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`Received ${signal}. Shutting down gracefully...`);

  const forceExitTimer = setTimeout(() => {
    console.error('Graceful shutdown timed out (5s), forcing exit.');
    process.exit(1);
  }, 5000);
  forceExitTimer.unref();

  try {
    if (mongoose.connection && mongoose.connection.readyState !== 0) {
      await mongoose.connection.close(false);
      console.log('MongoDB connection closed.');
    }
  } catch (dbErr) {
    console.error('Error closing MongoDB connection:', dbErr.message);
  }

  if (server && server.listening) {
    server.close(() => {
      console.log('HTTP server closed.');
      clearTimeout(forceExitTimer);
      process.exit(0);
    });
  } else {
    clearTimeout(forceExitTimer);
    process.exit(0);
  }
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.once('SIGUSR2', () => gracefulShutdown('SIGUSR2'));
if (process.platform === 'win32') {
  process.on('message', (msg) => {
    if (msg === 'shutdown') {
      gracefulShutdown('message shutdown');
    }
  });
}

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err.message || err);
  if (err.stack) console.error(err.stack);
  gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown('unhandledRejection');
});
