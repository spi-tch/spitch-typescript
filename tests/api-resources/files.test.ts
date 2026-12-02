// File generated from our OpenAPI spec by Stainless. See CONTRIBUTING.md for details.

import Spitch, { toFile } from 'spitch';

const client = new Spitch({
  apiKey: 'My API Key',
  baseURL: process.env['TEST_API_BASE_URL'] ?? 'http://127.0.0.1:4010',
});

describe('resource files', () => {
  test('list', async () => {
    const responsePromise = client.files.list();
    const rawResponse = await responsePromise.asResponse();
    expect(rawResponse).toBeInstanceOf(Response);
    const response = await responsePromise;
    expect(response).not.toBeInstanceOf(Response);
    const dataAndResponse = await responsePromise.withResponse();
    expect(dataAndResponse.data).toBe(response);
    expect(dataAndResponse.response).toBe(rawResponse);
  });

  test('list: request options and params are passed correctly', async () => {
    // ensure the request options are being passed correctly by passing an invalid HTTP method in order to cause an error
    await expect(
      client.files.list({ cursor: 'cursor', limit: 99 }, { path: '/_stainless_unknown_path' }),
    ).rejects.toThrow(Spitch.NotFoundError);
  });

  test('delete', async () => {
    const responsePromise = client.files.delete('182bd5e5-6e1a-4fe4-a799-aa6d9a6ab26e');
    const rawResponse = await responsePromise.asResponse();
    expect(rawResponse).toBeInstanceOf(Response);
    const response = await responsePromise;
    expect(response).not.toBeInstanceOf(Response);
    const dataAndResponse = await responsePromise.withResponse();
    expect(dataAndResponse.data).toBe(response);
    expect(dataAndResponse.response).toBe(rawResponse);
  });

  test('download', async () => {
    const responsePromise = client.files.download('182bd5e5-6e1a-4fe4-a799-aa6d9a6ab26e');
    const rawResponse = await responsePromise.asResponse();
    expect(rawResponse).toBeInstanceOf(Response);
    const response: Spitch.FileDownloadResponse = await responsePromise;
    expect(response).toEqual({
      file_id: '182bd5e5-6e1a-4fe4-a799-aa6d9a6ab26e',
      url: 'https://example.invalid/sample',
      expires_at: '2026-12-02T09:15:00Z',
      content_type: 'audio/wav',
      original_name: 'speech.wav',
      size_bytes: 364,
    });
    const dataAndResponse = await responsePromise.withResponse();
    expect(dataAndResponse.data).toBe(response);
    expect(dataAndResponse.response).toBe(rawResponse);
  });

  test.each([{}, { content_type: null, original_name: null, size_bytes: null }])(
    'download: passes through optional metadata and forwards the requested lifetime',
    async (optional) => {
      const body = {
        file_id: 'workspace-file',
        url: 'https://storage.test/audio.wav?signature=opaque',
        expires_at: '2026-12-02T09:15:00Z',
        ...optional,
        future_field: 'preserved',
      };
      const testClient = new Spitch({
        apiKey: 'fixture-key',
        fetch: async (input) => {
          const url = new URL(String(input));
          expect(url.pathname).toBe('/v1/files/workspace-file/url');
          expect(url.searchParams.get('ttl')).toBe('5');
          return Response.json(body);
        },
      });
      const response: Spitch.FileDownloadResponse = await testClient.files.download('workspace-file', {
        ttl: 5,
      });
      expect(response).toEqual(body);
    },
  );

  test('download: request options and params are passed correctly', async () => {
    // ensure the request options are being passed correctly by passing an invalid HTTP method in order to cause an error
    await expect(
      client.files.download(
        '182bd5e5-6e1a-4fe4-a799-aa6d9a6ab26e',
        { ttl: 60 },
        { path: '/_stainless_unknown_path' },
      ),
    ).rejects.toThrow(Spitch.NotFoundError);
  });

  test('get', async () => {
    const responsePromise = client.files.get('182bd5e5-6e1a-4fe4-a799-aa6d9a6ab26e');
    const rawResponse = await responsePromise.asResponse();
    expect(rawResponse).toBeInstanceOf(Response);
    const response = await responsePromise;
    expect(response).not.toBeInstanceOf(Response);
    const dataAndResponse = await responsePromise.withResponse();
    expect(dataAndResponse.data).toBe(response);
    expect(dataAndResponse.response).toBe(rawResponse);
  });

  test('upload: only required params', async () => {
    const responsePromise = client.files.upload({
      file: await toFile(Buffer.from('Example data'), 'README.md'),
    });
    const rawResponse = await responsePromise.asResponse();
    expect(rawResponse).toBeInstanceOf(Response);
    const response = await responsePromise;
    expect(response).not.toBeInstanceOf(Response);
    const dataAndResponse = await responsePromise.withResponse();
    expect(dataAndResponse.data).toBe(response);
    expect(dataAndResponse.response).toBe(rawResponse);
  });

  test('upload: required and optional params', async () => {
    const response = await client.files.upload({
      file: await toFile(Buffer.from('Example data'), 'README.md'),
    });
  });

  test('usage', async () => {
    const responsePromise = client.files.usage();
    const rawResponse = await responsePromise.asResponse();
    expect(rawResponse).toBeInstanceOf(Response);
    const response = await responsePromise;
    expect(response).not.toBeInstanceOf(Response);
    const dataAndResponse = await responsePromise.withResponse();
    expect(dataAndResponse.data).toBe(response);
    expect(dataAndResponse.response).toBe(rawResponse);
  });
});
