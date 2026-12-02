import { open, unlink } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import Spitch from 'spitch';

async function download(fileId, output) {
  const client = new Spitch();
  const link = await client.files.download(fileId, { ttl: 15 });
  // The URL already grants read access. Use fetch without the workspace key.
  const response = await fetch(link.url);
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error(`Storage returned HTTP ${response.status}. Request a fresh link and try again.`);
  }

  const file = await open(output, 'wx');
  try {
    await pipeline(Readable.fromWeb(response.body), file.createWriteStream());
  } catch (error) {
    await file.close();
    await unlink(output);
    throw error;
  }
  console.log(`Saved ${output}. Link expires at ${link.expires_at}.`);
}

const [fileId, output] = process.argv.slice(2);
if (!fileId || !output) {
  console.error('Usage: node download-file.mjs FILE_ID OUTPUT_PATH (set SPITCH_API_KEY)');
  process.exitCode = 1;
} else {
  try {
    await download(fileId, output);
  } catch (error) {
    if (error instanceof Spitch.APIError) {
      console.error(`Could not request a download link (HTTP ${error.status ?? 'unavailable'}).`);
    } else if (error?.code === 'EEXIST') {
      console.error(`The output path already exists: ${output}`);
    } else if (error instanceof Error && error.message.startsWith('Storage returned HTTP ')) {
      console.error(error.message);
    } else {
      console.error('Could not save the file. Check the output path and request a fresh link.');
    }
    process.exitCode = 1;
  }
}
