import { APIPromise } from '../core/api-promise';
import { APIResource } from '../core/resource';
import type { Uploadable } from '../core/uploads';
import type { RequestOptions } from '../internal/request-options';
import { multipartFormRequestOptions } from '../internal/uploads';
import { path } from '../internal/utils/path';

export class Voices extends APIResource {
  /** List ready built-in voices and custom voices owned by this workspace. */
  list(options?: RequestOptions): APIPromise<VoiceListResponse> {
    return this._client.get('/v1/voices', options);
  }

  /** Read metadata for a voice available to this workspace. */
  retrieve(voiceID: string, options?: RequestOptions): APIPromise<Voice> {
    return this._client.get(voicePath(voiceID), options);
  }

  /** Register one voice from a recording the speaker has given permission to use. */
  register(body: VoiceRegisterParams, options?: RequestOptions): APIPromise<Voice> {
    if (body.consent !== true) throw new TypeError('Voice registration requires the speaker’s consent.');
    // A repeated POST would create a second voice if the first response was lost.
    return this._client.post(
      '/v1/voices',
      multipartFormRequestOptions({ ...options, body, maxRetries: 0 }, this._client),
    );
  }

  /** Delete a custom voice owned by this workspace. */
  delete(voiceID: string, options?: RequestOptions): APIPromise<VoiceDeleteResponse> {
    return this._client.delete(voicePath(voiceID), options);
  }
}

function voicePath(voiceID: string): string {
  if (!voiceID.trim()) throw new TypeError('Provide a voice ID.');
  return path`/v1/voices/${voiceID}`;
}

export interface Voice {
  voice_id: string;
  name: string;
  kind: 'system' | 'custom';
  status: 'ready' | 'deleted';
  language?: string | null;
  created_at: string;
  updated_at: string;
}

export interface VoiceListResponse {
  voices: Voice[];
}

export interface VoiceRegisterParams {
  /** Reference audio recorded by the consenting speaker. */
  audio: Uploadable;
  /** The words actually spoken in the recording. */
  transcript: string;
  name: string;
  /** Confirm the speaker gave permission to register their voice. */
  consent: true;
  /** ISO 639 language code for the recording, when known. */
  language?: string;
}

export interface VoiceDeleteResponse {
  deleted: boolean;
  voice_id: string;
}

export declare namespace Voices {
  export {
    type Voice as Voice,
    type VoiceListResponse as VoiceListResponse,
    type VoiceRegisterParams as VoiceRegisterParams,
    type VoiceDeleteResponse as VoiceDeleteResponse,
  };
}
