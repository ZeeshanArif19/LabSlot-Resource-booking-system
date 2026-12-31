const fs = require('fs');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongoServer;

const findSystemMongod = () => {
  if (process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(process.env.MONGOMS_SYSTEM_BINARY)) {
    return process.env.MONGOMS_SYSTEM_BINARY;
  }
  const candidates = [
    'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\6.0\\bin\\mongod.exe',
  ];
  return candidates.find((p) => fs.existsSync(p));
};

const setupTestDB = async () => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-for-vitest';
  process.env.JWT_EXPIRES_IN = '1d';

  const systemBinary = findSystemMongod();
  const options = systemBinary
    ? {
        binary: { systemBinary },
        instance: { storageEngine: 'wiredTiger' },
      }
    : undefined;
  mongoServer = await MongoMemoryServer.create(options);
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
};

const clearTestDB = async () => {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
};

const teardownTestDB = async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
};

const futureDateString = (daysAhead = 7) => {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const pastDateString = (daysAgo = 2) => futureDateString(-daysAgo);

module.exports = {
  setupTestDB,
  clearTestDB,
  teardownTestDB,
  futureDateString,
  pastDateString,
};
