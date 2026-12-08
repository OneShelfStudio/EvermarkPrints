import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const TEMP_USER_DATA = 'C:\\Users\\ryanb\\.gemini\\chrome_temp_bouquet_audit';
const ARTIFACT_DIR = 'C:\\Users\\ryanb\\.gemini\\antigravity\\brain\\b4205d5b-a44e-48a2-89ad-95dcd246281f';

async function run() {
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9232',
    '--remote-allow-origins=*',
    `--user-data-dir=${TEMP_USER_DATA}`,
    '--window-size=1280,1400',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars'
  ]);

  await new Promise((r) => setTimeout(r, 2500));

  const listRes = await fetch('http://127.0.0.1:9232/json/list');
  const listData = await listRes.json();
  const target = listData.find((t) => t.type === 'page') || listData[0];

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 1;
  const pending = new Map();
  function call(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = id++;
      pending.set(msgId, { resolve, reject });
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }
  ws.onmessage = (evt) => {
    const data = JSON.parse(evt.data);
    if (data.id && pending.has(data.id)) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(new Error(data.error.message));
      else resolve(data.result);
    }
  };

  await new Promise((r) => (ws.onopen = r));
  await call('Page.enable');
  await call('Runtime.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1400, deviceScaleFactor: 1, mobile: false });

  await call('Page.navigate', { url: 'http://localhost:3006/create/family-tree-botanical-print' });
  await new Promise((r) => setTimeout(r, 3000));

  // Set member 2 month to May (Lily of the Valley) to test long label + dynamic stem rendering
  await call('Runtime.evaluate', {
    expression: `(() => {
      const selects = Array.from(document.querySelectorAll('select'));
      const monthSelects = selects.filter(s => Array.from(s.options).some(o => o.value === 'October'));
      if (monthSelects[1]) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
        setter.call(monthSelects[1], 'May');
        monthSelects[1].dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (monthSelects[0]) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
        setter.call(monthSelects[0], 'October');
        monthSelects[0].dispatchEvent(new Event('change', { bubbles: true }));
      }
      window.scrollTo(0, 120);
    })()`,
    returnByValue: true
  });

  await new Promise((r) => setTimeout(r, 1200));
  const shot = await call('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
  fs.writeFileSync(path.join(ARTIFACT_DIR, 'bouquet_dynamic_audit.jpg'), Buffer.from(shot.data, 'base64'));
  console.log('Saved bouquet_dynamic_audit.jpg');

  ws.close();
  chrome.kill();
}

run().catch(console.error);
