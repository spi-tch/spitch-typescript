import { createHash, randomUUID } from 'node:crypto';
import { link, mkdir, open, unlink } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { verifyWebhookSignature } from 'spitch';

const { values } = parseArgs({
  options: {
    port: { type: 'string', default: '8000' },
    inbox: { type: 'string', default: './webhook-inbox' },
  },
});
const secret = process.env.SPITCH_WEBHOOK_SECRET;
if (!secret) throw new Error('Set SPITCH_WEBHOOK_SECRET to the endpoint signing secret.');
const port = Number(values.port);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid port.');
const inbox = values.inbox;
await mkdir(inbox, { recursive: true, mode: 0o700 });
const maxBytes = 1024 * 1024;

async function recordEvent(event, resourceID) {
  // One directory per endpoint. The committed receipt is the local business effect.
  const key = createHash('sha256')
    .update(JSON.stringify([event, resourceID]))
    .digest('hex');
  const pending = join(inbox, '.' + randomUUID() + '.tmp');
  const file = await open(pending, 'wx', 0o600);
  try {
    try {
      await file.writeFile(JSON.stringify({ event, resource_id: resourceID }) + '\n');
      await file.sync();
    } finally {
      await file.close();
    }
    let status = 'accepted';
    try {
      await link(pending, join(inbox, key + '.json'));
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      status = 'duplicate';
    }
    const directory = await open(inbox, 'r');
    try {
      await directory.sync();
    } finally {
      await directory.close();
    }
    return status;
  } finally {
    await unlink(pending);
  }
}

async function receive(req) {
  if (req.method !== 'POST' || req.url !== '/webhooks/spitch') return [404, 'not_found'];
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBytes) {
      req.resume();
      return [413, 'body_too_large'];
    }
    chunks.push(chunk);
  }
  const rawBody = Buffer.concat(chunks);
  if (!(await verifyWebhookSignature(rawBody, req.headers['spitch-signature'], secret))) {
    return [400, 'invalid_signature'];
  }

  let payload;
  try {
    payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(rawBody));
  } catch {
    return [400, 'invalid_event'];
  }
  const event = payload?.event;
  const id = payload?.data?.id || payload?.data?.task_id;
  if (
    !['transcription.succeeded', 'transcription.failed'].includes(event) ||
    typeof id !== 'string' ||
    !id.trim()
  ) {
    return [400, 'invalid_event'];
  }
  return [200, await recordEvent(event, id)];
}

const server = createServer(async (req, res) => {
  try {
    const [code, status] = await receive(req);
    res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify({ status }));
  } catch {
    res.writeHead(503).end();
  }
});
server.listen(port, '127.0.0.1', () => {
  console.log('Listening on http://127.0.0.1:' + server.address().port + '/webhooks/spitch');
});
