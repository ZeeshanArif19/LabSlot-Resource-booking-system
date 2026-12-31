const express = require('express');
const cors = require('cors');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// Mount API routes
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/resources', require('./routes/resource.routes'));
app.use('/api/bookings', require('./routes/booking.routes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
