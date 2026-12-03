import crypto from 'crypto';
import type { AdminCredential } from './src/types/store.ts';

export const DEFAULT_ADMIN_EMAIL = 'sophiastyle@gmail.com';
const DEFAULT_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export interface AdminAuthEnv {
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_SESSION_SECRET?: string;
}

export function createAdminAuthService(options?: {
  ttlMs?: number;
  sessionSecret?: string;
}) {
  const ttlMs = options?.ttlMs ?? DEFAULT_SESSION_TTL_MS;
  const sessionSecret =
    options?.sessionSecret ||
    process.env.ADMIN_SESSION_SECRET ||
    crypto.randomBytes(32).toString('hex');

  const activeSessions = new Map<string, { email: string; expiresAt: number }>();

  const getStatus = (savedCredential?: AdminCredential) => {
    const savedEmail = (savedCredential?.email || '').trim().toLowerCase();
    const configuredEmail = savedEmail || DEFAULT_ADMIN_EMAIL;
    const hasSavedHash = Boolean(savedCredential?.passwordHash);
    const configured = hasSavedHash;

    return {
      configured,
      setupRequired: !configured,
      configuredEmail,
      hasEnvPassword: false,
    };
  };

  const issueToken = (email: string): string => {
    const raw = crypto.randomBytes(32).toString('hex');
    const sig = crypto.createHmac('sha256', sessionSecret).update(raw).digest('hex');
    const token = `${raw}.${sig}`;
    activeSessions.set(token, {
      email,
      expiresAt: Date.now() + ttlMs,
    });
    return token;
  };

  const extractBearerToken = (authHeader?: string): string | null => {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7).trim();
    return token || null;
  };

  const verifyTokenSignature = (token: string): boolean => {
    const dotIdx = token.indexOf('.');
    if (dotIdx <= 0) return false;
    const raw = token.slice(0, dotIdx);
    const sig = token.slice(dotIdx + 1);
    if (!raw || !sig) return false;
    const expectedSig = crypto.createHmac('sha256', sessionSecret).update(raw).digest('hex');
    return timingSafeEqualStrings(sig, expectedSig);
  };

  const verifyBearerHeader = (
    authHeader?: string
  ): { email: string; role: 'admin' } | null => {
    const token = extractBearerToken(authHeader);
    if (!token || !verifyTokenSignature(token)) return null;
    const session = activeSessions.get(token);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
      activeSessions.delete(token);
      return null;
    }
    return { email: session.email, role: 'admin' };
  };

  const revokeBearerHeader = (authHeader?: string): boolean => {
    const token = extractBearerToken(authHeader);
    if (!token) return false;
    return activeSessions.delete(token);
  };

  const claimFirstRunCredential = (
    input: { email?: string; password?: string },
    savedCredential?: AdminCredential
  ):
    | {
        ok: true;
        credential: AdminCredential;
        token: string;
        admin: { email: string; role: 'admin' };
      }
    | { ok: false; status: number; error: string } => {
    const status = getStatus(savedCredential);
    if (status.configured) {
      return {
        ok: false,
        status: 409,
        error: 'Admin access is already configured. Please sign in.',
      };
    }

    const cleanEmail = (input.email || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
    const password = typeof input.password === 'string' ? input.password : '';

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, status: 400, error: 'Please enter a valid admin email address.' };
    }
    if (password.length < 8) {
      return {
        ok: false,
        status: 400,
        error: 'Admin password must be at least 8 characters long.',
      };
    }

    const credential: AdminCredential = {
      email: cleanEmail,
      passwordHash: hashPassword(password),
      updatedAt: new Date().toISOString(),
    };
    activeSessions.clear();
    const token = issueToken(cleanEmail);
    return {
      ok: true,
      credential,
      token,
      admin: { email: cleanEmail, role: 'admin' },
    };
  };

  const enterOpenSession = (
    savedCredential?: AdminCredential
  ):
    | { ok: true; token: string; admin: { email: string; role: 'admin' } }
    | { ok: false; status: number; error: string } => {
    const status = getStatus(savedCredential);
    if (status.configured) {
      return {
        ok: false,
        status: 409,
        error: 'Admin security is enabled. Please sign in.',
      };
    }
    const token = issueToken(status.configuredEmail);
    return {
      ok: true,
      token,
      admin: { email: status.configuredEmail, role: 'admin' },
    };
  };

  const verifyAdminLogin = (
    input: { email?: string; password?: string },
    savedCredential?: AdminCredential
  ):
    | { ok: true; token: string; admin: { email: string; role: 'admin' } }
    | { ok: false; status: number; error: string; setupRequired?: boolean } => {
    const status = getStatus(savedCredential);
    if (!status.configured || !savedCredential?.passwordHash) {
      return {
        ok: false,
        status: 409,
        setupRequired: true,
        error: 'No admin password is registered yet. Enter admin directly to set one.',
      };
    }

    const submittedEmail = (input.email || '').trim().toLowerCase();
    const submittedPassword = typeof input.password === 'string' ? input.password : '';

    const emailMatches = timingSafeEqualStrings(submittedEmail, status.configuredEmail);
    const passwordMatches = verifyPasswordHash(submittedPassword, savedCredential.passwordHash);

    if (!emailMatches || !passwordMatches) {
      return {
        ok: false,
        status: 401,
        error: 'Invalid admin email or password.',
      };
    }

    const token = issueToken(status.configuredEmail);
    return {
      ok: true,
      token,
      admin: { email: status.configuredEmail, role: 'admin' },
    };
  };

  const updateCredential = (
    input: { currentPassword?: string; newEmail?: string; newPassword?: string },
    savedCredential?: AdminCredential
  ):
    | {
        ok: true;
        credential: AdminCredential;
        token: string;
        admin: { email: string; role: 'admin' };
      }
    | { ok: false; status: number; error: string } => {
    const status = getStatus(savedCredential);
    if (!savedCredential?.passwordHash) {
      return {
        ok: false,
        status: 409,
        error: 'Admin credentials have not been registered yet.',
      };
    }

    const currentPassword = typeof input.currentPassword === 'string' ? input.currentPassword : '';
    if (!verifyPasswordHash(currentPassword, savedCredential.passwordHash)) {
      return {
        ok: false,
        status: 401,
        error: 'Current password is incorrect.',
      };
    }

    const cleanEmail = (input.newEmail || status.configuredEmail).trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return {
        ok: false,
        status: 400,
        error: 'Please enter a valid admin email address.',
      };
    }

    const nextPassword = typeof input.newPassword === 'string' ? input.newPassword : '';
    if (nextPassword && nextPassword.length < 8) {
      return {
        ok: false,
        status: 400,
        error: 'New admin password must be at least 8 characters long.',
      };
    }

    const credential: AdminCredential = {
      email: cleanEmail,
      passwordHash: nextPassword ? hashPassword(nextPassword) : savedCredential.passwordHash,
      updatedAt: new Date().toISOString(),
    };
    const token = issueToken(cleanEmail);
    return {
      ok: true,
      credential,
      token,
      admin: { email: cleanEmail, role: 'admin' },
    };
  };

  return {
    getStatus,
    enterOpenSession,
    claimFirstRunCredential,
    verifyAdminLogin,
    updateCredential,
    verifyBearerHeader,
    revokeBearerHeader,
  };
}
