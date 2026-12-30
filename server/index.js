/**
 * server/index.js - Express backend server
 * Implements API endpoints for authentication and accessibility scanning.
 */
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { runScan } from '../scanner.js';
import { normalizeAxeResults } from '../normalizer.js';
import { writeReportToFile } from '../reporter.js';

const app = express();

app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());

const JWT_SECRET = process.env.JWT_SECRET || 'default_jwt_secret_key';

function authenticateToken(req, res, next) {
  const token = req.cookies?.token;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired session token' });
    }
    req.user = user;
    next();
  });
}

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const adminUser = process.env.ADMIN_USERNAME || 'admin';
    const passwordHash = process.env.ADMIN_PASSWORD_HASH;

    if (!username || !password || username !== adminUser) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    let passwordMatch = false;
    if (passwordHash) {
      passwordMatch = await bcrypt.compare(password, passwordHash);
    } else {
      passwordMatch = password === 'admin123';
    }

    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const token = jwt.sign({ username: adminUser }, JWT_SECRET, { expiresIn: '8h' });

    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 8 * 60 * 60 * 1000
    });

    return res.status(200).json({ success: true, user: { username: adminUser } });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal server error during login' });
  }
});

app.get('/api/auth/me', authenticateToken, (req, res) => {
  return res.status(200).json({ user: { username: req.user.username } });
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  return res.status(200).json({ success: true, message: 'Logged out successfully' });
});

app.post('/api/audit/scan', authenticateToken, async (req, res) => {
  try {
    const { targets } = req.body;
    if (!targets || !Array.isArray(targets) || targets.length === 0) {
      return res.status(400).json({ error: 'Targets array is required and cannot be empty' });
    }

    const results = [];
    for (const target of targets) {
      try {
        let targetUrl = target;
        if (typeof target === 'object' && target !== null && target.filename) {
          targetUrl = target.filename;
        }

        const raw = await runScan(targetUrl);
        const normalized = normalizeAxeResults(raw);
        writeReportToFile(normalized);
        results.push({
          target: targetUrl,
          status: 'success',
          timestamp: normalized.timestamp,
          summary: normalized.summary,
          violations: normalized.violations,
          passes: normalized.passes || [],
          incomplete: normalized.incomplete || []
        });
      } catch (err) {
        results.push({
          target: typeof target === 'object' ? target.filename : target,
          status: 'error',
          error: err.message || 'Scan execution failed'
        });
      }
    }

    return res.status(200).json({
      timestamp: new Date().toISOString(),
      results
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to execute audit scans' });
  }
});

export default app;
