import { GeminiVoiceName } from '../types/app';

export const GEMINI_LIVE_MODEL = 'models/gemini-3.8-live';
export const GEMINI_LIVE_MODEL_ID = 'gemini-3.8-live';

const GEMINI_WS_ENDPOINT =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';

const GEMINI_REST_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export type LiveConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error';

export interface LiveSessionCallbacks {
  onStateChange?: (state: LiveConnectionState, detail?: string) => void;
  onAudioChunk?: (base64Pcm24k: string, mimeType: string) => void;
  onInputTranscript?: (text: string) => void;
  onOutputTranscript?: (text: string) => void;
  onTextPart?: (text: string) => void;
  onInterrupted?: () => void;
  onTurnComplete?: () => void;
  onError?: (errorMessage: string) => void;
  onClose?: (code: number, reason: string) => void;
}

export interface LiveSessionOptions {
  apiKey: string;
  voiceName?: GeminiVoiceName;
  systemInstruction?: string;
}

export interface KeyValidationResult {
  valid: boolean;
  message: string;
  modelVerified?: string;
}

/**
 * Validates the user's Gemini API key against the official Gemini v1beta API
 * and confirms access to the Gemini 3.8 Live model before activating AI features.
 */
export async function validateGeminiApiKey(
  rawKey: string
): Promise<KeyValidationResult> {
  const apiKey = rawKey.trim();
  if (!apiKey) {
    return {
      valid: false,
      message: 'Please enter your Gemini API key in Settings.',
    };
  }
  if (apiKey.length < 20) {
    return {
      valid: false,
      message: 'API key format looks incomplete. Check your Google AI Studio key.',
    };
  }

  try {
    const modelUrl = `${GEMINI_REST_BASE}/models/${GEMINI_LIVE_MODEL_ID}?key=${encodeURIComponent(apiKey)}`;
    const resp = await fetch(modelUrl, { method: 'GET' });

    if (resp.ok) {
      const data = await resp.json();
      return {
        valid: true,
        message: `Verified & connected to ${data.displayName || 'Gemini 3.8 Live'}.`,
        modelVerified: data.name || GEMINI_LIVE_MODEL,
      };
    }

    // Fallback check against /models list in case model metadata route returns 404 for key permissions
    let errorDetail = `HTTP ${resp.status}`;
    try {
      const errJson = await resp.json();
      if (errJson?.error?.message) {
        errorDetail = errJson.error.message;
      }
    } catch {
      // ignore JSON parse issues
    }

    if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
      return {
        valid: false,
        message: `Invalid or unauthorized Gemini API key: ${errorDetail}`,
      };
    }

    // If model lookup returned 404, verify key validity with /models and test Live setup handshake
    if (resp.status === 404) {
      const listResp = await fetch(
        `${GEMINI_REST_BASE}/models?key=${encodeURIComponent(apiKey)}`
      );
      if (!listResp.ok) {
        const listErr = await listResp.json().catch(() => ({}));
        return {
          valid: false,
          message:
            listErr?.error?.message ||
            `API key rejected (${listResp.status}). Please verify your key.`,
        };
      }
      return await testLiveSetupHandshake(apiKey);
    }

    return {
      valid: false,
      message: `Unable to verify API key (${errorDetail}).`,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Network error during key validation.';
    return {
      valid: false,
      message: `Connection failed while verifying API key: ${message}`,
    };
  }
}

/**
 * Performs a real WebSocket BidiGenerateContentSetup handshake to confirm
 * the key can open a Gemini 3.8 Live session and receive `setupComplete`.
 */
function testLiveSetupHandshake(apiKey: string): Promise<KeyValidationResult> {
  return new Promise((resolve) => {
    let settled = false;
    const wsUrl = `${GEMINI_WS_ENDPOINT}?key=${encodeURIComponent(apiKey)}`;
    const ws = new WebSocket(wsUrl);

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          ws.close();
        } catch {
          // ignore
        }
        resolve({
          valid: false,
          message: 'Timed out waiting for Gemini 3.8 Live handshake.',
        });
      }
    }, 9000);

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          setup: {
            model: GEMINI_LIVE_MODEL,
            generationConfig: {
              responseModalities: ['AUDIO'],
            },
          },
        })
      );
    };

    ws.onmessage = async (event) => {
      try {
        const text = await extractWsMessageText(event.data);
        const payload = JSON.parse(text);
        if (payload.setupComplete && !settled) {
          settled = true;
          clearTimeout(timer);
          ws.close(1000, 'Verified');
          resolve({
            valid: true,
            message: 'Gemini 3.8 Live session handshake verified.',
            modelVerified: GEMINI_LIVE_MODEL,
          });
        }
      } catch {
        // wait for next frame or close
      }
    };

    ws.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve({
          valid: false,
          message: 'WebSocket error while connecting to Gemini 3.8 Live.',
        });
      }
    };

    ws.onclose = (event) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve({
          valid: false,
          message:
            event.reason ||
            `Gemini Live closed connection (code ${event.code}). Check API key & Gemini 3.8 Live access.`,
        });
      }
    };
  });
}

async function extractWsMessageText(data: unknown): Promise<string> {
  if (typeof data === 'string') return data;
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    return await data.text();
  }
  if (data instanceof ArrayBuffer) {
    return new TextDecoder().decode(data);
  }
  return String(data);
}

/**
 * Bidirectional WebSocket client for Google's Gemini 3.8 Live API (`BidiGenerateContent`).
 * Supports real-time 16 kHz PCM audio input, 24 kHz PCM audio output,
 * input/output audio transcription, multimodal image input, and document-grounded text turns.
 */
export class GeminiLiveClient {
  private ws: WebSocket | null = null;
  private state: LiveConnectionState = 'disconnected';
  private callbacks: LiveSessionCallbacks = {};
  private setupResolve: (() => void) | null = null;
  private setupReject: ((err: Error) => void) | null = null;

  public getState(): LiveConnectionState {
    return this.state;
  }

  public isConnected(): boolean {
    return (
      this.state === 'connected' &&
      this.ws !== null &&
      this.ws.readyState === WebSocket.OPEN
    );
  }

  private setState(next: LiveConnectionState, detail?: string) {
    this.state = next;
    this.callbacks.onStateChange?.(next, detail);
  }

  public async connect(
    options: LiveSessionOptions,
    callbacks: LiveSessionCallbacks
  ): Promise<void> {
    const apiKey = options.apiKey.trim();
    if (!apiKey) {
      const msg =
        'Gemini API key is missing. Open Settings → Personal to save a valid Gemini API key.';
      callbacks.onStateChange?.('error', msg);
      callbacks.onError?.(msg);
      throw new Error(msg);
    }

    this.disconnect();
    this.callbacks = callbacks;
    this.setState('connecting', 'Connecting to Gemini 3.8 Live...');

    const wsUrl = `${GEMINI_WS_ENDPOINT}?key=${encodeURIComponent(apiKey)}`;

    return new Promise<void>((resolve, reject) => {
      this.setupResolve = resolve;
      this.setupReject = reject;

      let setupTimeout: ReturnType<typeof setTimeout> | null = setTimeout(() => {
        if (this.state === 'connecting') {
          const errMsg = 'Timed out waiting for Gemini 3.8 Live setupComplete.';
          this.setState('error', errMsg);
          this.callbacks.onError?.(errMsg);
          this.setupReject?.(new Error(errMsg));
          this.setupResolve = null;
          this.setupReject = null;
          this.disconnect();
        }
      }, 12000);

      const clearTimer = () => {
        if (setupTimeout) {
          clearTimeout(setupTimeout);
          setupTimeout = null;
        }
      };

      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        const setupPayload: Record<string, unknown> = {
          setup: {
            model: GEMINI_LIVE_MODEL,
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: options.voiceName || 'Kore',
                  },
                },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            ...(options.systemInstruction
              ? {
                  systemInstruction: {
                    parts: [{ text: options.systemInstruction }],
                  },
                }
              : {}),
          },
        };
        ws.send(JSON.stringify(setupPayload));
      };

      ws.onmessage = async (event) => {
        try {
          const raw = await extractWsMessageText(event.data);
          const msg = JSON.parse(raw);

          if (msg.error) {
            const errMsg =
              msg.error.message || 'Gemini 3.8 Live returned an error.';
            clearTimer();
            this.setState('error', errMsg);
            this.callbacks.onError?.(errMsg);
            if (this.setupReject) {
              this.setupReject(new Error(errMsg));
              this.setupResolve = null;
              this.setupReject = null;
            }
            return;
          }

          if (msg.setupComplete) {
            clearTimer();
            this.setState('connected', 'Gemini 3.8 Live • Active');
            if (this.setupResolve) {
              this.setupResolve();
              this.setupResolve = null;
              this.setupReject = null;
            }
            return;
          }

          const sc = msg.serverContent;
          if (!sc) return;

          if (sc.interrupted) {
            this.callbacks.onInterrupted?.();
          }

          if (sc.inputTranscription?.text) {
            this.callbacks.onInputTranscript?.(sc.inputTranscription.text);
          }

          if (sc.outputTranscription?.text) {
            this.callbacks.onOutputTranscript?.(sc.outputTranscription.text);
          }

          const parts = sc.modelTurn?.parts;
          if (Array.isArray(parts)) {
            for (const part of parts) {
              if (
                part.inlineData?.data &&
                typeof part.inlineData?.mimeType === 'string' &&
                part.inlineData.mimeType.includes('audio/pcm')
              ) {
                this.callbacks.onAudioChunk?.(
                  part.inlineData.data,
                  part.inlineData.mimeType
                );
              }
              if (typeof part.text === 'string' && part.text.length > 0) {
                this.callbacks.onTextPart?.(part.text);
              }
            }
          }

          if (sc.turnComplete) {
            this.callbacks.onTurnComplete?.();
          }
        } catch (err) {
          const errMsg =
            err instanceof Error
              ? err.message
              : 'Failed to parse Gemini 3.8 Live server message.';
          this.callbacks.onError?.(errMsg);
        }
      };

      ws.onerror = () => {
        clearTimer();
        const errMsg =
          'WebSocket connection error with Gemini 3.8 Live. Check network and API key.';
        this.setState('error', errMsg);
        this.callbacks.onError?.(errMsg);
        if (this.setupReject) {
          this.setupReject(new Error(errMsg));
          this.setupResolve = null;
          this.setupReject = null;
        }
      };

      ws.onclose = (event) => {
        clearTimer();
        const reason =
          event.reason ||
          (event.code === 1000
            ? 'Session ended cleanly'
            : `Connection closed (code ${event.code})`);

        if (this.setupReject) {
          this.setState('error', reason);
          this.callbacks.onError?.(reason);
          this.setupReject(new Error(reason));
          this.setupResolve = null;
          this.setupReject = null;
        } else if (this.state !== 'error') {
          this.setState('disconnected', reason);
        }
        this.ws = null;
        this.callbacks.onClose?.(event.code, reason);
      };
    });
  }

  /**
   * Streams 16 kHz, 16-bit little-endian mono PCM microphone audio chunks via `realtimeInput`.
   */
  public sendAudioChunk(base64Pcm16k: string): void {
    if (!this.isConnected() || !this.ws) return;
    this.ws.send(
      JSON.stringify({
        realtimeInput: {
          mediaChunks: [
            {
              mimeType: 'audio/pcm;rate=16000',
              data: base64Pcm16k,
            },
          ],
        },
      })
    );
  }

  /**
   * Streams an image frame (JPEG/PNG base64) via `realtimeInput`.
   */
  public sendImageFrame(
    base64Data: string,
    mimeType: 'image/jpeg' | 'image/png' = 'image/jpeg'
  ): void {
    if (!this.isConnected() || !this.ws) {
      throw new Error('Gemini 3.8 Live session is not connected.');
    }
    this.ws.send(
      JSON.stringify({
        realtimeInput: {
          mediaChunks: [
            {
              mimeType,
              data: base64Data,
            },
          ],
        },
      })
    );
  }

  /**
   * Sends a discrete conversational turn (text + optional inline image) via `clientContent`.
   */
  public sendTextTurn(
    text: string,
    image?: { base64: string; mimeType: string }
  ): void {
    if (!this.isConnected() || !this.ws) {
      throw new Error('Gemini 3.8 Live session is not connected.');
    }
    const parts: Array<Record<string, unknown>> = [];
    if (image) {
      parts.push({
        inlineData: {
          mimeType: image.mimeType,
          data: image.base64,
        },
      });
    }
    parts.push({ text });

    this.ws.send(
      JSON.stringify({
        clientContent: {
          turns: [
            {
              role: 'user',
              parts,
            },
          ],
          turnComplete: true,
        },
      })
    );
  }

  public disconnect(): void {
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onerror = null;
        this.ws.onclose = null;
        if (
          this.ws.readyState === WebSocket.OPEN ||
          this.ws.readyState === WebSocket.CONNECTING
        ) {
          this.ws.close(1000, 'Client disconnect');
        }
      } catch {
        // ignore close cleanup errors
      }
      this.ws = null;
    }
    if (this.state !== 'disconnected') {
      this.state = 'disconnected';
      this.callbacks.onStateChange?.('disconnected', 'Disconnected');
    }
  }
}
