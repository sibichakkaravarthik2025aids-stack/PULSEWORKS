
const mongoose = require('mongoose');

async function connectDB() {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error('MONGO_URI is missing in environment variables.');
  }

  try {
    console.log('Connecting to MongoDB Atlas...');

    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 15000,
    });

    console.log('MongoDB Atlas connected successfully!');
  } catch (error) {
    console.error('MongoDB Connection Failed:', error.message);
    throw error;
  }
}

module.exports = connectDB;
