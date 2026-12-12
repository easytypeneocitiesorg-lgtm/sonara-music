import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(__dirname, '..');

export const CONFIG = {
  port: Number(process.env.PORT || 4000),
  host: process.env.HOST || '0.0.0.0',
  env: process.env.NODE_ENV || 'development',
  dbPath: process.env.DATABASE_PATH || path.join(SERVER_ROOT, 'database', 'sonora.db'),
  uploadDir: process.env.UPLOAD_DIR || path.join(SERVER_ROOT, 'uploads'),
  sessionDays: 30,
  maxUploadBytes: 40 * 1024 * 1024,
  allowedAudio: new Set(['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/flac', 'audio/x-flac', 'audio/ogg', 'audio/mp4', 'audio/aac', 'audio/x-m4a']),
  allowedExtensions: new Set(['.mp3', '.wav', '.flac', '.ogg', '.m4a', '.aac']),
  clientDist: path.resolve(SERVER_ROOT, '../client/dist'),
};

fs.mkdirSync(path.dirname(CONFIG.dbPath), { recursive: true });
fs.mkdirSync(path.join(CONFIG.uploadDir, 'audio'), { recursive: true });
fs.mkdirSync(path.join(CONFIG.uploadDir, 'artwork'), { recursive: true });
fs.mkdirSync(path.join(CONFIG.uploadDir, 'user-audio'), { recursive: true });

export const db = new Database(CONFIG.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

export function migrate() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schema);
  const row = db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get();
  if ((row?.v || 0) < 1) {
    db.prepare('INSERT OR IGNORE INTO schema_migrations (version) VALUES (1)').run();
  }
}

/** Wrap a route handler so thrown errors become consistent JSON responses. */
export const asyncRoute = (fn) => (req, res, next) => {
  try {
    const out = fn(req, res, next);
    if (out && typeof out.catch === 'function') out.catch(next);
  } catch (err) {
    next(err);
  }
};

export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code || 'error';
  }
}

export const bad = (msg, code) => new HttpError(400, msg, code);
export const unauthorized = (msg = 'Authentication required') => new HttpError(401, msg, 'unauthorized');
export const forbidden = (msg = 'Not allowed') => new HttpError(403, msg, 'forbidden');
export const notFound = (msg = 'Not found') => new HttpError(404, msg, 'not_found');
