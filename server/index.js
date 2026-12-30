/**
 * server/index.js - Express backend for WCAG / ADA audit framework
 * Implements API endpoints for authentication and automated scanning.
 */
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { pathToFileURL } from 'url';
import { runScan } from '../scanner.js';
import { normalizeAxeResults } from '../normalizer.js';

const app = express();

app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH || '';
const JWT_SECRET = process.env.JWT_SECRET || 'dfd_default_jwt_secret_change_me';

function authenticateToken(req, res, next) {
  const token = req.cookies?.token;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }
    req.user = user;
    next();
  });
}

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  if (username !== ADMIN_USERNAME) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  if (!ADMIN_PASSWORD_HASH) {
    return res.status(503).json({ error: 'Authentication is not configured' });
  }

  let isValid = false;
  try {
    isValid = await bcrypt.compare(password, ADMIN_PASSWORD_HASH);
  } catch {
    isValid = false;
  }

  if (!isValid) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const token = jwt.sign({ username }, JWT_SECRET, { expiresIn: '8h' });
  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 8 * 60 * 60 * 1000
  });

  return res.json({ success: true, user: { username } });
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  return res.json({ success: true });
});

app.get('/api/auth/me', authenticateToken, (req, res) => {
  return res.json({ user: { username: req.user.username } });
});

app.post('/api/audit/scan', authenticateToken, async (req, res) => {
  const { targets } = req.body || {};
  if (!Array.isArray(targets) || targets.length === 0) {
    return res.status(400).json({ error: 'Targets array is required and cannot be empty' });
  }

  const results = [];
  const timestamp = new Date().toISOString();

  for (const target of targets) {
    let scanTarget = target;
    let cleanupTempFile = null;

    try {
      if (target && typeof target === 'object' && target.filename && target.content) {
        const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dfd-audit-'));
        const safeName = path.basename(target.filename);
        const tmpFilePath = path.join(tmpDir, safeName);
        fs.writeFileSync(tmpFilePath, target.content, 'utf8');
        scanTarget = tmpFilePath;
        cleanupTempFile = tmpDir;
      } else if (typeof target === 'string') {
        const trimmed = target.trim();
        const isHttp = /^https?:\/\//i.test(trimmed);
        const isFileUri = /^file:\/\//i.test(trimmed);
        if (!isHttp && !isFileUri) {
          const absPath = path.resolve(process.cwd(), trimmed);
          if (fs.existsSync(absPath)) {
            scanTarget = absPath;
          } else {
            const mockStorePath = path.resolve(process.cwd(), 'tests/mock-store', trimmed);
            if (fs.existsSync(mockStorePath)) {
              scanTarget = mockStorePath;
            }
          }
        }
      }

      const rawScan = await runScan(scanTarget);
      const normalized = normalizeAxeResults(rawScan);
      results.push({
        target: typeof target === 'object' ? target.filename : target,
        status: 'success',
        ...normalized
      });
    } catch (err) {
      results.push({
        target: typeof target === 'object' ? target.filename : target,
        status: 'error',
        error: err.message || 'Scan execution failed'
      });
    } finally {
      if (cleanupTempFile) {
        try {
          fs.rmSync(cleanupTempFile, { recursive: true, force: true });
        } catch {
          // Ignore temp cleanup errors
        }
      }
    }
  }

  return res.json({
    timestamp,
    results
  });
});

const PORT = Number(process.env.PORT) || 3000;
const isDirectRun =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

export default app;