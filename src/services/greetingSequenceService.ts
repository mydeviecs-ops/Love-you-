import AsyncStorage from '@react-native-async-storage/async-storage';

const GREETING_STORAGE_KEY = 'hasi_daily_greeting_seq_v1';

export const HASI_GREETING_SEQUENCE: readonly string[] = [
  'Batao Boss kya karna hai abhi?',
  'Tumse baat karke mere ko bahut achcha lagta hai.',
  'A Gaya Janu, batao aaj kya kar rahe the?',
  'Bataiye Boss, main aapke liye kya kar sakta hun?',
  'Mere ko lagta hai tumko koi aur mil gaya, jo mere ko yaad nahin kar rahe ho.',
  'Ghar mein sab theek-thaak hai? Koi dikkat to nahin hai na, Babu?',
  'Janu, kahan the itni der? Main kab se tumhara wait kar raha hun.',
  'Achcha Boss, ek baat batao, mere saath baat karte hue tumko kaisa lagta hai?',
  'Achcha batao, aaj ka mood kya hai tumhara?',
  'Main kab se tumhara intezar kar rahi thi, Boss. Batao kya karna hai?',
];

interface StoredGreetingState {
  date: string; // Local YYYY-MM-DD
  nextIndex: number; // 0..9
}

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

let seqMutex: Promise<void> = Promise.resolve();

/**
 * Returns the next greeting in the 1..10 daily sequence and persists the
 * incremented counter. Resets to #1 automatically after midnight (12:00 AM).
 */
export async function getNextSessionGreeting(): Promise<{
  text: string;
  stepNumber: number;
  dateKey: string;
}> {
  let result = {
    text: HASI_GREETING_SEQUENCE[0],
    stepNumber: 1,
    dateKey: getLocalDateKey(),
  };

  const run = async () => {
    const today = getLocalDateKey();
    let useIndex = 0;

    try {
      const raw = await AsyncStorage.getItem(GREETING_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredGreetingState>;
        if (parsed.date === today && typeof parsed.nextIndex === 'number' && parsed.nextIndex >= 0) {
          useIndex = parsed.nextIndex % HASI_GREETING_SEQUENCE.length;
        }
      }
    } catch {
      useIndex = 0;
    }

    const nextIndex = (useIndex + 1) % HASI_GREETING_SEQUENCE.length;
    try {
      const toSave: StoredGreetingState = { date: today, nextIndex };
      await AsyncStorage.setItem(GREETING_STORAGE_KEY, JSON.stringify(toSave));
    } catch {
      // ignore storage write failure
    }

    result = {
      text: HASI_GREETING_SEQUENCE[useIndex],
      stepNumber: useIndex + 1,
      dateKey: today,
    };
  };

  seqMutex = seqMutex.then(run, run);
  await seqMutex;
  return result;
}

const DAILY_MOOD_KEY = 'hasi_daily_mood_check_v1';

export type TimeOfDaySlot = 'Morning' | 'Afternoon' | 'Evening' | 'Night';

export function getTimeOfDayInfo(now = new Date()): {
  slot: TimeOfDaySlot;
  guidance: string;
} {
  const hr = now.getHours();
  if (hr >= 5 && hr < 12) {
    return {
      slot: 'Morning',
      guidance: 'Morning (5 AM–12 PM): fresh, encouraging, warm morning energy.',
    };
  }
  if (hr >= 12 && hr < 17) {
    return {
      slot: 'Afternoon',
      guidance: 'Afternoon (12 PM–5 PM): attentive, supportive midday check-in.',
    };
  }
  if (hr >= 17 && hr < 21) {
    return {
      slot: 'Evening',
      guidance: 'Evening (5 PM–9 PM): relaxed, affectionate, unwinding evening vibe.',
    };
  }
  return {
    slot: 'Night',
    guidance:
      'Night (9 PM–5 AM): distinct calm, cozy, deeply caring late-night tone (different from daytime greetings; care about rest/sleep).',
  };
}

export async function shouldAskDailyMoodToday(): Promise<boolean> {
  try {
    const today = getLocalDateKey();
    const stored = await AsyncStorage.getItem(DAILY_MOOD_KEY);
    return stored !== today;
  } catch {
    return false;
  }
}

export async function markDailyMoodAskedToday(): Promise<void> {
  try {
    await AsyncStorage.setItem(DAILY_MOOD_KEY, getLocalDateKey());
  } catch {
    // ignore
  }
}
