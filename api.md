# Speech

Types:

- <code><a href="./src/resources/speech.ts">Segment</a></code>
- <code><a href="./src/resources/speech.ts">Transcription</a></code>

Methods:

- <code title="post /v1/speech">client.speech.<a href="./src/resources/speech.ts">generate</a>({ ...params }) -> Response</code>
- <code title="post /v1/transcriptions">client.speech.<a href="./src/resources/speech.ts">transcribe</a>({ ...params }) -> Transcription</code>

Pass one source to `speech.transcribe`: `content` for an upload or `url` for a public HTTP(S) audio URL. [Run the transcription example](examples/transcribe.mjs) with `SPITCH_API_KEY` set.

# Text

Types:

- <code><a href="./src/resources/text.ts">Diacritics</a></code>
- <code><a href="./src/resources/text.ts">Translation</a></code>

Methods:

- <code title="post /v1/diacritics">client.text.<a href="./src/resources/text.ts">toneMark</a>({ ...params }) -> Diacritics</code>
- <code title="post /v1/translate">client.text.<a href="./src/resources/text.ts">translate</a>({ ...params }) -> Translation</code>

# Files

Types:

- <code><a href="./src/resources/files.ts">FileMeta</a></code>
- <code><a href="./src/resources/files.ts">FileUsage</a></code>
- <code><a href="./src/resources/files.ts">FileDeleteResponse</a></code>
- <code><a href="./src/resources/files.ts">FileDownloadResponse</a></code>

Methods:

- <code title="get /v1/files">client.files.<a href="./src/resources/files.ts">list</a>({ ...params }) -> FileMetasFilesCursor</code>
- <code title="delete /v1/files/{file_id}">client.files.<a href="./src/resources/files.ts">delete</a>(fileID) -> FileDeleteResponse</code>
- <code title="get /v1/files/{file_id}/url">client.files.<a href="./src/resources/files.ts">download</a>(fileID, { ...params }) -> <a href="./src/resources/files.ts">FileDownloadResponse</a></code>
- <code title="get /v1/files/{file_id}">client.files.<a href="./src/resources/files.ts">get</a>(fileID) -> FileMeta</code>
- <code title="post /v1/files">client.files.<a href="./src/resources/files.ts">upload</a>({ ...params }) -> FileMeta</code>
- <code title="get /v1/files:usage">client.files.<a href="./src/resources/files.ts">usage</a>() -> FileUsage</code>

Set `SPITCH_API_KEY` for the workspace that owns the file and run [`node examples/download-file.mjs FILE_ID OUTPUT_PATH`](./examples/download-file.mjs) to save the audio. The link expires at `expires_at`. Call `files.download` again for a fresh link.

## Migrate a local recording to direct transcription

**Before.** A preliminary Files upload requires a signed-in workspace member. This step returns HTTP 403 with an API key.

```ts
await client.files.upload({ file: createReadStream('ngozi.wav') });
```

**After.** Send the same recording as `content` to `speech.transcribe` and read `text` from its response.

```ts
import { createReadStream } from 'node:fs';

const transcript = await client.speech.transcribe({ content: createReadStream('ngozi.wav') });
console.log(transcript.text);
```

Set `SPITCH_API_KEY`, then run [`node examples/transcribe.mjs ngozi.wav`](./examples/transcribe.mjs) with your local recording. [Files migration guide](https://spitch.app/docs/api-reference/files/upload-file)

# Balance

Read the prepaid USD credit for the account that owns the API key with `await client.balance.get()`. The amount is an exact decimal string. An unsuccessful lookup raises an SDK error. [Endpoint reference](https://spitch.app/docs/api-reference/billing/check-balance) · [Runnable batch credit check](examples/check-balance.mjs)

## Background transcription

`client.speech.submitTranscription()`, `client.speech.getTranscription()`, `client.speech.waitForTranscription()`. See the [two-process example](examples/transcription-job.mjs).
