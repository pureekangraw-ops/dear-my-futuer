(() => {
  if (window.webkit?.messageHandlers?.native?.postMessage) return;

  const MAX_FILE = 10 * 1024 * 1024;
  const MAX_BACKUP = 50 * 1024 * 1024;

  function reply(id, payload) {
    queueMicrotask(() => {
      if (typeof window.nativeReply === 'function') {
        window.nativeReply({ id, ...payload });
      }
    });
  }

  function pickFile(accept = '') {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      if (accept) input.accept = accept;
      input.style.display = 'none';
      let settled = false;
      const done = (file) => {
        if (settled) return;
        settled = true;
        input.remove();
        resolve(file || null);
      };
      input.addEventListener('change', () => done(input.files?.[0] || null));
      input.addEventListener('cancel', () => done(null));
      window.addEventListener('focus', () => setTimeout(() => {
        if (!settled && !input.files?.length) done(null);
      }, 400), { once: true });
      document.body.append(input);
      input.click();
    });
  }

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function triggerDownload(url, filename) {
    const link = document.createElement('a');
    link.href = url;
    if (filename) link.download = filename;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.append(link);
    link.click();
    link.remove();
  }

  async function copyToClipboard(text) {
    if (typeof text !== 'string' || text.length > 50000) {
      throw new Error('ข้อความไม่ถูกต้องหรือยาวเกินกำหนด');
    }
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall back to execCommand when iframe blocks Clipboard API.
      }
    }
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    document.execCommand('copy');
    area.remove();
    return true;
  }

  async function handleRequest(method, args = {}) {
    if (method === 'clipboard') {
      return copyToClipboard(args.text);
    }

    if (method === 'openUrl') {
      const value = String(args.url || '').trim();
      let parsed;
      try {
        parsed = new URL(value);
      } catch {
        throw new Error('ลิงก์ต้องเป็น http:// หรือ https://');
      }
      if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) {
        throw new Error('ลิงก์ต้องเป็น http:// หรือ https://');
      }
      const link = document.createElement('a');
      link.href = parsed.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.style.display = 'none';
      document.body.append(link);
      link.click();
      link.remove();
      return true;
    }

    if (method === 'openData') {
      throw new Error('โหมดเว็บเบราว์เซอร์ไม่มีโฟลเดอร์เดสก์ท็อป ใช้ปุ่มสำรองข้อมูลเพื่อดาวน์โหลดไฟล์ JSON ได้เลย');
    }

    if (method === 'chooseFile') {
      const file = await pickFile();
      if (!file) return null;
      if (file.size > MAX_FILE) throw new Error('เลือกไฟล์ขนาดไม่เกิน 10 MB');
      const contentBase64 = arrayBufferToBase64(await file.arrayBuffer());
      const res = await fetch('/api/attach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: file.name, contentBase64 }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'แนบไฟล์ไม่สำเร็จ');
      return json.result;
    }

    if (method === 'openFile') {
      const id = String(args.id || '');
      if (!id) throw new Error('ไม่พบไฟล์แนบ');
      triggerDownload(`/api/attachments/${encodeURIComponent(id)}`);
      return true;
    }

    if (method === 'export') {
      const res = await fetch('/api/export');
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || 'สำรองข้อมูลไม่สำเร็จ');
      }
      const blob = await res.blob();
      const filename = `Dear-My-Future-${new Date().toISOString().slice(0, 10)}.json`;
      const objectUrl = URL.createObjectURL(blob);
      triggerDownload(objectUrl, filename);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
      return filename;
    }

    if (method === 'import') {
      const file = await pickFile('.json,application/json');
      if (!file) return null;
      if (file.size > MAX_BACKUP) throw new Error('ไฟล์สำรองต้องไม่เกิน 50 MB');
      let backup;
      try {
        backup = JSON.parse(await file.text());
      } catch {
        throw new Error('อ่านไฟล์สำรองไม่ได้ ข้อมูลเดิมยังอยู่');
      }
      const res = await fetch('/api/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ backup, revision: args.revision }),
      });
      const json = await res.json();
      if (!res.ok) {
        const err = new Error(json.error || 'นำเข้าไฟล์สำรองไม่สำเร็จ');
        err.code = json.code;
        throw err;
      }
      return json.result;
    }

    const res = await fetch('/api/native', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ method, args }),
    });
    const json = await res.json();
    if (!res.ok || json.error) {
      const err = new Error(json.error || 'คำสั่งไม่สำเร็จ');
      err.code = json.code;
      throw err;
    }
    return json.result;
  }

  window.webkit = {
    messageHandlers: {
      native: {
        postMessage(raw) {
          let req;
          try {
            req = JSON.parse(raw);
          } catch {
            return;
          }
          const { id, method, args } = req;
          handleRequest(method, args)
            .then((result) => reply(id, { result }))
            .catch((err) => reply(id, { error: err?.message || 'เกิดข้อผิดพลาด', code: err?.code || null }));
        },
      },
    },
  };
})();
