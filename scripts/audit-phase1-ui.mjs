import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const TEMP_USER_DATA = 'C:\\Users\\ryanb\\.gemini\\chrome_temp_phase1_audit';
const ARTIFACT_DIR = 'C:\\Users\\ryanb\\.gemini\\antigravity\\brain\\b4205d5b-a44e-48a2-89ad-95dcd246281f';

async function run() {
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9231',
    '--remote-allow-origins=*',
    `--user-data-dir=${TEMP_USER_DATA}`,
    '--window-size=1280,1400',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars'
  ]);

  await new Promise((r) => setTimeout(r, 2500));

  const listRes = await fetch('http://127.0.0.1:9231/json/list');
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

  // 1. Desktop Star Map + Click Digital Print
  await call('Page.navigate', { url: 'http://localhost:3005/create/custom-star-map' });
  await new Promise((r) => setTimeout(r, 2500));

  const clickRes = await call('Runtime.evaluate', {
    expression: `(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const digi = btns.find(b => b.innerText.includes('Instant Digital Print File'));
      if (digi) {
        digi.scrollIntoView({ behavior: 'instant', block: 'center' });
        digi.click();
        return 'clicked';
      }
      return 'not_found';
    })()`,
    returnByValue: true
  });
  await new Promise((r) => setTimeout(r, 600));

  const verifyRes = await call('Runtime.evaluate', {
    expression: `(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const cta = btns.find(b => b.innerText.includes('Download Instant Print File'));
      const trust = document.body.innerText.includes('Stripe Encrypted') && document.body.innerText.includes('100% Guarantee');
      if (cta) cta.scrollIntoView({ behavior: 'instant', block: 'center' });
      return {
        clickedDigital: '${clickRes.result?.value}',
        ctaText: cta ? cta.innerText.replace(/\\n/g, ' ') : 'MISSING',
        hasTrustBar: trust,
        overflowX: document.documentElement.scrollWidth > window.innerWidth
      };
    })()`,
    returnByValue: true
  });
  console.log('Desktop Verification:', JSON.stringify(verifyRes.result?.value));

  await new Promise((r) => setTimeout(r, 400));
  const shot1 = await call('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
  fs.writeFileSync(path.join(ARTIFACT_DIR, 'phase1_desktop_digital.jpg'), Buffer.from(shot1.data, 'base64'));

  // 2. Mobile Viewport Check (390x844)
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise((r) => setTimeout(r, 800));
  const mobRes = await call('Runtime.evaluate', {
    expression: `(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const cta = btns.find(b => b.innerText.includes('Download Instant Print File'));
      if (cta) cta.scrollIntoView({ behavior: 'instant', block: 'center' });
      return {
        overflowX: document.documentElement.scrollWidth > window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth
      };
    })()`,
    returnByValue: true
  });
  console.log('Mobile Verification:', JSON.stringify(mobRes.result?.value));

  await new Promise((r) => setTimeout(r, 400));
  const shot2 = await call('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
  fs.writeFileSync(path.join(ARTIFACT_DIR, 'phase1_mobile_digital.jpg'), Buffer.from(shot2.data, 'base64'));

  ws.close();
  chrome.kill();
}

run().catch(console.error);
