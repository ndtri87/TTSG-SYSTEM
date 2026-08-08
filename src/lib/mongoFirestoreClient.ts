export class Timestamp {
  seconds: number;
  nanoseconds: number;

  constructor(seconds: number, nanoseconds: number) {
    this.seconds = seconds;
    this.nanoseconds = nanoseconds;
  }

  static now() {
    return Timestamp.fromDate(new Date());
  }

  static fromDate(date: Date) {
    const ms = date.getTime();
    return new Timestamp(Math.floor(ms / 1000), (ms % 1000) * 1e6);
  }

  static fromMillis(ms: number) {
    return new Timestamp(Math.floor(ms / 1000), (ms % 1000) * 1e6);
  }

  toDate() {
    return new Date(this.seconds * 1000 + this.nanoseconds / 1e6);
  }

  toMillis() {
    return this.seconds * 1000 + this.nanoseconds / 1e6;
  }

  isEqual(other: any) {
    return other && other.seconds === this.seconds && other.nanoseconds === this.nanoseconds;
  }
}

export function getFirestore(app?: any, dbId?: string) {
  return { id: dbId || 'default' };
}

export function collection(db: any, path: string, ...segments: string[]) {
  const fullPath = [path, ...segments].filter(Boolean).join('/');
  return { type: 'collection', path: fullPath };
}

export function doc(dbOrCol: any, pathOrId: string, ...segments: string[]) {
  if (dbOrCol.type === 'collection') {
    const fullPath = [dbOrCol.path, pathOrId, ...segments].filter(Boolean).join('/');
    const pathParts = fullPath.split('/');
    const docId = pathParts.pop() || '';
    const colPath = pathParts.join('/');
    return { type: 'document', path: colPath, id: docId };
  } else {
    const fullPath = [pathOrId, ...segments].filter(Boolean).join('/');
    const pathParts = fullPath.split('/');
    const docId = pathParts.pop() || '';
    const colPath = pathParts.join('/');
    return { type: 'document', path: colPath, id: docId };
  }
}

export function query(colRef: any, ...constraints: any[]) {
  return {
    type: 'query',
    path: colRef.path,
    constraints: [...(colRef.constraints || []), ...constraints]
  };
}

export function where(field: string, op: string, value: any) {
  return { type: 'where', field, op, value };
}

export function orderBy(field: string, direction: 'asc' | 'desc' = 'asc') {
  return { type: 'orderBy', field, direction };
}

export function limit(num: number) {
  return { type: 'limit', value: num };
}

export function serverTimestamp() {
  return { _methodName: 'serverTimestamp' };
}

// Helper to sanitize timestamps/Dates to string before serialization
function parseTimestamps(data: any): any {
  if (!data) return data;
  if (data instanceof Date) return data.toISOString();
  if (data instanceof Timestamp) return data.toDate().toISOString();

  if (Array.isArray(data)) {
    return data.map(item => parseTimestamps(item));
  }
  if (typeof data === 'object') {
    const copy: any = {};
    for (const key of Object.keys(data)) {
      const val = data[key];
      if (val && typeof val === 'object' && val._methodName === 'serverTimestamp') {
        copy[key] = new Date().toISOString();
      } else {
        copy[key] = parseTimestamps(val);
      }
    }
    return copy;
  }
  return data;
}

// Helper to deserialize date strings/serialized timestamp objects back into Timestamp instances
function restoreTimestamps(data: any): any {
  if (data === null || data === undefined) return data;

  if (Array.isArray(data)) {
    return data.map(item => restoreTimestamps(item));
  }

  if (typeof data === 'object') {
    // Check if it's already a serialized timestamp structure
    if (typeof data.seconds === 'number' && typeof data.nanoseconds === 'number') {
      return new Timestamp(data.seconds, data.nanoseconds);
    }
    if (typeof data._seconds === 'number' && typeof data._nanoseconds === 'number') {
      return new Timestamp(data._seconds, data._nanoseconds);
    }

    const copy: any = {};
    for (const key of Object.keys(data)) {
      const val = data[key];
      if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(val)) {
        copy[key] = Timestamp.fromDate(new Date(val));
      } else {
        copy[key] = restoreTimestamps(val);
      }
    }
    return copy;
  }

  return data;
}

async function fetchWithRetry(url: string, options?: RequestInit, retries = 5, delay = 1000): Promise<Response> {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, options);
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        return res;
      }
      if (res.status === 200 || res.status >= 500) {
        console.warn(`[fetchWithRetry] Received non-JSON response for ${url} (content-type: ${contentType}), retrying in ${delay}ms... (Attempt ${i + 1}/${retries})`);
      }
    } catch (err) {
      if (i === retries - 1) throw err;
      console.warn(`[fetchWithRetry] Network error on fetch ${url}, retrying in ${delay}ms... (Attempt ${i + 1}/${retries})`, err);
    }
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  return fetch(url, options);
}

export async function getDocs(target: any): Promise<any> {
  const path = target.path;
  const constraints = target.constraints || [];
  const res = await fetchWithRetry('/api/db/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ collection: path, constraints })
  });
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !contentType.includes('application/json')) {
    if (!contentType.includes('application/json')) {
      console.warn(`[getDocs] Received non-JSON response querying ${path}, returning empty collection.`);
      return {
        docs: [],
        empty: true,
        size: 0,
        forEach: (cb: any) => []
      };
    }
    let errMsg = `getDocs query failed for ${path}`;
    try {
      const errJson = await res.json();
      if (errJson && errJson.error) {
        errMsg = `${errMsg}: ${errJson.error}`;
      }
    } catch (_) {}
    throw new Error(errMsg);
  }
  const list = await res.json();
  const docs = (Array.isArray(list) ? list : []).map((item: any) => {
    const restored = restoreTimestamps(item);
    return {
      id: restored.id,
      data: () => restored,
      exists: () => true,
      ref: { type: 'document', path, id: restored.id }
    };
  });
  return {
    docs,
    empty: docs.length === 0,
    size: docs.length,
    forEach: (cb: any) => docs.forEach(cb)
  };
}

export async function getDocFromServer(docRef: any): Promise<any> {
  return getDoc(docRef);
}

export async function getDoc(docRef: any): Promise<any> {
  const res = await fetchWithRetry(`/api/db/${docRef.path}/${docRef.id}`);
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    console.warn(`[getDoc] Received non-JSON response for ${docRef.path}/${docRef.id}. Treating as non-existent doc.`);
    return {
      exists: () => false,
      data: () => undefined,
      id: docRef.id,
      ref: docRef
    };
  }
  if (!res.ok && res.status !== 404) {
    let errMsg = `getDoc failed on ${docRef.path}/${docRef.id}`;
    try {
      const errJson = await res.json();
      if (errJson && errJson.error) {
        errMsg = `${errMsg}: ${errJson.error}`;
      }
    } catch (_) {}
    throw new Error(errMsg);
  }
  if (res.status === 404) {
    return {
      exists: () => false,
      data: () => undefined,
      id: docRef.id,
      ref: docRef
    };
  }
  const data = await res.json();
  const restored = restoreTimestamps(data);
  return {
    exists: () => true,
    data: () => restored,
    id: docRef.id,
    ref: docRef
  };
}

export async function addDoc(colRef: any, data: any) {
  const cleanData = parseTimestamps(data);
  const res = await fetchWithRetry(`/api/db/${colRef.path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cleanData)
  });
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !contentType.includes('application/json')) {
    let errMsg = `addDoc failed on ${colRef.path}`;
    try {
      const errJson = await res.json();
      if (errJson && errJson.error) {
        errMsg = `${errMsg}: ${errJson.error}`;
      }
    } catch (_) {}
    throw new Error(errMsg);
  }
  const created = await res.json();
  return { id: created.id };
}

export async function setDoc(docRef: any, data: any) {
  const cleanData = parseTimestamps(data);
  const res = await fetchWithRetry(`/api/db/${docRef.path}/${docRef.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cleanData)
  });
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !contentType.includes('application/json')) {
    let errMsg = `setDoc failed on ${docRef.path}/${docRef.id}`;
    try {
      const errJson = await res.json();
      if (errJson && errJson.error) {
        errMsg = `${errMsg}: ${errJson.error}`;
      }
    } catch (_) {}
    throw new Error(errMsg);
  }
  return await res.json();
}

export async function updateDoc(docRef: any, data: any) {
  const cleanData = parseTimestamps(data);
  const res = await fetchWithRetry(`/api/db/${docRef.path}/${docRef.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cleanData)
  });
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !contentType.includes('application/json')) {
    let errMsg = `updateDoc failed on ${docRef.path}/${docRef.id}`;
    try {
      const errJson = await res.json();
      if (errJson && errJson.error) {
        errMsg = `${errMsg}: ${errJson.error}`;
      }
    } catch (_) {}
    throw new Error(errMsg);
  }
  return await res.json();
}

export async function deleteDoc(docRef: any) {
  const res = await fetchWithRetry(`/api/db/${docRef.path}/${docRef.id}`, {
    method: 'DELETE'
  });
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !contentType.includes('application/json')) {
    let errMsg = `deleteDoc failed on ${docRef.path}/${docRef.id}`;
    try {
      const errJson = await res.json();
      if (errJson && errJson.error) {
        errMsg = `${errMsg}: ${errJson.error}`;
      }
    } catch (_) {}
    throw new Error(errMsg);
  }
  return await res.json();
}

export function writeBatch(db?: any) {
  const writes: any[] = [];
  return {
    set: (docRef: any, data: any) => {
      writes.push({ type: 'set', collection: docRef.path, id: docRef.id, data: parseTimestamps(data) });
    },
    update: (docRef: any, data: any) => {
      writes.push({ type: 'update', collection: docRef.path, id: docRef.id, data: parseTimestamps(data) });
    },
    delete: (docRef: any) => {
      writes.push({ type: 'delete', collection: docRef.path, id: docRef.id });
    },
    commit: async () => {
      const res = await fetchWithRetry('/api/db-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ writes })
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        let errMsg = 'writeBatch commit failed';
        try {
          const errJson = await res.json();
          if (errJson && errJson.error) {
            errMsg = `${errMsg}: ${errJson.error}`;
          }
        } catch (_) {}
        throw new Error(errMsg);
      }
      return await res.json();
    }
  };
}

export function onSnapshot(
  target: any,
  onNext: (snapshot: any) => void,
  onError?: (error: any) => void
) {
  let isUnsubscribed = false;
  let lastEmittedFingerprint = '';
  let timerId: any = null;

  const getPollInterval = () => {
    if (typeof document !== 'undefined' && document.hidden) {
      return 15000; // Slow polling when browser tab is inactive
    }
    return 4000; // Active polling interval
  };

  const scheduleNext = () => {
    if (isUnsubscribed) return;
    if (timerId) clearTimeout(timerId);
    timerId = setTimeout(fetchAndUpdate, getPollInterval());
  };

  const fetchAndUpdate = async () => {
    if (isUnsubscribed) return;
    try {
      if (target.type === 'document') {
        const response = await fetchWithRetry(`/api/db/${target.path}/${target.id}`);
        const contentType = response.headers.get('content-type') || '';
        if (!response.ok || !contentType.includes('application/json')) {
          if (response.status === 404 || !contentType.includes('application/json')) {
            const fingerprint = '__NOT_FOUND__';
            if (fingerprint !== lastEmittedFingerprint) {
              lastEmittedFingerprint = fingerprint;
              onNext({
                exists: () => false,
                data: () => undefined,
                id: target.id
              });
            }
            scheduleNext();
            return;
          }
          if (response.status >= 500 && response.status <= 504) {
            console.warn(`[onSnapshot] Server error ${response.status} fetching doc ${target.id} from ${target.path}, retrying in next cycle...`);
            scheduleNext();
            return;
          }
          let errMsg = `Failed to fetch doc ${target.id} from ${target.path}`;
          try {
            const errJson = await response.json();
            if (errJson && errJson.error) {
              errMsg = `${errMsg}: ${errJson.error}`;
            }
          } catch (_) {}
          throw new Error(errMsg);
        }
        const docData = await response.json();
        const fingerprint = JSON.stringify(docData);
        if (fingerprint !== lastEmittedFingerprint) {
          lastEmittedFingerprint = fingerprint;
          const restored = restoreTimestamps(docData);
          onNext({
            exists: () => true,
            data: () => restored,
            id: target.id,
            ref: target
          });
        }
      } else {
        const res = await fetchWithRetry('/api/db/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            collection: target.path,
            constraints: target.constraints || []
          })
        });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          if (!contentType.includes('application/json')) {
            console.warn(`[onSnapshot] Received non-JSON response querying ${target.path}, passing empty snapshot.`);
            const fingerprint = '__EMPTY_NON_JSON__';
            if (fingerprint !== lastEmittedFingerprint) {
              lastEmittedFingerprint = fingerprint;
              onNext({
                docs: [],
                empty: true,
                size: 0,
                docChanges: () => [],
                forEach: (cb: any) => []
              });
            }
            scheduleNext();
            return;
          }
          if (res.status >= 500 && res.status <= 504) {
            console.warn(`[onSnapshot] Server error ${res.status} querying ${target.path}, retrying in next cycle...`);
            scheduleNext();
            return;
          }
          let errMsg = `Query failed for ${target.path}`;
          try {
            const errJson = await res.json();
            if (errJson && errJson.error) {
              errMsg = `${errMsg}: ${errJson.error}`;
            }
          } catch (_) {}
          throw new Error(errMsg);
        }
        const list = await res.json();
        const fingerprint = JSON.stringify(list);
        if (fingerprint !== lastEmittedFingerprint) {
          lastEmittedFingerprint = fingerprint;
          const docs = (Array.isArray(list) ? list : []).map((item: any) => {
            const restored = restoreTimestamps(item);
            return {
              id: restored.id,
              data: () => restored,
              exists: () => true,
              ref: { type: 'document', path: target.path, id: restored.id }
            };
          });
          onNext({
            docs,
            empty: docs.length === 0,
            size: docs.length,
            docChanges: () => [],
            forEach: (cb: any) => docs.forEach(cb)
          });
        }
      }
    } catch (err) {
      const isSyntaxOrNetwork = err instanceof SyntaxError || err instanceof TypeError || (err instanceof Error && (
        err.message.includes('JSON') ||
        err.message.includes('fetch') || 
        err.message.includes('NetworkError') || 
        err.message.includes('timeout') ||
        err.message.includes('Failed to fetch') ||
        err.message.includes('Failed to execute \'fetch\'')
      ));
      if (isSyntaxOrNetwork) {
        console.warn(`[onSnapshot] Network or parsing error polling ${target.path}, retrying in next cycle...`, err);
      } else if (onError) {
        onError(err);
      } else {
        console.error('onSnapshot subscription error:', err);
      }
    } finally {
      scheduleNext();
    }
  };

  fetchAndUpdate();

  const handleVisibilityChange = () => {
    if (typeof document !== 'undefined' && !document.hidden && !isUnsubscribed) {
      if (timerId) clearTimeout(timerId);
      fetchAndUpdate();
    }
  };

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('visibilitychange', handleVisibilityChange);
  }

  return () => {
    isUnsubscribed = true;
    if (timerId) clearTimeout(timerId);
    if (typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  };
}

export function increment(n: number) {
  return { _methodName: 'increment', value: n };
}

export async function clearCollection(colName: string): Promise<any> {
  const res = await fetchWithRetry(`/api/db-clear/${colName}`, {
    method: 'DELETE'
  });
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !contentType.includes('application/json')) {
    let errMsg = `clearCollection failed on ${colName}`;
    try {
      const errJson = await res.json();
      if (errJson && errJson.error) {
        errMsg = `${errMsg}: ${errJson.error}`;
      }
    } catch (_) {}
    throw new Error(errMsg);
  }
  return await res.json();
}

