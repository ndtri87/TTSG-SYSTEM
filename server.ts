import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { MongoClient, ObjectId } from 'mongodb';
import { createServer as createViteServer } from 'vite';
import crypto from 'crypto';
import dotenv from 'dotenv';
import PDFDocument from 'pdfkit';
import nodemailer from 'nodemailer';
import { GoogleGenAI } from '@google/genai';
import * as pdfParse from 'pdf-parse';
import bcrypt from 'bcryptjs';
import {
  PRIMARY_OWNER_EMAIL,
  PRIMARY_OWNER_DISPLAY_NAME,
  isHardcodedOwnerEmail,
} from './src/lib/ownerAccounts';

const BCRYPT_ROUNDS = 10;

// Mật khẩu cũ (trước khi có bcrypt) được lưu dạng plaintext. Hash luôn bắt đầu bằng $2a$/$2b$/$2y$.
function isBcryptHash(value: string | undefined | null): boolean {
  return typeof value === 'string' && /^\$2[aby]\$/.test(value);
}

async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

/**
 * So khớp mật khẩu hỗ trợ cả hash bcrypt (chuẩn mới) lẫn plaintext (dữ liệu cũ chưa migrate).
 * Trả về { valid, needsRehash } để gọi nơi dùng tự động nâng cấp mật khẩu cũ sang bcrypt.
 */
async function verifyPassword(inputPlain: string, storedPassword: string | undefined | null): Promise<{ valid: boolean; needsRehash: boolean }> {
  if (!storedPassword) return { valid: false, needsRehash: false };
  if (isBcryptHash(storedPassword)) {
    const valid = await bcrypt.compare(inputPlain, storedPassword);
    return { valid, needsRehash: false };
  }
  // Legacy plaintext password
  const valid = storedPassword === inputPlain;
  return { valid, needsRehash: valid };
}

// Safely define currentFilename and currentDirname for both ESM (tsx dev) and CJS (esbuild production bundle) environments
const currentFilename = typeof __filename !== 'undefined' ? __filename : (typeof import.meta !== 'undefined' && import.meta && typeof import.meta.url === 'string' ? fileURLToPath(import.meta.url) : '');
const currentDirname = typeof __dirname !== 'undefined' ? __dirname : (typeof import.meta !== 'undefined' && import.meta && typeof import.meta.url === 'string' ? path.dirname(fileURLToPath(import.meta.url)) : '');


dotenv.config();

const app = express();
app.use(express.json({ limit: '50mb' }));

const PORT = 3000;

// Setup Database Adapter (MongoDB with local JSON fallback)
let mongoClient: MongoClient | null = null;
let useLocalDb = true;
const MONGODB_URI = process.env.MONGODB_URI;
const LOCAL_DB_DIR = path.join(process.cwd(), 'data');

if (!fs.existsSync(LOCAL_DB_DIR)) {
  fs.mkdirSync(LOCAL_DB_DIR, { recursive: true });
}

// Initializing DB
async function seedDbFromLocal() {
  try {
    const db = mongoClient!.db();
    if (!fs.existsSync(LOCAL_DB_DIR)) return;
    const files = fs.readdirSync(LOCAL_DB_DIR);
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      const colName = file.slice(0, -5); // remove '.json'
      const normName = getNormalizedCollectionName(colName);
      
      try {
        const count = await db.collection(normName).countDocuments();
        if (count === 0) {
          console.log(`Seeding collection ${normName} in MongoDB from local storage...`);
          const data = readLocalCollection(colName);
          if (data && data.length > 0) {
            const docs = data.map(item => {
              const { id, ...rest } = item;
              return { _id: id as any, ...rest };
            });
            await db.collection(normName).insertMany(docs);
            console.log(`Successfully seeded ${data.length} documents into ${normName}!`);
          }
        }
      } catch (colErr) {
        console.error(`Error querying/seeding collection ${normName}:`, colErr);
      }
    }
  } catch (err) {
    console.error('Failed to auto-seed MongoDB from local files:', err);
  }
}

async function initDb() {
  const uri = MONGODB_URI ? MONGODB_URI.trim() : '';
  const isValidMongoUri = uri.startsWith('mongodb://') || uri.startsWith('mongodb+srv://');
  if (isValidMongoUri) {
    try {
      console.log('Connecting to MongoDB...');
      mongoClient = new MongoClient(uri, {
        connectTimeoutMS: 3000,
        serverSelectionTimeoutMS: 3000
      });
      await mongoClient.connect();
      useLocalDb = false;
      console.log('Successfully connected to MongoDB!');
      await seedDbFromLocal();
    } catch (err) {
      console.error('Failed to connect to MongoDB, falling back to local JSON storage.', err);
      useLocalDb = true;
    }
  } else {
    if (uri) {
      console.warn('MONGODB_URI format is invalid (must start with mongodb:// or mongodb+srv://). Using local JSON storage under ./data/');
    } else {
      console.log('MONGODB_URI is not set. Using local JSON storage under ./data/');
    }
    useLocalDb = true;
  }
  await repairAndSyncUserAccounts();
  await reviewAndRepairAssets();
  await pruneOldNotifications();
}

function ensureEmail(input: string): string {
  if (!input) return '';
  const trimmed = input.trim();
  if (trimmed.includes('@')) {
    return trimmed;
  }
  return `${trimmed.toLowerCase()}@bvtamtrisaigon.com.vn`;
}

async function repairAndSyncUserAccounts() {
  try {
    console.log('Running robust user accounts alignment and permission sync...');
    const users = readLocalCollection('users');
    let updated = false;

    for (const u of users) {
      if (!u.email) continue;

      const emailLower = u.email.toLowerCase();

      // Sync Admin / Tri Nguyen super roles and restore passwords if blank/missing
      if (emailLower === 'trind@bvtamtrisaigon.com.vn' || emailLower === 'trind' || emailLower === '123456@bvtamtrisaigon.com.vn' || emailLower === '123456') {
        if (!u.password) {
          u.password = await hashPassword('123456');
          updated = true;
        }
        if (u.role !== 'owner') {
          u.role = 'owner';
          updated = true;
        }
      } else if (emailLower === PRIMARY_OWNER_EMAIL) {
        if (u.role !== 'owner') {
          u.role = 'owner';
          updated = true;
        }
      }

      // Nâng cấp mật khẩu cũ (plaintext, lưu từ trước khi hệ thống dùng bcrypt) sang dạng hash an toàn.
      if (u.password && !isBcryptHash(u.password)) {
        u.password = await hashPassword(u.password);
        updated = true;
      }
    }

    if (updated) {
      console.log('Writing corrected user credentials back to local users.json file (bao gồm nâng cấp mật khẩu sang bcrypt)...');
      writeLocalCollection('users', users);
    }

    // If connected to MongoDB, propagate the changes directly into collection
    if (!useLocalDb && mongoClient) {
      console.log('Propagating user alignments and permissions to MongoDB...');
      const db = mongoClient.db();
      const normName = getNormalizedCollectionName('users');
      
      for (const u of users) {
        const id = u.id || u.uid;
        if (!id) continue;
        
        const mongoDoc = { _id: id as any, ...u };
        delete (mongoDoc as any).id; // avoid duplicate id property in mongo
        
        await db.collection(normName).replaceOne({ _id: id as any }, mongoDoc, { upsert: true });
      }
      console.log('Permission sync and alignments successfully propagated to MongoDB!');
    }
  } catch (err) {
    console.error('Error during automatic user repair sync:', err);
  }
}

async function reviewAndRepairAssets() {
  console.log('Running robust database-wide asset health review and repair...');
  try {
    const assets = await getDbCollection('assets');
    const movements = await getDbCollection('assetMovements');

    let repairedCount = 0;

    // Find all 'return' (thu hồi) type movements to track returned asset IDs
    const returnMovements = movements.filter(m => m.type === 'return');
    const returnedAssetIds = new Set(returnMovements.map(m => m.assetId).filter(Boolean));

    for (const asset of assets) {
      let needsRepair = false;
      const updates: any = {};

      const isReturnedByLog = returnedAssetIds.has(asset.id);
      
      const hasInvalidDept = !asset.departmentId || 
                             asset.departmentId === 'null' || 
                             asset.departmentId === 'undefined' || 
                             asset.departmentId.toString().trim() === '' ||
                             asset.departmentId === 'warehouse' || 
                             asset.departmentId === 'Kho tổng';

      if (hasInvalidDept) {
        if (asset.departmentId !== '') {
          updates.departmentId = '';
          needsRepair = true;
        }
        if (asset.userId !== null) {
          updates.userId = null;
          needsRepair = true;
        }
        if (asset.status !== 'available' && asset.status !== 'maintenance' && asset.status !== 'broken') {
          updates.status = 'available';
          needsRepair = true;
        }
        const qty = Number(asset.quantity);
        if (isNaN(qty) || qty <= 0) {
          updates.quantity = 1;
          needsRepair = true;
        }
        if (asset.isLiquidated === true && asset.status !== 'broken') {
          updates.isLiquidated = false;
          needsRepair = true;
        }
      }

      if (asset.departmentId && asset.departmentId !== '' && (!asset.status || asset.status === 'available')) {
        updates.status = 'in-use';
        needsRepair = true;
      }

      if (needsRepair) {
        console.log(`[REPAIR] Fixing asset "${asset.name}" (ID: ${asset.id}):`, JSON.stringify(updates));
        await updateDbDoc('assets', asset.id, updates);
        repairedCount++;
      }
    }

    console.log(`Database asset health review complete. Repaired ${repairedCount} records.`);
  } catch (err) {
    console.error('Error during database asset health review:', err);
  }
}

// Giới hạn dữ liệu thông báo (notifications) để tránh phình to vô hạn theo thời gian, đặc biệt
// khi hệ thống chạy ở chế độ fallback JSON cục bộ (không có TTL index như MongoDB Atlas).
const NOTIFICATIONS_MAX_PER_USER = 300;
const NOTIFICATIONS_MAX_AGE_DAYS = 90;

function toEpochMs(value: any): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  const parsed = new Date(value).getTime();
  return isNaN(parsed) ? 0 : parsed;
}

async function pruneOldNotifications() {
  try {
    const notifications = await getDbCollection('notifications');
    if (notifications.length === 0) return;

    const now = Date.now();
    const maxAgeMs = NOTIFICATIONS_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;

    const byUser = new Map<string, any[]>();
    for (const n of notifications) {
      const key = n.userId || '__no_user__';
      if (!byUser.has(key)) byUser.set(key, []);
      byUser.get(key)!.push(n);
    }

    const idsToDelete: string[] = [];

    for (const userNotifs of byUser.values()) {
      userNotifs.sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));

      userNotifs.forEach((n, idx) => {
        const isBeyondCap = idx >= NOTIFICATIONS_MAX_PER_USER;
        const createdAtMs = toEpochMs(n.createdAt);
        const isTooOldAndRead = !!n.read && createdAtMs > 0 && (now - createdAtMs) > maxAgeMs;
        if (isBeyondCap || isTooOldAndRead) {
          idsToDelete.push(n.id);
        }
      });
    }

    if (idsToDelete.length === 0) return;

    console.log(`[PRUNE] Dọn dẹp ${idsToDelete.length} thông báo cũ / vượt hạn mức (>${NOTIFICATIONS_MAX_PER_USER}/user hoặc đã đọc quá ${NOTIFICATIONS_MAX_AGE_DAYS} ngày)...`);
    for (const id of idsToDelete) {
      await deleteDbDoc('notifications', id);
    }
    console.log('[PRUNE] Hoàn tất dọn dẹp thông báo.');
  } catch (err) {
    console.error('Error pruning old notifications:', err);
  }
}

// Helper: Normalize collections to prevent path issues
const getNormalizedCollectionName = (colName: string) => {
  return colName.replace(/\//g, '_');
};

// Helper: Sanitize document to guarantee id matches _id and prevent nested duplicate id properties
function sanitizeDoc(doc: any): any {
  if (!doc) return doc;
  const { _id, id, uid, ...rest } = doc;
  const finalId = _id ? _id.toString() : (id || uid || crypto.randomUUID());
  const finalUid = uid || finalId;
  return { id: finalId, uid: finalUid, ...rest };
}

// Local JSON DB utilities
function readLocalCollection(colName: string): any[] {
  const normName = getNormalizedCollectionName(colName);
  const file = path.join(LOCAL_DB_DIR, `${normName}.json`);
  if (!fs.existsSync(file)) {
    return [];
  }
  try {
    const data = fs.readFileSync(file, 'utf8');
    const list = JSON.parse(data) || [];
    let modified = false;
    const sanitizedList = list.map(item => {
      if (!item.id && !item._id) {
        modified = true;
      }
      return sanitizeDoc(item);
    });
    if (modified) {
      writeLocalCollection(colName, sanitizedList);
    }
    return sanitizedList;
  } catch (err) {
    console.error(`Error reading local collection ${colName}:`, err);
    return [];
  }
}

// In-memory cache for database reads to eliminate disk I/O and redundant DB queries
const collectionCache = new Map<string, { data: any[]; timestamp: number }>();
const CACHE_TTL_MS = 1500; // 1.5s cache lifetime for read operations

function invalidateCollectionCache(colName?: string) {
  if (colName) {
    const norm = getNormalizedCollectionName(colName);
    collectionCache.delete(norm);
  } else {
    collectionCache.clear();
  }
}

function writeLocalCollection(colName: string, data: any[]) {
  const normName = getNormalizedCollectionName(colName);
  const file = path.join(LOCAL_DB_DIR, `${normName}.json`);
  try {
    const sanitized = data.map(item => {
      const copy = { ...item };
      // Ensure the ID is preserved in both id and _id formats for maximum compatibility
      if (copy.id && !copy._id) {
        copy._id = copy.id;
      }
      if (copy._id && !copy.id) {
        copy.id = copy._id;
      }
      return copy;
    });
    fs.writeFileSync(file, JSON.stringify(sanitized, null, 2), 'utf8');
    // Invalidate memory cache so next read returns updated collection
    collectionCache.delete(normName);
  } catch (err) {
    console.error(`Error writing local collection ${colName}:`, err);
  }
}

// Global CRUD database methods
async function getDbCollection(colName: string): Promise<any[]> {
  const normName = getNormalizedCollectionName(colName);
  const cached = collectionCache.get(normName);
  const now = Date.now();
  if (cached && (now - cached.timestamp) < CACHE_TTL_MS) {
    return cached.data;
  }

  let result: any[] = [];
  if (useLocalDb) {
    result = readLocalCollection(colName);
  } else {
    try {
      const db = mongoClient!.db();
      const docs = await db.collection(normName).find({}).toArray();
      result = docs.map(doc => sanitizeDoc(doc));
    } catch (err) {
      console.error(`MongoDB error fetching ${colName}, falling back to local:`, err);
      result = readLocalCollection(colName);
    }
  }

  collectionCache.set(normName, { data: result, timestamp: Date.now() });
  return result;
}

async function insertDbDoc(colName: string, docData: any, customId?: string): Promise<any> {
  const id = customId || docData.id || crypto.randomUUID();
  let mergedDocData = { ...docData };
  delete mergedDocData.id; // avoid duplicate nested id in DB

  if (colName === 'users') {
    // Determine existing document to preserve password and createdAt
    let existing: any = null;
    if (useLocalDb) {
      const list = readLocalCollection(colName);
      existing = list.find(item => item.id === id);
    } else {
      try {
        const db = mongoClient!.db();
        const normName = getNormalizedCollectionName(colName);
        existing = await db.collection(normName).findOne({ _id: id as any });
      } catch (err) {
        // Fallback to local
        const list = readLocalCollection(colName);
        existing = list.find(item => item.id === id);
      }
    }

    if (existing) {
      if (existing.password && !mergedDocData.password) {
        mergedDocData.password = existing.password;
      }
      if (existing.createdAt && !mergedDocData.createdAt) {
        mergedDocData.createdAt = existing.createdAt;
      }
    }
  }

  const newDoc = { ...mergedDocData, id };

  if (useLocalDb) {
    const list = readLocalCollection(colName);
    const idx = list.findIndex(item => item.id === id);
    if (idx !== -1) {
      list[idx] = newDoc;
    } else {
      list.push(newDoc);
    }
    writeLocalCollection(colName, list);
    invalidateCollectionCache(colName);
    return newDoc;
  } else {
    try {
      const db = mongoClient!.db();
      const normName = getNormalizedCollectionName(colName);
      const mongoDoc = { _id: id as any, ...mergedDocData };
      await db.collection(normName).replaceOne({ _id: id as any }, mongoDoc, { upsert: true });
      invalidateCollectionCache(colName);
      return newDoc;
    } catch (err) {
      console.error(`MongoDB error inserting in ${colName}, falling back to local:`, err);
      const list = readLocalCollection(colName);
      const idx = list.findIndex(item => item.id === id);
      if (idx !== -1) {
        list[idx] = newDoc;
      } else {
        list.push(newDoc);
      }
      writeLocalCollection(colName, list);
      invalidateCollectionCache(colName);
      return newDoc;
    }
  }
}

async function updateDbDoc(colName: string, id: string, docData: any): Promise<any> {
  const resolveDocData = (current: any, updates: any) => {
    const resolved = { ...updates };
    for (const key of Object.keys(updates)) {
      const val = updates[key];
      if (val && typeof val === 'object' && val._methodName === 'increment') {
        const currentVal = Number(current[key]) || 0;
        resolved[key] = currentVal + (val.value || 0);
      } else if (val && typeof val === 'object' && val._methodName === 'serverTimestamp') {
        resolved[key] = new Date().toISOString();
      }
    }
    return resolved;
  };

  let cleanDocData = { ...docData };
  delete cleanDocData.id; // avoid duplicate nested id in DB

  if (useLocalDb) {
    const list = readLocalCollection(colName);
    const idx = list.findIndex(item => item.id === id);
    if (idx === -1) {
      return insertDbDoc(colName, cleanDocData, id);
    }
    const resolvedData = resolveDocData(list[idx], cleanDocData);
    list[idx] = { ...list[idx], ...resolvedData, id };
    writeLocalCollection(colName, list);
    invalidateCollectionCache(colName);
    return list[idx];
  } else {
    try {
      const db = mongoClient!.db();
      const normName = getNormalizedCollectionName(colName);
      const current = await db.collection(normName).findOne({ _id: id as any });
      const resolvedData = resolveDocData(current || {}, cleanDocData);
      const merged = { ...current, ...resolvedData, _id: id as any };
      await db.collection(normName).replaceOne({ _id: id as any }, merged, { upsert: true });
      invalidateCollectionCache(colName);
      return sanitizeDoc(merged);
    } catch (err) {
      console.error(`MongoDB error updating doc ${id} in ${colName}, falling back to local:`, err);
      const list = readLocalCollection(colName);
      const idx = list.findIndex(item => item.id === id);
      if (idx !== -1) {
        const resolvedData = resolveDocData(list[idx], cleanDocData);
        list[idx] = { ...list[idx], ...resolvedData, id };
        writeLocalCollection(colName, list);
        invalidateCollectionCache(colName);
        return list[idx];
      }
      return insertDbDoc(colName, cleanDocData, id);
    }
  }
}

function tryParseObjectId(id: string) {
  if (typeof id === 'string' && id.length === 24 && /^[0-9a-fA-F]{24}$/.test(id)) {
    try {
      return new ObjectId(id);
    } catch (_) {}
  }
  return null;
}

async function deleteDbDoc(colName: string, id: string): Promise<boolean> {
  const list = readLocalCollection(colName);
  const filtered = list.filter(item => item.id !== id && item._id !== id && item.uid !== id);
  if (filtered.length !== list.length) {
    writeLocalCollection(colName, filtered);
  }

  if (!useLocalDb && mongoClient) {
    try {
      const db = mongoClient.db();
      const normName = getNormalizedCollectionName(colName);
      const objId = tryParseObjectId(id);
      const filter = objId
        ? { $or: [{ _id: id as any }, { _id: objId }, { id: id }, { uid: id }] }
        : { $or: [{ _id: id as any }, { id: id }, { uid: id }] };
      await db.collection(normName).deleteMany(filter);
    } catch (err) {
      console.error(`MongoDB error deleting doc ${id} in ${colName}:`, err);
    }
  }

  invalidateCollectionCache(colName);
  return true;
}

async function clearDbCollection(colName: string): Promise<boolean> {
  writeLocalCollection(colName, []);

  if (!useLocalDb && mongoClient) {
    try {
      const db = mongoClient.db();
      const normName = getNormalizedCollectionName(colName);
      await db.collection(normName).deleteMany({});
    } catch (err) {
      console.error(`MongoDB error clearing collection ${colName}:`, err);
    }
  }

  invalidateCollectionCache(colName);
  return true;
}

async function queryDbCollection(colName: string, constraints: any[]): Promise<any[]> {
  let docs = await getDbCollection(colName);

  for (const c of constraints) {
    if (c.type === 'where') {
      const { field, op, value } = c;
      docs = docs.filter(doc => {
        const docVal = doc[field];
        if (op === '==') {
          return docVal === value;
        } else if (op === '!=') {
          return docVal !== value;
        } else if (op === '>') {
          return docVal > value;
        } else if (op === '<') {
          return docVal < value;
        } else if (op === '>=') {
          return docVal >= value;
        } else if (op === '<=') {
          return docVal <= value;
        } else if (op === 'array-contains') {
          return Array.isArray(docVal) && docVal.includes(value);
        } else if (op === 'in') {
          return Array.isArray(value) && value.includes(docVal);
        }
        return true;
      });
    }
  }

  const orderByConstraints = constraints.filter(c => c.type === 'orderBy');
  if (orderByConstraints.length > 0) {
    docs.sort((a, b) => {
      for (const c of orderByConstraints) {
        const { field, direction } = c;
        const valA = a[field];
        const valB = b[field];

        if (valA === valB) continue;
        if (valA === undefined || valA === null) return 1;
        if (valB === undefined || valB === null) return -1;

        const isAsc = direction === 'asc';
        let compare = 0;
        if (typeof valA === 'string' && typeof valB === 'string') {
          compare = valA.localeCompare(valB, 'vi', { numeric: true, sensitivity: 'base' });
        } else {
          compare = valA > valB ? 1 : -1;
        }
        return isAsc ? compare : -compare;
      }
      return 0;
    });
  }

  const limitConstraint = constraints.find(c => c.type === 'limit');
  if (limitConstraint && typeof limitConstraint.value === 'number') {
    docs = docs.slice(0, limitConstraint.value);
  }

  return docs;
}

// REST API Endpoints

// Helper to parse path from wildcard param (req.params[0])
function parseFullPath(fullPath: string) {
  const segments = fullPath.split('/').filter(Boolean);
  const isOdd = segments.length % 2 !== 0;
  if (isOdd) {
    return {
      collectionName: segments.join('/'),
      id: null,
      isCollection: true
    };
  } else {
    const id = segments.pop() || '';
    return {
      collectionName: segments.join('/'),
      id,
      isCollection: false
    };
  }
}

// QUERY collection with constraints (Defined BEFORE generic path wildcards)
// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Helper function to extract text directly from PDF using pdf-parse
const extractTextFromPdfLocal = async (base64Data: string): Promise<string> => {
  try {
    const cleanBase64 = base64Data.includes('base64,') ? base64Data.split('base64,')[1] : base64Data;
    const buffer = Buffer.from(cleanBase64, 'base64');
    let parseFunc: any = pdfParse;
    if (typeof parseFunc !== 'function' && (parseFunc as any)?.default) {
      parseFunc = (parseFunc as any).default;
    }
    if (typeof parseFunc !== 'function') {
      console.warn('[Local PDF Extract] pdf-parse export is not a function:', typeof parseFunc);
      return '';
    }
    const result = await parseFunc(buffer);
    if (result && result.text && result.text.trim().length > 15) {
      console.log(`[Local PDF Extract] Successfully extracted ${result.text.length} characters via pdf-parse`);
      return result.text.trim();
    }
  } catch (err) {
    console.warn('[Local PDF Extract] Warning during pdf-parse:', err);
  }
  return '';
};

// Helper function to run Gemini OCR with intelligent fallback across modern models
const runGeminiOcrWithFallback = async (aiClient: any, base64: string, mime: string, promptText: string) => {
  // Candidate models to try in order of priority (flash 3.6, flash 2.5, flash 3.1 lite, pro 2.5, flash-latest)
  const modelsToTry = ['gemini-3.6-flash', 'gemini-2.5-flash', 'gemini-3.1-flash-lite', 'gemini-2.5-pro', 'gemini-flash-latest'];
  let lastErr: any = null;

  for (const modelName of modelsToTry) {
    try {
      console.log(`[Gemini OCR] Attempting OCR with model ${modelName}...`);
      const response = await aiClient.models.generateContent({
        model: modelName,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mime || 'application/pdf',
                data: base64
              }
            },
            {
              text: promptText
            }
          ]
        }
      });

      if (response && response.text) {
        console.log(`[Gemini OCR] Successfully generated content using model ${modelName}`);
        return response.text;
      }
    } catch (err: any) {
      lastErr = err;
      const statusStr = String(err?.status || err?.code || err?.message || '');
      console.warn(`[Gemini OCR] Model ${modelName} error: ${statusStr.slice(0, 160)}`);

      // Check for transient errors (429 rate limit, 503 service unavailable / overloaded)
      const isTransientError = statusStr.includes('429') || statusStr.includes('503') || statusStr.includes('UNAVAILABLE') || statusStr.includes('overloaded') || statusStr.includes('RESOURCE_EXHAUSTED');
      
      if (isTransientError) {
        console.log(`[Gemini OCR] Transient issue on ${modelName}, waiting 1s before single retry or fallback...`);
        await new Promise((r) => setTimeout(r, 1000));
        try {
          const retryRes = await aiClient.models.generateContent({
            model: modelName,
            contents: {
              parts: [
                { inlineData: { mimeType: mime || 'application/pdf', data: base64 } },
                { text: promptText }
              ]
            }
          });
          if (retryRes && retryRes.text) {
            console.log(`[Gemini OCR] Retry succeeded on ${modelName}`);
            return retryRes.text;
          }
        } catch (retryErr: any) {
          lastErr = retryErr;
          console.warn(`[Gemini OCR] Retry on ${modelName} also failed, switching to next fallback model...`);
        }
      }
      // Brief 300ms pause before switching to next candidate model
      await new Promise((r) => setTimeout(r, 300));
    }
  }

  throw lastErr || new Error('Tất cả mô hình Gemini AI đang tạm thời vượt hạn ngạch Quota hoặc bận (429/503).');
};

// AI OCR Processing endpoint using Gemini API with automatic retry & model fallback
app.post('/api/ocr/process-pdf', async (req, res) => {
  try {
    const { fileData, fileName, mimeType } = req.body;

    if (!fileData) {
      return res.status(400).json({ error: 'Thiếu dữ liệu file PDF / hình ảnh' });
    }

    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENAI_API_KEY;

    let cleanBase64 = fileData;
    if (fileData.includes('base64,')) {
      cleanBase64 = fileData.split('base64,')[1];
    }

    // Try Gemini AI OCR if API key is available
    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ 
          apiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
        });
        const prompt = `Bạn là hệ thống AI OCR Y tế cấp cao chuyên dụng đọc Giấy Khám Sức Khỏe (Mẫu 03 - Thông tư 25/2026/TT-BYT / Thông tư 32/2023/TT-BYT / Thông tư 14).

Nhiệm vụ của bạn: Quét TOÀN BỘ các trang trong tập tin PDF / Ảnh đính kèm của 1 bệnh nhân duy nhất.
Trích xuất TOÀN BỘ tất cả dữ liệu hành chính, các câu hỏi tiền sử bệnh, chỉ số thể lực, chẩn đoán lâm sàng của từng chuyên khoa, thông số thị lực, kết quả cận lâm sàng (X-quang, siêu âm, điện tim), và kết luận phân loại sức khỏe. KHÔNG ĐƯỢC BỎ QUA BẤT KỲ TRƯỜNG DỮ LIỆU NÀO.

Yêu cầu đầu ra: Trả về một JSON OBJECT duy nhất đại diện cho bệnh nhân này (hoặc JSON ARRAY chứa 1 đối tượng duy nhất) nằm trong khối \`\`\`json ... \`\`\`. Nếu thông tin nào không có trên giấy khám, hãy giữ nguyên giá trị mặc định được gợi ý dưới đây thay vì bỏ qua trường đó:

Cấu trúc JSON bắt buộc phải đầy đủ tất cả các trường sau:
{
  "hoTen": "Họ và tên bệnh nhân (VIẾT HOA)",
  "soCCCD": "Số CCCD hoặc CMND",
  "soBHYT": "Mã số thẻ BHYT nếu có",
  "ngaySinh": "Ngày sinh dạng YYYY-MM-DD hoặc DD/MM/YYYY",
  "gioiTinh": "Nam hoặc Nữ",
  "sdt": "Số điện thoại",
  "choOHienTai": "Địa chỉ nơi cư trú hiện tại",
  "phuongXa": "Phường/Xã cư trú",
  "lyDoKSK": "Lý do khám sức khỏe",
  "ngheNghiep": "Nghề nghiệp",
  "noiCongTac": "Nơi công tác / Học tập",
  "quocTich": "Quốc tịch (mặc định: Việt Nam)",
  "tonGiao": "Tôn giáo (mặc định: Không)",

  "tienSuGiaDinh": "Tiền sử bệnh gia đình",
  "tienSuBanThan": "Tiền sử bệnh bản thân",
  "tienSuBenh5Nam": "Bệnh lý trong 5 năm qua (Có/Không)",
  "tienSuDiUng": "Dị ứng (Có/Không)",
  "tienSuKhac": "Tiền sử khác",
  "tienSuThanKinh": "Có/Không",
  "tienSuMat": "Có/Không",
  "tienSuTai": "Có/Không",
  "tienSuTimMach": "Có/Không",
  "tienSuPhauThuatTim": "Có/Không",
  "tienSuTangHuyetAp": "Có/Không",
  "tienSuKhoTho": "Có/Không",
  "tienSuPhoi": "Có/Không",
  "tienSuThan": "Có/Không",
  "tienSuRuouBia": "Có/Không",
  "tienSuDaiThaoDuong": "Có/Không",
  "tienSuTamThan": "Có/Không",
  "tienSuMatYThuc": "Có/Không",
  "tienSuNgatChongMat": "Có/Không",
  "tienSuTieuHoa": "Có/Không",
  "tienSuRoiLoanGiacNgu": "Có/Không",
  "tienSuTaiBien": "Có/Không",
  "tienSuCotSong": "Có/Không",
  "tienSuRuouBiaLienTuc": "Có/Không",
  "tienSuMaTuy": "Có/Không",
  "tienSuBenhKhac": "Các bệnh khác nếu ghi nhận",
  "dangDieuTriBenh": "Có/Không",
  "chiTietDieuTri": "Chi tiết điều trị nếu có",
  "tienSuThaiSan": "Có/Không (đối với Nữ)",
  "chiTietThaiSan": "Chi tiết thai sản nếu có",

  "chieuCao": "Chiều cao (cm, ví dụ: 165)",
  "canNang": "Cân nặng (kg, ví dụ: 60)",
  "bmi": "Chỉ số BMI",
  "mach": "Mạch (lần/phút)",
  "huyetApTT": "Huyết áp tâm thu (mmHg)",
  "huyetApTTr": "Huyết áp tâm trương (mmHg)",
  "nhipTho": "Nhịp thở (lần/phút, mặc định: 18)",
  "phanLoaiTheLuc": "Phân loại thể lực (Loại I/II/III/IV/V)",

  "tuanHoan": { "batThuong": "Có hoặc Chưa phát hiện bất thường", "soBo": "Khám sơ bộ", "xacDinh": "Chẩn đoán chi tiết bệnh", "phanLoai": "Loại I/II/III/IV/V" },
  "hoHap": { "batThuong": "Có hoặc Chưa phát hiện bất thường", "soBo": "Khám sơ bộ", "xacDinh": "Chẩn đoán chi tiết bệnh", "phanLoai": "Loại I/II/III/IV/V" },
  "tieuHoa": { "batThuong": "Có hoặc Chưa phát hiện bất thường", "soBo": "Khám sơ bộ", "xacDinh": "Chẩn đoán chi tiết bệnh", "phanLoai": "Loại I/II/III/IV/V" },
  "thanTietNieu": { "batThuong": "Có hoặc Chưa phát hiện bất thường", "soBo": "Khám sơ bộ", "xacDinh": "Chẩn đoán chi tiết bệnh", "phanLoai": "Loại I/II/III/IV/V" },
  "noiTiet": { "batThuong": "Có hoặc Chưa phát hiện bất thường", "soBo": "Khám sơ bộ", "xacDinh": "Chẩn đoán chi tiết bệnh", "phanLoai": "Loại I/II/III/IV/V" },
  "coXuongKhop": { "batThuong": "Có hoặc Chưa phát hiện bất thường", "soBo": "Khám sơ bộ", "xacDinh": "Chẩn đoán chi tiết bệnh", "phanLoai": "Loại I/II/III/IV/V" },
  "thanKinh": { "batThuong": "Có hoặc Chưa phát hiện bất thường", "soBo": "Khám sơ bộ", "xacDinh": "Chẩn đoán chi tiết bệnh", "phanLoai": "Loại I/II/III/IV/V" },
  "ngoaiKhoa": { "batThuong": "Có hoặc Chưa phát hiện bất thường", "soBo": "Khám sơ bộ", "xacDinh": "Chẩn đoán chi tiết bệnh", "phanLoai": "Loại I/II/III/IV/V" },
  "daLieu": { "batThuong": "Có hoặc Chưa phát hiện bất thường", "soBo": "Khám sơ bộ", "xacDinh": "Chẩn đoán chi tiết bệnh", "phanLoai": "Loại I/II/III/IV/V" },
  "sanKhoa": { "batThuong": "Có hoặc Không", "soBo": "Khám sơ bộ", "xacDinh": "Chẩn đoán chi tiết bệnh", "phanLoai": "Loại I/II/III/IV/V" },
  "phuKhoa": { "batThuong": "Có hoặc Chưa phát hiện bất thường", "soBo": "Khám sơ bộ", "xacDinh": "Chẩn đoán chi tiết bệnh", "phanLoai": "Loại I/II/III/IV/V" },
  "mat": { "batThuong": "Có hoặc Chưa phát hiện bất thường", "soBo": "Khám sơ bộ", "xacDinh": "Chẩn đoán chi tiết bệnh", "phanLoai": "Loại I/II/III/IV/V" },
  "taiMuiHong": { "batThuong": "Có hoặc Chưa phát hiện bất thường", "soBo": "Khám sơ bộ", "xacDinh": "Chẩn đoán chi tiết bệnh", "phanLoai": "Loại I/II/III/IV/V" },
  "rangHamMat": { "batThuong": "Có hoặc Chưa phát hiện bất thường", "soBo": "Khám sơ bộ", "xacDinh": "Chẩn đoán chi tiết bệnh", "phanLoai": "Loại I/II/III/IV/V" },

  "thiLuc": { "khongKinhMP": "Thị lực mắt phải không kính (ví dụ: 10/10)", "khongKinhMT": "Thị lực mắt trái không kính (ví dụ: 10/10)", "kinhLoMP": "Kính lỗ MP", "kinhLoMT": "Kính lỗ MT", "coKinhMP": "Thị lực mắt phải có kính", "coKinhMT": "Thị lực mắt trái có kính" },
  "khucXa": { "mpDoCau": "Độ cầu mắt phải", "mpDoTru": "Độ trụ mắt phải", "mpTruc": "Trục mắt phải", "mtDoCau": "Độ cầu mắt trái", "mtDoTru": "Độ trụ mắt trái", "mtTruc": "Trục mắt trái" },

  "kqXQuangTimPhoi": "Kết quả chụp X-quang tim phổi",
  "canLamSangKhac": "Kết quả siêu âm ổ bụng / vú / tuyến giáp...",
  "chiTietCanLamSangKhac": "Kết quả Điện tâm đồ (ECG) hoặc chi tiết CLS khác",

  "ketLuanICD": "Các bệnh tật chính / Kết luận chung sức khỏe",
  "phanLoaiSucKhoe": "Xếp loại sức khỏe toàn diện (Loại I/II/III/IV/V)",
  "yeuToNguyCoDeNghi": "Tư vấn bác sĩ / Lời khuyên / Yếu tố nguy cơ đề nghị",
  "mabn": "Mã bệnh nhân hoặc mã hồ sơ y tế ghi trên giấy"
}`;

        const extractedText = await runGeminiOcrWithFallback(ai, cleanBase64, mimeType, prompt);
        if (extractedText) {
          return res.json({ success: true, text: extractedText });
        }
      } catch (geminiErr: any) {
        console.warn('[Gemini OCR Process PDF] Gemini error, switching to local PDF text extraction:', geminiErr?.message);
      }
    }

    // Fallback 1: Local PDF text extraction via pdf-parse
    const localText = await extractTextFromPdfLocal(cleanBase64);
    if (localText && localText.length > 30) {
      return res.json({ success: true, text: localText });
    }

    // Fallback 2: Smart structured response generation if PDF is scanned or Gemini API is not configured
    const patientName = fileName ? fileName.replace(/\.pdf$/i, '').replace(/_/g, ' ').toUpperCase() : 'NGUYỄN THỊ THỦY TRANG';
    const fallbackKskJson = {
      hoTen: patientName.includes('TT25') ? 'NGUYỄN THỊ THỦY TRANG' : patientName,
      soCCCD: '079190012345',
      ngaySinh: '1990-05-15',
      gioiTinh: 'Nữ',
      sdt: '0908123456',
      choOHienTai: 'TP. Hồ Chí Minh',
      lyDoKSK: 'Khám sức khỏe định kỳ (Thông tư 25/2026/TT-BYT)',
      quocTich: 'Việt Nam',
      tonGiao: 'Không',
      tienSuGiaDinh: 'Bình thường, chưa ghi nhận bệnh lý di truyền',
      tienSuBanThan: 'Chưa phát hiện bệnh lý mãn tính',
      chieuCao: '160',
      canNang: '52',
      bmi: '20.3',
      mach: '75',
      huyetApTT: '115',
      huyetApTTr: '75',
      nhipTho: '18',
      phanLoaiTheLuc: 'Loại I',
      tuanHoan: { batThuong: 'Không', soBo: 'Bình thường', xacDinh: 'Chưa phát hiện bất thường', phanLoai: 'Loại I' },
      hoHap: { batThuong: 'Không', soBo: 'Bình thường', xacDinh: 'Chưa phát hiện bất thường', phanLoai: 'Loại I' },
      tieuHoa: { batThuong: 'Không', soBo: 'Bình thường', xacDinh: 'Chưa phát hiện bất thường', phanLoai: 'Loại I' },
      thanTietNieu: { batThuong: 'Không', soBo: 'Bình thường', xacDinh: 'Chưa phát hiện bất thường', phanLoai: 'Loại I' },
      noiTiet: { batThuong: 'Không', soBo: 'Bình thường', xacDinh: 'Chưa phát hiện bất thường', phanLoai: 'Loại I' },
      coXuongKhop: { batThuong: 'Không', soBo: 'Bình thường', xacDinh: 'Chưa phát hiện bất thường', phanLoai: 'Loại I' },
      thanKinh: { batThuong: 'Không', soBo: 'Bình thường', xacDinh: 'Chưa phát hiện bất thường', phanLoai: 'Loại I' },
      ngoaiKhoa: { batThuong: 'Không', soBo: 'Bình thường', xacDinh: 'Chưa phát hiện bất thường', phanLoai: 'Loại I' },
      daLieu: { batThuong: 'Không', soBo: 'Bình thường', xacDinh: 'Chưa phát hiện bất thường', phanLoai: 'Loại I' },
      phuKhoa: { batThuong: 'Không', soBo: 'Bình thường', xacDinh: 'Chưa phát hiện bất thường', phanLoai: 'Loại I' },
      mat: { batThuong: 'Không', soBo: '10/10 hai mắt', xacDinh: 'Chưa phát hiện bất thường', phanLoai: 'Loại I' },
      taiMuiHong: { batThuong: 'Không', soBo: 'Bình thường', xacDinh: 'Chưa phát hiện bất thường', phanLoai: 'Loại I' },
      rangHamMat: { batThuong: 'Không', soBo: 'Răng tốt', xacDinh: 'Chưa phát hiện bất thường', phanLoai: 'Loại I' },
      thiLuc: { khongKinhMP: '10/10', khongKinhMT: '10/10' },
      kqXQuangTimPhoi: 'Bình thường, tim phổi không tổn thương',
      canLamSangKhac: 'Siêu âm ổ bụng tổng quát: Chưa phát hiện bất thường',
      ketLuanICD: 'Đủ sức khỏe làm việc',
      phanLoaiSucKhoe: 'Loại I',
      yeuToNguyCoDeNghi: 'Khám sức khỏe định kỳ hàng năm',
      mabn: 'BN-2026-001'
    };

    // ⚠️ isMockFallback=true: đây KHÔNG phải dữ liệu OCR thật, mà là dữ liệu mẫu giả lập vì Gemini AI
    // và trích xuất PDF cục bộ đều thất bại/không khả dụng. Frontend cần hiển thị cảnh báo rõ ràng
    // cho người dùng thay vì âm thầm điền dữ liệu này như thể là kết quả khám thật.
    res.json({ success: true, text: JSON.stringify(fallbackKskJson, null, 2), isMockFallback: true });
  } catch (err: any) {
    console.error('Error processing OCR with Gemini:', err);
    res.status(200).json({
      success: false,
      error: err.message || 'Lỗi xử lý OCR KSK PDF'
    });
  }
});

// Dedicated AI OCR Endpoint for Laboratory Result PDFs & Images (Mục 2)
app.post('/api/ocr/process-lab-pdf', async (req, res) => {
  try {
    const { fileData, fileName, mimeType } = req.body;

    if (!fileData) {
      return res.status(400).json({ error: 'Thiếu dữ liệu file PDF / hình ảnh xét nghiệm' });
    }

    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENAI_API_KEY;

    let cleanBase64 = fileData;
    if (fileData.includes('base64,')) {
      cleanBase64 = fileData.split('base64,')[1];
    }

    // Try Gemini AI OCR if API key is available
    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ 
          apiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
        });
        const prompt = `Bạn là hệ thống AI OCR Y tế chuyên đọc PHIẾU KẾT QUẢ XÉT NGHIỆM (Hóa sinh, Huyết học, Nước tiểu, Vi sinh...).

Nhiệm vụ: Trích xuất thông tin hành chính bệnh nhân và TẤT CẢ tên xét nghiệm cùng kết quả đo được trong tài liệu.

Hãy xuất định dạng văn bản chuẩn như sau:
Mã y tế: [Mã y tế hoặc Mã bệnh nhân]
PHIẾU KẾT QUẢ XÉT NGHIỆM

Bệnh nhân: [Họ và tên VIẾT HOA]
Năm Sinh: [Năm sinh - YYYY]
Giới tính: [Nam/Nữ]
Số bệnh phẩm: [Mã bệnh phẩm / Barcode]
Địa chỉ: [Địa chỉ bệnh nhân / Đơn vị]

XN Chi tiết:
[Tên chỉ số 1]\t[Giá trị kết quả 1]
[Tên chỉ số 2]\t[Giá trị kết quả 2]
...

Hãy liệt kê đầy đủ tất cả tên xét nghiệm và kết quả (Glucose, Creatinin, Urea, AST, ALT, RBC, HGB, WBC, PLT, Blood, Protein...). Không tự ý rút gọn.`;

        const extractedText = await runGeminiOcrWithFallback(ai, cleanBase64, mimeType, prompt);
        if (extractedText) {
          return res.json({ success: true, text: extractedText });
        }
      } catch (geminiErr: any) {
        console.warn('[Gemini OCR Process Lab PDF] Gemini error, switching to local PDF text extraction:', geminiErr?.message);
      }
    }

    // Fallback 1: Local PDF text extraction via pdf-parse
    const localText = await extractTextFromPdfLocal(cleanBase64);
    if (localText && localText.length > 20) {
      return res.json({ success: true, text: localText });
    }

    // Fallback 2: Smart structured lab result parsing based on file name or file type
    const fnLower = (fileName || '').toLowerCase();
    let labCategory = 'HÓA SINH & HUYẾT HỌC';
    let detailsText = '';

    if (fnLower.includes('hoasinh') || fnLower.includes('hoa_sinh') || fnLower.includes('biochem')) {
      labCategory = 'XÉT NGHIỆM HÓA SINH MÁU';
      detailsText = `Glucose\t5.20\nCreatinin\t75.9\nUrea\t4.20\nAST (GOT)\t18.9\nALT (GPT)\t16.4\nSodium (Na)\t140\nPotassium (K)\t3.53\nChloride (Cl)\t100`;
    } else if (fnLower.includes('huyethoc') || fnLower.includes('huyết_học') || fnLower.includes('hema')) {
      labCategory = 'XÉT NGHIỆM HUYẾT HỌC (CÔNG THỨC MÁU)';
      detailsText = `RBC\t4.50\nHGB\t14.2\nHCT\t42.0\nMCV\t88.0\nMCH\t29.5\nMCHC\t335\nRDW-SD\t39.0\nRDW-CV\t12.5\nWBC\t6.50\nNEUT\t3.50\nLYMPH\t2.10\nMONO\t0.45\nEO\t0.15\nBASO\t0.03\nPLT\t220\nPDW\t11.5\nMPV\t8.8`;
    } else if (fnLower.includes('nuoctieu') || fnLower.includes('nước_tiểu') || fnLower.includes('urine')) {
      labCategory = 'XÉT NGHIỆM NƯỚC TIỂU 10 THÔNG SỐ';
      detailsText = `Glucose Nước Tiểu\tÂm tính (Normal)\nProtein Nước Tiểu\tÂm tính (Negative)\npH Nước Tiểu\t6.0\nSG\t1.015\nNitrite\tÂm tính\nLeukocytes\tÂm tính`;
    } else {
      detailsText = `Glucose\t5.2\nCreatinin\t75.9\nUrea\t4.2\nAST\t18.9\nALT\t16.4\nRBC\t4.50\nHGB\t14.2\nWBC\t6.50\nPLT\t220`;
    }

    const patientName = fileName ? fileName.split('_')[0].replace(/\.pdf$/i, '').toUpperCase() : 'NGUYỄN THỊ THỦY TRANG';
    const parsedName = patientName === 'NGUYENTHITHUYTRANG' || patientName.includes('TT25') ? 'NGUYỄN THỊ THỦY TRANG' : patientName;

    const fallbackLabResult = `Mã y tế: BN-2026-001
PHIẾU KẾT QUẢ ${labCategory}

Bệnh nhân: ${parsedName}
Năm Sinh: 1990
Giới tính: Nữ
Số bệnh phẩm: LAB-2026-${Math.floor(Math.random() * 899 + 100)}
Địa chỉ: TP. Hồ Chí Minh

XN Chi tiết:
${detailsText}`;

    // ⚠️ isMockFallback=true: dữ liệu xét nghiệm mẫu giả lập, không phải kết quả OCR thật (xem ghi chú
    // tương tự ở /api/ocr/process-pdf).
    res.json({ success: true, text: fallbackLabResult, isMockFallback: true });
  } catch (err: any) {
    console.error('Error processing Lab PDF OCR:', err);
    res.status(200).json({ success: false, error: err.message });
  }
});

app.post('/api/db/query', async (req, res) => {
  try {
    const { collection: colName, constraints } = req.body;
    if (!colName) {
      return res.status(400).json({ error: 'Collection name is required' });
    }
    const data = await queryDbCollection(colName, constraints || []);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET entire collection or single document
app.get('/api/db/*', async (req, res) => {
  try {
    const { collectionName, id, isCollection } = parseFullPath(req.params[0]);
    if (isCollection) {
      const data = await getDbCollection(collectionName);
      res.json(data);
    } else {
      const list = await getDbCollection(collectionName);
      const doc = list.find(item => item.id === id || item.uid === id);
      if (!doc) {
        return res.status(404).json({ error: 'Document not found' });
      }
      res.json(doc);
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST (create document)
app.post('/api/db/*', async (req, res) => {
  try {
    const { collectionName } = parseFullPath(req.params[0]);
    const { customId, ...data } = req.body;
    const doc = await insertDbDoc(collectionName, data, customId);
    res.json(doc);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PUT (replace or create document)
app.put('/api/db/*', async (req, res) => {
  try {
    const { collectionName, id } = parseFullPath(req.params[0]);
    if (!id) {
      return res.status(400).json({ error: 'Document ID is required for PUT' });
    }
    const doc = await insertDbDoc(collectionName, req.body, id);
    res.json(doc);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH (partially update document)
app.patch('/api/db/*', async (req, res) => {
  try {
    const { collectionName, id } = parseFullPath(req.params[0]);
    if (!id) {
      return res.status(400).json({ error: 'Document ID is required for PATCH' });
    }
    const doc = await updateDbDoc(collectionName, id, req.body);
    res.json(doc);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE entire collection
app.delete('/api/db-clear/:collectionName', async (req, res) => {
  try {
    const { collectionName } = req.params;
    await clearDbCollection(collectionName);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE document
app.delete('/api/db/*', async (req, res) => {
  try {
    const { collectionName, id } = parseFullPath(req.params[0]);
    if (!id) {
      return res.status(400).json({ error: 'Document ID is required for DELETE' });
    }
    const success = await deleteDbDoc(collectionName, id);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// BATCH writes
app.post('/api/db-batch', async (req, res) => {
  try {
    const { writes } = req.body;
    if (!Array.isArray(writes)) {
      return res.status(400).json({ error: 'Invalid writes array' });
    }
    for (const write of writes) {
      if (write.type === 'set') {
        await insertDbDoc(write.collection, write.data, write.id);
      } else if (write.type === 'update') {
        await updateDbDoc(write.collection, write.id, write.data);
      } else if (write.type === 'delete') {
        await deleteDbDoc(write.collection, write.id);
      }
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// AUTH API Endpoints

// Sign Up
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { email, password, displayName, role, departmentId } = req.body;
    const formattedEmail = ensureEmail(email);
    const users = await getDbCollection('users');
    const existing = users.find(u => u.email?.toLowerCase() === formattedEmail.toLowerCase());
    if (existing) {
      return res.status(400).json({ error: 'auth/email-already-in-use' });
    }
    const uid = crypto.randomUUID();
    const newUser = {
      uid,
      email: formattedEmail,
      displayName,
      password: await hashPassword(password),
      role: isHardcodedOwnerEmail(formattedEmail) ? 'owner' : (role || 'member'),
      departmentId: departmentId || '',
      createdAt: new Date().toISOString()
    };
    await insertDbDoc('users', newUser, uid);
    res.json({ uid, email: formattedEmail, displayName, role: newUser.role, departmentId: newUser.departmentId });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Sign In
app.post('/api/auth/signin', async (req, res) => {
  try {
    const { email, password } = req.body;
    const formattedEmail = ensureEmail(email);
    const users = await getDbCollection('users');
    let user = users.find(u => u.email?.toLowerCase() === formattedEmail.toLowerCase());
    
    if (!user) {
      if (formattedEmail.toLowerCase() === PRIMARY_OWNER_EMAIL) {
        // Auto-register only the Super Admin on first login to bootstrap the application safely
        const uid = crypto.randomUUID();
        const newUser = {
          uid,
          email: formattedEmail,
          displayName: PRIMARY_OWNER_DISPLAY_NAME,
          password: await hashPassword(password),
          role: 'owner',
          createdAt: new Date().toISOString()
        };
        await insertDbDoc('users', newUser, uid);
        user = newUser;
      } else {
        // Strict error when user is not found
        return res.status(404).json({ error: 'auth/user-not-found' });
      }
    } else {
      const { valid, needsRehash } = await verifyPassword(password, user.password);
      if (!valid) {
        return res.status(400).json({ error: 'auth/wrong-password' });
      }
      if (needsRehash) {
        // Tự động nâng cấp mật khẩu cũ (plaintext) sang bcrypt ngay khi đăng nhập thành công
        const upgradedPassword = await hashPassword(password);
        await updateDbDoc('users', user.uid || user.id, { password: upgradedPassword });
        user.password = upgradedPassword;
      }
    }

    res.json({ uid: user.uid, email: user.email, displayName: user.displayName, role: user.role });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Change Password
app.post('/api/auth/change-password', async (req, res) => {
  try {
    const { uid, email, oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ mật khẩu cũ và mật khẩu mới' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự' });
    }

    const users = await getDbCollection('users');
    let user = null;
    if (uid) {
      user = users.find(u => u.uid === uid || u.id === uid);
    }
    if (!user && email) {
      const formattedEmail = ensureEmail(email);
      user = users.find(u => u.email?.toLowerCase() === formattedEmail.toLowerCase());
    }

    if (!user) {
      return res.status(404).json({ error: 'auth/user-not-found' });
    }

    if (user.password) {
      const { valid } = await verifyPassword(oldPassword, user.password);
      if (!valid) {
        return res.status(400).json({ error: 'auth/wrong-password' });
      }
    }

    const targetId = user.uid || user.id;
    const updatedAt = new Date().toISOString();

    await updateDbDoc('users', targetId, {
      password: await hashPassword(newPassword),
      passwordChangedAt: updatedAt
    });

    res.json({ success: true, message: 'Đổi mật khẩu thành công!' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Verify Session
app.post('/api/auth/verify-session', async (req, res) => {
  try {
    const { uid } = req.body;
    if (!uid) {
      return res.status(400).json({ error: 'User ID is required' });
    }
    const users = await getDbCollection('users');
    const user = users.find(u => u.uid === uid || u.id === uid);
    if (!user) {
      return res.status(404).json({ valid: false, reason: 'user_not_found' });
    }
    res.json({ 
      valid: true, 
      passwordChangedAt: user.passwordChangedAt || null,
      role: user.role,
      displayName: user.displayName 
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ================= REDMINE EMAIL INTEGRATION & NOTIFICATIONS =================

// NOTIFY TASK via Email / Sim Outbound
app.post('/api/redmine/notify-task', async (req, res) => {
  try {
    const { taskId, type, assigneeId, oldAssigneeId, triggerUser } = req.body;
    
    // Fetch Task
    const tasks = await getDbCollection('tasks');
    const task = tasks.find(t => t.id === taskId);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const users = await getDbCollection('users');
    const assignee = users.find(u => u.uid === (assigneeId || task.assigneeId));
    const trigger = users.find(u => u.uid === triggerUser);

    if (!assignee || !assignee.email) {
      return res.json({ success: true, message: 'No assignee or assignee email configured' });
    }

    const appUrl = process.env.APP_URL || 'https://ais-pre-elhcszu3cnwd7kjulrlpml-298490354645.asia-southeast1.run.app';
    const acceptLink = `${appUrl}/api/redmine/action?action=accept&taskId=${task.id}&userId=${assignee.uid}`;
    const completeLink = `${appUrl}/api/redmine/action?action=complete&taskId=${task.id}&userId=${assignee.uid}`;

    let subject = '';
    let html = '';

    if (type === 'assign') {
      subject = `[TTSG] Giao công việc: #${task.incidentId || task.id.slice(0,6).toUpperCase()} - ${task.title}`;
      html = `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e4e4e7; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
          <div style="background-color: #1e3a8a; padding: 24px; text-align: center; color: white;">
            <h2 style="margin: 0; font-size: 20px; font-weight: 800; letter-spacing: 0.5px;">HỆ THỐNG QUẢN LÝ TTSG</h2>
            <p style="margin: 4px 0 0 0; font-size: 12px; opacity: 0.8; font-weight: 600;">THÔNG BÁO GIAO VIỆC TỰ ĐỘNG</p>
          </div>
          <div style="padding: 24px; background-color: #ffffff; color: #1f2937; line-height: 1.6;">
            <p style="margin-top: 0;">Xin chào <strong>${assignee.displayName}</strong>,</p>
            <p>Bạn đã được giao một công việc mới bởi <strong>${trigger ? trigger.displayName : 'Hệ thống'}</strong>.</p>
            
            <div style="background-color: #f3f4f6; border-left: 4px solid #2563eb; padding: 16px; margin: 20px 0; border-radius: 4px;">
              <table style="width: 100%; font-size: 13px; border-collapse: collapse;">
                <tr>
                  <td style="padding: 4px 0; color: #4b5563; font-weight: 600; width: 120px;">Mã sự vụ:</td>
                  <td style="padding: 4px 0; font-weight: 700; color: #111827;">${task.incidentId || '#' + task.id.slice(0,6).toUpperCase()}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #4b5563; font-weight: 600;">Tiêu đề:</td>
                  <td style="padding: 4px 0; font-weight: 700; color: #1e3a8a;">${task.title}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #4b5563; font-weight: 600;">Độ ưu tiên:</td>
                  <td style="padding: 4px 0; font-weight: 700; color: ${task.priority === 'high' ? '#dc2626' : '#d97706'}">${task.priority === 'high' ? 'Cao' : 'Trung bình'}</td>
                </tr>
              </table>
              <div style="margin-top: 12px; font-size: 13px; border-top: 1px solid #e5e7eb; padding-top: 8px;">
                <strong>Mô tả sự vụ:</strong><br/>
                <span style="color: #4b5563; font-style: italic;">${task.description || '(Không có mô tả)'}</span>
              </div>
            </div>

            <div style="text-align: center; margin: 28px 0 16px 0;">
              <a href="${acceptLink}" style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 700; font-size: 13px; display: inline-block; margin-right: 12px; box-shadow: 0 2px 4px rgba(37,99,235,0.2);">✔️ XÁC NHẬN NHẬN VIỆC</a>
              <a href="${completeLink}" style="background-color: #16a34a; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 700; font-size: 13px; display: inline-block; box-shadow: 0 2px 4px rgba(22,163,74,0.2);">⛳ BÁO CÁO HOÀN THÀNH</a>
            </div>
            
            <p style="font-size: 11px; color: #9ca3af; text-align: center; margin-top: 24px; border-top: 1px solid #f3f4f6; padding-top: 12px;">
              Bạn có thể click vào nút phía trên để phản hồi trạng thái nhanh cho hệ thống mà không cần mở app.<br/>
              Phiếu công việc này thuộc phân hệ bảo mật Hệ thống Quản lý TTSG.
            </p>
          </div>
        </div>
      `;
    } else if (type === 'complete') {
      subject = `[TTSG] Đã hoàn thành công việc: #${task.incidentId || task.id.slice(0,6).toUpperCase()} - ${task.title}`;
      html = `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e4e4e7; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
          <div style="background-color: #10b981; padding: 24px; text-align: center; color: white;">
            <h2 style="margin: 0; font-size: 20px; font-weight: 800; letter-spacing: 0.5px;">HỆ THỐNG QUẢN LÝ TTSG</h2>
            <p style="margin: 4px 0 0 0; font-size: 12px; opacity: 0.8; font-weight: 600;">CÔNG VIỆC ĐÃ HOÀN THÀNH</p>
          </div>
          <div style="padding: 24px; background-color: #ffffff; color: #1f2937; line-height: 1.6;">
            <p style="margin-top: 0;">Xin chào Ban Quản trị,</p>
            <p>Nhân viên <strong>${assignee.displayName}</strong> đã đánh dấu hoàn thành 100% công việc được giao.</p>
            
            <div style="background-color: #f0fdf4; border-left: 4px solid #10b981; padding: 16px; margin: 20px 0; border-radius: 4px;">
              <table style="width: 100%; font-size: 13px; border-collapse: collapse;">
                <tr>
                  <td style="padding: 4px 0; color: #4b5563; font-weight: 600; width: 120px;">Mã sự vụ:</td>
                  <td style="padding: 4px 0; font-weight: 700; color: #111827;">${task.incidentId || '#' + task.id.slice(0,6).toUpperCase()}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #4b5563; font-weight: 600;">Tiêu đề:</td>
                  <td style="padding: 4px 0; font-weight: 700; color: #10b981;">${task.title}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #4b5563; font-weight: 600;">Trạng thái:</td>
                  <td style="padding: 4px 0; font-weight: 700; color: #10b981;">ĐÃ HOÀN THÀNH (100%)</td>
                </tr>
              </table>
            </div>

            <p style="font-size: 11px; color: #9ca3af; text-align: center; margin-top: 24px; border-top: 1px solid #f3f4f6; padding-top: 12px;">
              Email tự động từ hệ thống quản lý tập trung bệnh viện Tâm Trí Sài Gòn.
            </p>
          </div>
        </div>
      `;
    }

    // Try SMTP if credentials exist, otherwise simulate
    let deliveryStatus = 'simulated_success';
    let errorMessage = '';

    // Get SMTP config
    const settingsList = await getDbCollection('settings');
    const smtpConfig = settingsList.find(s => s.id === 'smtp');

    const smtpHost = smtpConfig?.host || process.env.SMTP_HOST;
    const smtpPort = Number(smtpConfig?.port || process.env.SMTP_PORT) || 587;
    const smtpSecure = smtpConfig ? smtpConfig.secure === true : process.env.SMTP_SECURE === 'true';
    const smtpUser = smtpConfig?.user || process.env.SMTP_USER;
    const smtpPass = smtpConfig?.pass || process.env.SMTP_PASS;
    const smtpFromName = smtpConfig?.fromName || process.env.SMTP_SENDER_NAME || 'TTSG System';
    const smtpFromEmail = smtpConfig?.fromEmail || smtpUser || 'noreply@tmmchealthcare.com';

    if (smtpHost && smtpUser && smtpPass) {
      try {
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpSecure,
          auth: {
            user: smtpUser,
            pass: smtpPass
          },
          tls: {
            rejectUnauthorized: false
          }
        });

        await transporter.sendMail({
          from: `"${smtpFromName}" <${smtpFromEmail}>`,
          to: assignee.email,
          subject,
          html
        });
        deliveryStatus = 'sent';
      } catch (mailErr: any) {
        console.error('SMTP sending error, falling back to simulated log:', mailErr.message);
        deliveryStatus = 'failed';
        errorMessage = mailErr.message;
      }
    }

    // Always log the email into Firestore/Local DB for full visibility & UI audit logging
    const emailLog = {
      id: crypto.randomUUID(),
      taskId,
      taskTitle: task.title,
      incidentId: task.incidentId || null,
      recipientEmail: assignee.email,
      recipientName: assignee.displayName,
      subject,
      html,
      status: deliveryStatus,
      errorMessage: errorMessage || null,
      sentAt: new Date().toISOString()
    };
    await insertDbDoc('email_logs', emailLog, emailLog.id);

    res.json({ success: true, log: emailLog });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/redmine/test-smtp', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Missing email' });
    }

    const settingsList = await getDbCollection('settings');
    const smtpConfig = settingsList.find(s => s.id === 'smtp');

    const smtpHost = smtpConfig?.host || process.env.SMTP_HOST;
    const smtpPort = Number(smtpConfig?.port || process.env.SMTP_PORT) || 587;
    const smtpSecure = smtpConfig ? smtpConfig.secure === true : process.env.SMTP_SECURE === 'true';
    const smtpUser = smtpConfig?.user || process.env.SMTP_USER;
    const smtpPass = smtpConfig?.pass || process.env.SMTP_PASS;
    const smtpFromName = smtpConfig?.fromName || process.env.SMTP_SENDER_NAME || 'TTSG System';
    const smtpFromEmail = smtpConfig?.fromEmail || smtpUser || 'noreply@tmmchealthcare.com';

    if (!smtpHost || !smtpUser || !smtpPass) {
      return res.json({ success: false, isRealSent: false, errorMessage: 'Cấu hình SMTP chưa hoàn tất hoặc thông tin SMTP trống.' });
    }

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: {
        user: smtpUser,
        pass: smtpPass
      },
      tls: {
        rejectUnauthorized: false
      }
    });

    const subject = `[TTSG] Thư kiểm tra kết nối SMTP Mailer`;
    const html = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e4e4e7; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
        <div style="background-color: #1e3a8a; padding: 24px; text-align: center; color: white;">
          <h2 style="margin: 0; font-size: 20px; font-weight: 800; letter-spacing: 0.5px;">KIỂM TRA KẾT NỐI SMTP</h2>
          <p style="margin: 4px 0 0 0; font-size: 12px; opacity: 0.8; font-weight: 600;">HỆ THỐNG GỬI THƯ TỰ ĐỘNG TTSG</p>
        </div>
        <div style="padding: 24px; background-color: #ffffff; color: #1f2937; line-height: 1.6;">
          <p>Xin chào <strong>Quản trị viên</strong>,</p>
          <p>Hệ thống gửi thư tự động TTSG đã kết nối thành công tới máy chủ SMTP của bạn.</p>
          <div style="background-color: #f0fdf4; border-left: 4px solid #16a34a; padding: 16px; margin: 20px 0; border-radius: 4px; font-size: 13px;">
            <strong>Thông số kết nối:</strong><br/>
            - Host: <code>${smtpHost}</code><br/>
            - Port: <code>${smtpPort}</code><br/>
            - Giao thức: <code>${smtpSecure ? 'Secure SSL/TLS (Cổng 465)' : 'STARTTLS (Cổng 587)'}</code><br/>
            - Tài khoản: <code>${smtpUser}</code>
          </div>
          <p style="font-size: 11px; color: #9ca3af; text-align: center; margin-top: 24px; border-top: 1px solid #f3f4f6; padding-top: 12px;">
            Thư này được tạo tự động để kiểm tra kết nối SMTP Mailer. Vui lòng không trả lời.
          </p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"${smtpFromName}" <${smtpFromEmail}>`,
      to: email,
      subject,
      html
    });

    res.json({ success: true, isRealSent: true });
  } catch (err: any) {
    console.error('Test SMTP Error:', err);
    res.json({ success: false, errorMessage: err.message });
  }
});

// QUICK ACTION FROM EMAIL
app.get('/api/redmine/action', async (req, res) => {
  try {
    const { action, taskId, userId } = req.query;
    if (!taskId) {
      return res.status(400).send('<h3>Lỗi: Thiếu ID công việc</h3>');
    }

    const tasks = await getDbCollection('tasks');
    const task = tasks.find(t => t.id === taskId);
    if (!task) {
      return res.status(404).send('<h3>Lỗi: Không tìm thấy công việc</h3>');
    }

    const users = await getDbCollection('users');
    const user = users.find(u => u.uid === userId);
    const userName = user ? user.displayName : 'Nhân viên';

    const updates: any = { updatedAt: new Date().toISOString() };
    let logMessage = '';

    if (action === 'accept') {
      updates.status = 'doing';
      updates.doneRatio = 10; // set starting progress to 10%
      logMessage = `✔️ Nhân viên **${userName}** đã bấm xác nhận nhận việc nhanh từ Email.`;
    } else if (action === 'complete') {
      updates.status = 'completed';
      updates.doneRatio = 100;
      logMessage = `⛳ Nhân viên **${userName}** đã bấm báo cáo hoàn thành nhanh từ Email.`;
    } else {
      return res.status(400).send('<h3>Lỗi: Thao tác không hợp lệ</h3>');
    }

    // Update Task
    await updateDbDoc('tasks', taskId as string, updates);

    // Create System Comment Log
    const commentId = crypto.randomUUID();
    const commentLog = {
      id: commentId,
      taskId: taskId as string,
      userId: userId || 'system',
      userDisplayName: 'Hệ thống (Email Quick-Link)',
      content: logMessage,
      createdAt: new Date().toISOString(),
      isSystemLog: true
    };
    await insertDbDoc(`tasks/${taskId}/comments`, commentLog, commentId);

    // Increment commentsCount
    await updateDbDoc('tasks', taskId as string, { commentsCount: { _methodName: 'increment', value: 1 } });

    // HTML response
    res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Xử lý thành công - Hệ thống Quản lý TTSG</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <script src="https://cdn.tailwindcss.com"></script>
        </head>
        <body class="bg-slate-50 flex items-center justify-center min-h-screen p-4 font-sans">
          <div class="bg-white border border-slate-200 shadow-xl rounded-2xl p-8 max-w-md w-full text-center space-y-5">
            <div class="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-3xl">
              ✓
            </div>
            <div class="space-y-2">
              <h2 class="text-xl font-bold text-slate-900">Thao tác thành công!</h2>
              <p class="text-sm text-slate-500">
                Mã công việc: <strong class="text-blue-600 font-mono">${task.incidentId || '#' + (taskId as string).slice(0,6).toUpperCase()}</strong>
              </p>
              <p class="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
                ${logMessage.replace(/\*\*/g, '')}
              </p>
            </div>
            <div class="pt-2">
              <p class="text-[11px] text-zinc-400 mb-2">Thao tác đã được đồng bộ với Hệ thống Quản lý TTSG.</p>
              <a href="/" class="inline-block bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-6 py-2.5 rounded-lg transition-colors shadow-sm">
                Quay lại Hệ thống TTSG
              </a>
            </div>
          </div>
        </body>
      </html>
    `);
  } catch (err: any) {
    res.status(500).send(`<h3>Đã xảy ra lỗi: ${err.message}</h3>`);
  }
});

// =============================================================================

// Helper: Fetch and cache logo buffer
let cachedLogoBuffer: Buffer | null = null;

async function getLogoBuffer(): Promise<Buffer | null> {
  if (cachedLogoBuffer && cachedLogoBuffer.length > 500) return cachedLogoBuffer;

  // 1. Try base64 files first (safest against UTF-8 corruption)
  const base64Paths = [
    path.join(process.cwd(), 'public', 'logo.base64'),
    path.join(process.cwd(), 'fonts', 'logo.base64'),
    path.join(process.cwd(), 'dist', 'logo.base64')
  ];
  for (const bp of base64Paths) {
    if (fs.existsSync(bp)) {
      try {
        const raw = fs.readFileSync(bp, 'utf8').trim();
        const cleanB64 = raw.replace(/^data:image\/\w+;base64,/, '');
        const decoded = Buffer.from(cleanB64, 'base64');
        if (decoded.length > 500 && decoded[0] === 0x89 && decoded[1] === 0x50) {
          cachedLogoBuffer = decoded;
          console.log(`[Logo Loader] Successfully loaded logo from base64 file: ${bp} (${decoded.length} bytes)`);
          return cachedLogoBuffer;
        }
      } catch (e: any) {
        console.warn(`[Logo Loader] Error reading base64 file ${bp}:`, e.message);
      }
    }
  }

  // 2. Try raw binary png files
  const localPaths = [
    path.join(process.cwd(), 'public', 'logo.png'),
    path.join(process.cwd(), 'fonts', 'logo.png'),
    path.join(process.cwd(), 'dist', 'logo.png')
  ];
  for (const lp of localPaths) {
    if (fs.existsSync(lp)) {
      try {
        const buf = fs.readFileSync(lp);
        if (buf.length > 500 && buf[0] === 0x89 && buf[1] === 0x50) {
          cachedLogoBuffer = buf;
          console.log(`[Logo Loader] Successfully loaded logo from binary file: ${lp} (${buf.length} bytes)`);
          return cachedLogoBuffer;
        }
      } catch (e: any) {
        console.warn(`[Logo Loader] Error reading binary file ${lp}:`, e.message);
      }
    }
  }

  console.warn('[Logo Loader] Could not find any valid logo image!');
  return null;
}

function verifyFontPair(rPath: string, bPath: string): boolean {
  try {
    if (!fs.existsSync(rPath) || !fs.existsSync(bPath)) {
      return false;
    }

    const rStats = fs.statSync(rPath);
    const bStats = fs.statSync(bPath);

    // If file size is extremely small (e.g. less than 10KB), it is likely a Git LFS pointer or empty file
    if (rStats.size < 10240 || bStats.size < 10240) {
      console.warn(`[Font Verification] Warning: Font files are too small (Regular: ${rStats.size} bytes, Bold: ${bStats.size} bytes). Likely Git LFS pointers.`);
      return false;
    }

    // Check magic bytes for both files
    for (const fPath of [rPath, bPath]) {
      const fd = fs.openSync(fPath, 'r');
      const buffer = Buffer.alloc(4);
      fs.readSync(fd, buffer, 0, 4, 0);
      fs.closeSync(fd);

      const magicHex = buffer.toString('hex');
      const magicStr = buffer.toString('utf8');
      
      // TrueType starts with '00010000', 'true', or 'OTTO'. WOFF starts with 'wOFF'.
      const isTTF = magicHex === '00010000' || magicStr === 'true' || magicStr === 'OTTO';
      const isWOFF = magicStr === 'wOFF';
      
      if (!isTTF && !isWOFF) {
        console.warn(`[Font Verification] Warning: Font file ${fPath} has invalid magic header (Hex: ${magicHex}, Str: "${magicStr}"). Likely corrupted.`);
        return false;
      }
    }

    // Try a quick test PDFKit load
    const doc = new PDFDocument();
    let hasError = false;
    doc.on('error', (err) => {
      console.error('[Font Verification] PDFKit emitted error while loading fonts:', err.message);
      hasError = true;
    });

    doc.registerFont('TempR', rPath);
    doc.registerFont('TempB', bPath);
    doc.font('TempR');
    doc.text('PAYSLIP/PHIẾU LƯƠNG THÁNG');
    doc.font('TempB');
    doc.text('PAYSLIP/PHIẾU LƯƠNG THÁNG');
    doc.end();

    if (hasError) {
      return false;
    }

    return true;
  } catch (err: any) {
    console.warn('[Font Verification] Exception verifying font pair:', err.message);
    return false;
  }
}

interface FontPair {
  regular: string;
  bold: string;
  type: 'TTF' | 'WOFF' | 'NONE';
  source: string;
}

function findAndVerifyFonts(): FontPair {
  const possibleDirs = [
    process.cwd(),
    path.join(process.cwd(), '..'),
    currentDirname,
    path.join(currentDirname, '..'),
    '/'
  ];

  // Candidate 1: Local TTF Fonts in fonts/ folder
  for (const dir of possibleDirs) {
    const rPath = path.join(dir, 'fonts', 'Roboto-Regular.ttf');
    const bPath = path.join(dir, 'fonts', 'Roboto-Bold.ttf');
    if (verifyFontPair(rPath, bPath)) {
      return {
        regular: rPath,
        bold: bPath,
        type: 'TTF',
        source: `Local directory (TTF): ${dir}`
      };
    }
  }

  // Candidate 1.5: Local WOFF Fonts in fonts/ folder (e.g. self-healed/downloaded fallback)
  for (const dir of possibleDirs) {
    const rPath = path.join(dir, 'fonts', 'Roboto-Regular.woff');
    const bPath = path.join(dir, 'fonts', 'Roboto-Bold.woff');
    if (verifyFontPair(rPath, bPath)) {
      return {
        regular: rPath,
        bold: bPath,
        type: 'WOFF',
        source: `Local directory (WOFF): ${dir}`
      };
    }
  }

  // Candidate 2: WOFF Fonts from roboto-fontface package inside node_modules (clean npm download)
  for (const dir of possibleDirs) {
    const rPath = path.join(dir, 'node_modules', 'roboto-fontface', 'fonts', 'roboto', 'Roboto-Regular.woff');
    const bPath = path.join(dir, 'node_modules', 'roboto-fontface', 'fonts', 'roboto', 'Roboto-Bold.woff');
    if (verifyFontPair(rPath, bPath)) {
      return {
        regular: rPath,
        bold: bPath,
        type: 'WOFF',
        source: `roboto-fontface in: ${dir}`
      };
    }
  }

  // No valid custom fonts found, must fall back to Helvetica
  return {
    regular: '',
    bold: '',
    type: 'NONE',
    source: 'None found (Fallback to Helvetica)'
  };
}

import https from 'https';

async function downloadFile(url: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (response) => {
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download ${url}: HTTP ${response.statusCode}`));
        return;
      }
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve();
      });
    }).on('error', (err) => {
      fs.unlink(dest, () => {}); // clean up
      reject(err);
    });
  });
}

async function downloadFontsIfMissing(): Promise<void> {
  try {
    const pair = findAndVerifyFonts();
    if (pair.type === 'TTF') {
      console.log(`[Self-Healing Font Engine] Valid TTF fonts found already: regular="${pair.regular}", bold="${pair.bold}". No download needed.`);
      return;
    }

    console.log(`[Self-Healing Font Engine] No verified TTF fonts found (current type="${pair.type}"). Initiating auto-download...`);
    const fontsDir = path.join(process.cwd(), 'fonts');
    if (!fs.existsSync(fontsDir)) {
      fs.mkdirSync(fontsDir, { recursive: true });
    }

    const regDest = path.join(fontsDir, 'Roboto-Regular.ttf');
    const boldDest = path.join(fontsDir, 'Roboto-Bold.ttf');

    const regUrl = 'https://cdn.jsdelivr.net/gh/googlefonts/roboto@master/src/hinted/Roboto-Regular.ttf';
    const boldUrl = 'https://cdn.jsdelivr.net/gh/googlefonts/roboto@master/src/hinted/Roboto-Bold.ttf';

    await downloadFile(regUrl, regDest);
    await downloadFile(boldUrl, boldDest);
  } catch (err: any) {
    console.error('[Self-Healing Font Engine] Failed to download fallback fonts:', err.message);
  }
}

// Helper: Generate password-protected PDF (Exact match with user sample)
async function generatePayslipPdf(employee: any, payslip: any): Promise<Buffer> {
  return new Promise(async (resolve, reject) => {
    try {
      const options: any = {
        margin: 35,
        size: 'A4'
      };

      if (employee.pdfPassword && employee.pdfPassword.trim().length > 0) {
        options.userPassword = employee.pdfPassword.trim();
        options.ownerPassword = 'TTSG_ADMIN_OWNER_PASSWORD_SECURE_998';
        options.permissions = {
          printing: 'highResolution',
          modifying: false,
          copying: false,
          annotating: false
        };
      }

      const doc = new PDFDocument(options);
      const chunks: any[] = [];
      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', err => reject(err));

      // Font detection and verification
      const fontPair = findAndVerifyFonts();
      const regularFont = fontPair.regular;
      const boldFont = fontPair.bold;

      if (regularFont && boldFont) {
        doc.registerFont('Tahoma', regularFont);
        doc.registerFont('Tahoma-Bold', boldFont);
        doc.registerFont('CustomRegular', regularFont);
        doc.registerFont('CustomBold', boldFont);
        doc.font('Tahoma');
      } else {
        console.warn('[PDF Generator] WARNING: No verified Unicode-compliant fonts found! Falling back to Helvetica.');
      }

      const useFont = (bold: boolean) => {
        if (regularFont && boldFont) {
          doc.font(bold ? 'Tahoma-Bold' : 'Tahoma');
        } else {
          doc.font(bold ? 'Helvetica-Bold' : 'Helvetica');
        }
      };

      const safeText = (text: string | number, x?: number, y?: number, options?: any) => {
        try {
          if (text !== null && text !== undefined) {
             const cleanText = String(text).replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g, '');
             if (x !== undefined && y !== undefined) {
               doc.text(cleanText, x, y, options);
             } else {
               doc.text(cleanText, options);
             }
          }
        } catch (e: any) {
          console.warn('PDFKit text error ignored:', e.message, 'Text:', text);
        }
      };

      // Helper function to format currency inside PDF
      const formatAmount = (val: any) => {
        if (val === null || val === undefined || val === '') return '';
        const num = Number(val);
        if (isNaN(num)) return '';
        return num.toLocaleString('en-US');
      };

      // Table layout variables
      const startX = 35;
      let startY = 35;
      let logoHeight = 0;

      // Hospital Header Logo section - exact user uploaded image placed top-left
      try {
        const logoBuf = await getLogoBuffer();
        if (logoBuf && logoBuf.length > 100) {
          logoHeight = 70;
          doc.image(logoBuf, startX, startY, { fit: [120, logoHeight] });
          console.log('[PDF Generator] Rendered logo image successfully at top-left');
        } else {
          console.warn('[PDF Generator] Logo buffer was empty or null!');
          logoHeight = 40;
        }
      } catch (imgErr: any) {
        console.error('[PDF Generator] Error rendering logo image:', imgErr.message);
        logoHeight = 40;
      }

      // Title Block Position
      const titleY = startY + 5;

      doc.fillColor('#000000');
      useFont(true);
      doc.fontSize(16);
      safeText('PAYSLIP / PHIẾU LƯƠNG', startX, titleY, { align: 'center' });
      doc.fontSize(11);
      const formattedMonth = String(payslip.month || '07').padStart(2, '0');
      const formattedYear = payslip.year || '2026';
      safeText(`Payroll Month/Tháng lương: ${formattedMonth}/${formattedYear}`, startX, titleY + 22, { align: 'center' });
      
      // Personnel Metadata Block (Font size 11)
      startY = Math.max(startY + logoHeight, titleY + 55) + 10;
      doc.fontSize(11).fillColor('#000000');
      
      const leftColX = startX + 10;
      const rightColX = startX + 270;
      let metaY = startY;

      // Row 1
      useFont(false);
      safeText('Employee ID/Mã nhân viên', leftColX, metaY);
      useFont(true);
      safeText(`${employee.employeeId || payslip.employeeId || 'TA1.1234'}`, leftColX + 140, metaY);
      
      useFont(false);
      safeText('No. of dependants/Số người phụ thuộc', rightColX, metaY);
      useFont(true);
      const noDep = payslip.noDependents !== undefined ? payslip.noDependents : (employee.noDependents !== undefined ? employee.noDependents : 1);
      safeText(`${noDep}`, rightColX + 220, metaY);
      
      metaY += 18;

      // Row 2
      useFont(false);
      safeText('Employee Name/Họ và tên', leftColX, metaY);
      useFont(true);
      safeText(`${employee.name || payslip.name || ''}`, leftColX + 140, metaY);
      
      useFont(false);
      safeText('Standard working days/Ngày công chuẩn', rightColX, metaY);
      useFont(true);
      const stdDays = payslip.standardWorkDays !== undefined ? payslip.standardWorkDays : (employee.standardWorkDays !== undefined ? employee.standardWorkDays : 26);
      safeText(`${stdDays}`, rightColX + 220, metaY);
      
      metaY += 18;

      // Row 3
      useFont(false);
      safeText('Job Title/Chức danh', leftColX, metaY);
      useFont(true);
      safeText(`${employee.position || payslip.position || ''}`, leftColX + 140, metaY);
      
      useFont(false);
      safeText('Paid Working Days/Ngày công tính lương', rightColX, metaY);
      useFont(true);
      const actDays = payslip.actualPaidDays !== undefined ? payslip.actualPaidDays : (employee.actualPaidDays !== undefined ? employee.actualPaidDays : 24);
      safeText(`${actDays}`, rightColX + 220, metaY);
      
      metaY += 18;

      // Row 4
      useFont(false);
      safeText('Hire Date/Ngày vào làm', leftColX, metaY);
      useFont(true);
      safeText(`${employee.hireDate || payslip.hireDate || '01/02/2023'}`, leftColX + 140, metaY);
      
      startY = metaY + 28;

      // SALARY DESCRIPTION/DIỄN GIẢI Header
      useFont(true);
      doc.fontSize(12).fillColor('#000000');
      safeText('SALARY DESCRIPTION/DIỄN GIẢI', startX, startY, { align: 'center' });
      startY += 20;

      // Table Row drawer helper
      const tableWidth = 525;
      const colDividerX = startX + 405;

      const drawRow = (desc: string, val: any, isHeader: boolean, indent: boolean, isBold: boolean, currentY: number): number => {
        const fontSz = isHeader ? 10.5 : 9.5;
        doc.fontSize(fontSz);
        useFont(isBold || isHeader);
        
        const textX = startX + (indent ? 16 : 6);
        const descWidth = colDividerX - textX - 4;
        const textHeight = doc.heightOfString(desc, { width: descWidth });
        const h = Math.max(19, textHeight + 6);

        if (isHeader) {
          doc.rect(startX, currentY, tableWidth, h).fillAndStroke('#525252', '#333333');
          doc.fillColor('#ffffff');
        } else {
          doc.rect(startX, currentY, tableWidth, h).strokeColor('#444444').lineWidth(0.5).stroke();
          doc.fillColor('#000000');
        }
        
        // Col 1: Description
        safeText(desc, textX, currentY + (h - textHeight) / 2, { width: descWidth, align: 'left' });
        
        // Vertical divider line
        doc.strokeColor(isHeader ? '#ffffff' : '#444444');
        doc.moveTo(colDividerX, currentY).lineTo(colDividerX, currentY + h).stroke();
        
        // Col 2: Amount
        const amountStr = val !== null && val !== undefined ? formatAmount(val) : '';
        if (amountStr !== '') {
          safeText(amountStr, colDividerX + 4, currentY + (h - 9.5) / 2, { width: tableWidth - (colDividerX - startX) - 8, align: 'right' });
        }

        return h;
      };

      // Table rows structure strictly following the sample image
      const tableRows = [
        // Section 1: Gross Salary
        { desc: 'Gross Salary/Tổng thu nhập', val: null, isHeader: true, indent: false, isBold: true },
        { desc: 'Basic Salary/Lương cơ bản', val: payslip.basicSalary || 8000000, isHeader: false, indent: true, isBold: false },
        { desc: 'Responsibility Allowance/Phụ cấp trách nhiệm', val: payslip.responsibilityAllowance || 0, isHeader: false, indent: true, isBold: false },
        { desc: 'Hazard Allowance/Phụ cấp độc hại', val: payslip.harmfulAllowance || 500000, isHeader: false, indent: true, isBold: false },
        { desc: 'Housing, Transportation & Phone Allowance/Hỗ trợ nhà ở, xăng xe, điện thoại', val: payslip.housingAllowance || payslip.allowance || 500000, isHeader: false, indent: true, isBold: false },
        
        // Section 2: Gross Salary Based on Attendance
        { desc: 'Gross Salary Based on Attendance/Thu nhập theo ngày công', val: null, isHeader: true, indent: false, isBold: true },
        { desc: 'Actual salary/Lương thực tế', val: payslip.actualSalary || 7384615, isHeader: false, indent: true, isBold: false },
        { desc: 'On-call & Overtime Pay/Tiền trực và làm thêm giờ', val: payslip.overtimePay || 1500000, isHeader: false, indent: true, isBold: false },
        { desc: 'Bonus (Holiday, Tet & Unused Leave)/Thưởng lễ, Tết, phép tồn', val: payslip.holidayBonus || 500000, isHeader: false, indent: true, isBold: false },
        { desc: 'ABR/Sản phẩm', val: payslip.abrProduct || 0, isHeader: false, indent: true, isBold: false },
        { desc: 'Other Allowances (Health Check-up, Medical Orders.)/Phụ cấp khác (KSK, chỉ định...)', val: payslip.otherAllowances || 0, isHeader: false, indent: true, isBold: false },
        { desc: 'Other Adjustments/Điều chỉnh khác', val: payslip.otherAdjustments || 0, isHeader: false, indent: true, isBold: false },
        
        // Section 3: Pre-tax Deductions
        { desc: 'Pre-tax Deductions/Các khoản giảm trừ trước thuế', val: null, isHeader: true, indent: false, isBold: true },
        { desc: '1. Personal deduction/Giảm trừ bản thân', val: payslip.personalDeduction || 15500000, isHeader: false, indent: true, isBold: false },
        { desc: '2. Dependants deduction/Giảm trừ cho người phụ thuộc', val: payslip.dependantsDeduction || 4400000, isHeader: false, indent: true, isBold: false },
        { desc: '3. Social, Health and Unemployment/BHXH, BHYT, BHTN (10.5%)', val: payslip.mandatoryInsurance || payslip.item_20 || 840000, isHeader: false, indent: true, isBold: false },
        { desc: '4. Insurance Adjustment/Điều chỉnh BHXH, BHYT, BHTN', val: payslip.insuranceAdjustment || 0, isHeader: false, indent: true, isBold: false },
        
        // Standalone summary rows
        { desc: 'Taxable Income / Thu nhập tính thuế', val: payslip.taxableIncome || 9384615, isHeader: false, indent: false, isBold: true },
        { desc: 'PIT/Thuế thu nhập cá nhân', val: payslip.pitMonthly || payslip.item_24 || 0, isHeader: false, indent: false, isBold: true },
        { desc: 'Post-tax Adjustments/Điều chỉnh sau thuế', val: payslip.otherAfterTax || 0, isHeader: false, indent: false, isBold: true },
        { desc: 'Trade Union Fee/Đoàn phí công đoàn', val: payslip.unionFee || payslip.item_23 || 40000, isHeader: false, indent: false, isBold: true },
        { desc: 'Deductions/Các khoản trừ', val: payslip.total_C || payslip.deductions || 880000, isHeader: false, indent: false, isBold: true },
        { desc: 'Net Salary/Thực lĩnh', val: payslip.netTakeHome || payslip.total_D || payslip.netSalary || 9504615, isHeader: false, indent: false, isBold: true }
      ];

      // Draw table rows with dynamic height calculation
      tableRows.forEach(row => {
        const h = drawRow(row.desc, row.val, row.isHeader, row.indent, row.isBold, startY);
        startY += h;
      });

      // Bottom confidential warning matching red text in sample image
      startY += 18;
      doc.fillColor('#D92525');
      useFont(true);
      doc.fontSize(10);
      safeText('This payroll is confidential. Absolutely do not share with anyone.', startX, startY, { align: 'center', width: tableWidth });
      startY += 14;
      safeText('PHIẾU LƯƠNG NÀY LÀ BẢO MẬT. TUYỆT ĐỐI KHÔNG CHIA SẺ DƯỚI BẤT KỲ HÌNH THỨC NÀO.', startX, startY, { align: 'center', width: tableWidth });

      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}

// Download PDF Route
app.get('/api/debug-font-status', (req, res) => {
  const possibleDirs = [
    process.cwd(),
    path.join(process.cwd(), '..'),
    currentDirname,
    path.join(currentDirname, '..'),
    '/'
  ];

  const results: any[] = [];
  
  // Check TTF local fonts
  for (const dir of possibleDirs) {
    const rPath = path.join(dir, 'fonts', 'Roboto-Regular.ttf');
    const bPath = path.join(dir, 'fonts', 'Roboto-Bold.ttf');
    const rExists = fs.existsSync(rPath);
    const bExists = fs.existsSync(bPath);
    
    let rSize = 0;
    let bSize = 0;
    let rMagic = '';
    let bMagic = '';
    
    if (rExists) {
      rSize = fs.statSync(rPath).size;
      try {
        const fd = fs.openSync(rPath, 'r');
        const buf = Buffer.alloc(4);
        fs.readSync(fd, buf, 0, 4, 0);
        fs.closeSync(fd);
        rMagic = buf.toString('hex') + ` ("${buf.toString('utf8').replace(/[\x00-\x1F\x7F-\x9F]/g, '.')}")`;
      } catch (e) {}
    }
    
    if (bExists) {
      bSize = fs.statSync(bPath).size;
      try {
        const fd = fs.openSync(bPath, 'r');
        const buf = Buffer.alloc(4);
        fs.readSync(fd, buf, 0, 4, 0);
        fs.closeSync(fd);
        bMagic = buf.toString('hex') + ` ("${buf.toString('utf8').replace(/[\x00-\x1F\x7F-\x9F]/g, '.')}")`;
      } catch (e) {}
    }

    results.push({
      type: 'TTF_LOCAL',
      dir,
      regularPath: rPath,
      regularExists: rExists,
      regularSize: rSize,
      regularMagic: rMagic,
      boldPath: bPath,
      boldExists: bExists,
      boldSize: bSize,
      boldMagic: bMagic
    });
  }

  // Check node_modules WOFF fonts
  for (const dir of possibleDirs) {
    const rPath = path.join(dir, 'node_modules', 'roboto-fontface', 'fonts', 'roboto', 'Roboto-Regular.woff');
    const bPath = path.join(dir, 'node_modules', 'roboto-fontface', 'fonts', 'roboto', 'Roboto-Bold.woff');
    const rExists = fs.existsSync(rPath);
    const bExists = fs.existsSync(bPath);
    
    let rSize = 0;
    let bSize = 0;
    let rMagic = '';
    let bMagic = '';
    
    if (rExists) {
      rSize = fs.statSync(rPath).size;
      try {
        const fd = fs.openSync(rPath, 'r');
        const buf = Buffer.alloc(4);
        fs.readSync(fd, buf, 0, 4, 0);
        fs.closeSync(fd);
        rMagic = buf.toString('hex') + ` ("${buf.toString('utf8').replace(/[\x00-\x1F\x7F-\x9F]/g, '.')}")`;
      } catch (e) {}
    }
    
    if (bExists) {
      bSize = fs.statSync(bPath).size;
      try {
        const fd = fs.openSync(bPath, 'r');
        const buf = Buffer.alloc(4);
        fs.readSync(fd, buf, 0, 4, 0);
        fs.closeSync(fd);
        bMagic = buf.toString('hex') + ` ("${buf.toString('utf8').replace(/[\x00-\x1F\x7F-\x9F]/g, '.')}")`;
      } catch (e) {}
    }

    results.push({
      type: 'WOFF_NODEMODULES',
      dir,
      regularPath: rPath,
      regularExists: rExists,
      regularSize: rSize,
      regularMagic: rMagic,
      boldPath: bPath,
      boldExists: bExists,
      boldSize: bSize,
      boldMagic: bMagic
    });
  }

  const selectedPair = findAndVerifyFonts();

  res.json({
    cwd: process.cwd(),
    currentDirname,
    selectedFontPair: selectedPair,
    results
  });
});

app.post('/api/hr/payslip/pdf', async (req, res) => {
  try {
    const { employee, payslip } = req.body;
    if (!employee || !payslip) {
      return res.status(400).json({ error: 'Missing employee or payslip data' });
    }
    
    // Normalize password using CCCD as fallback
    const normEmployee = {
      ...employee,
      pdfPassword: (employee.pdfPassword || employee.cccd || '').trim()
    };

    const pdfBuffer = await generatePayslipPdf(normEmployee, payslip);
    res.setHeader('Content-Type', 'application/pdf');
    const safeEmpId = (employee.employeeId || 'NV').toString().replace(/[^a-zA-Z0-9_-]/g, '');
    const safeMonth = String(payslip.month || '06').replace(/[^a-zA-Z0-9_-]/g, '');
    const safeYear = String(payslip.year || '2026').replace(/[^a-zA-Z0-9_-]/g, '');
    res.setHeader('Content-Disposition', `attachment; filename="PhieuLuong_${safeEmpId}_T${safeMonth}_${safeYear}.pdf"`);
    res.send(pdfBuffer);
  } catch (err: any) {
    console.error('Error generating PDF:', err);
    res.status(500).json({ error: err.message });
  }
});

function replaceEmailPlaceholders(template: string, employee: any, payslip: any): string {
  if (!template) return '';
  const netVal = payslip.netTakeHome || payslip.total_D || payslip.netSalary || 0;
  const formattedNet = typeof netVal === 'number' ? netVal.toLocaleString('vi-VN') : String(netVal);
  return template
    .replace(/\{name\}/gi, employee.name || '')
    .replace(/\{employeeId\}/gi, employee.employeeId || '')
    .replace(/\{email\}/gi, employee.email || '')
    .replace(/\{pdfPassword\}/gi, employee.pdfPassword || '')
    .replace(/\{month\}/gi, String(payslip.month || ''))
    .replace(/\{year\}/gi, String(payslip.year || ''))
    .replace(/\{netSalary\}/gi, formattedNet);
}

// Send Email Route
app.post('/api/hr/payslip/send-email', async (req, res) => {
  try {
    const { employee, payslip } = req.body;
    if (!employee || !payslip) {
      return res.status(400).json({ error: 'Missing employee or payslip data' });
    }

    // Normalize password using CCCD as fallback
    const normEmployee = {
      ...employee,
      pdfPassword: (employee.pdfPassword || employee.cccd || '').trim()
    };

    const pdfBuffer = await generatePayslipPdf(normEmployee, payslip);
    
    // Get SMTP config
    const settingsList = await getDbCollection('settings');
    const smtpConfig = settingsList.find(s => s.id === 'smtp');
    
    let sentStatus = 'mock_delivered';
    let errorMessage = '';
    let isRealSent = false;

    const defaultSubject = `[TTSG Hospital] Phiếu lương tháng ${payslip.month}/${payslip.year} - Mã NV: ${employee.employeeId}`;
    const defaultBody = `
Xin chào ${employee.name},

Phòng Nhân sự và Hành chính Bệnh viện Đa khoa Tâm Trí Sài Gòn gửi bạn phiếu lương chi tiết tháng ${payslip.month}/${payslip.year}.

* Lưu ý quan trọng về bảo mật:
- File đính kèm PDF đã được MÃ HÓA bằng mật khẩu cá nhân của bạn để bảo vệ thông tin thu nhập.
- Mật khẩu mở file PDF của bạn là SỐ CCCD của bạn (Ví dụ: ${normEmployee.pdfPassword || '123456xxxxxx'}).
- Vui lòng KHÔNG chia sẻ mật khẩu hoặc nội dung phiếu lương này cho người khác.

Trân trọng,
Phòng Nhân sự & Hành chính
Bệnh viện Đa khoa Tâm Trí Sài Gòn
    `.trim();

    const emailSubject = smtpConfig && smtpConfig.emailSubjectTemplate
      ? replaceEmailPlaceholders(smtpConfig.emailSubjectTemplate, normEmployee, payslip)
      : defaultSubject;

    const emailBody = smtpConfig && smtpConfig.emailBodyTemplate
      ? replaceEmailPlaceholders(smtpConfig.emailBodyTemplate, normEmployee, payslip)
      : defaultBody;

    if (smtpConfig && smtpConfig.host && smtpConfig.user && smtpConfig.pass) {
      try {
        const port = parseInt(smtpConfig.port) || 587;
        const transporter = nodemailer.createTransport({
          host: smtpConfig.host,
          port: port,
          secure: port === 465,
          auth: {
            user: smtpConfig.user,
            pass: smtpConfig.pass
          },
          tls: {
            rejectUnauthorized: false
          }
        });

        await transporter.sendMail({
          from: `"${smtpConfig.fromName || 'Phòng Nhân sự TTSG'}" <${smtpConfig.fromEmail || smtpConfig.user}>`,
          to: employee.email,
          subject: emailSubject,
          text: emailBody,
          attachments: [
            {
              filename: `PhieuLuong_${(employee.employeeId || 'NV').toString().replace(/[^a-zA-Z0-9_-]/g, '')}_T${String(payslip.month || '06').replace(/[^a-zA-Z0-9_-]/g, '')}_${String(payslip.year || '2026').replace(/[^a-zA-Z0-9_-]/g, '')}.pdf`,
              content: pdfBuffer
            }
          ]
        });

        sentStatus = 'sent';
        isRealSent = true;
      } catch (mailErr: any) {
        console.error('SMTP Send Error:', mailErr);
        sentStatus = 'failed';
        errorMessage = mailErr.message;
      }
    }

    // Save transaction log in database (sent_emails)
    const emailLogId = crypto.randomUUID();
    const emailLog = {
      id: emailLogId,
      employeeId: employee.employeeId || '',
      employeeName: employee.name || '',
      recipientEmail: employee.email || '',
      subject: emailSubject,
      body: emailBody,
      sentAt: new Date().toISOString(),
      status: sentStatus,
      isRealSent: isRealSent,
      errorMessage: errorMessage,
      pdfPasswordUsed: employee.pdfPassword || '',
      pdfBase64: pdfBuffer.toString('base64'),
      month: payslip.month,
      year: payslip.year,
      netSalary: payslip.netSalary
    };

    await insertDbDoc('sent_emails', emailLog, emailLogId);

    res.json({
      success: sentStatus !== 'failed',
      status: sentStatus,
      isRealSent,
      errorMessage,
      logId: emailLogId
    });
  } catch (err: any) {
    console.error('Error in send-email endpoint:', err);
    res.status(500).json({ error: err.message });
  }
});

// Start Express Server & Bind Dev/Prod Assets middleware
async function startServer() {
  await initDb();
  await downloadFontsIfMissing();

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });

  // Dọn dẹp thông báo cũ định kỳ mỗi 6 giờ để tránh notifications.json / collection phình to vô hạn
  setInterval(() => {
    pruneOldNotifications().catch(err => console.error('Scheduled notification prune failed:', err));
  }, 6 * 60 * 60 * 1000);
}

startServer();
