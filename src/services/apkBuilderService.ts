import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addCreationHistoryItem, ApkBuildBannerState } from './creationEngineService';

const CLOUD_BUILD_URL_KEY = 'hasi_cloud_apk_build_url_v1';

export async function getCloudApkBuildUrl(): Promise<string> {
  try {
    return (await AsyncStorage.getItem(CLOUD_BUILD_URL_KEY)) || '';
  } catch {
    return '';
  }
}

export async function setCloudApkBuildUrl(url: string): Promise<void> {
  await AsyncStorage.setItem(CLOUD_BUILD_URL_KEY, url.trim()).catch(() => {});
}

export function generateAndroidProjectFiles(options: {
  appName: string;
  packageName: string;
  mainActivityKotlin: string;
}): Record<string, string> {
  const pkg = options.packageName.replace(/[^a-z0-9_.]/gi, '').toLowerCase() || 'com.hasi.generatedapp';
  return {
    'app/src/main/AndroidManifest.xml': `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application
        android:allowBackup="true"
        android:label="${options.appName}"
        android:theme="@android:style/Theme.Material.Light.NoActionBar">
        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
    [`app/src/main/java/${pkg.replace(/\./g, '/')}/MainActivity.kt`]: options.mainActivityKotlin,
    'app/build.gradle': `plugins {
    id 'com.android.application'
    id 'org.jetbrains.kotlin.android'
}
android {
    namespace '${pkg}'
    compileSdk 35
    defaultConfig {
        applicationId '${pkg}'
        minSdk 24
        targetSdk 35
        versionCode 1
        versionName "1.0"
    }
}
`,
  };
}

export async function runRealApkBuild(options: {
  appName: string;
  packageName: string;
  mainActivityKotlin: string;
  onProgress: (state: ApkBuildBannerState) => void;
}): Promise<{
  ok: boolean;
  apkPath?: string;
  projectDir?: string;
  message: string;
}> {
  const safeName = options.appName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32) || 'HasiApp';
  const baseDir = `${FileSystem.documentDirectory || ''}hasi_apk_projects/${safeName}_${Date.now()}/`;

  options.onProgress({
    appName: options.appName,
    status: 'building',
    stageText: 'Project Creating & Writing Source Code...',
    packageName: options.packageName,
  });

  const files = generateAndroidProjectFiles({
    appName: options.appName,
    packageName: options.packageName,
    mainActivityKotlin: options.mainActivityKotlin,
  });

  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = `${baseDir}${relPath}`;
    const parent = fullPath.slice(0, fullPath.lastIndexOf('/') + 1);
    await FileSystem.makeDirectoryAsync(parent, { intermediates: true }).catch(() => {});
    await FileSystem.writeAsStringAsync(fullPath, content, { encoding: FileSystem.EncodingType.UTF8 });
  }

  const buildServerUrl = await getCloudApkBuildUrl();
  if (!buildServerUrl) {
    options.onProgress({
      appName: options.appName,
      status: 'failed',
      stageText: 'Cloud Build Server URL not configured',
      errorMessage:
        'Real Android Kotlin/Gradle project files were generated, but an external Cloud Build Server URL is required to compile the .apk binary.',
    });
    return {
      ok: false,
      projectDir: baseDir,
      message:
        `Generated real Android Kotlin/Gradle project at "${baseDir}". To compile a signed .apk from inside the app, configure a Cloud Build Server URL in Settings.`,
    };
  }

  try {
    options.onProgress({
      appName: options.appName,
      status: 'building',
      stageText: 'Compiling Project & Building APK on Cloud Server...',
      packageName: options.packageName,
    });

    const resp = await fetch(buildServerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        appName: options.appName,
        packageName: options.packageName,
        files,
      }),
    });

    if (!resp.ok) {
      throw new Error(`Cloud build failed with HTTP ${resp.status}`);
    }

    const json = (await resp.json()) as { apkUrl?: string; error?: string };
    if (!json.apkUrl) {
      throw new Error(json.error || 'Cloud build server did not return an APK URL.');
    }

    options.onProgress({
      appName: options.appName,
      status: 'building',
      stageText: 'Validating APK...',
      packageName: options.packageName,
    });

    const apkDest = `${FileSystem.documentDirectory || ''}hasi_creations/${safeName}_${Date.now()}.apk`;
    const dl = await FileSystem.downloadAsync(json.apkUrl, apkDest);
    const info = await FileSystem.getInfoAsync(dl.uri);
    const sizeBytes = info.exists && 'size' in info && typeof info.size === 'number' ? info.size : 0;
    if (!info.exists || sizeBytes < 10240) {
      throw new Error('Downloaded APK failed validation (file missing or too small).');
    }

    await addCreationHistoryItem({
      kind: 'apk',
      title: options.appName,
      fileName: `${safeName}.apk`,
      filePath: dl.uri,
      mimeType: 'application/vnd.android.package-archive',
      sizeBytes,
    });

    options.onProgress({
      appName: options.appName,
      status: 'ready',
      stageText: 'Build Completed • Verified APK Ready',
      apkPath: dl.uri,
      sizeBytes,
      packageName: options.packageName,
    });

    return {
      ok: true,
      apkPath: dl.uri,
      projectDir: baseDir,
      message: `APK "${options.appName}" compiled and verified (${Math.round(sizeBytes / 1024)} KB).`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'APK compilation failed';
    options.onProgress({
      appName: options.appName,
      status: 'failed',
      stageText: 'APK Build Failed',
      errorMessage: msg,
    });
    return {
      ok: false,
      projectDir: baseDir,
      message: `APK build failed: ${msg}`,
    };
  }
}
