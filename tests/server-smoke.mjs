import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { writeFile, rm } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';

test('production serves root/Pages assets and JSON before SPA fallback', async () => {
  const port = '4317';
  const origin = `http://127.0.0.1:${port}`;
  const fixture = new URL('../dist/data/server-smoke.json', import.meta.url);
  await writeFile(fixture, '{"smoke":true}');
  const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, NODE_ENV: 'production', PORT: port, ENABLE_IN_PROCESS_SCHEDULER: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let logs = '';
  child.stdout.on('data', data => { logs += data; });
  child.stderr.on('data', data => { logs += data; });
  try {
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      if (child.exitCode !== null) throw new Error(logs);
      try { ready = (await fetch(origin)).ok; } catch {}
      if (ready) break;
      await delay(100);
    }
    assert.ok(ready, logs);
    for (const prefix of ['', '/Fresh-Meat-Retail-BI']) {
      const page = await fetch(origin + prefix + '/');
      assert.equal(page.status, 200);
      const html = await page.text();
      const asset = html.match(/src="([^"]+\.js)"/);
      assert.ok(asset, 'built application entry exists');
      assert.equal((await fetch(new URL(asset[1], origin))).status, 200);
      const response = await fetch(origin + prefix + '/data/server-smoke.json');
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { smoke: true });
      const missing = await fetch(origin + prefix + '/data/missing-smoke.json');
      assert.equal(missing.status, 404);
      assert.equal((await missing.json()).status, 'FAIL_CLOSED');
    }
    assert.ok(!logs.includes('scheduler initialized'), 'preview does not run a duplicate scheduler');
  } finally {
    child.kill('SIGTERM');
    await rm(fixture, { force: true });
  }
});
