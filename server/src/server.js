import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { performance } from 'node:perf_hooks';

const app = express();
app.use(cors());
app.use(express.json());

const endpointSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true, unique: true },
    timeoutMs: { type: Number, default: 5000, min: 500, max: 15000 },
    lastStatus: { type: String, enum: ['Pending', 'Healthy', 'Failed'], default: 'Pending' },
    lastStatusCode: { type: Number, default: null },
    lastResponseTimeMs: { type: Number, default: null },
    lastError: { type: String, default: null },
    lastCheckedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const historySchema = new mongoose.Schema(
  {
    endpoint: { type: mongoose.Schema.Types.ObjectId, ref: 'Endpoint', required: true, index: true },
    status: { type: String, enum: ['Healthy', 'Failed'], required: true },
    statusCode: { type: Number, default: null },
    responseTimeMs: { type: Number, required: true },
    errorMessage: { type: String, default: null },
    checkedAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

const Endpoint = mongoose.model('Endpoint', endpointSchema);
const CheckHistory = mongoose.model('CheckHistory', historySchema);

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

app.get('/api/demo/ok', (_req, res) => res.json({ ok: true }));
app.get('/api/demo/fail', (_req, res) => res.status(503).json({ ok: false }));

app.get('/api/endpoints', async (_req, res, next) => {
  try {
    res.json(await Endpoint.find().sort({ createdAt: -1 }).lean());
  } catch (err) {
    next(err);
  }
});

app.post('/api/endpoints', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const url = String(req.body.url || '').trim();
    const timeoutMs = Number(req.body.timeoutMs) || 5000;
    if (!name || !isValidHttpUrl(url)) {
      return res.status(400).json({ error: 'Provide a name and a valid http:// or https:// URL' });
    }
    const created = await Endpoint.create({ name, url, timeoutMs });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

app.post('/api/endpoints/:id/check', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid endpoint ID' });
    }
    const endpoint = await Endpoint.findById(req.params.id);
    if (!endpoint) {
      return res.status(404).json({ error: 'Endpoint not found' });
    }

    const start = performance.now();
    let status = 'Failed';
    let statusCode = null;
    let errorMessage = null;

    try {
      const response = await fetch(endpoint.url, {
        signal: AbortSignal.timeout(endpoint.timeoutMs),
      });
      statusCode = response.status;
      if (response.status >= 200 && response.status < 400) {
        status = 'Healthy';
      } else {
        errorMessage = `HTTP ${response.status}`;
      }
      await response.body?.cancel().catch(() => {});
    } catch (err) {
      errorMessage =
        err.name === 'TimeoutError'
          ? `Timed out after ${endpoint.timeoutMs} ms`
          : err.cause?.code || err.message;
    }

    const responseTimeMs = Math.round(performance.now() - start);
    const checkedAt = new Date();

    const check = await CheckHistory.create({
      endpoint: endpoint._id,
      status,
      statusCode,
      responseTimeMs,
      errorMessage,
      checkedAt,
    });

    endpoint.lastStatus = status;
    endpoint.lastStatusCode = statusCode;
    endpoint.lastResponseTimeMs = responseTimeMs;
    endpoint.lastError = errorMessage;
    endpoint.lastCheckedAt = checkedAt;
    await endpoint.save();

    res.json({ endpoint, check });
  } catch (err) {
    next(err);
  }
});

app.get('/api/endpoints/:id/history', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid endpoint ID' });
    }
    const history = await CheckHistory.find({ endpoint: req.params.id })
      .sort({ checkedAt: -1 })
      .limit(25)
      .lean();
    res.json(history);
  } catch (err) {
    next(err);
  }
});

app.delete('/api/endpoints/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid endpoint ID' });
    }
    await Endpoint.findByIdAndDelete(req.params.id);
    await CheckHistory.deleteMany({ endpoint: req.params.id });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

app.use((err, _req, res, _next) => {
  if (err.code === 11000) {
    return res.status(409).json({ error: 'URL is already registered' });
  }
  res.status(500).json({ error: 'Server error' });
});

const PORT = Number(process.env.PORT) || 5000;
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB connected');
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });
