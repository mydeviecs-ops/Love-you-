import { Linking, PermissionsAndroid, Platform } from 'react-native';
import * as Contacts from 'expo-contacts';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { AppPermissionsState, PermissionKey } from '../types/app';

export type OsPermissionStatus = 'granted' | 'denied' | 'blocked' | 'unavailable';

export type OsPermissionsMap = Record<PermissionKey, OsPermissionStatus>;

function getAndroidPermissionConst(key: PermissionKey): string | null {
  const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : 33;
  switch (key) {
    case 'callLogs':
      return PermissionsAndroid.PERMISSIONS.READ_CALL_LOG;
    case 'camera':
      return PermissionsAndroid.PERMISSIONS.CAMERA;
    case 'contacts':
      return PermissionsAndroid.PERMISSIONS.READ_CONTACTS;
    case 'location':
      return PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
    case 'mic':
      return PermissionsAndroid.PERMISSIONS.RECORD_AUDIO;
    case 'nearbyDevices':
      return apiLevel >= 31
        ? (PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT ??
            'android.permission.BLUETOOTH_CONNECT')
        : PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
    case 'notifications':
      return apiLevel >= 33
        ? (PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS ??
            'android.permission.POST_NOTIFICATIONS')
        : null;
    case 'phone':
      return PermissionsAndroid.PERMISSIONS.CALL_PHONE;
    case 'photosVideos':
      return apiLevel >= 33
        ? (PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES ??
            'android.permission.READ_MEDIA_IMAGES')
        : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;
    case 'sms':
      return PermissionsAndroid.PERMISSIONS.SEND_SMS;
    case 'audio':
      return null; // Audio output playback does not require a runtime dangerous permission on Android
  }
}

/**
 * Checks real OS runtime permission state across all 11 Hasi permissions
 * so in-app toggles reflect actual device authorization.
 */
export async function checkAllOsPermissions(): Promise<{
  osStatusMap: OsPermissionsMap;
  grantedMap: Partial<AppPermissionsState>;
}> {
  const keys: PermissionKey[] = [
    'callLogs',
    'camera',
    'contacts',
    'location',
    'mic',
    'audio',
    'nearbyDevices',
    'notifications',
    'phone',
    'photosVideos',
    'sms',
  ];

  const osStatusMap = {} as OsPermissionsMap;
  const grantedMap: Partial<AppPermissionsState> = {};

  if (Platform.OS === 'web') {
    for (const k of keys) {
      osStatusMap[k] = k === 'audio' ? 'granted' : 'unavailable';
    }
    return { osStatusMap, grantedMap };
  }

  for (const key of keys) {
    try {
      if (key === 'audio') {
        osStatusMap[key] = 'granted';
        continue;
      }

      if (key === 'location') {
        const res = await Location.getForegroundPermissionsAsync();
        osStatusMap[key] = res.granted
          ? 'granted'
          : res.canAskAgain === false
          ? 'blocked'
          : 'denied';
        grantedMap[key] = res.granted;
        continue;
      }

      if (key === 'contacts') {
        const res = await Contacts.getPermissionsAsync();
        osStatusMap[key] = res.granted
          ? 'granted'
          : res.canAskAgain === false
          ? 'blocked'
          : 'denied';
        grantedMap[key] = res.granted;
        continue;
      }

      if (key === 'notifications') {
        const res = await Notifications.getPermissionsAsync();
        const granted = res.granted || res.status === 'granted';
        osStatusMap[key] = granted
          ? 'granted'
          : res.canAskAgain === false
          ? 'blocked'
          : 'denied';
        grantedMap[key] = granted;
        continue;
      }

      if (key === 'camera') {
        const res = await ImagePicker.getCameraPermissionsAsync();
        osStatusMap[key] = res.granted
          ? 'granted'
          : res.canAskAgain === false
          ? 'blocked'
          : 'denied';
        grantedMap[key] = res.granted;
        continue;
      }

      if (key === 'photosVideos') {
        const res = await ImagePicker.getMediaLibraryPermissionsAsync();
        osStatusMap[key] = res.granted
          ? 'granted'
          : res.canAskAgain === false
          ? 'blocked'
          : 'denied';
        grantedMap[key] = res.granted;
        continue;
      }

      if (Platform.OS === 'android') {
        const perm = getAndroidPermissionConst(key);
        if (!perm) {
          osStatusMap[key] = 'granted';
          grantedMap[key] = true;
        } else {
          const ok = await PermissionsAndroid.check(perm as never);
          osStatusMap[key] = ok ? 'granted' : 'denied';
          grantedMap[key] = ok;
        }
      } else {
        osStatusMap[key] = 'unavailable';
      }
    } catch {
      osStatusMap[key] = 'denied';
    }
  }

  return { osStatusMap, grantedMap };
}

/**
 * Triggers the real OS permission dialog for the given permission key.
 */
export async function requestOsPermission(key: PermissionKey): Promise<{
  status: OsPermissionStatus;
  granted: boolean;
  message: string;
}> {
  if (Platform.OS === 'web') {
    if (key === 'mic' && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
        return {
          status: 'granted',
          granted: true,
          message: 'Browser microphone permission granted.',
        };
      } catch {
        return {
          status: 'denied',
          granted: false,
          message: 'Browser microphone permission denied.',
        };
      }
    }
    if (key === 'notifications' && typeof Notification !== 'undefined') {
      const res = await Notification.requestPermission();
      return {
        status: res === 'granted' ? 'granted' : 'denied',
        granted: res === 'granted',
        message: `Browser notification permission: ${res}.`,
      };
    }
    return {
      status: 'granted',
      granted: true,
      message: `In-app ${key} control enabled.`,
    };
  }

  try {
    if (key === 'audio') {
      return {
        status: 'granted',
        granted: true,
        message: 'Audio playback permission enabled.',
      };
    }

    if (key === 'location') {
      const res = await Location.requestForegroundPermissionsAsync();
      return {
        status: res.granted
          ? 'granted'
          : res.canAskAgain === false
          ? 'blocked'
          : 'denied',
        granted: res.granted,
        message: res.granted
          ? 'Location permission granted.'
          : 'Location permission denied. Open Android Settings if blocked.',
      };
    }

    if (key === 'contacts') {
      const res = await Contacts.requestPermissionsAsync();
      return {
        status: res.granted
          ? 'granted'
          : res.canAskAgain === false
          ? 'blocked'
          : 'denied',
        granted: res.granted,
        message: res.granted
          ? 'Contacts permission granted.'
          : 'Contacts permission denied.',
      };
    }

    if (key === 'notifications') {
      const res = await Notifications.requestPermissionsAsync();
      const granted = res.granted || res.status === 'granted';
      return {
        status: granted
          ? 'granted'
          : res.canAskAgain === false
          ? 'blocked'
          : 'denied',
        granted,
        message: granted
          ? 'Notifications permission granted.'
          : 'Notifications permission denied.',
      };
    }

    if (key === 'camera') {
      const res = await ImagePicker.requestCameraPermissionsAsync();
      return {
        status: res.granted
          ? 'granted'
          : res.canAskAgain === false
          ? 'blocked'
          : 'denied',
        granted: res.granted,
        message: res.granted
          ? 'Camera permission granted.'
          : 'Camera permission denied.',
      };
    }

    if (key === 'photosVideos') {
      const res = await ImagePicker.requestMediaLibraryPermissionsAsync();
      return {
        status: res.granted
          ? 'granted'
          : res.canAskAgain === false
          ? 'blocked'
          : 'denied',
        granted: res.granted,
        message: res.granted
          ? 'Photos & Media permission granted.'
          : 'Photos & Media permission denied.',
      };
    }

    if (Platform.OS === 'android') {
      const perm = getAndroidPermissionConst(key);
      if (!perm) {
        return {
          status: 'granted',
          granted: true,
          message: 'Permission granted by OS version.',
        };
      }
      const res = await PermissionsAndroid.request(perm as never);
      const granted = res === PermissionsAndroid.RESULTS.GRANTED;
      const blocked = res === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;
      return {
        status: granted ? 'granted' : blocked ? 'blocked' : 'denied',
        granted,
        message: granted
          ? `Android ${key} permission granted.`
          : blocked
          ? `${key} blocked by Android — tap "Open System App Settings" to allow it.`
          : `Android ${key} permission denied.`,
      };
    }

    return { status: 'granted', granted: true, message: 'Enabled.' };
  } catch (err) {
    return {
      status: 'denied',
      granted: false,
      message:
        err instanceof Error ? err.message : 'Failed to request OS permission.',
    };
  }
}

export async function openSystemAppSettings(): Promise<void> {
  await Linking.openSettings();
}
