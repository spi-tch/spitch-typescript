import { createReadStream } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import Spitch from 'spitch';

const [permission, recording, transcript, language] = process.argv.slice(2);
if (permission !== '--consent' || !recording || !transcript?.trim()) {
  throw new Error(
    'With the speaker’s permission, run: node registered-voice.mjs --consent SAMPLE.wav "exact transcript" [language]',
  );
}

const client = new Spitch({ maxRetries: 0 });
const voice = await client.voices.register({
  audio: createReadStream(recording),
  transcript,
  name: 'SDK example',
  consent: true,
  language,
});
console.log('Registered', voice.voice_id);
try {
  const { voices } = await client.voices.list();
  console.log('Ready voices in this workspace:', voices.length);
  const found = await client.voices.retrieve(voice.voice_id);
  const audio = await client.speech.generate({
    voice: found.voice_id,
    text: transcript,
    language,
    format: 'wav',
  });
  await writeFile('registered-voice.wav', Buffer.from(await audio.arrayBuffer()), { flag: 'wx' });
  console.log('Saved registered-voice.wav');
} finally {
  await client.voices.delete(voice.voice_id);
  console.log('Deleted', voice.voice_id);
}
