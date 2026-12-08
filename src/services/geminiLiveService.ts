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

export interface LiveToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface LiveFunctionResponse {
  id: string;
  name: string;
  response: Record<string, unknown>;
}

export interface LiveSessionCallbacks {
  onStateChange?: (state: LiveConnectionState, detail?: string) => void;
  onAudioChunk?: (base64Pcm24k: string, mimeType: string) => void;
  onInputTranscript?: (text: string) => void;
  onOutputTranscript?: (text: string) => void;
  onTextPart?: (text: string) => void;
  onToolCall?: (calls: LiveToolCall[]) => Promise<LiveFunctionResponse[]>;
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
 * Function declarations allowing Gemini 3.8 Live to control device actions
 * strictly according to the user's granted App Permissions.
 */
const HASI_PHONE_TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'make_phone_call',
        description:
          'Dials a phone call to a phone number or contact name (requires Phone permission, and Contacts permission for names).',
        parameters: {
          type: 'OBJECT',
          properties: {
            target: {
              type: 'STRING',
              description: 'Phone number or contact name to call',
            },
          },
          required: ['target'],
        },
      },
      {
        name: 'send_sms',
        description:
          'Opens an SMS message composer to a phone number or contact name (requires SMS permission).',
        parameters: {
          type: 'OBJECT',
          properties: {
            target: {
              type: 'STRING',
              description: 'Phone number or contact name',
            },
            message: {
              type: 'STRING',
              description: 'SMS text body',
            },
          },
          required: ['target', 'message'],
        },
      },
      {
        name: 'search_contacts',
        description:
          'Searches device phone contacts by name (requires Contacts permission).',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: {
              type: 'STRING',
              description: 'Name to search in contacts',
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'get_location_and_weather',
        description:
          'Gets current GPS city/location and live weather (requires Location permission).',
        parameters: {
          type: 'OBJECT',
          properties: {},
        },
      },
      {
        name: 'play_music',
        description:
          'Opens the user preferred Music app to play or search a song (requires Audio permission).',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: {
              type: 'STRING',
              description: 'Song name, mood, or artist',
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'schedule_reminder',
        description:
          'Schedules a real local phone notification reminder (requires Notifications permission).',
        parameters: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING', description: 'Reminder title' },
            body: { type: 'STRING', description: 'Reminder message' },
            secondsFromNow: {
              type: 'NUMBER',
              description: 'Delay in seconds before notification fires',
            },
          },
          required: ['title', 'body', 'secondsFromNow'],
        },
      },
      {
        name: 'open_website',
        description: 'Opens a webpage URL in the Hasi browser or device browser.',
        parameters: {
          type: 'OBJECT',
          properties: {
            url: { type: 'STRING', description: 'Full URL to open' },
          },
          required: ['url'],
        },
      },
      {
        name: 'trigger_emergency_sos',
        description:
          'Triggers Emergency SOS alert to the saved SOS contact with GPS location if available.',
        parameters: {
          type: 'OBJECT',
          properties: {},
        },
      },
      {
        name: 'save_memory',
        description: 'Saves a persistent note or preference into Hasi Memory Vault.',
        parameters: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING', description: 'Short memory title' },
            content: { type: 'STRING', description: 'Memory content' },
            category: {
              type: 'STRING',
              description: 'One of Personal, Preference, Fact, Reminder',
            },
          },
          required: ['title', 'content'],
        },
      },
    ],
  },
];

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

    let errorDetail = `HTTP ${resp.status}`;
    try {
      const errJson = await resp.json();
      if (errJson?.error?.message) {
        errorDetail = errJson.error.message;
      }
    } catch {
      // ignore
    }

    if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
      return {
        valid: false,
        message: `Invalid or unauthorized Gemini API key: ${errorDetail}`,
      };
    }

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
        // wait
      }
    };

    ws.onerror = () => {
      // Wait briefly for onclose to report code/reason if available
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
 * input/output transcription, multimodal image frames, document-grounded text turns,
 * and bidirectional tool/function calling for permission-gated phone control.
 */
export class GeminiLiveClient {
  private ws: WebSocket | null = null;
  private state: LiveConnectionState = 'disconnected';
  private callbacks: LiveSessionCallbacks = {};
  private setupResolve: (() => void) | null = null;
  private setupReject: ((err: Error) => void) | null = null;
  private lastWsErrorDetail: string | null = null;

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
    this.lastWsErrorDetail = null;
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
      }, 15000);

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
            tools: HASI_PHONE_TOOLS,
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

          // Handle Live API Function / Phone Control Tool Calls
          if (msg.toolCall?.functionCalls && this.callbacks.onToolCall) {
            const calls: LiveToolCall[] = msg.toolCall.functionCalls.map(
              (fc: { id?: string; name: string; args?: Record<string, unknown> }) => ({
                id: fc.id || fc.name,
                name: fc.name,
                args: fc.args || {},
              })
            );
            const responses = await this.callbacks.onToolCall(calls);
            this.sendToolResponse(responses);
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

      ws.onerror = (ev) => {
        const msg = (ev as { message?: string })?.message;
        if (msg) {
          this.lastWsErrorDetail = msg;
        }
        // Let onclose emit the final reason with close code
      };

      ws.onclose = (event) => {
        clearTimer();
        const reason =
          event.reason ||
          this.lastWsErrorDetail ||
          (event.code === 1000
            ? 'Session ended cleanly'
            : `Gemini 3.8 Live disconnected (code ${event.code}). Tap Reconnect to continue.`);

        if (this.setupReject) {
          this.setState('error', reason);
          this.callbacks.onError?.(reason);
          this.setupReject(new Error(reason));
          this.setupResolve = null;
          this.setupReject = null;
        } else if (event.code !== 1000) {
          this.setState('disconnected', reason);
          if (this.lastWsErrorDetail) {
            this.callbacks.onError?.(reason);
          }
        } else {
          this.setState('disconnected', reason);
        }
        this.ws = null;
        this.callbacks.onClose?.(event.code, reason);
      };
    });
  }

  public sendToolResponse(functionResponses: LiveFunctionResponse[]): void {
    if (!this.isConnected() || !this.ws) return;
    this.ws.send(
      JSON.stringify({
        toolResponse: {
          functionResponses: functionResponses.map((r) => ({
            id: r.id,
            name: r.name,
            response: r.response,
          })),
        },
      })
    );
  }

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
        // ignore
      }
      this.ws = null;
    }
    if (this.state !== 'disconnected') {
      this.state = 'disconnected';
      this.callbacks.onStateChange?.('disconnected', 'Disconnected');
    }
  }
}
