import { createReadStream } from 'node:fs';
import { parseArgs } from 'node:util';
import Spitch from 'spitch';

const { values } = parseArgs({ options: { file: { type: 'string' }, url: { type: 'string' } } });
if (Boolean(values.file) === Boolean(values.url)) {
  throw new Error('Use --file <path> or --url <public audio URL>.');
}
const client = new Spitch();
const result = await client.speech.verify(
  values.file ? { content: createReadStream(values.file) } : { url: values.url },
);
if (result.metadata_verified) {
  console.log('Verified signed Spitch metadata');
  if (result.request_id) console.log('Generation request ID:', result.request_id);
} else if (result.watermark_detected) {
  console.log('Legacy watermark signal only; origin unverified');
} else {
  console.log('No verified Spitch metadata');
}
