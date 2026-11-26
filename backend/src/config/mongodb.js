const mongoose = require('mongoose');

const connectMongoDB = async () => {
  if (!process.env.MONGODB_URI) {
    console.error('MongoDB configuration error: MONGODB_URI is not set in environment.');
    return;
  }

  try {
    const connection = await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000
    });

    console.log(
      `MongoDB connected: ${connection.connection.host}/${connection.connection.name}`
    );
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    console.error(
      'Server is running on port ' + (process.env.PORT || 5010) +
      ', but database operations will fail until MongoDB is started or MONGODB_URI is updated in .env.'
    );
  }
};

module.exports = connectMongoDB;

