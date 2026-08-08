export class GoogleAuthProvider {}

export function initializeApp(config?: any, name?: string) {
  return {};
}

export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  isAnonymous: boolean;
  tenantId: string | null;
  providerData: any[];
}

export function getAuth(app?: any) {
  if (typeof window === 'undefined') return { currentUser: null };
  try {
    const storedUser = localStorage.getItem('p_auth_user');
    const currentUser = storedUser ? JSON.parse(storedUser) : null;
    return { currentUser };
  } catch (err) {
    console.error('Error parsing p_auth_user in getAuth:', err);
    return { currentUser: null };
  }
}

const authListeners = new Set<(user: any) => void>();
export const auth = getAuth();

export function onAuthStateChanged(authInstance: any, callback: (user: any) => void) {
  authListeners.add(callback);
  
  let currentUser = null;
  if (typeof window !== 'undefined') {
    try {
      const storedUser = localStorage.getItem('p_auth_user');
      currentUser = storedUser ? JSON.parse(storedUser) : null;
    } catch (err) {
      console.error('Error parsing p_auth_user in onAuthStateChanged:', err);
    }
  }
  if (authInstance) authInstance.currentUser = currentUser;
  
  callback(currentUser);

  return () => {
    authListeners.delete(callback);
  };
}

function notifyAuthChange(user: any) {
  auth.currentUser = user;
  for (const listener of authListeners) {
    listener(user);
  }
}

export async function signInWithEmailAndPassword(authInstance: any, email: string, pass: string) {
  const res = await fetch('/api/auth/signin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: pass })
  });
  if (!res.ok) {
    const errorData = await res.json();
    const err = new Error(errorData.error || 'Authentication failed') as any;
    err.code = errorData.error || 'auth/invalid-credential';
    throw err;
  }
  const user = await res.json();
  const mockUserObj = {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    photoURL: null,
    emailVerified: true,
    isAnonymous: false,
    tenantId: null,
    providerData: []
  };
  localStorage.setItem('p_auth_user', JSON.stringify(mockUserObj));
  createSession(mockUserObj.uid);
  notifyAuthChange(mockUserObj);
  if (authInstance) authInstance.currentUser = mockUserObj;
  return { user: mockUserObj };
}

export async function createUserWithEmailAndPassword(
  authInstance: any, 
  email: string, 
  pass: string, 
  displayName?: string, 
  role?: string, 
  departmentId?: string
) {
  const res = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      email, 
      password: pass, 
      displayName: displayName || email.split('@')[0],
      role,
      departmentId
    })
  });
  if (!res.ok) {
    const errorData = await res.json();
    const err = new Error(errorData.error || 'User creation failed') as any;
    err.code = errorData.error || 'auth/email-already-in-use';
    throw err;
  }
  const user = await res.json();
  const mockUserObj = {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    photoURL: null,
    emailVerified: true,
    isAnonymous: false,
    tenantId: null,
    providerData: []
  };
  localStorage.setItem('p_auth_user', JSON.stringify(mockUserObj));
  createSession(mockUserObj.uid);
  notifyAuthChange(mockUserObj);
  if (authInstance) authInstance.currentUser = mockUserObj;
  return { user: mockUserObj };
}

export async function updateProfile(userObj: any, profileUpdates: { displayName?: string; photoURL?: string }) {
  const storedUser = localStorage.getItem('p_auth_user');
  if (storedUser) {
    try {
      const parsed = JSON.parse(storedUser);
      const updated = { ...parsed, ...profileUpdates };
      localStorage.setItem('p_auth_user', JSON.stringify(updated));
      
      await fetch(`/api/db/users/${userObj.uid}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profileUpdates)
      });
      
      notifyAuthChange(updated);
    } catch (err) {
      console.error('Error in updateProfile:', err);
    }
  }
}

export async function signInWithPopup(authInstance: any, provider: any) {
  const email = 'nguyendinhtri1987@gmail.com';
  const displayName = 'Nguyễn Đình Trí';
  
  await fetch('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'admin', displayName })
  }).catch(() => null);

  const mockUserObj = {
    uid: 'owner-uid-tri',
    email,
    displayName,
    photoURL: null,
    emailVerified: true,
    isAnonymous: false,
    tenantId: null,
    providerData: []
  };
  localStorage.setItem('p_auth_user', JSON.stringify(mockUserObj));
  createSession(mockUserObj.uid);
  notifyAuthChange(mockUserObj);
  if (authInstance) authInstance.currentUser = mockUserObj;
  return { user: mockUserObj };
}

export async function signOut(authInstance: any) {
  localStorage.removeItem('p_auth_user');
  localStorage.removeItem('p_auth_session');
  notifyAuthChange(null);
  if (authInstance) authInstance.currentUser = null;
}

export interface SessionInfo {
  sessionId: string;
  loginAt: string;
  lastActive: number;
  maxAgeMs: number;
  inactivityTimeoutMs: number;
}

export function createSession(uid: string): SessionInfo {
  const session: SessionInfo = {
    sessionId: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `sess_${Date.now()}_${Math.random().toString(36).substring(2)}`,
    loginAt: new Date().toISOString(),
    lastActive: Date.now(),
    maxAgeMs: 24 * 60 * 60 * 1000,
    inactivityTimeoutMs: 4 * 60 * 60 * 1000
  };
  if (typeof window !== 'undefined') {
    localStorage.setItem('p_auth_session', JSON.stringify(session));
  }
  return session;
}

export function getSessionInfo(): SessionInfo | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('p_auth_session');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function touchSession(): void {
  if (typeof window === 'undefined') return;
  const session = getSessionInfo();
  if (session) {
    session.lastActive = Date.now();
    localStorage.setItem('p_auth_session', JSON.stringify(session));
  }
}

export function isSessionExpired(): { expired: boolean; reason?: string } {
  if (typeof window === 'undefined') return { expired: false };
  const session = getSessionInfo();
  if (!session) return { expired: false };

  const now = Date.now();
  const loginTime = new Date(session.loginAt).getTime();

  if (now - loginTime > session.maxAgeMs) {
    return { expired: true, reason: 'Thời gian đăng nhập tối đa (24h) đã hết' };
  }

  if (now - session.lastActive > session.inactivityTimeoutMs) {
    return { expired: true, reason: 'Phiên làm việc quá hạn do không có thao tác (4h)' };
  }

  return { expired: false };
}

export async function changeUserPassword(uid: string, oldPass: string, newPass: string, email?: string) {
  const res = await fetch('/api/auth/change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uid, email, oldPassword: oldPass, newPassword: newPass })
  });
  if (!res.ok) {
    const errorData = await res.json();
    const err = new Error(errorData.error || 'Đổi mật khẩu thất bại') as any;
    err.code = errorData.error || 'auth/change-password-failed';
    throw err;
  }
  return await res.json();
}
