import Spitch, { toFile } from 'spitch';

const voice: Spitch.Voice = {
  voice_id: 'voice_123',
  name: 'My test voice',
  kind: 'custom',
  status: 'ready',
  language: 'en',
  created_at: '2026-11-29T09:00:00Z',
  updated_at: '2026-11-29T09:00:00Z',
};
const systemVoice: Spitch.Voice = {
  ...voice,
  voice_id: 'ngozi',
  name: 'Ngozi',
  kind: 'system',
  language: null,
};

test('registers, lists, looks up, synthesizes with and deletes the returned voice ID', async () => {
  const requests: Request[] = [];
  const wav = Buffer.from('RIFF-sample');
  const responses = [
    Response.json(voice),
    Response.json({ voices: [systemVoice, voice] }),
    Response.json(voice),
    new Response(wav, { headers: { 'content-type': 'audio/wav' } }),
    Response.json({ voice_id: voice.voice_id, deleted: true }),
  ];
  const client = new Spitch({
    apiKey: 'workspace-test',
    maxRetries: 0,
    fetch: async (url, init) => {
      if (String(url) === 'data:,') return new Response();
      requests.push(new Request(url, init));
      return responses.shift()!;
    },
  });
  const registered = await client.voices.register({
    audio: await toFile(wav, 'my-recording.wav', { type: 'audio/wav' }),
    transcript: 'The recorded words.',
    consent: true,
    name: voice.name,
    language: 'en',
  });
  const listing = await client.voices.list();
  expect(listing.voices).toEqual([systemVoice, registered]);
  const found = await client.voices.retrieve(registered.voice_id);
  expect(found).toEqual(voice);
  const audio = await client.speech.generate({ text: 'Another line.', voice: found.voice_id, format: 'wav' });
  expect(Buffer.from(await audio.arrayBuffer())).toEqual(wav);
  expect(await client.voices.delete(registered.voice_id)).toEqual({
    deleted: true,
    voice_id: voice.voice_id,
  });

  expect(requests.map((req) => [req.method, new URL(req.url).pathname])).toEqual([
    ['POST', '/v1/voices'],
    ['GET', '/v1/voices'],
    ['GET', '/v1/voices/voice_123'],
    ['POST', '/v1/speech'],
    ['DELETE', '/v1/voices/voice_123'],
  ]);
  for (const request of requests) expect(request.headers.get('authorization')).toBe('Bearer workspace-test');
  const form = await requests[0]!.formData();
  expect(form.get('consent')).toBe('true');
  expect(form.get('transcript')).toBe('The recorded words.');
  expect(form.get('name')).toBe(voice.name);
  expect(form.get('language')).toBe('en');
  const sample = form.get('audio') as File;
  expect(sample.name).toBe('my-recording.wav');
  expect(Buffer.from(await sample.arrayBuffer())).toEqual(wav);
  expect(await requests[3]!.json()).toEqual({ text: 'Another line.', voice: voice.voice_id, format: 'wav' });
});

test('returns an empty collection without inventing voices', async () => {
  const client = new Spitch({
    apiKey: 'test',
    baseURL: process.env['TEST_API_BASE_URL'] ?? 'http://127.0.0.1:4010',
  });
  expect((await client.voices.list()).voices).toEqual([]);
});

test('requires explicit consent before reading or uploading the sample', async () => {
  const fetch = jest.fn();
  const client = new Spitch({ apiKey: 'test', fetch });
  const params = {
    audio: await toFile(Buffer.from('sample'), 'test.wav'),
    name: 'My voice',
    transcript: 'Hello.',
  };
  // @ts-expect-error consent is required
  expect(() => client.voices.register(params)).toThrow('consent');
  // @ts-expect-error a speaker who declined cannot be registered
  expect(() => client.voices.register({ ...params, consent: false })).toThrow('consent');
  expect(fetch).not.toHaveBeenCalled();
});

test('omits an unspecified language and never automatically repeats a failed registration', async () => {
  const requests: Request[] = [];
  const client = new Spitch({
    apiKey: 'test',
    maxRetries: 2,
    fetch: async (url, init) => {
      if (String(url) === 'data:,') return new Response();
      requests.push(new Request(url, init));
      return Response.json({ detail: 'Unavailable' }, { status: 503 });
    },
  });
  await expect(
    client.voices.register({
      audio: await toFile(Buffer.from('sample'), 'test.wav'),
      transcript: 'Hello.',
      name: 'My voice',
      consent: true,
    }),
  ).rejects.toMatchObject({ status: 503 });
  expect(requests).toHaveLength(1);
  expect((await requests[0]!.formData()).has('language')).toBe(false);
});

test('encodes opaque IDs, rejects empty IDs, and preserves owner permission errors', async () => {
  const paths: string[] = [];
  const client = new Spitch({
    apiKey: 'test',
    fetch: async (url) => {
      paths.push(new URL(String(url)).pathname);
      return Response.json({ detail: 'Voice does not belong to this owner.' }, { status: 403 });
    },
  });
  expect(() => client.voices.retrieve('')).toThrow('voice ID');
  expect(() => client.voices.delete(' ')).toThrow('voice ID');
  await expect(client.voices.retrieve('other/id')).rejects.toMatchObject({ status: 403 });
  await expect(client.voices.delete('other/id')).rejects.toMatchObject({ status: 403 });
  expect(paths).toEqual(['/v1/voices/other%2Fid', '/v1/voices/other%2Fid']);
});
