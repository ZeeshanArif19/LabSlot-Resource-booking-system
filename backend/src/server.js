// Entry point: loads env, validates it, connects to MongoDB and starts listening.
const dotenv = require('dotenv');

dotenv.config();

require('./config/env'); // exits early when a required variable is missing

const connectDB = require('./config/db');
const app = require('./app');

const PORT = process.env.PORT;

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`LabSlot API listening on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
