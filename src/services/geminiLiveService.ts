import { GeminiVoiceName } from '../types/app';

export const GEMINI_LIVE_MODEL = 'models/gemini-3.8-live';
export const GEMINI_LIVE_MODEL_ID = 'gemini-3.8-live';
export const GEMINI_LIVE_MODEL_CANDIDATES = ['models/gemini-3.8-live'];

const GEMINI_WS_ENDPOINT =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';

export const GEMINI_REST_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export const ALL_GEMINI_VOICES: GeminiVoiceName[] = [
  'Aoede',
  'Kore',
  'Leda',
  'Zephyr',
  'Autonoe',
  'Callirrhoe',
  'Despina',
  'Erinome',
  'Laomedeia',
  'Pulcherrima',
  'Sulafat',
  'Vindemiatrix',
];

export const VOICE_CATALOG: Array<{
  name: GeminiVoiceName;
  gender: 'Female';
  style: string;
}> = [
  { name: 'Aoede', gender: 'Female', style: 'Sweet & Romantic' },
  { name: 'Kore', gender: 'Female', style: 'Warm & Caring' },
  { name: 'Leda', gender: 'Female', style: 'Soft & Melodic' },
  { name: 'Zephyr', gender: 'Female', style: 'Bright & Cheerful' },
  { name: 'Autonoe', gender: 'Female', style: 'Calm & Gentle' },
  { name: 'Callirrhoe', gender: 'Female', style: 'Cute & Easygoing' },
  { name: 'Despina', gender: 'Female', style: 'Smooth & Loving' },
  { name: 'Erinome', gender: 'Female', style: 'Clear & Sweet' },
  { name: 'Laomedeia', gender: 'Female', style: 'Playful & Upbeat' },
  { name: 'Pulcherrima', gender: 'Female', style: 'Tender & Expressive' },
  { name: 'Sulafat', gender: 'Female', style: 'Warm & Cozy' },
  { name: 'Vindemiatrix', gender: 'Female', style: 'Gentle & Soothing' },
];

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
  onNewTurn?: () => void;
  onInputTranscript?: (text: string) => void;
  onOutputTranscript?: (text: string) => void;
  onTextPart?: (text: string) => void;
  onToolCall?: (calls: LiveToolCall[]) => Promise<LiveFunctionResponse[]>;
  onInterrupted?: () => void;
  onTurnComplete?: () => void;
  onReconnecting?: (attempt: number, reason: string) => void;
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
        name: 'send_email',
        description: 'Opens the email composer to send an email.',
        parameters: {
          type: 'OBJECT',
          properties: {
            to: { type: 'STRING', description: 'Recipient email address' },
            subject: { type: 'STRING', description: 'Email subject' },
            body: { type: 'STRING', description: 'Email body' },
          },
          required: ['to'],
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
        name: 'open_app',
        description:
          'Opens an installed Android app by name (e.g. WhatsApp, YouTube, Instagram, Facebook, Chrome, Spotify, Camera, Settings).',
        parameters: {
          type: 'OBJECT',
          properties: {
            appName: {
              type: 'STRING',
              description: 'Name of the app to open',
            },
          },
          required: ['appName'],
        },
      },
      {
        name: 'device_control',
        description:
          'Controls phone hardware and settings: flashlight (on/off), ringer (normal/vibrate/silent), volume (0-100), auto_rotation (on/off), dnd (on/off), screen_pinning (on/off), or opens wifi, bluetooth, hotspot, battery, display, storage, accessibility, notifications settings.',
        parameters: {
          type: 'OBJECT',
          properties: {
            target: {
              type: 'STRING',
              description:
                'One of: flashlight, ringer, volume, auto_rotation, dnd, screen_pinning, wifi, bluetooth, hotspot, battery, display, storage, accessibility, notifications',
            },
            state: {
              type: 'STRING',
              description:
                'Desired value: on, off, normal, vibrate, silent, or volume percentage 0-100',
            },
          },
          required: ['target'],
        },
      },
      {
        name: 'control_media',
        description: 'Controls music/video playback: play, pause, next, previous, toggle.',
        parameters: {
          type: 'OBJECT',
          properties: {
            action: {
              type: 'STRING',
              description: 'One of: play, pause, next, previous, toggle',
            },
          },
          required: ['action'],
        },
      },
      {
        name: 'set_alarm',
        description: 'Sets an Android alarm for a specific hour (0-23) and minute (0-59).',
        parameters: {
          type: 'OBJECT',
          properties: {
            hour: { type: 'NUMBER', description: 'Hour 0-23' },
            minute: { type: 'NUMBER', description: 'Minute 0-59' },
            label: { type: 'STRING', description: 'Alarm label' },
          },
          required: ['hour', 'minute'],
        },
      },
      {
        name: 'set_timer',
        description: 'Starts an Android countdown timer for N seconds.',
        parameters: {
          type: 'OBJECT',
          properties: {
            seconds: { type: 'NUMBER', description: 'Timer duration in seconds' },
            label: { type: 'STRING', description: 'Timer label' },
          },
          required: ['seconds'],
        },
      },
      {
        name: 'add_calendar_event',
        description: 'Creates a new calendar event.',
        parameters: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING', description: 'Event title' },
            description: { type: 'STRING', description: 'Event details' },
            minutesFromNow: { type: 'NUMBER', description: 'Start offset in minutes' },
          },
          required: ['title'],
        },
      },
      {
        name: 'clipboard_action',
        description: 'Reads or writes device clipboard text.',
        parameters: {
          type: 'OBJECT',
          properties: {
            action: { type: 'STRING', description: 'read or write' },
            text: { type: 'STRING', description: 'Text to copy when action is write' },
          },
          required: ['action'],
        },
      },
      {
        name: 'manage_files_cache',
        description: 'Clears app cache memory or opens phone storage manager.',
        parameters: {
          type: 'OBJECT',
          properties: {
            action: { type: 'STRING', description: 'clear_cache or open_storage' },
          },
          required: ['action'],
        },
      },
      {
        name: 'send_whatsapp',
        description: 'Opens WhatsApp to send a message to a phone number or contact.',
        parameters: {
          type: 'OBJECT',
          properties: {
            target: { type: 'STRING', description: 'Phone number or contact name' },
            message: { type: 'STRING', description: 'Message text' },
          },
          required: ['message'],
        },
      },
      {
        name: 'post_social_media',
        description:
          'Picks a photo or video from the gallery/album (with user permission) and shares/posts it directly to Facebook or Instagram (feed post or story).',
        parameters: {
          type: 'OBJECT',
          properties: {
            platform: { type: 'STRING', description: 'facebook or instagram' },
            caption: { type: 'STRING', description: 'Post caption' },
            isStory: { type: 'BOOLEAN', description: 'true to post as Story, false for regular post' },
          },
          required: ['platform'],
        },
      },
      {
        name: 'screen_control',
        description:
          'Controls the phone screen via Accessibility Service: go back, home, recents, open notifications, lock screen, take screenshot, scroll up/down, click a button by visible text, or type text.',
        parameters: {
          type: 'OBJECT',
          properties: {
            action: {
              type: 'STRING',
              description:
                'One of: back, home, recents, notifications, lock, screenshot, scroll_down, scroll_up, click_text, type_text',
            },
            arg: {
              type: 'STRING',
              description: 'Optional text for click_text or type_text',
            },
          },
          required: ['action'],
        },
      },
      {
        name: 'execute_autonomous_task',
        description:
          'Runs an autonomous multi-step Accessibility Agent loop (Observe -> Reason -> Act -> Verify) to complete complex on-screen tasks across apps. Use when a user command requires multiple steps (e.g., opening an app, finding a button, scrolling, and typing text). Never enters passwords/OTPs/PINs and pauses for confirmation before sending/deleting/posting.',
        parameters: {
          type: 'OBJECT',
          properties: {
            goal: {
              type: 'STRING',
              description: 'The complete user goal to accomplish autonomously on screen',
            },
            maxSteps: {
              type: 'NUMBER',
              description: 'Maximum reasoning/action steps (default 8, max 12)',
            },
          },
          required: ['goal'],
        },
      },
      {
        name: 'accessibility_observe_screen',
        description:
          'Reads all currently visible UI element labels and text on the Android screen so you can reason about the current state before clicking, scrolling, or typing.',
        parameters: {
          type: 'OBJECT',
          properties: {},
        },
      },
      {
        name: 'accessibility_click',
        description:
          'Clicks a visible button, menu item, tab, or link on the current Android screen by its text label using the Accessibility Service.',
        parameters: {
          type: 'OBJECT',
          properties: {
            targetText: {
              type: 'STRING',
              description: 'Exact or partial visible text of the element to click',
            },
          },
          required: ['targetText'],
        },
      },
      {
        name: 'accessibility_scroll',
        description:
          'Scrolls the current Android screen up or down using the Accessibility Service.',
        parameters: {
          type: 'OBJECT',
          properties: {
            direction: {
              type: 'STRING',
              description: 'One of: down, up',
            },
          },
          required: ['direction'],
        },
      },
      {
        name: 'accessibility_type',
        description:
          'Types text into the currently focused input field on screen via the Accessibility Service. Never type passwords, OTPs, or banking PINs.',
        parameters: {
          type: 'OBJECT',
          properties: {
            text: {
              type: 'STRING',
              description: 'Text to type into the focused input field',
            },
          },
          required: ['text'],
        },
      },
      {
        name: 'set_brightness',
        description: 'Sets screen brightness percentage (5 to 100).',
        parameters: {
          type: 'OBJECT',
          properties: {
            percent: { type: 'NUMBER', description: 'Brightness percentage 5-100' },
          },
          required: ['percent'],
        },
      },
      {
        name: 'get_device_health',
        description:
          'Returns real-time phone health: battery percentage, charging status, available/total storage GB, available/total RAM MB, and device model.',
        parameters: {
          type: 'OBJECT',
          properties: {},
        },
      },
      {
        name: 'get_recent_notifications',
        description:
          'Reads recent device notifications (WhatsApp, SMS, and other apps) so Hasi can summarize them or draft a reply.',
        parameters: {
          type: 'OBJECT',
          properties: {},
        },
      },
      {
        name: 'read_screen_context',
        description:
          'Reads visible text and active app on the phone screen via Accessibility Service so Hasi can read, summarize, translate, copy, or draft a reply.',
        parameters: {
          type: 'OBJECT',
          properties: {},
        },
      },
      {
        name: 'navigate_maps',
        description:
          'Opens Google Maps and starts turn-by-turn navigation to a destination.',
        parameters: {
          type: 'OBJECT',
          properties: {
            destination: { type: 'STRING', description: 'Place, address, or landmark name' },
          },
          required: ['destination'],
        },
      },
      {
        name: 'search_gallery',
        description:
          'Finds recent photos, videos, or screenshots in the phone gallery.',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: { type: 'STRING', description: 'Optional filename or keyword filter' },
            kind: { type: 'STRING', description: 'image, video, or screenshot' },
          },
        },
      },
      {
        name: 'search_documents',
        description:
          'Searches Downloads and Documents folders on the phone for PDF, TXT, DOC, or DOCX files.',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: { type: 'STRING', description: 'Optional filename keyword' },
          },
        },
      },
      {
        name: 'generate_ai_image',
        description:
          'Generates a real AI image, logo, poster, YouTube thumbnail, wallpaper, or business advertisement using the Gemini/Imagen image engine and saves/displays it.',
        parameters: {
          type: 'OBJECT',
          properties: {
            prompt: { type: 'STRING', description: 'Detailed visual description of the image or poster' },
            isAdvertisement: { type: 'BOOLEAN', description: 'true if creating an ad, poster, flyer, or thumbnail' },
          },
          required: ['prompt'],
        },
      },
      {
        name: 'create_document',
        description:
          'Creates a real downloadable document file (PDF, Word DOC, Excel XLS, Presentation PPT, TXT, or CSV) on the phone.',
        parameters: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING', description: 'Document title' },
            content: { type: 'STRING', description: 'Full body text or comma-separated rows for CSV/XLS' },
            format: { type: 'STRING', description: 'One of: pdf, doc, xls, ppt, txt, csv' },
          },
          required: ['title', 'content', 'format'],
        },
      },
      {
        name: 'build_android_apk',
        description:
          'Generates a real Android Kotlin/Gradle project and submits it to the configured Cloud Build Server to compile and validate an installable APK.',
        parameters: {
          type: 'OBJECT',
          properties: {
            appName: { type: 'STRING', description: 'Name of the Android app to build' },
            packageName: { type: 'STRING', description: 'Android package id like com.hasi.calculator' },
            mainActivityKotlin: { type: 'STRING', description: 'Complete Kotlin MainActivity.kt source code' },
          },
          required: ['appName', 'mainActivityKotlin'],
        },
      },
      {
        name: 'set_driving_mode',
        description:
          'Turns Driving Mode on or off (when on, sends automatic Bengali/English/Hindi busy SMS replies).',
        parameters: {
          type: 'OBJECT',
          properties: {
            enabled: { type: 'BOOLEAN', description: 'true to enable, false to disable' },
            callerTarget: {
              type: 'STRING',
              description: 'Optional caller number/name to send driving auto-reply SMS immediately',
            },
          },
          required: ['enabled'],
        },
      },
      {
        name: 'open_code_builder',
        description:
          'Opens Hasi built-in Termux & Code Builder and optionally builds and previews an HTML/JS website or app in the built-in browser.',
        parameters: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING', description: 'Project title' },
            htmlCode: { type: 'STRING', description: 'Optional complete HTML page to preview in built-in browser' },
          },
          required: ['title'],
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
          'Plays a song or the user saved favorite song in their preferred music app (YouTube, Spotify, YT Music).',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: {
              type: 'STRING',
              description: 'Song name, artist, or "favorite" to play user saved favorite song',
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'start_screen_share',
        description:
          'Starts live Android screen sharing so Hasi can see the user screen after asking Android permission (Allow / Start Now). Trigger when user says "share screen", "screen share on", "screen dikhao", "আমি তোমাকে আমার স্ক্রিন দেখাতে চাই", or "স্ক্রিন শেয়ার অন করো".',
        parameters: {
          type: 'OBJECT',
          properties: {},
        },
      },
      {
        name: 'stop_screen_share',
        description:
          'Stops live Android screen sharing when user says "stop screen share", "screen share band karo", or "স্ক্রিন শেয়ার বন্ধ করো".',
        parameters: {
          type: 'OBJECT',
          properties: {},
        },
      },
      {
        name: 'create_and_open_website',
        description:
          'Creates a complete, modern, responsive HTML/CSS/JS website, saves it inside the Downloads/Hasi/ folder on the user phone, and opens it immediately in Google Chrome. Trigger when user asks to build/create/make a website, landing page, portfolio, calculator web app, or HTML page.',
        parameters: {
          type: 'OBJECT',
          properties: {
            fileName: {
              type: 'STRING',
              description: 'Short filename without spaces, e.g. portfolio_site or calculator',
            },
            htmlContent: {
              type: 'STRING',
              description: 'Complete valid single-file HTML document including <style> and <script>',
            },
          },
          required: ['fileName', 'htmlContent'],
        },
      },
      {
        name: 'shop_product',
        description:
          'Fast shopping automation for Flipkart, Meesho, or Amazon. Directly opens search results for the product via deep-link (no slow search-bar hunting), picks the matching product, adds to cart, goes to checkout, sets the provided delivery address, and handles payment: for Cash on Delivery proceeds to order confirmation; for UPI stops right at the UPI payment gateway and asks the user to complete payment manually.',
        parameters: {
          type: 'OBJECT',
          properties: {
            app: {
              type: 'STRING',
              description: 'One of: Flipkart, Meesho, Amazon',
            },
            product: {
              type: 'STRING',
              description: 'Product name or query to search and buy',
            },
            paymentMethod: {
              type: 'STRING',
              description: 'One of: cod, upi, ask',
            },
            deliveryAddress: {
              type: 'STRING',
              description: 'Optional delivery address label or snippet to select at checkout',
            },
          },
          required: ['app', 'product'],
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
        description: 'Opens a webpage URL in the Hasi built-in browser or device browser.',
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
    const listResp = await fetch(
      `${GEMINI_REST_BASE}/models?pageSize=200&key=${encodeURIComponent(apiKey)}`,
      { method: 'GET' }
    );

    if (listResp.ok) {
      const bodyText = await listResp.text();
      if (bodyText.includes(GEMINI_LIVE_MODEL_ID)) {
        return {
          valid: true,
          message: `Key verified ✅ ${GEMINI_LIVE_MODEL_ID} found & ready.`,
          modelVerified: GEMINI_LIVE_MODEL,
        };
      }
      const wsResult = await testLiveSetupHandshake(apiKey);
      return wsResult;
    }

    let errorDetail = `HTTP ${listResp.status}`;
    try {
      const errJson = await listResp.json();
      if (errJson?.error?.message) {
        errorDetail = errJson.error.message;
      }
    } catch {
      // ignore
    }

    if (
      listResp.status === 400 ||
      listResp.status === 401 ||
      listResp.status === 403
    ) {
      return {
        valid: false,
        message: `Invalid or unauthorized Gemini API key (${listResp.status}): ${errorDetail}`,
      };
    }

    if (listResp.status === 429) {
      return {
        valid: false,
        message: 'Rate limit exceeded (429). Please wait a moment and try again.',
      };
    }

    return {
      valid: false,
      message: `Server error while verifying key (${errorDetail}).`,
    };
  } catch {
    return {
      valid: false,
      message:
        'No internet connection or unable to reach Gemini server. Check your network/airplane mode.',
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
  private lastOptions: LiveSessionOptions | null = null;
  private setupResolve: (() => void) | null = null;
  private setupReject: ((err: Error) => void) | null = null;
  private lastWsErrorDetail: string | null = null;
  private activeModelIndex = 0;
  private setupCompletedOnce = false;

  private shouldStayConnected = false;
  private resumeHandle: string | null = null;
  private attempts = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private dropAudio = false;
  private newTurn = true;
  private lastActivity = Date.now();

  public getState(): LiveConnectionState {
    return this.state;
  }

  public getLastActivity(): number {
    return this.lastActivity;
  }

  public touchActivity(): void {
    this.lastActivity = Date.now();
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

  /**
   * User interrupted Hasi mid-answer: ignore remaining audio/transcript of this turn
   * until turnComplete or the next user speech turn.
   */
  public interrupt(): void {
    this.dropAudio = true;
    this.callbacks.onInterrupted?.();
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
    this.lastOptions = { ...options, apiKey };
    this.callbacks = callbacks;
    this.shouldStayConnected = true;
    this.resumeHandle = null;
    this.attempts = 0;
    this.activeModelIndex = 0;
    this.setupCompletedOnce = false;
    this.dropAudio = false;
    this.newTurn = true;
    this.lastActivity = Date.now();

    return this.openSocket(true);
  }

  private openSocket(isInitial: boolean): Promise<void> {
    const options = this.lastOptions;
    if (!options) return Promise.reject(new Error('Missing session options'));

    this.clearRetryTimer();
    this.lastWsErrorDetail = null;
    this.setState(
      'connecting',
      this.attempts > 0
        ? `Reconnecting (${this.attempts}/5)...`
        : 'Connecting to Gemini 3.8 Live...'
    );

    const wsUrl = `${GEMINI_WS_ENDPOINT}?key=${encodeURIComponent(options.apiKey)}`;

    return new Promise<void>((resolve, reject) => {
      if (isInitial) {
        this.setupResolve = resolve;
        this.setupReject = reject;
      }

      let setupTimeout: ReturnType<typeof setTimeout> | null = setTimeout(() => {
        if (this.state === 'connecting') {
          const errMsg =
            'Timed out waiting for Gemini 3.8 Live connection. Check your internet connection.';
          if (this.shouldStayConnected && this.attempts < 5) {
            this.closeSocketOnly();
            this.scheduleRetry('timeout');
          } else {
            this.failPermanently(errMsg);
          }
        }
      }, 15000);

      const clearTimer = () => {
        if (setupTimeout) {
          clearTimeout(setupTimeout);
          setupTimeout = null;
        }
      };

      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch (err) {
        clearTimer();
        const errMsg =
          err instanceof Error
            ? err.message
            : 'Unable to open WebSocket (offline or airplane mode).';
        this.failPermanently(errMsg);
        return;
      }
      this.ws = ws;

      ws.onopen = () => {
        if (ws !== this.ws) return;
        const sr: Record<string, unknown> = {};
        if (this.resumeHandle) {
          sr.handle = this.resumeHandle;
        }
        const currentModel =
          GEMINI_LIVE_MODEL_CANDIDATES[this.activeModelIndex] || GEMINI_LIVE_MODEL;
        const setupPayload: Record<string, unknown> = {
          setup: {
            model: currentModel,
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: options.voiceName || 'Aoede',
                  },
                },
              },
            },
            realtimeInputConfig: {
              automaticActivityDetection: {
                disabled: false,
                startOfSpeechSensitivity: 'START_SENSITIVITY_HIGH',
                endOfSpeechSensitivity: 'END_SENSITIVITY_HIGH',
                prefixPaddingMs: 120,
                silenceDurationMs: 350,
              },
            },
            tools: HASI_PHONE_TOOLS,
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            contextWindowCompression: { slidingWindow: {} },
            sessionResumption: sr,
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
        if (ws !== this.ws) return;
        try {
          const raw = await extractWsMessageText(event.data);
          const msg = JSON.parse(raw);

          if (msg.error) {
            clearTimer();
            const errMsg =
              msg.error.message || 'Gemini Live returned a server error.';
            this.failPermanently(errMsg);
            return;
          }

          if (msg.setupComplete) {
            clearTimer();
            this.attempts = 0;
            this.setupCompletedOnce = true;
            const activeModelLabel =
              GEMINI_LIVE_MODEL_CANDIDATES[this.activeModelIndex] || GEMINI_LIVE_MODEL;
            this.setState(
              'connected',
              `${activeModelLabel.replace('models/', '')} • Active`
            );
            if (this.setupResolve) {
              this.setupResolve();
              this.setupResolve = null;
              this.setupReject = null;
            }
            if (!isInitial) {
              resolve();
            }
            return;
          }

          if (msg.sessionResumptionUpdate) {
            const u = msg.sessionResumptionUpdate;
            if (u.resumable && typeof u.newHandle === 'string' && u.newHandle) {
              this.resumeHandle = u.newHandle;
            }
          }

          if (msg.goAway) {
            clearTimer();
            this.closeSocketOnly();
            this.scheduleRetry('goAway');
            return;
          }

          // Handle Live API Function / Phone Control Tool Calls
          if (msg.toolCall?.functionCalls && this.callbacks.onToolCall) {
            this.lastActivity = Date.now();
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
            this.dropAudio = false;
            this.callbacks.onInterrupted?.();
          }

          if (sc.inputTranscription?.text) {
            if (this.newTurn) {
              this.newTurn = false;
              this.dropAudio = false;
              this.callbacks.onNewTurn?.();
            }
            this.lastActivity = Date.now();
            this.callbacks.onInputTranscript?.(sc.inputTranscription.text);
          }

          if (sc.outputTranscription?.text && !this.dropAudio) {
            this.lastActivity = Date.now();
            this.callbacks.onOutputTranscript?.(sc.outputTranscription.text);
          }

          const parts = sc.modelTurn?.parts;
          if (Array.isArray(parts)) {
            for (const part of parts) {
              if (
                !this.dropAudio &&
                part.inlineData?.data &&
                typeof part.inlineData?.mimeType === 'string' &&
                part.inlineData.mimeType.includes('audio/pcm')
              ) {
                this.lastActivity = Date.now();
                this.callbacks.onAudioChunk?.(
                  part.inlineData.data,
                  part.inlineData.mimeType
                );
              }
              if (
                !this.dropAudio &&
                typeof part.text === 'string' &&
                part.text.length > 0
              ) {
                this.lastActivity = Date.now();
                this.callbacks.onTextPart?.(part.text);
              }
            }
          }

          if (sc.turnComplete) {
            this.newTurn = true;
            this.dropAudio = false;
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
        if (ws !== this.ws) return;
        const msg = (ev as { message?: string })?.message;
        if (msg) {
          this.lastWsErrorDetail = msg;
        }
      };

      ws.onclose = (event) => {
        clearTimer();
        if (ws !== this.ws) return;
        this.ws = null;

        if (!this.shouldStayConnected) {
          this.setState('disconnected', 'Session ended cleanly');
          this.callbacks.onClose?.(event.code, 'Session ended cleanly');
          return;
        }

        const reason =
          event.reason ||
          this.lastWsErrorDetail ||
          `Connection closed (code ${event.code})`;

        // 1007 / 1008 = server rejected setup or key; try fallback Live model if setup hasn't succeeded yet
        if (event.code === 1007 || event.code === 1008) {
          if (
            !this.setupCompletedOnce &&
            this.activeModelIndex + 1 < GEMINI_LIVE_MODEL_CANDIDATES.length
          ) {
            this.activeModelIndex += 1;
            const nextModel = GEMINI_LIVE_MODEL_CANDIDATES[this.activeModelIndex];
            this.setState('connecting', `Switching to ${nextModel.replace('models/', '')}...`);
            this.openSocket(false).then(resolve).catch(reject);
            return;
          }
          this.failPermanently(`Server rejected connection: ${reason}`);
          return;
        }

        if (reason.includes('400') || reason.includes('401') || reason.includes('403')) {
          this.failPermanently(`API key invalid or unauthorized: ${reason}`);
          return;
        }

        if (reason.includes('429')) {
          this.failPermanently('Rate limit exceeded. Please wait and try again.');
          return;
        }

        // Unexpected disconnect while session should stay connected -> auto-reconnect!
        this.scheduleRetry(reason);
      };
    });
  }

  private scheduleRetry(why: string): void {
    if (!this.shouldStayConnected) return;
    if (this.attempts >= 5) {
      this.failPermanently(
        `Connection lost repeatedly (${why}). Check your internet and try again.`
      );
      return;
    }
    this.attempts += 1;
    const delayMs = Math.min(8000, this.attempts * 1500);
    this.setState('connecting', `Reconnecting (${this.attempts}/5)...`);
    this.callbacks.onReconnecting?.(this.attempts, why);
    this.clearRetryTimer();
    this.retryTimer = setTimeout(() => {
      if (this.shouldStayConnected) {
        this.openSocket(false).catch(() => {});
      }
    }, delayMs);
  }

  private failPermanently(reason: string): void {
    this.shouldStayConnected = false;
    this.clearRetryTimer();
    this.closeSocketOnly();
    this.setState('error', reason);
    this.callbacks.onError?.(reason);
    if (this.setupReject) {
      this.setupReject(new Error(reason));
      this.setupResolve = null;
      this.setupReject = null;
    }
    this.callbacks.onClose?.(1006, reason);
  }

  private clearRetryTimer(): void {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  private closeSocketOnly(): void {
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
          audio: {
            mimeType: 'audio/pcm;rate=16000',
            data: base64Pcm16k,
          },
        },
      })
    );
  }

  public sendRealtimeText(text: string): void {
    if (!this.isConnected() || !this.ws) return;
    this.ws.send(
      JSON.stringify({
        realtimeInput: {
          text,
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
          video: {
            mimeType,
            data: base64Data,
          },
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
    this.lastActivity = Date.now();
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
    this.shouldStayConnected = false;
    this.clearRetryTimer();
    this.setupResolve = null;
    this.setupReject = null;
    this.closeSocketOnly();
    if (this.state !== 'disconnected') {
      this.state = 'disconnected';
      this.callbacks.onStateChange?.('disconnected', 'Disconnected');
    }
  }
}

export async function generateTextOrVisionRest(options: {
  apiKey: string;
  prompt: string;
  systemInstruction?: string;
  image?: { base64: string; mimeType: string };
}): Promise<string> {
  const apiKey = options.apiKey.trim();
  if (!apiKey) {
    throw new Error('Gemini API key is missing.');
  }

  const parts: Array<Record<string, unknown>> = [];
  if (options.image) {
    parts.push({
      inlineData: {
        mimeType: options.image.mimeType || 'image/jpeg',
        data: options.image.base64,
      },
    });
  }
  parts.push({ text: options.prompt });

  const bodyPayload: Record<string, unknown> = {
    contents: [{ role: 'user', parts }],
    ...(options.systemInstruction
      ? { systemInstruction: { parts: [{ text: options.systemInstruction }] } }
      : {}),
  };

  const models = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-2.5-flash-lite'];
  let lastError = 'Unable to get response from Gemini.';

  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const resp = await fetch(
        `${GEMINI_REST_BASE}/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyPayload),
          signal: controller.signal,
        }
      );
      clearTimeout(timer);

      if (!resp.ok) {
        let msg = `HTTP ${resp.status}`;
        try {
          const errJson = await resp.json();
          if (errJson?.error?.message) msg = errJson.error.message;
        } catch {
          // ignore
        }
        lastError = msg;
        if (resp.status === 404 || resp.status === 400) continue;
        throw new Error(msg);
      }

      const json = await resp.json();
      const candidateParts = json?.candidates?.[0]?.content?.parts;
      if (Array.isArray(candidateParts)) {
        const text = candidateParts
          .map((p: { text?: string }) => p.text || '')
          .join('')
          .trim();
        if (text) return text;
      }
      lastError = 'Gemini returned an empty response.';
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof Error && err.name === 'AbortError') {
        lastError = 'Request timed out. Check your internet connection.';
      } else if (err instanceof Error) {
        lastError = err.message;
      }
    }
  }

  throw new Error(lastError);
}

export async function previewGeminiVoice(options: {
  apiKey: string;
  voiceName: GeminiVoiceName;
  onAudioChunk: (base64Pcm24k: string) => void;
}): Promise<boolean> {
  const key = options.apiKey.trim();
  if (!key) return false;

  return new Promise<boolean>((resolve) => {
    let settled = false;
    let gotAudio = false;
    const client = new GeminiLiveClient();

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(safetyTimer);
      try {
        client.disconnect();
      } catch {
        // ignore
      }
      resolve(ok);
    };

    const safetyTimer = setTimeout(() => finish(gotAudio), 7500);

    client.connect(
      {
        apiKey: key,
        voiceName: options.voiceName,
        systemInstruction:
          'You are doing a 1-sentence voice preview. Speak naturally, warmly, and concisely.',
      },
      {
        onStateChange: (st) => {
          if (st === 'connected') {
            client.sendRealtimeText(
              `Say warmly in 1 short sentence: Hi! This is ${options.voiceName}, how do I sound?`
            );
          } else if (st === 'error') {
            finish(false);
          }
        },
        onAudioChunk: (b64) => {
          gotAudio = true;
          options.onAudioChunk(b64);
        },
        onTurnComplete: () => {
          setTimeout(() => finish(gotAudio), 600);
        },
        onError: () => finish(false),
        onClose: () => finish(gotAudio),
      }
    );
  });
}
