import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, readdir, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { verifyWebhookSignature } from '../dist/index.mjs';

// Output of the API's deliver_once body encoder and sign_all during rotation.
const fixture = JSON.parse(await readFile(new URL('./fixtures/webhook-signature.json', import.meta.url)));

test('verifies either v1 over the original bytes and enforces timestamp boundaries', async (t) => {
  const clock = t.mock.method(Date, 'now', () => fixture.timestamp * 1000);
  const raw = Buffer.from(fixture.body);
  for (const secret of [fixture.current, fixture.previous]) {
    assert.equal(await verifyWebhookSignature(raw, fixture.header, secret), true);
  }
  for (const offset of [-301, -300, 0, 300, 301]) {
    clock.mock.mockImplementation(() => (fixture.timestamp + offset) * 1000);
    assert.equal(await verifyWebhookSignature(raw, fixture.header, fixture.current), Math.abs(offset) <= 300);
  }
  clock.mock.mockImplementation(() => (fixture.timestamp + 1) * 1000);
  assert.equal(
    await verifyWebhookSignature(raw, fixture.header, fixture.current, { toleranceSeconds: 0 }),
    false,
  );
  assert.equal(
    await verifyWebhookSignature(raw, fixture.header, fixture.current, { toleranceSeconds: 1 }),
    true,
  );
  for (const header of [
    undefined,
    '',
    'v1=x',
    't=abc,v1=00',
    fixture.header + ',t=' + fixture.timestamp,
    fixture.header.replace('t=' + fixture.timestamp, 't=' + (fixture.timestamp + 1)),
  ]) {
    assert.equal(await verifyWebhookSignature(raw, header, fixture.current), false);
  }
  assert.equal(await verifyWebhookSignature(raw, fixture.header, 'wrong'), false);
  assert.equal(await verifyWebhookSignature(raw, fixture.header, ''), false);
  assert.equal(
    await verifyWebhookSignature(Buffer.concat([raw, Buffer.from('\n')]), fixture.header, fixture.current),
    false,
  );
  assert.equal(
    await verifyWebhookSignature(
      Buffer.from(JSON.stringify(JSON.parse(fixture.body))),
      fixture.header,
      fixture.current,
    ),
    false,
  );
  await assert.rejects(
    verifyWebhookSignature(raw, fixture.header, fixture.current, { toleranceSeconds: Infinity }),
    RangeError,
  );
});

const script = fileURLToPath(new URL('../examples/webhook-receiver.mjs', import.meta.url));
async function startReceiver(inbox, t) {
  const child = spawn(process.execPath, [script, '--port', '0', '--inbox', inbox], {
    env: { ...process.env, SPITCH_WEBHOOK_SECRET: fixture.current },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const exited = once(child, 'exit');
  const stop = async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await exited;
  };
  t.after(stop);
  const lines = createInterface({ input: child.stdout });
  const [line] = await Promise.race([
    once(lines, 'line'),
    exited.then(() => {
      throw new Error('Receiver exited before listening');
    }),
  ]);
  assert.match(line, /^Listening on http:\/\/127\.0\.0\.1:\d+\/webhooks\/spitch$/);
  return { url: line.slice('Listening on '.length), stop };
}

test(
  'records signed events exactly once across concurrent requests and receiver restart',
  { timeout: 20000 },
  async (t) => {
    const folder = await mkdtemp(join(tmpdir(), 'spitch-webhooks-'));
    t.after(() => rm(folder, { recursive: true, force: true }));
    const inbox = join(folder, 'endpoint-a');
    let receiver = await startReceiver(inbox, t);
    const body = JSON.stringify({ event: 'transcription.succeeded', data: { id: 'job_demo_01' } });
    function send(
      raw,
      { signed = raw, timestamp = Math.floor(Date.now() / 1000), delivery = 'delivery-one' } = {},
    ) {
      const mac = createHmac('sha256', fixture.current)
        .update(timestamp + '.')
        .update(signed)
        .digest('hex');
      return fetch(receiver.url, {
        method: 'POST',
        headers: {
          'Spitch-Signature': 't=' + timestamp + ',v1=' + mac,
          'Spitch-Delivery-ID': delivery,
          'Spitch-Event': 'unsigned header deliberately ignored',
        },
        body: raw,
      });
    }
    assert.equal((await send(body + ' ', { signed: body })).status, 400);
    assert.equal((await send(body, { timestamp: 1 })).status, 400);
    assert.equal((await send('not json')).status, 400);
    assert.equal((await send(JSON.stringify({ event: 'transcription.succeeded', data: {} }))).status, 400);
    assert.equal((await send('x'.repeat(1024 * 1024 + 1))).status, 413);
    assert.deepEqual(await readdir(inbox), []);
    const results = await Promise.all(
      Array.from({ length: 6 }, async (_, i) => {
        const res = await send(body, { delivery: 'delivery-' + i });
        assert.equal(res.status, 200);
        return (await res.json()).status;
      }),
    );
    assert.equal(results.filter((r) => r === 'accepted').length, 1);
    assert.equal(results.filter((r) => r === 'duplicate').length, 5);
    await receiver.stop();
    receiver = await startReceiver(inbox, t);
    assert.deepEqual(await (await send(body, { delivery: 'after-restart' })).json(), { status: 'duplicate' });
    const files = await readdir(inbox);
    assert.equal(files.length, 1);
    assert.deepEqual(JSON.parse(await readFile(join(inbox, files[0]))), {
      event: 'transcription.succeeded',
      resource_id: 'job_demo_01',
    });
    const failed = JSON.stringify({ event: 'transcription.failed', data: { id: 'job_demo_01' } });
    await rename(inbox, inbox + '-unavailable');
    assert.equal((await send(failed)).status, 503);
    await rename(inbox + '-unavailable', inbox);
    assert.deepEqual(await (await send(failed)).json(), { status: 'accepted' });
    const studioTest = JSON.stringify({
      event: 'transcription.succeeded',
      data: { test: true, task_id: 'test_123' },
    });
    assert.deepEqual(await (await send(studioTest)).json(), { status: 'accepted' });
    assert.equal((await readdir(inbox)).length, 3);
  },
);
