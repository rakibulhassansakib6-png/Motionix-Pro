const { chromium } = require('playwright');
const http = require('http');

const FRONTEND_URL = 'http://localhost:3001';
const BACKEND_URL = 'http://localhost:3001';

const PROMPTS = [
  'hello',
  'who are you',
  'what model are you using',
  'explain motion graphics',
  'create a cinematic advertisement concept for a perfume brand',
  'generate a detailed motion design plan for a logo reveal'
];

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function fetchDiagnostics() {
  return new Promise((resolve) => {
    const req = http.get(`${BACKEND_URL}/api/runtime/acp/diagnostics`, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch { resolve(null); } });
    });
    req.on('error', () => resolve(null));
    req.setTimeout(5000, () => { req.destroy(); resolve(null); });
  });
}

async function run() {
  console.log('=== BROWSER AUTOMATION VALIDATION ===\n');

  // 0. Verify backend
  console.log('[1/7] Verifying backend...');
  const preDiag = await fetchDiagnostics();
  if (!preDiag) { console.error('Backend not responding on :3001'); process.exit(1); }
  console.log(`  ACP: ${preDiag.runtime}, state=${preDiag.healthState}, primary=${preDiag.primaryMode}, restarts=${preDiag.restartCount}\n`);

  // 1. Launch browser
  console.log('[2/7] Launching browser...');
  const browser = await chromium.launch({
    headless: true,
    channel: 'msedge',
    args: ['--no-sandbox', '--disable-gpu']
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  const pageErrors = [];
  const consoleLogs = [];
  page.on('pageerror', e => pageErrors.push(e.message));
  page.on('console', msg => consoleLogs.push(`[${msg.type()}] ${msg.text()}`));

  // Intercept AI stream requests to track SSE events
  let streamEvents = [];
  page.on('response', async (response) => {
    const url = response.url();
    if (url.includes('/api/ai/chat/stream')) {
      try {
        const body = await response.text();
        const lines = body.split('\n').filter(l => l.startsWith('data: '));
        for (const line of lines) {
          try { streamEvents.push(JSON.parse(line.replace('data: ', ''))); } catch {}
        }
      } catch {}
    }
  });

  try {
    // 2. Navigate
    console.log('[3/7] Loading frontend...');
    await page.goto(FRONTEND_URL, { waitUntil: 'networkidle', timeout: 30000 });
    await sleep(2000);

    const title = await page.title();
    console.log(`  Title: "${title}"`);
    const rootOk = await page.evaluate(() => document.getElementById('root')?.children.length > 0);
    if (!rootOk) throw new Error('App root not rendered');
    console.log('  App loaded successfully\n');

    // 3. Find chat input
    console.log('[4/7] Locating chat interface...');
    const inputSelectors = [
      'textarea',
      'input[type="text"]',
      'div[contenteditable="true"]',
      'div[role="textbox"]',
      'input:not([type="hidden"]):not([type="submit"]):not([type="button"])'
    ];

    let chatInput = null;
    for (const sel of inputSelectors) {
      chatInput = await page.$(sel);
      if (chatInput) { console.log(`  Input found: <${sel}>`); break; }
    }

    if (!chatInput) {
      // Dump UI structure for debugging
      const html = await page.evaluate(() => document.body.innerHTML.substring(0, 3000));
      console.log(`  HTML preview: ${html.substring(0, 500)}`);
      throw new Error('Could not locate chat input');
    }

    // Check for send button
    let sendBtn = await page.$('button[type="submit"]');
    if (!sendBtn) sendBtn = await page.$('button:has(svg)');
    const useSendBtn = !!sendBtn;
    console.log(`  Send button: ${useSendBtn ? 'YES' : 'NO (will use Enter)'}`);
    console.log('  UI ready\n');

    // 4. Run prompts
    console.log('[5/7] Executing prompts...\n');
    const results = [];

    for (let i = 0; i < PROMPTS.length; i++) {
      const prompt = PROMPTS[i];
      console.log(`--- Prompt ${i+1}/${PROMPTS.length}: "${prompt}" ---`);

      // Snapshot diagnostics before
      const diagBefore = await fetchDiagnostics();
      const streamEventsBefore = streamEvents.length;

      // Clear and send
      streamEvents = [];
      await chatInput.click();
      await chatInput.fill('');
      await chatInput.type(prompt, { delay: 15 });
      await sleep(300);

      const sendTime = Date.now();
      if (useSendBtn) {
        await sendBtn.click();
      } else {
        await page.keyboard.press('Enter');
      }

      // Wait for response: poll for the chat to grow
      const initTextLen = (await page.evaluate(() => document.body.innerText)).length;
      let firstTokenLatency = null;
      let completionLatency = null;
      let timedOut = false;

      let stableCount = 0;
      let prevTextLen = initTextLen;
      let waitForStable = 3; // consecutive checks with no change = complete

      for (let tick = 1; tick <= 120; tick++) {
        await sleep(1000);

        const curLen = (await page.evaluate(() => document.body.innerText)).length;

        // Detect first token via text length increase
        if (firstTokenLatency === null && curLen > initTextLen) {
          firstTokenLatency = Date.now() - sendTime;
          console.log(`  ⌛ First token: ${firstTokenLatency}ms`);
        }

        // Check stability (no text growth)
        if (curLen === prevTextLen) {
          stableCount++;
        } else {
          stableCount = 0;
        }
        prevTextLen = curLen;

        // Mark complete when text is stable and has grown
        if (firstTokenLatency !== null && stableCount >= waitForStable) {
          completionLatency = Date.now() - sendTime;
          const newEvents = streamEvents.length;
          console.log(`  ✅ Complete: ${completionLatency}ms`);
          console.log(`  📦 SSE events: ${newEvents}`);
          break;
        }

        if (tick >= 120) {
          timedOut = true;
          completionLatency = Date.now() - sendTime;
          console.log(`  ⚠️ Timeout after ${completionLatency}ms`);
        }
      }

      // Diagnostics after
      const diagAfter = await fetchDiagnostics();
      const newStreamEvents = streamEvents.length;

      // Classify SSE events
      const types = {};
      for (const ev of streamEvents) {
        types[ev.type] = (types[ev.type] || 0) + 1;
      }

      const result = {
        prompt,
        firstTokenMs: firstTokenLatency,
        completionMs: completionLatency,
        timedOut,
        sseEvents: newStreamEvents,
        sseTypes: types,
        pageErrors: [...pageErrors],
        diagBefore,
        diagAfter
      };
      results.push(result);

      console.log(`  🖥️  ACP: ${diagAfter.healthState}, primary=${diagAfter.primaryMode}, restarts=${diagAfter.restartCount}`);
      if (diagAfter.fallbackMode) console.log(`  ⚠️ FALLBACK ACTIVE!`);
      if (result.pageErrors.length > 0) console.log(`  ❌ Page errors: ${result.pageErrors.join('; ')}`);
      console.log('');
    }

    // 5. Final diagnostics
    console.log('[6/7] Final backend check...');
    const finalDiag = await fetchDiagnostics();
    console.log(`  ACP: ${finalDiag.healthState}, primary=${finalDiag.primaryMode}, fallback=${finalDiag.fallbackMode}, restarts=${finalDiag.restartCount}\n`);

    // 6. Report
    console.log('[7/7] Generating report...');
    console.log('\n========================================');
    console.log('        VALIDATION REPORT');
    console.log('========================================\n');

    const passed = results.filter(r => !r.timedOut);
    const stalled = results.filter(r => r.timedOut);
    const errors = results.filter(r => r.pageErrors.length > 0);

    console.log(`Total prompts:  ${results.length}`);
    console.log(`Passed:         ${passed.length}`);
    console.log(`Stalled:        ${stalled.length}`);
    console.log(`UI errors:      ${errors.length}\n`);

    console.log('Per-prompt results:');
    console.log('-------------------------------------------------------------');
    console.log(`#  STATUS  LATENCY   FIRST     SSE     EVENTS           ACP`);
    console.log('-------------------------------------------------------------');
    results.forEach((r, i) => {
      const status = r.timedOut ? 'STALL' : 'OK';
      const latency = r.completionMs ? `${r.completionMs}ms`.padEnd(9) : 'N/A'.padEnd(9);
      const first = r.firstTokenMs ? `${r.firstTokenMs}ms`.padEnd(9) : 'N/A'.padEnd(9);
      const sseCount = r.sseEvents.toString().padEnd(7);
      const sseTypes = Object.keys(r.sseTypes).join(',').substring(0, 15).padEnd(17);
      const restartChange = (r.diagAfter?.restartCount || 0) - (r.diagBefore?.restartCount || 0);
      const acpState = restartChange > 0 ? `RESTART+${restartChange}` : 'healthy  ';
      console.log(`${i+1}  ${status}   ${latency} ${first} ${sseCount} ${sseTypes} ${acpState}`);
    });
    console.log('-------------------------------------------------------------\n');

    // Verify no fallbacks, no restarts, no interruptions
    let allGood = true;
    if (finalDiag.restartCount > preDiag.restartCount) {
      console.log(`❌ ACP restarted: ${preDiag.restartCount} → ${finalDiag.restartCount}`);
      allGood = false;
    }
    if (finalDiag.fallbackMode) {
      console.log('❌ Fallback mode is active');
      allGood = false;
    }
    if (stalled.length > 0) {
      console.log(`❌ ${stalled.length} prompts stalled`);
      allGood = false;
    }
    if (errors.length > 0) {
      console.log(`❌ ${errors.length} prompts had page errors`);
      allGood = false;
    }

    if (allGood) {
      console.log('✅ VALIDATION PASSED - All prompts completed successfully');
      console.log('   - No ACP crashes (restartCount stable)');
      console.log('   - No fallback activations');
      console.log('   - No interruptions');
      console.log(`   - ${passed.length}/${results.length} prompts delivered`);
    } else {
      console.log('⚠️  VALIDATION HAD ISSUES - See above');
    }

  } catch (err) {
    console.error(`\n❌ TEST FAILED: ${err.message}`);
    console.error(`Stack: ${err.stack}`);
    try {
      await page.screenshot({ path: 'failure_screenshot.png', fullPage: true });
      console.log('Screenshot saved');
    } catch {}
    process.exit(1);
  } finally {
    await browser.close();
    console.log('\nBrowser closed.');
  }
}

run().catch(err => { console.error('Fatal:', err); process.exit(1); });
