import crypto from 'node:crypto';
import { ValidationError } from './web_store.js';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;
const MAX_MARKDOWN_BYTES = 200 * 1024;

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

export const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
export const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';
export const GITHUB_API_BASE = 'https://api.github.com';
export const GITHUB_OAUTH_SCOPE = 'repo read:user';

const pendingStates = (globalThis.__oauthPendingStates ??= new Map());
const sessions = (globalThis.__oauthSessions ??= new Map());

function parseValidHttpUrl(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || parsed.username || parsed.password) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getAppUrl() {
  const parsed = parseValidHttpUrl(process.env['APP_URL']);
  return parsed ? parsed.href.replace(/\/+$/, '') : null;
}

export function getCallbackUrl() {
  const explicit = parseValidHttpUrl(process.env['GITHUB_CALLBACK_URL']);
  if (explicit) return explicit.href.replace(/\/+$/, '');
  const appUrl = getAppUrl();
  return appUrl ? `${appUrl}/auth/callback` : null;
}

export function getCallbackPathname() {
  const cb = getCallbackUrl();
  if (!cb) return '/auth/callback';
  try {
    const pathname = new URL(cb).pathname.replace(/\/+$/, '');
    return pathname || '/auth/callback';
  } catch {
    return '/auth/callback';
  }
}

export function getExpectedOrigin() {
  const appParsed = parseValidHttpUrl(process.env['APP_URL']);
  if (appParsed) return appParsed.origin;
  const cbParsed = parseValidHttpUrl(process.env['GITHUB_CALLBACK_URL']);
  if (cbParsed) return cbParsed.origin;
  return null;
}

export function isAllowedRequestOrigin(originHeader) {
  const expected = getExpectedOrigin();
  return Boolean(expected && originHeader && originHeader === expected);
}

export function getRedirectUri() {
  return getCallbackUrl();
}

export function getMissingGitHubEnv() {
  const missing = [];
  if (!String(process.env['GITHUB_CLIENT_ID'] || '').trim()) missing.push('GITHUB_CLIENT_ID');
  if (!String(process.env['GITHUB_CLIENT_SECRET'] || '').trim()) missing.push('GITHUB_CLIENT_SECRET');
  if (!getCallbackUrl()) missing.push('GITHUB_CALLBACK_URL');
  return missing;
}

export function isGitHubOAuthConfigured() {
  return getMissingGitHubEnv().length === 0;
}

export function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  }
  return out;
}

export function serializeCookie(name, value, { path = '/', maxAge = undefined } = {}) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${path}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
  ];
  if (typeof maxAge === 'number') {
    parts.push(`Max-Age=${Math.max(0, Math.floor(maxAge))}`);
    if (maxAge <= 0) {
      parts.push('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
    }
  }
  return parts.join('; ');
}

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest('hex');
}

export function createOAuthState() {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(incomingState, cookieNonce) {
  if (!incomingState || !cookieNonce) return false;
  const entry = pendingStates.get(incomingState);
  if (!entry) return false;
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return false;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  return (
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf)
  );
}

export function saveSession(sessionId, { accessToken, user }) {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  sessions.set(sessionId, {
    accessToken,
    user: user || null,
    expiresAt: now + SESSION_TTL_MS,
  });
}

export function getSession(sessionId) {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function deleteSession(sessionId) {
  if (sessionId) sessions.delete(sessionId);
}

export function renderOAuthCallbackHtml(success, errorMessage = '') {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: String(errorMessage || 'Authentication failed').slice(0, 300) };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Authentication successful. This window will close automatically.'
    : 'Authentication failed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>GitHub OAuth Callback</title></head>
  <body>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}

export function parseRepoFullName(rawRepo) {
  if (typeof rawRepo !== 'string') {
    throw new ValidationError('กรุณาเลือก Repository ให้ถูกต้อง (รูปแบบ owner/repo)');
  }
  const trimmed = rawRepo.trim();
  const match = /^([A-Za-z0-9_.-]{1,100})\/([A-Za-z0-9_.-]{1,100})$/.exec(trimmed);
  if (!match) {
    throw new ValidationError('รูปแบบชื่อ Repository ไม่ถูกต้อง (ต้องเป็น owner/repo)');
  }
  const [, owner, name] = match;
  if (owner === '.' || owner === '..' || name === '.' || name === '..') {
    throw new ValidationError('ชื่อ Repository ไม่ถูกต้อง');
  }
  return { owner, name, fullName: `${owner}/${name}` };
}

export function validateBranchName(rawBranch) {
  if (typeof rawBranch !== 'string') {
    throw new ValidationError('กรุณาระบุชื่อสาขา (Branch)');
  }
  const branch = rawBranch.trim();
  if (
    !branch ||
    branch.length > 120 ||
    !/^[A-Za-z0-9._/-]+$/.test(branch) ||
    branch.startsWith('/') ||
    branch.endsWith('/') ||
    branch.startsWith('.') ||
    branch.endsWith('.') ||
    branch.includes('..') ||
    branch.includes('//') ||
    branch.endsWith('.lock')
  ) {
    throw new ValidationError('ชื่อสาขาไม่ถูกต้อง (ใช้ตัวอักษร ตัวเลข _ - . / และห้ามมี ..)');
  }
  return branch;
}

export function validateMarkdownFilePath(rawPath) {
  if (typeof rawPath !== 'string') {
    throw new ValidationError('กรุณาระบุพาธไฟล์ปลายทาง (.md)');
  }
  const filePath = rawPath.trim();
  if (
    !filePath ||
    filePath.length > 240 ||
    filePath.startsWith('/') ||
    filePath.endsWith('/') ||
    filePath.includes('\\') ||
    filePath.includes('..') ||
    !/\.md$/i.test(filePath)
  ) {
    throw new ValidationError('พาธไฟล์ต้องเป็นพาธสัมพัทธ์ที่ลงท้ายด้วย .md (เช่น docs/ROADMAP.md)');
  }
  const segments = filePath.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..' || !/^[A-Za-z0-9._-]+$/.test(seg)) {
      throw new ValidationError('พาธไฟล์ใช้ได้เฉพาะตัวอักษรภาษาอังกฤษ ตัวเลข . _ - และ /');
    }
  }
  return segments.join('/');
}

export function validateCommitMessage(rawMessage) {
  if (typeof rawMessage !== 'string') {
    throw new ValidationError('กรุณาระบุข้อความ Commit');
  }
  const cleaned = rawMessage.replace(/[\r\n\t]+/g, ' ').trim();
  if (!cleaned || cleaned.length > 200) {
    throw new ValidationError('ข้อความ Commit ต้องมีความยาว 1–200 ตัวอักษร');
  }
  return cleaned;
}

export function validateMarkdownContent(rawContent) {
  if (typeof rawContent !== 'string' || !rawContent.trim()) {
    throw new ValidationError('ไม่พบเนื้อหา Markdown สำหรับส่งขึ้น GitHub');
  }
  const bytes = Buffer.byteLength(rawContent, 'utf8');
  if (bytes > MAX_MARKDOWN_BYTES) {
    throw new ValidationError('เนื้อหา Markdown มีขนาดใหญ่เกินกำหนด (สูงสุด 200 KB)');
  }
  return rawContent;
}

function encodeSegments(pathStr) {
  return pathStr
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

async function githubApiFetch(accessToken, apiPath, options = {}) {
  const url = `${GITHUB_API_BASE}${apiPath}`;
  const resp = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'Dear-My-Future-App',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  let data = null;
  try {
    data = await resp.json();
  } catch {
    data = null;
  }
  return { ok: resp.ok, status: resp.status, data };
}

export async function exchangeGitHubCode(code) {
  const clientId = String(process.env['GITHUB_CLIENT_ID'] || '').trim();
  const clientSecret = String(process.env['GITHUB_CLIENT_SECRET'] || '').trim();
  const redirectUri = getRedirectUri();
  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error('GitHub OAuth environment variables are not configured');
  }
  const tokenResp = await fetch(GITHUB_TOKEN_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
  });
  const tokenData = await tokenResp.json().catch(() => ({}));
  if (!tokenResp.ok || !tokenData.access_token) {
    throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
  }
  return tokenData.access_token;
}

export async function fetchGitHubUser(accessToken) {
  const { ok, data } = await githubApiFetch(accessToken, '/user');
  if (!ok || !data?.login) {
    throw new Error('ไม่สามารถอ่านข้อมูลบัญชี GitHub ได้');
  }
  return {
    login: String(data.login),
    name: String(data.name || data.login),
    htmlUrl: typeof data.html_url === 'string' ? data.html_url : `https://github.com/${data.login}`,
  };
}

export async function listGitHubRepos(accessToken) {
  const { ok, status, data } = await githubApiFetch(
    accessToken,
    '/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator,organization_member',
  );
  if (status === 401) {
    const err = new Error('เซสชัน GitHub หมดอายุ กรุณาเชื่อมต่อใหม่');
    err.status = 401;
    throw err;
  }
  if (!ok || !Array.isArray(data)) {
    throw new Error(data?.message || 'ไม่สามารถดึงรายการ Repository จาก GitHub ได้');
  }
  return data
    .filter((repo) => repo?.full_name && repo?.permissions?.push !== false)
    .map((repo) => ({
      fullName: String(repo.full_name),
      defaultBranch: String(repo.default_branch || 'main'),
      private: Boolean(repo.private),
      htmlUrl: String(repo.html_url || ''),
    }));
}

export async function listGitHubBranches(accessToken, rawRepo) {
  const { owner, name } = parseRepoFullName(rawRepo);
  const { ok, status, data } = await githubApiFetch(
    accessToken,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/branches?per_page=100`,
  );
  if (status === 401) {
    const err = new Error('เซสชัน GitHub หมดอายุ กรุณาเชื่อมต่อใหม่');
    err.status = 401;
    throw err;
  }
  if (!ok || !Array.isArray(data)) {
    throw new Error(data?.message || 'ไม่สามารถดึงรายการสาขาจาก GitHub ได้');
  }
  return data.map((b) => ({
    name: String(b.name),
    protected: Boolean(b.protected),
  }));
}

export async function pushMarkdownToGitHub(accessToken, payload) {
  const { owner, name, fullName } = parseRepoFullName(payload?.repo);
  const branch = validateBranchName(payload?.branch);
  const createNewBranch = Boolean(payload?.createNewBranch);
  const filePath = validateMarkdownFilePath(payload?.filePath);
  const commitMessage = validateCommitMessage(payload?.commitMessage);
  const content = validateMarkdownContent(payload?.content);

  const encodedOwner = encodeURIComponent(owner);
  const encodedName = encodeURIComponent(name);

  if (createNewBranch) {
    let baseBranch = typeof payload?.baseBranch === 'string' && payload.baseBranch.trim()
      ? validateBranchName(payload.baseBranch)
      : '';
    if (!baseBranch) {
      const repoRes = await githubApiFetch(accessToken, `/repos/${encodedOwner}/${encodedName}`);
      if (!repoRes.ok || !repoRes.data?.default_branch) {
        throw new Error(repoRes.data?.message || 'ไม่สามารถอ่านสาขาหลักของ Repository ได้');
      }
      baseBranch = validateBranchName(repoRes.data.default_branch);
    }

    const refRes = await githubApiFetch(
      accessToken,
      `/repos/${encodedOwner}/${encodedName}/git/ref/heads/${encodeSegments(baseBranch)}`,
    );
    if (refRes.status === 401) {
      const err = new Error('เซสชัน GitHub หมดอายุ กรุณาเชื่อมต่อใหม่');
      err.status = 401;
      throw err;
    }
    if (!refRes.ok || !refRes.data?.object?.sha) {
      throw new ValidationError(
        `ไม่พบสาขาต้นทาง "${baseBranch}" ใน ${fullName} (ตรวจสอบว่า Repository มี commit แรกแล้ว)`,
      );
    }

    const createRes = await githubApiFetch(
      accessToken,
      `/repos/${encodedOwner}/${encodedName}/git/refs`,
      {
        method: 'POST',
        body: JSON.stringify({
          ref: `refs/heads/${branch}`,
          sha: refRes.data.object.sha,
        }),
      },
    );
    if (!createRes.ok) {
      const msg = String(createRes.data?.message || '');
      if (createRes.status === 422 && /already exists/i.test(msg)) {
        throw new ValidationError(`สาขา "${branch}" มีอยู่แล้วใน ${fullName} — เลือกสาขานี้โดยตรงหรือตั้งชื่อใหม่`);
      }
      throw new Error(msg || `สร้างสาขาใหม่ "${branch}" ไม่สำเร็จ`);
    }
  }

  const encodedFilePath = encodeSegments(filePath);
  const existingRes = await githubApiFetch(
    accessToken,
    `/repos/${encodedOwner}/${encodedName}/contents/${encodedFilePath}?ref=${encodeURIComponent(branch)}`,
  );
  if (existingRes.status === 401) {
    const err = new Error('เซสชัน GitHub หมดอายุ กรุณาเชื่อมต่อใหม่');
    err.status = 401;
    throw err;
  }

  let existingSha;
  if (existingRes.ok && existingRes.data) {
    if (Array.isArray(existingRes.data) || existingRes.data.type !== 'file') {
      throw new ValidationError(`พาธ "${filePath}" เป็นโฟลเดอร์ ไม่ใช่ไฟล์`);
    }
    existingSha = existingRes.data.sha;
  } else if (existingRes.status !== 404) {
    throw new Error(existingRes.data?.message || 'ตรวจสอบไฟล์เดิมบน GitHub ไม่สำเร็จ');
  }

  const putRes = await githubApiFetch(
    accessToken,
    `/repos/${encodedOwner}/${encodedName}/contents/${encodedFilePath}`,
    {
      method: 'PUT',
      body: JSON.stringify({
        message: commitMessage,
        content: Buffer.from(content, 'utf8').toString('base64'),
        branch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    },
  );
  if (putRes.status === 401) {
    const err = new Error('เซสชัน GitHub หมดอายุ กรุณาเชื่อมต่อใหม่');
    err.status = 401;
    throw err;
  }
  if (!putRes.ok) {
    throw new Error(putRes.data?.message || 'ไม่สามารถ Commit ไฟล์ขึ้น GitHub ได้');
  }

  return {
    ok: true,
    repo: fullName,
    branch,
    createdBranch: createNewBranch,
    updatedExisting: Boolean(existingSha),
    filePath,
    commitSha: String(putRes.data?.commit?.sha || ''),
    commitUrl: String(putRes.data?.commit?.html_url || ''),
    fileUrl: String(putRes.data?.content?.html_url || ''),
  };
}
