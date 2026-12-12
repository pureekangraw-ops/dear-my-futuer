import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ConflictError,
  MAX_BACKUP,
  MAX_FILE,
  ValidationError,
  WebStore,
  requireRule,
  validateIdentifier,
} from './web_store.js';
import {
  GITHUB_AUTHORIZE_URL,
  GITHUB_OAUTH_SCOPE,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSession,
  exchangeGitHubCode,
  fetchGitHubUser,
  getCallbackPathname,
  getMissingGitHubEnv,
  getRedirectUri,
  getSession,
  isAllowedRequestOrigin,
  isGitHubOAuthConfigured,
  listGitHubBranches,
  listGitHubRepos,
  parseCookies,
  pushMarkdownToGitHub,
  renderOAuthCallbackHtml,
  saveSession,
  serializeCookie,
} from './github_oauth.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const DATA_DIR = process.env.DEAR_MY_FUTURE_DATA_DIR || path.join(ROOT, '.data');

const store = new WebStore(DATA_DIR);

const STATIC_FILES = new Map([
  ['/', { file: path.join(ROOT, 'ui', 'index.html'), type: 'text/html; charset=utf-8' }],
  ['/index.html', { file: path.join(ROOT, 'ui', 'index.html'), type: 'text/html; charset=utf-8' }],
  ['/style.css', { file: path.join(ROOT, 'ui', 'style.css'), type: 'text/css; charset=utf-8' }],
  ['/model.js', { file: path.join(ROOT, 'ui', 'model.js'), type: 'application/javascript; charset=utf-8' }],
  ['/crystal.js', { file: path.join(ROOT, 'ui', 'crystal.js'), type: 'application/javascript; charset=utf-8' }],
  ['/cantry_panel.js', { file: path.join(ROOT, 'ui', 'cantry_panel.js'), type: 'application/javascript; charset=utf-8' }],
  ['/web_bridge.js', { file: path.join(ROOT, 'ui', 'web_bridge.js'), type: 'application/javascript; charset=utf-8' }],
  ['/app.js', { file: path.join(ROOT, 'ui', 'app.js'), type: 'application/javascript; charset=utf-8' }],
  ['/icon.svg', { file: path.join(ROOT, 'assets', 'icon.svg'), type: 'image/svg+xml' }],
]);

function readBody(req, limitBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let rejected = false;
    req.on('data', (chunk) => {
      if (rejected) return;
      total += chunk.length;
      if (total > limitBytes) {
        rejected = true;
        reject(new ValidationError('ขนาดข้อมูลเกินกำหนด'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!rejected) resolve(Buffer.concat(chunks));
    });
    req.on('error', (err) => {
      if (!rejected) reject(err);
    });
  });
}

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(body);
}

function sendHtml(res, status, html, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(html);
}

function dispatchNative(method, args) {
  requireRule(args && typeof args === 'object' && !Array.isArray(args));
  switch (method) {
    case 'load':
      return store.load();
    case 'bridgeStatus':
      return store.bridgeStatus();
    case 'save':
      return store.save(args.data, args.revision);
    case 'progressRead':
      return store.progressRead(args.projectId, 20, args.offset ?? 0, args.taskId ?? null);
    case 'progressAdd':
      return store.progressAdd(args);
    case 'crystalLoad':
      return store.crystalLoad();
    case 'crystalSaveCard':
      return store.crystalSaveCard(args);
    case 'crystalDeleteCard':
      return store.crystalDeleteCard(args.id);
    case 'crystalSaveSummary':
      return store.crystalSaveSummary(args);
    case 'crystalDeleteSummary':
      return store.crystalDeleteSummary(args.id);
    case 'crystalToggleMemory':
      return store.crystalToggleMemory(args.id, args.published);
    case 'crystalLinkProject':
      return store.crystalLinkProject(args.kind, args.id, args.projectId ?? null);
    case 'cantryStatus':
      return {
        online: false,
        projectId: args.projectId ?? null,
        uiUrl: 'http://127.0.0.1:43906/cantry',
        repositories: [],
        owners: ['codex', 'agy'],
        diagnostic: 'CANTRY Worker ออฟไลน์ในโหมดเว็บเบราว์เซอร์',
        jobs: [],
      };
    case 'cantrySend':
    case 'cantryResult':
    case 'cantryFollowup':
      throw new ValidationError('CANTRY Worker ไม่ได้ทำงานในโหมดเว็บเบราว์เซอร์');
    case 'goLoad':
      return {
        commands: [],
        connection: { state: 'unconfigured', error: 'ยังไม่ได้ผูกแชต Codex' },
      };
    case 'goCheck':
      return {
        connection: { state: 'unconfigured', error: 'ยังไม่ได้ผูกแชต Codex' },
      };
    case 'goSend':
      throw new ValidationError('ใช้งานโกผ่านหมึกจากแชตที่เชื่อมไว้ได้เลย');
    case 'goReconcile':
      throw new ValidationError('ไม่พบคำสั่งนี้');
    default:
      throw new ValidationError('ไม่รองรับคำสั่งนี้');
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = urlObj.pathname;

    if (req.method === 'GET' && STATIC_FILES.has(pathname)) {
      const asset = STATIC_FILES.get(pathname);
      const content = fs.readFileSync(asset.file);
      res.writeHead(200, {
        'Content-Type': asset.type,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(content);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, { ok: true, mode: 'web' });
      return;
    }

    // --- GitHub OAuth 2.0 & Repository Push Endpoints ---
    const configuredCallbackPath = getCallbackPathname();

    if (req.method === 'GET' && pathname === '/api/auth/url') {
      const missingEnv = getMissingGitHubEnv();
      const clientId = String(process.env['GITHUB_CLIENT_ID'] || '').trim();
      const redirectUri = getRedirectUri();
      if (missingEnv.length > 0 || !clientId || !redirectUri) {
        sendJson(res, 500, {
          error: `ยังไม่ได้ตั้งค่า Environment Variables ของ GitHub OAuth (${missingEnv.join(', ')})`,
          configured: false,
          missingEnv,
        });
        return;
      }
      const { state, nonce } = createOAuthState();
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        scope: GITHUB_OAUTH_SCOPE,
        state,
      });
      const stateCookie = serializeCookie(STATE_COOKIE_NAME, nonce, {
        path: configuredCallbackPath,
        maxAge: 600,
      });
      sendJson(
        res,
        200,
        { url: `${GITHUB_AUTHORIZE_URL}?${params.toString()}` },
        { 'Set-Cookie': stateCookie },
      );
      return;
    }

    const isCallbackRoute =
      pathname === '/auth/callback' ||
      pathname === '/auth/callback/' ||
      pathname === configuredCallbackPath ||
      pathname === `${configuredCallbackPath}/`;

    if (req.method === 'GET' && isCallbackRoute) {
      const cookies = parseCookies(req.headers.cookie);
      const error = urlObj.searchParams.get('error') || undefined;
      const code = urlObj.searchParams.get('code') || undefined;
      const incomingState = urlObj.searchParams.get('state') || undefined;
      const stateNonce = cookies[STATE_COOKIE_NAME];
      const clearStateCookie = serializeCookie(STATE_COOKIE_NAME, '', {
        path: configuredCallbackPath,
        maxAge: 0,
      });

      if (!isGitHubOAuthConfigured()) {
        sendHtml(
          res,
          400,
          renderOAuthCallbackHtml(false, 'GitHub OAuth is not configured yet'),
          { 'Set-Cookie': clearStateCookie },
        );
        return;
      }

      if (error || !code || !consumeOAuthState(incomingState, stateNonce)) {
        sendHtml(
          res,
          400,
          renderOAuthCallbackHtml(false, error || 'Invalid or expired OAuth state'),
          { 'Set-Cookie': clearStateCookie },
        );
        return;
      }

      try {
        const accessToken = await exchangeGitHubCode(code);
        const user = await fetchGitHubUser(accessToken);
        const sessionId = crypto.randomBytes(32).toString('hex');
        saveSession(sessionId, { accessToken, user });
        const sessionCookie = serializeCookie(SESSION_COOKIE_NAME, sessionId, {
          path: '/',
          maxAge: 60 * 60 * 24 * 7,
        });
        sendHtml(res, 200, renderOAuthCallbackHtml(true), {
          'Set-Cookie': [clearStateCookie, sessionCookie],
        });
      } catch (oauthErr) {
        console.error('GitHub OAuth callback error:', oauthErr);
        sendHtml(
          res,
          500,
          renderOAuthCallbackHtml(false, 'ไม่สามารถเชื่อมต่อกับ GitHub ได้ กรุณาลองใหม่'),
          { 'Set-Cookie': clearStateCookie },
        );
      }
      return;
    }

    if (req.method === 'GET' && (pathname === '/api/auth/status' || pathname === '/api/github/status')) {
      const cookies = parseCookies(req.headers.cookie);
      const session = getSession(cookies[SESSION_COOKIE_NAME]);
      sendJson(res, 200, {
        configured: isGitHubOAuthConfigured(),
        connected: Boolean(session),
        user: session?.user || null,
        callbackUrl: getRedirectUri(),
        missingEnv: getMissingGitHubEnv(),
      });
      return;
    }

    if (req.method === 'POST' && (pathname === '/api/auth/logout' || pathname === '/api/github/logout')) {
      if (!isAllowedRequestOrigin(req.headers.origin)) {
        sendJson(res, 403, { error: 'Forbidden origin' });
        return;
      }
      const cookies = parseCookies(req.headers.cookie);
      deleteSession(cookies[SESSION_COOKIE_NAME]);
      const clearSessionCookie = serializeCookie(SESSION_COOKIE_NAME, '', {
        path: '/',
        maxAge: 0,
      });
      sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearSessionCookie });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/github/repos') {
      const cookies = parseCookies(req.headers.cookie);
      const session = getSession(cookies[SESSION_COOKIE_NAME]);
      if (!session) {
        sendJson(res, 401, { error: 'กรุณาเชื่อมต่อบัญชี GitHub ก่อน' });
        return;
      }
      try {
        const repos = await listGitHubRepos(session.accessToken);
        sendJson(res, 200, { repos });
      } catch (err) {
        if (err?.status === 401) {
          deleteSession(cookies[SESSION_COOKIE_NAME]);
          sendJson(res, 401, { error: err.message });
          return;
        }
        throw err;
      }
      return;
    }

    if (req.method === 'GET' && pathname === '/api/github/branches') {
      const cookies = parseCookies(req.headers.cookie);
      const session = getSession(cookies[SESSION_COOKIE_NAME]);
      if (!session) {
        sendJson(res, 401, { error: 'กรุณาเชื่อมต่อบัญชี GitHub ก่อน' });
        return;
      }
      const repoParam = urlObj.searchParams.get('repo') || '';
      try {
        const branches = await listGitHubBranches(session.accessToken, repoParam);
        sendJson(res, 200, { branches });
      } catch (err) {
        if (err?.status === 401) {
          deleteSession(cookies[SESSION_COOKIE_NAME]);
          sendJson(res, 401, { error: err.message });
          return;
        }
        throw err;
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/github/push') {
      if (!isAllowedRequestOrigin(req.headers.origin)) {
        sendJson(res, 403, { error: 'Forbidden origin' });
        return;
      }
      const cookies = parseCookies(req.headers.cookie);
      const session = getSession(cookies[SESSION_COOKIE_NAME]);
      if (!session) {
        sendJson(res, 401, { error: 'กรุณาเชื่อมต่อบัญชี GitHub ก่อนส่ง Commit' });
        return;
      }
      const raw = await readBody(req, 320 * 1024);
      let payload;
      try {
        payload = JSON.parse(raw.toString('utf8'));
      } catch {
        throw new ValidationError('รูปแบบข้อมูล Commit ไม่ถูกต้อง');
      }
      requireRule(payload && typeof payload === 'object');
      try {
        const result = await pushMarkdownToGitHub(session.accessToken, payload);
        sendJson(res, 200, result);
      } catch (err) {
        if (err?.status === 401) {
          deleteSession(cookies[SESSION_COOKIE_NAME]);
          sendJson(res, 401, { error: err.message });
          return;
        }
        throw err;
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/native') {
      const raw = await readBody(req, 6 * 1024 * 1024);
      let payload;
      try {
        payload = JSON.parse(raw.toString('utf8'));
      } catch {
        throw new ValidationError('ข้อมูลคำสั่งไม่ถูกต้อง');
      }
      requireRule(payload && typeof payload === 'object');
      const { method, args = {} } = payload;
      const result = dispatchNative(method, args);
      sendJson(res, 200, { result });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/attach') {
      // Base64 payload for up to 10 MB file is ~13.4 MB
      const raw = await readBody(req, Math.ceil(MAX_FILE * 1.45) + 4096);
      let payload;
      try {
        payload = JSON.parse(raw.toString('utf8'));
      } catch {
        throw new ValidationError('อ่านไฟล์แนบไม่ได้');
      }
      requireRule(payload && typeof payload.name === 'string' && typeof payload.contentBase64 === 'string');
      const buffer = Buffer.from(payload.contentBase64, 'base64');
      const meta = store.attachBuffer(payload.name, buffer);
      sendJson(res, 200, { result: meta });
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/api/attachments/')) {
      const id = decodeURIComponent(pathname.slice('/api/attachments/'.length));
      validateIdentifier(id);
      const file = store.getAttachment(id);
      const safeFilename = file.name.replace(/["\r\n]/g, '_');
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${safeFilename}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
        'Content-Length': String(file.content.length),
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(file.content);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/export') {
      const backup = store.exportBackup();
      const body = JSON.stringify(backup, null, 2);
      const stamp = new Date().toISOString().slice(0, 10);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="Dear-My-Future-${stamp}.json"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(body);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/import') {
      const raw = await readBody(req, MAX_BACKUP + 65536);
      let payload;
      try {
        payload = JSON.parse(raw.toString('utf8'));
      } catch {
        throw new ValidationError('อ่านไฟล์สำรองไม่ได้ ข้อมูลเดิมยังอยู่');
      }
      requireRule(payload && typeof payload === 'object');
      const result = store.importBackup(payload.backup, payload.revision);
      sendJson(res, 200, { result });
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  } catch (err) {
    const isConflict = err instanceof ConflictError || err?.code === 'CONFLICT';
    const status = isConflict ? 409 : err instanceof ValidationError ? 400 : 500;
    sendJson(res, status, {
      error: err?.message || 'เกิดข้อผิดพลาดในเซิร์ฟเวอร์',
      code: isConflict ? 'CONFLICT' : undefined,
    });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Dear My Future web server running on http://${HOST}:${PORT}`);
});
