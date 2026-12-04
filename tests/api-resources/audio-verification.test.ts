import Spitch, { toFile } from 'spitch';

test.each(['content', 'url'] as const)('verifies an audio %s as multipart', async (source) => {
  const isUpload = source === 'content';
  const url = 'https://example.org/audio.wav';
  const client = new Spitch({
    apiKey: 'demo',
    fetch: async (input, init) => {
      expect(new URL(String(input)).pathname).toBe('/v1/audio-signatures/verify');
      expect(init?.method).toBe('POST');
      const form = init?.body as FormData;
      expect(form.has('content')).toBe(isUpload);
      expect(form.has('url')).toBe(!isUpload);
      if (isUpload) {
        const file = form.get('content') as File;
        expect(file.name).toBe('recording.wav');
        expect(await file.text()).toBe('audio fixture');
      } else {
        expect(form.get('url')).toBe(url);
      }
      return Response.json({
        generated_by_spitch: isUpload,
        metadata_verified: isUpload,
        exact_match: false,
        watermark_detected: false,
        confidence: 0,
        request_id: isUpload ? 'demo' : null,
      });
    },
  });
  const result: Spitch.AudioSignatureVerification = await client.speech.verify(
    isUpload ? { content: await toFile(Buffer.from('audio fixture'), 'recording.wav') } : { url },
  );
  expect(result.metadata_verified).toBe(isUpload);
  expect(result.request_id).toBe(isUpload ? 'demo' : null);
  // @ts-expect-error Check calls from untyped JavaScript too.
  expect(() => client.speech.verify({})).toThrow('exactly one');
});
