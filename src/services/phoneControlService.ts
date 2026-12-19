import { Linking, Platform } from 'react-native';
import * as Contacts from 'expo-contacts';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { AppPermissionsState } from '../types/app';

export interface LiveWeatherInfo {
  tempC: number;
  condition: string;
  city: string;
  updatedAt: string;
}

export interface PhoneActionResult {
  ok: boolean;
  message: string;
  data?: unknown;
}

export function triggerHapticTap(enabled: boolean): void {
  if (!enabled || Platform.OS === 'web') return;
  Haptics.selectionAsync().catch(() => {});
}

/**
 * Resolves a contact name to a phone number using device Contacts when Contacts permission is enabled.
 */
async function resolvePhoneNumber(
  target: string,
  permissions: AppPermissionsState
): Promise<{ phone?: string; contactName?: string; error?: string }> {
  const cleaned = target.trim();
  if (/^[+\d][\d\s\-()]{4,}$/.test(cleaned)) {
    return { phone: cleaned.replace(/[\s\-()]/g, '') };
  }

  if (!permissions.contacts) {
    return {
      error:
        'Contacts permission is disabled in Settings → App Permissions. Please enable Contacts or provide a phone number.',
    };
  }

  if (Platform.OS === 'web') {
    return { error: 'Device contacts lookup requires Android or iOS.' };
  }

  const perm = await Contacts.requestPermissionsAsync();
  if (!perm.granted) {
    return { error: 'Android Contacts permission was denied.' };
  }

  const { data } = await Contacts.getContactsAsync({
    name: cleaned,
    fields: [Contacts.Fields.PhoneNumbers],
    pageSize: 5,
  });

  const match = data.find((c) => c.phoneNumbers && c.phoneNumbers.length > 0);
  if (!match || !match.phoneNumbers?.[0]?.number) {
    return { error: `No phone number found in Contacts for "${cleaned}".` };
  }

  return {
    phone: match.phoneNumbers[0].number.replace(/[\s\-()]/g, ''),
    contactName: match.name || cleaned,
  };
}

export async function executePhoneCall(
  target: string,
  permissions: AppPermissionsState
): Promise<PhoneActionResult> {
  if (!permissions.phone) {
    return {
      ok: false,
      message:
        'Phone permission is turned OFF in Settings → App Permissions. Enable Phone permission first.',
    };
  }

  const resolved = await resolvePhoneNumber(target, permissions);
  if (!resolved.phone) {
    return { ok: false, message: resolved.error || 'Invalid call target.' };
  }

  const url = `tel:${resolved.phone}`;
  const supported = await Linking.canOpenURL(url);
  if (!supported) {
    return {
      ok: false,
      message: `Cannot open phone dialer on this device for ${resolved.phone}.`,
    };
  }

  await Linking.openURL(url);
  return {
    ok: true,
    message: `Opened phone dialer for ${
      resolved.contactName
        ? `${resolved.contactName} (${resolved.phone})`
        : resolved.phone
    }.`,
  };
}

export async function executeSendSms(
  target: string,
  body: string,
  permissions: AppPermissionsState
): Promise<PhoneActionResult> {
  if (!permissions.sms) {
    return {
      ok: false,
      message:
        'SMS permission is turned OFF in Settings → App Permissions. Enable SMS permission first.',
    };
  }

  const resolved = await resolvePhoneNumber(target, permissions);
  if (!resolved.phone) {
    return { ok: false, message: resolved.error || 'Invalid SMS recipient.' };
  }

  const sep = Platform.OS === 'ios' ? '&' : '?';
  const url = `sms:${resolved.phone}${body ? `${sep}body=${encodeURIComponent(body)}` : ''}`;
  await Linking.openURL(url);
  return {
    ok: true,
    message: `Opened SMS composer to ${
      resolved.contactName || resolved.phone
    }.`,
  };
}

export async function executeSearchContacts(
  query: string,
  permissions: AppPermissionsState
): Promise<PhoneActionResult> {
  if (!permissions.contacts) {
    return {
      ok: false,
      message:
        'Contacts permission is turned OFF in Settings → App Permissions.',
    };
  }
  if (Platform.OS === 'web') {
    return {
      ok: false,
      message: 'Device contacts lookup is only available on mobile devices.',
    };
  }
  const perm = await Contacts.requestPermissionsAsync();
  if (!perm.granted) {
    return { ok: false, message: 'Android Contacts permission was denied.' };
  }
  const { data } = await Contacts.getContactsAsync({
    name: query.trim() || undefined,
    fields: [Contacts.Fields.PhoneNumbers],
    pageSize: 10,
  });
  const results = data.map((c) => ({
    name: c.name,
    phones: (c.phoneNumbers || []).map((p) => p.number).filter(Boolean),
  }));
  return {
    ok: true,
    message: `Found ${results.length} contact(s).`,
    data: results,
  };
}

export async function executeGetLocation(
  permissions: AppPermissionsState
): Promise<{
  ok: boolean;
  lat?: number;
  lon?: number;
  city?: string;
  message: string;
}> {
  if (!permissions.location) {
    return {
      ok: false,
      message:
        'Location permission is turned OFF in Settings → App Permissions.',
    };
  }

  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      return {
        ok: false,
        message: 'Location permission was denied by the OS.',
      };
    }
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    let city = `${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`;
    try {
      const places = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
      if (places[0]) {
        city =
          places[0].city ||
          places[0].subregion ||
          places[0].region ||
          city;
      }
    } catch {
      // ignore reverse geocode failures
    }
    return {
      ok: true,
      lat: pos.coords.latitude,
      lon: pos.coords.longitude,
      city,
      message: `Current location: ${city} (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error ? err.message : 'Unable to fetch GPS location.',
    };
  }
}

export async function fetchLiveWeather(
  permissions: AppPermissionsState
): Promise<LiveWeatherInfo> {
  const loc = await executeGetLocation(permissions);
  if (!loc.ok || loc.lat === undefined || loc.lon === undefined) {
    throw new Error(loc.message);
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&current=temperature_2m,weather_code`;
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Weather API error (${resp.status})`);
  }
  const json = await resp.json();
  const temp = Math.round(json?.current?.temperature_2m ?? 0);
  const code = Number(json?.current?.weather_code ?? 0);
  return {
    tempC: temp,
    condition: decodeWeatherCode(code),
    city: loc.city || 'Your Area',
    updatedAt: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}

export async function executePlayMusic(
  musicApp: string,
  query: string,
  permissions: AppPermissionsState
): Promise<PhoneActionResult> {
  if (!permissions.audio) {
    return {
      ok: false,
      message: 'Audio permission is turned OFF in Settings → App Permissions.',
    };
  }
  const appLower = musicApp.toLowerCase();
  const cleanQuery = query.trim() || 'lofi pastel chill';
  if (appLower.includes('youtube') && !appLower.includes('yt music')) {
    const { playYouTubeSongNative } = await import('./nativeHasiBridge');
    const played = await playYouTubeSongNative(cleanQuery);
    if (played) {
      return {
        ok: true,
        message: `Playing "${cleanQuery}" directly on YouTube.`,
      };
    }
  }

  const encoded = encodeURIComponent(cleanQuery);
  let url = `https://open.spotify.com/search/${encoded}`;
  if (appLower.includes('youtube')) {
    url = `https://music.youtube.com/search?q=${encoded}`;
  } else if (appLower.includes('apple')) {
    url = `https://music.apple.com/search?term=${encoded}`;
  } else if (appLower.includes('jiosaavn') || appLower.includes('saavn')) {
    url = `https://www.jiosaavn.com/search/${encoded}`;
  }

  await Linking.openURL(url);
  return {
    ok: true,
    message: `Opened ${musicApp || 'Music'} search for "${query || 'music'}".`,
  };
}

export async function executeScheduleNotification(
  title: string,
  body: string,
  delaySeconds: number,
  permissions: AppPermissionsState
): Promise<PhoneActionResult> {
  if (!permissions.notifications) {
    return {
      ok: false,
      message:
        'Notifications permission is turned OFF in Settings → App Permissions.',
    };
  }
  if (Platform.OS === 'web') {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      setTimeout(() => {
        new Notification(title, { body });
      }, Math.max(1, delaySeconds) * 1000);
      return { ok: true, message: `Scheduled browser reminder in ${delaySeconds}s.` };
    }
    return { ok: false, message: 'Browser notification permission not granted.' };
  }

  const perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted && perm.status !== 'granted') {
    return { ok: false, message: 'Android Notification permission denied.' };
  }

  await Notifications.scheduleNotificationAsync({
    content: { title, body, sound: true },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(1, Math.round(delaySeconds)),
    },
  });
  return {
    ok: true,
    message: `Scheduled phone notification "${title}" in ${Math.max(1, Math.round(delaySeconds))}s.`,
  };
}

export async function executeEmergencySos(
  sosNumber: string,
  permissions: AppPermissionsState
): Promise<PhoneActionResult> {
  if (Platform.OS !== 'web') {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
      () => {}
    );
  }

  const num = sosNumber.trim();
  if (!num) {
    return {
      ok: false,
      message:
        'No Emergency SOS number configured. Set one in Settings → Advanced → Safety.',
    };
  }

  let locText = '';
  if (permissions.location) {
    const loc = await executeGetLocation(permissions);
    if (loc.ok && loc.lat !== undefined && loc.lon !== undefined) {
      locText = ` My location: https://maps.google.com/?q=${loc.lat},${loc.lon}`;
    }
  }

  if (permissions.sms) {
    return await executeSendSms(
      num,
      `EMERGENCY SOS from Hasi! I need help.${locText}`,
      permissions
    );
  }

  if (permissions.phone) {
    return await executePhoneCall(num, permissions);
  }

  return {
    ok: false,
    message:
      'Enable SMS or Phone permission in Settings → App Permissions to send an Emergency SOS.',
  };
}

function decodeWeatherCode(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code <= 3) return 'Partly Cloudy';
  if (code <= 48) return 'Foggy';
  if (code <= 67) return 'Rainy';
  if (code <= 77) return 'Snowy';
  if (code <= 82) return 'Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Mild Breeze';
}
