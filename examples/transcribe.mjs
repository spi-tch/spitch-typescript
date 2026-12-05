import { createReadStream } from 'node:fs';
import Spitch from 'spitch';

const [recording] = process.argv.slice(2);
const client = new Spitch();
const source =
  recording ?
    { content: createReadStream(recording) }
  : { url: 'https://spitch.app/docs-assets/audio/voices/ngozi.wav' };
const result = await client.speech.transcribe(source);
console.log(result.text);
