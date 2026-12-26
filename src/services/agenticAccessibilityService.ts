import { generateTextOrVisionRest } from './geminiLiveService';
import {
  getNativeScreenContext,
  isNativeAccessibilityEnabled,
  openNativeAccessibilitySettings,
  openNativeAppByName,
  performNativeAccessibilityAction,
} from './nativeHasiBridge';

export type AgenticActionType =
  | 'open_app'
  | 'click_text'
  | 'type_text'
  | 'scroll_down'
  | 'scroll_up'
  | 'back'
  | 'home'
  | 'recents'
  | 'notifications'
  | 'screenshot'
  | 'wait'
  | 'done'
  | 'need_confirmation'
  | 'cannot_complete';

export interface AgenticStepDecision {
  thought: string;
  action: AgenticActionType;
  arg?: string;
  reason?: string;
}

export interface AgenticStepRecord {
  step: number;
  thought: string;
  action: AgenticActionType;
  arg: string;
  ok: boolean;
  observation: string;
}

export interface AgenticLoopResult {
  ok: boolean;
  status: 'completed' | 'need_confirmation' | 'need_accessibility' | 'failed' | 'max_steps';
  summary: string;
  steps: AgenticStepRecord[];
  confirmationPrompt?: string;
}

const VALID_ACTIONS = new Set<AgenticActionType>([
  'open_app',
  'click_text',
  'type_text',
  'scroll_down',
  'scroll_up',
  'back',
  'home',
  'recents',
  'notifications',
  'screenshot',
  'wait',
  'done',
  'need_confirmation',
  'cannot_complete',
]);

const SENSITIVE_PATTERN = /\b(password|passcode|pin|otp|cvv|card number|bank|upi pin)\b/i;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseDecisionJson(raw: string): AgenticStepDecision | null {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;

  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
    const action = String(parsed.action || '').trim() as AgenticActionType;
    if (!VALID_ACTIONS.has(action)) return null;
    return {
      thought: String(parsed.thought || '').trim() || 'Evaluating next step.',
      action,
      arg: parsed.arg !== undefined ? String(parsed.arg) : '',
      reason: parsed.reason !== undefined ? String(parsed.reason) : undefined,
    };
  } catch {
    return null;
  }
}

export async function runAgenticAccessibilityLoop(options: {
  apiKey: string;
  goal: string;
  maxSteps?: number;
  signal?: AbortSignal;
  onStep?: (record: AgenticStepRecord) => void;
}): Promise<AgenticLoopResult> {
  const goal = options.goal.trim();
  const maxSteps = Math.max(1, Math.min(options.maxSteps ?? 8, 12));
  const steps: AgenticStepRecord[] = [];

  if (!goal) {
    return {
      ok: false,
      status: 'failed',
      summary: 'No command provided for autonomous execution.',
      steps,
    };
  }

  const enabled = await isNativeAccessibilityEnabled();
  if (!enabled) {
    openNativeAccessibilitySettings().catch(() => {});
    return {
      ok: false,
      status: 'need_accessibility',
      summary:
        'Hasi Accessibility Service is disabled. I opened Android Accessibility Settings—please enable "Hasi AI Full Control" so I can execute screen actions autonomously.',
      steps,
    };
  }

  const systemInstruction = [
    'You are an autonomous Android Accessibility Agent inside Hasi AI.',
    'On every turn, you receive the user GOAL, the HISTORY of actions already executed, and the CURRENT SCREEN visible text.',
    'First REASON carefully about what is currently on screen and what single next step moves closest to the GOAL.',
    'Respond with STRICT JSON ONLY (no markdown, no extra text):',
    '{"thought":"brief reasoning about the current state and next step","action":"<tool>","arg":"<optional string>","reason":"<optional summary or confirmation text>"}',
    'Available tools for "action":',
    '- open_app: arg = app name (e.g. "WhatsApp", "YouTube", "Chrome", "Settings")',
    '- click_text: arg = exact visible button/menu/item text to tap',
    '- type_text: arg = text to type into the currently focused input field',
    '- scroll_down: scroll screen downward to reveal more items',
    '- scroll_up: scroll screen upward',
    '- back: Android back button',
    '- home: Android home button',
    '- recents: open recent apps',
    '- notifications: pull down notification shade',
    '- screenshot: capture a screenshot',
    '- wait: pause briefly for loading/transition',
    '- need_confirmation: pause and ask user BEFORE irreversible actions (sending messages/emails, posting publicly, paying money, deleting files). Put question in "reason".',
    '- done: goal is completed. Put concise completion summary in "reason".',
    '- cannot_complete: blocked or impossible on screen. Put concise explanation in "reason".',
    'SECURITY RULE: Never type passwords, OTPs, banking PINs, or CVVs. Never bypass Android security screens.',
  ].join('\n');

  for (let step = 1; step <= maxSteps; step++) {
    if (options.signal?.aborted) {
      return {
        ok: false,
        status: 'failed',
        summary: 'Autonomous task was cancelled.',
        steps,
      };
    }

    const screenText = (await getNativeScreenContext()).trim() || '(No readable text visible on screen)';
    const historySummary =
      steps.length > 0
        ? steps
            .map(
              (s) =>
                `Step ${s.step}: thought="${s.thought}" | action=${s.action}(${JSON.stringify(
                  s.arg
                )}) | ok=${s.ok}`
            )
            .join('\n')
        : '(none yet)';

    const prompt = [
      `USER GOAL: ${goal}`,
      `STEP: ${step} of ${maxSteps}`,
      '',
      'ACTION HISTORY:',
      historySummary,
      '',
      'CURRENT SCREEN TEXT:',
      screenText.slice(0, 3500),
    ].join('\n');

    let raw = '';
    try {
      raw = await generateTextOrVisionRest({
        apiKey: options.apiKey,
        systemInstruction,
        prompt,
      });
    } catch (err) {
      return {
        ok: false,
        status: 'failed',
        summary:
          err instanceof Error
            ? `Planner error: ${err.message}`
            : 'Could not reason about the next screen step.',
        steps,
      };
    }

    const decision = parseDecisionJson(raw);
    if (!decision) {
      return {
        ok: false,
        status: 'failed',
        summary: 'Agent planner returned an unreadable step decision.',
        steps,
      };
    }

    const arg = (decision.arg || '').trim();

    if (decision.action === 'done') {
      const rec: AgenticStepRecord = {
        step,
        thought: decision.thought,
        action: 'done',
        arg: '',
        ok: true,
        observation: decision.reason || 'Goal completed successfully.',
      };
      steps.push(rec);
      options.onStep?.(rec);
      return {
        ok: true,
        status: 'completed',
        summary: decision.reason || 'Autonomous task completed.',
        steps,
      };
    }

    if (decision.action === 'need_confirmation') {
      const msg =
        decision.reason ||
        'I paused before an important action. Please confirm if you want me to proceed.';
      const rec: AgenticStepRecord = {
        step,
        thought: decision.thought,
        action: 'need_confirmation',
        arg,
        ok: true,
        observation: msg,
      };
      steps.push(rec);
      options.onStep?.(rec);
      return {
        ok: true,
        status: 'need_confirmation',
        summary: msg,
        confirmationPrompt: msg,
        steps,
      };
    }

    if (decision.action === 'cannot_complete') {
      const msg = decision.reason || 'Could not complete this task on the current screen.';
      const rec: AgenticStepRecord = {
        step,
        thought: decision.thought,
        action: 'cannot_complete',
        arg,
        ok: false,
        observation: msg,
      };
      steps.push(rec);
      options.onStep?.(rec);
      return {
        ok: false,
        status: 'failed',
        summary: msg,
        steps,
      };
    }

    if (decision.action === 'type_text' && SENSITIVE_PATTERN.test(arg)) {
      const msg =
        'Blocked for safety: Hasi will never automatically type passwords, OTPs, or banking PINs.';
      return {
        ok: false,
        status: 'failed',
        summary: msg,
        steps,
      };
    }

    let ok = false;
    let observation = '';

    if (decision.action === 'open_app') {
      const opened = await openNativeAppByName(arg);
      ok = Boolean(opened);
      observation = opened ? `Opened ${opened}` : `Could not find app "${arg}"`;
      await delay(950);
    } else if (decision.action === 'wait') {
      ok = true;
      observation = 'Waited for screen update';
      await delay(900);
    } else {
      ok = await performNativeAccessibilityAction(decision.action, arg);
      observation = ok
        ? `Executed ${decision.action}${arg ? `("${arg}")` : ''}`
        : `Failed to execute ${decision.action}${arg ? `("${arg}")` : ''}`;
      await delay(650);
    }

    const rec: AgenticStepRecord = {
      step,
      thought: decision.thought,
      action: decision.action,
      arg,
      ok,
      observation,
    };
    steps.push(rec);
    options.onStep?.(rec);
  }

  return {
    ok: false,
    status: 'max_steps',
    summary: `Reached maximum of ${maxSteps} autonomous steps before finishing "${goal}".`,
    steps,
  };
}

export async function runFastShoppingFlow(options: {
  apiKey: string;
  app: string;
  product: string;
  paymentMethod?: 'cod' | 'upi' | 'ask';
  deliveryAddress?: string;
  openUrl: (url: string) => Promise<void>;
  onStep?: (record: AgenticStepRecord) => void;
}): Promise<AgenticLoopResult> {
  const normalizedApp = options.app.trim().toLowerCase();
  const product = options.product.trim();
  const encoded = encodeURIComponent(product);
  const payment = options.paymentMethod || 'ask';
  const addr = (options.deliveryAddress || '').trim();

  // Direct search deep-links skip slow UI search-bar hunting completely
  let searchUrl = `https://www.amazon.in/s?k=${encoded}`;
  let appLabel = 'Amazon';
  if (normalizedApp.includes('flipkart')) {
    searchUrl = `https://www.flipkart.com/search?q=${encoded}`;
    appLabel = 'Flipkart';
  } else if (normalizedApp.includes('meesho')) {
    searchUrl = `https://www.meesho.com/search?q=${encoded}`;
    appLabel = 'Meesho';
  }

  try {
    await options.openUrl(searchUrl);
  } catch {
    return {
      ok: false,
      status: 'failed',
      summary: `Could not open ${appLabel} search for "${product}".`,
      steps: [],
    };
  }

  // Wait for shopping app / deep-link search results page to load cleanly
  await delay(2500);

  const paymentRule =
    payment === 'upi'
      ? 'Payment is UPI: stop IMMEDIATELY at the UPI payment gateway / UPI app selection screen and return need_confirmation asking the user to complete the UPI payment securely themselves. NEVER enter UPI PIN or OTP.'
      : payment === 'cod'
      ? 'Payment is Cash on Delivery (COD): select Cash on Delivery / Pay on Delivery at checkout. Before tapping the final irreversible Place Order button, call need_confirmation summarizing product, price, and address for user approval.'
      : 'Payment method not specified: stop at checkout payment options and call need_confirmation asking whether the user prefers Cash on Delivery or UPI.';

  const goal = [
    `FAST SHOPPING ON ${appLabel} (search results are ALREADY open — do NOT search again):`,
    `0) If the screen is still loading or blank, call "wait" once. If a popup asks "Continue in app" or "Open app" or "Allow", click it immediately.`,
    `1) Immediately pick the best matching product for "${product}" from the visible [BTN: ...] items. If the first result is below the fold, scroll_down once.`,
    `2) On the product page, quickly click "Add to Cart" / "Add to Bag" / "Buy Now" (scroll_down once if not visible) and go straight to Cart / Checkout / Continue.`,
    addr
      ? `3) Select the delivery address matching "${addr}".`
      : `3) Keep the default saved delivery address and tap Deliver Here / Continue.`,
    `4) ${paymentRule}`,
    `NEVER stop early or sit idle after opening the app — keep executing steps until reaching the payment screen!`,
  ].join(' ');

  return runAgenticAccessibilityLoop({
    apiKey: options.apiKey,
    goal,
    maxSteps: 12,
    onStep: options.onStep,
  });
}
