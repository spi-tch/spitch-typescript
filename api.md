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

# Balance

Read the prepaid USD credit for the account that owns the API key with `await client.balance.get()`. The amount is an exact decimal string. An unsuccessful lookup raises an SDK error. [Endpoint reference](https://spitch.app/docs/api-reference/billing/check-balance) · [Runnable batch credit check](examples/check-balance.mjs)

## Background transcription

`client.speech.submitTranscription()`, `client.speech.getTranscription()`, `client.speech.waitForTranscription()`. See the [two-process example](examples/transcription-job.mjs).

# Voices

- `client.voices.list()` returns `{ voices: Voice[] }` with ready built-in voices and the workspace’s ready custom voices. An empty result contains an empty array.
- `client.voices.register({ audio, transcript, name, consent: true, language? })` uploads a speaker-authorized recording with its exact transcript. The result contains the new `voice_id`. Registration sends one request.
- `client.voices.retrieve(voiceID)` returns voice metadata. Pass its `voice_id` directly to `client.speech.generate({ text, voice: voice_id })`.
- `client.voices.delete(voiceID)` deletes an owned custom voice and returns `{ deleted, voice_id }`. Built-in voices are read-only.

[Runnable Node.js example](examples/registered-voice.mjs)
