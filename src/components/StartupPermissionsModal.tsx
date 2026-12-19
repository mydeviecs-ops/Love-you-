import React, { useEffect, useRef } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '../context/AppContext';

const ONBOARDING_DONE_KEY = 'hasi_startup_perms_done_v3';

/**
 * Requests standard Android runtime permissions via the native system dialog
 * on first launch without EVER blocking access to the Home screen.
 * Any skipped or denied permission can be granted later in Settings → Permissions.
 */
export const StartupPermissionsModal: React.FC = () => {
  const { hydrated, syncOsPermissions } = useApp();
  const startedRef = useRef(false);

  useEffect(() => {
    if (!hydrated || Platform.OS !== 'android' || startedRef.current) return;
    startedRef.current = true;

    (async () => {
      try {
        const doneFlag = await AsyncStorage.getItem(ONBOARDING_DONE_KEY).catch(() => null);
        if (doneFlag === '1') return;

        const perms: Array<Parameters<typeof PermissionsAndroid.requestMultiple>[0][number]> = [
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          PermissionsAndroid.PERMISSIONS.CAMERA,
          PermissionsAndroid.PERMISSIONS.READ_CONTACTS,
          PermissionsAndroid.PERMISSIONS.CALL_PHONE,
          PermissionsAndroid.PERMISSIONS.READ_SMS,
          PermissionsAndroid.PERMISSIONS.SEND_SMS,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
        ];

        if (Number(Platform.Version) >= 33) {
          perms.push(
            'android.permission.READ_MEDIA_IMAGES' as typeof perms[number],
            'android.permission.READ_MEDIA_VIDEO' as typeof perms[number],
            'android.permission.POST_NOTIFICATIONS' as typeof perms[number]
          );
        } else {
          perms.push(PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE);
        }

        await PermissionsAndroid.requestMultiple(perms).catch(() => {});
        await syncOsPermissions();
      } finally {
        await AsyncStorage.setItem(ONBOARDING_DONE_KEY, '1').catch(() => {});
      }
    })();
  }, [hydrated, syncOsPermissions]);

  // Never render a blocking overlay over Home screen
  return null;
};
