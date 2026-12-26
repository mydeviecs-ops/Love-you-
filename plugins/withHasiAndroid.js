const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
  withMainApplication,
} = require('@expo/config-plugins');

const PORCUPINE_DEP = 'implementation("ai.picovoice:porcupine-android:[3.0.0,5.0.0)")';

function ensureManifestPermissions(manifest) {
  const perms = manifest.manifest['uses-permission'] || [];
  const needed = [
    'android.permission.WAKE_LOCK',
    'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
    'android.permission.FOREGROUND_SERVICE',
    'android.permission.FOREGROUND_SERVICE_MICROPHONE',
    'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
    'android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION',
    'android.permission.POST_NOTIFICATIONS',
    'android.permission.RECORD_AUDIO',
    'android.permission.MODIFY_AUDIO_SETTINGS',
    'android.permission.CAMERA',
    'android.permission.READ_CONTACTS',
    'android.permission.READ_PHONE_STATE',
    'android.permission.CALL_PHONE',
    'android.permission.READ_SMS',
    'android.permission.SEND_SMS',
    'android.permission.ACCESS_FINE_LOCATION',
    'android.permission.ACCESS_COARSE_LOCATION',
    'android.permission.READ_MEDIA_IMAGES',
    'android.permission.READ_MEDIA_VIDEO',
    'android.permission.ACCESS_WIFI_STATE',
    'android.permission.CHANGE_WIFI_STATE',
    'android.permission.BLUETOOTH',
    'android.permission.BLUETOOTH_CONNECT',
    'android.permission.ACCESS_NOTIFICATION_POLICY',
    'android.permission.WRITE_SETTINGS',
    'com.android.alarm.permission.SET_ALARM',
    'android.permission.QUERY_ALL_PACKAGES',
    'android.permission.REQUEST_INSTALL_PACKAGES',
    'android.permission.RECEIVE_BOOT_COMPLETED',
  ];
  for (const name of needed) {
    if (!perms.some((p) => p.$ && p.$['android:name'] === name)) {
      perms.push({ $: { 'android:name': name } });
    }
  }
  manifest.manifest['uses-permission'] = perms;
  return manifest;
}

function ensureManifestServices(manifest, pkg) {
  const app = manifest.manifest.application?.[0];
  if (!app) return manifest;

  const services = app.service || [];
  const accName = `${pkg}.HasiAccessibilityService`;
  if (!services.some((s) => s.$ && s.$['android:name'] === accName)) {
    services.push({
      $: {
        'android:name': accName,
        'android:label': 'Hasi AI Full Control',
        'android:permission': 'android.permission.BIND_ACCESSIBILITY_SERVICE',
        'android:exported': 'true',
      },
      'intent-filter': [
        {
          action: [{ $: { 'android:name': 'android.accessibilityservice.AccessibilityService' } }],
        },
      ],
      'meta-data': [
        {
          $: {
            'android:name': 'android.accessibilityservice',
            'android:resource': '@xml/hasi_accessibility_config',
          },
        },
      ],
    });
  }

  const nlName = `${pkg}.HasiNotificationListenerService`;
  if (!services.some((s) => s.$ && s.$['android:name'] === nlName)) {
    services.push({
      $: {
        'android:name': nlName,
        'android:label': 'Hasi Message Announcer',
        'android:permission': 'android.permission.BIND_NOTIFICATION_LISTENER_SERVICE',
        'android:exported': 'true',
      },
      'intent-filter': [
        {
          action: [{ $: { 'android:name': 'android.service.notification.NotificationListenerService' } }],
        },
      ],
    });
  }

  const fgVoiceName = `${pkg}.HasiVoiceForegroundService`;
  if (!services.some((s) => s.$ && s.$['android:name'] === fgVoiceName)) {
    services.push({
      $: {
        'android:name': fgVoiceName,
        'android:exported': 'false',
        'android:foregroundServiceType': 'microphone|mediaPlayback',
      },
    });
  }

  const scServiceName = `${pkg}.HasiScreenCaptureService`;
  if (!services.some((s) => s.$ && s.$['android:name'] === scServiceName)) {
    services.push({
      $: {
        'android:name': scServiceName,
        'android:exported': 'false',
        'android:foregroundServiceType': 'mediaProjection',
      },
    });
  }

  const wwServiceName = `${pkg}.HasiWakeWordForegroundService`;
  if (!services.some((s) => s.$ && s.$['android:name'] === wwServiceName)) {
    services.push({
      $: {
        'android:name': wwServiceName,
        'android:exported': 'false',
        'android:foregroundServiceType': 'microphone',
      },
    });
  }

  const visName = `${pkg}.HasiVoiceInteractionService`;
  if (!services.some((s) => s.$ && s.$['android:name'] === visName)) {
    services.push({
      $: {
        'android:name': visName,
        'android:label': 'Hasi',
        'android:permission': 'android.permission.BIND_VOICE_INTERACTION',
        'android:exported': 'true',
      },
      'intent-filter': [
        {
          action: [{ $: { 'android:name': 'android.service.voice.VoiceInteractionService' } }],
        },
      ],
      'meta-data': [
        {
          $: {
            'android:name': 'android.voice_interaction',
            'android:resource': '@xml/hasi_voice_interaction',
          },
        },
      ],
    });
  }

  const vissName = `${pkg}.HasiVoiceInteractionSessionService`;
  if (!services.some((s) => s.$ && s.$['android:name'] === vissName)) {
    services.push({
      $: {
        'android:name': vissName,
        'android:permission': 'android.permission.BIND_VOICE_INTERACTION',
        'android:exported': 'true',
      },
    });
  }

  const recName = `${pkg}.HasiRecognitionService`;
  if (!services.some((s) => s.$ && s.$['android:name'] === recName)) {
    services.push({
      $: {
        'android:name': recName,
        'android:label': 'Hasi Speech Recognition',
        'android:permission': 'android.permission.BIND_RECOGNITION_SERVICE',
        'android:exported': 'true',
      },
      'intent-filter': [
        {
          action: [{ $: { 'android:name': 'android.speech.RecognitionService' } }],
        },
      ],
    });
  }
  app.service = services;

  const providers = app.provider || [];
  const fpAuthority = `${pkg}.hasi.fileprovider`;
  if (!providers.some((p) => p.$ && p.$['android:authorities'] === fpAuthority)) {
    providers.push({
      $: {
        'android:name': 'androidx.core.content.FileProvider',
        'android:authorities': fpAuthority,
        'android:exported': 'false',
        'android:grantUriPermissions': 'true',
      },
      'meta-data': [
        {
          $: {
            'android:name': 'android.support.FILE_PROVIDER_PATHS',
            'android:resource': '@xml/hasi_file_paths',
          },
        },
      ],
    });
  }
  app.provider = providers;

  const activities = app.activity || [];
  const ytActivityName = `${pkg}.HasiYouTubePlayerActivity`;
  if (!activities.some((a) => a.$ && a.$['android:name'] === ytActivityName)) {
    activities.push({
      $: {
        'android:name': ytActivityName,
        'android:exported': 'false',
        'android:supportsPictureInPicture': 'true',
        'android:configChanges': 'orientation|screenSize|keyboardHidden|smallestScreenSize|screenLayout',
        'android:theme': '@style/Theme.AppCompat.NoActionBar',
      },
    });
  }

  const scActivityName = `${pkg}.HasiScreenCaptureActivity`;
  if (!activities.some((a) => a.$ && a.$['android:name'] === scActivityName)) {
    activities.push({
      $: {
        'android:name': scActivityName,
        'android:exported': 'false',
        'android:theme': '@android:style/Theme.Translucent.NoTitleBar',
      },
    });
  }

  const faceActivityName = `${pkg}.HasiFaceScannerActivity`;
  if (!activities.some((a) => a.$ && a.$['android:name'] === faceActivityName)) {
    activities.push({
      $: {
        'android:name': faceActivityName,
        'android:exported': 'false',
        'android:screenOrientation': 'portrait',
        'android:theme': '@style/Theme.AppCompat.NoActionBar',
      },
    });
  }

  for (const act of activities) {
    if (act.$ && (act.$['android:name'] === '.MainActivity' || act.$['android:name'] === `${pkg}.MainActivity`)) {
      act.$['android:showWhenLocked'] = 'true';
      act.$['android:turnScreenOn'] = 'true';
      act.$['android:launchMode'] = 'singleTask';
      act.$['android:alwaysRetainTaskState'] = 'true';
      const filters = act['intent-filter'] || [];
      const hasAssist = filters.some((f) =>
        (f.action || []).some((a) => a.$ && a.$['android:name'] === 'android.intent.action.ASSIST')
      );
      if (!hasAssist) {
        filters.push({
          action: [{ $: { 'android:name': 'android.intent.action.ASSIST' } }],
          category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
        });
      }
      act['intent-filter'] = filters;
    }
  }
  app.activity = activities;

  const receivers = app.receiver || [];
  const bootName = `${pkg}.HasiBootReceiver`;
  if (!receivers.some((r) => r.$ && r.$['android:name'] === bootName)) {
    receivers.push({
      $: {
        'android:name': bootName,
        'android:enabled': 'true',
        'android:exported': 'true',
      },
      'intent-filter': [
        {
          action: [{ $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } }],
        },
      ],
    });
  }
  app.receiver = receivers;

  return manifest;
}

const YOUTUBE_PLAYER_DEP = 'implementation("com.pierfrancescosoffritti.androidyoutubeplayer:core:12.1.1")';
const POCKETSPHINX_DEP = 'implementation(files("libs/pocketsphinx-android-5prealpha-release.aar"))';
const ONNXRUNTIME_DEP = 'implementation("com.microsoft.onnxruntime:onnxruntime-android:1.20.0")';

function addPorcupineDependency(buildGradle) {
  let out = buildGradle;
  if (!out.includes('ai.picovoice:porcupine-android')) {
    out = out.replace(
      /dependencies\s*\{/,
      `dependencies {\n    ${PORCUPINE_DEP}`
    );
  }
  if (!out.includes('com.pierfrancescosoffritti.androidyoutubeplayer:core')) {
    out = out.replace(
      /dependencies\s*\{/,
      `dependencies {\n    ${YOUTUBE_PLAYER_DEP}`
    );
  }
  if (!out.includes('pocketsphinx-android-5prealpha-release.aar')) {
    out = out.replace(
      /dependencies\s*\{/,
      `dependencies {\n    ${POCKETSPHINX_DEP}`
    );
  }
  if (!out.includes('com.microsoft.onnxruntime:onnxruntime-android')) {
    out = out.replace(
      /dependencies\s*\{/,
      `dependencies {\n    ${ONNXRUNTIME_DEP}`
    );
  }
  return out;
}

function registerPackageInMainApplication(contents, pkg) {
  const importLine = `import ${pkg}.HasiNativePackage`;
  if (!contents.includes(importLine)) {
    contents = contents.replace(
      /(package\s+[^\n]+\n)/,
      `$1\n${importLine}\n`
    );
  }
  if (!contents.includes('HasiNativePackage()')) {
    if (contents.includes('PackageList(this).packages.apply {')) {
      contents = contents.replace(
        'PackageList(this).packages.apply {',
        'PackageList(this).packages.apply {\n              add(HasiNativePackage())'
      );
    } else if (contents.includes('packages.add(')) {
      contents = contents.replace(
        'return packages',
        'packages.add(HasiNativePackage())\n      return packages'
      );
    }
  }
  return contents;
}

function buildSecureStoreKt(pkg) {
  return `package ${pkg}

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

object HasiSecureStore {
    private const val ALIAS = "hasi_secret_key_v1"
    private const val PREF = "hasi_secure"

    private fun key(): SecretKey? = try {
        val ks = KeyStore.getInstance("AndroidKeyStore")
        ks.load(null)
        (ks.getKey(ALIAS, null) as? SecretKey) ?: run {
            val kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
            kg.init(
                KeyGenParameterSpec.Builder(
                    ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
                )
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .build()
            )
            kg.generateKey()
        }
    } catch (_: Exception) {
        null
    }

    fun put(ctx: Context, name: String, value: String): Boolean {
        return try {
            val k = key() ?: return false
            val c = Cipher.getInstance("AES/GCM/NoPadding")
            c.init(Cipher.ENCRYPT_MODE, k)
            val ct = c.doFinal(value.toByteArray(Charsets.UTF_8))
            val s = Base64.encodeToString(c.iv, Base64.NO_WRAP) + ":" +
                Base64.encodeToString(ct, Base64.NO_WRAP)
            ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString(name, s).apply()
            true
        } catch (_: Exception) {
            false
        }
    }

    fun get(ctx: Context, name: String): String? {
        return try {
            val s = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString(name, null)
                ?: return null
            val parts = s.split(":")
            if (parts.size != 2) return null
            val k = key() ?: return null
            val c = Cipher.getInstance("AES/GCM/NoPadding")
            c.init(
                Cipher.DECRYPT_MODE, k,
                GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP))
            )
            String(c.doFinal(Base64.decode(parts[1], Base64.NO_WRAP)), Charsets.UTF_8)
        } catch (_: Exception) {
            null
        }
    }

    fun remove(ctx: Context, name: String) {
        ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().remove(name).apply()
    }
}
`;
}

function buildWakeWordKt(pkg) {
  return `package ${pkg}

import ai.picovoice.porcupine.PorcupineManager
import ai.picovoice.porcupine.PorcupineManagerCallback
import android.content.Context
import java.io.File
import java.io.IOException

class HasiWakeWord(private val ctx: Context, private val onWake: () -> Unit) {
    private var manager: PorcupineManager? = null

    val isRunning: Boolean get() = manager != null

    fun hasModelAsset(): Boolean {
        return try {
            ctx.assets.open("hey_hasi.ppn").close()
            true
        } catch (_: Exception) {
            false
        }
    }

    fun start(accessKey: String): String? {
        if (manager != null) return null
        val f = File(ctx.filesDir, "hey_hasi.ppn")
        try {
            ctx.assets.open("hey_hasi.ppn").use { i ->
                f.outputStream().use { o -> i.copyTo(o) }
            }
        } catch (_: IOException) {
            return "hey_hasi.ppn is missing in android assets (assets/hey_hasi.ppn)."
        }
        return try {
            val m = PorcupineManager.Builder()
                .setAccessKey(accessKey)
                .setKeywordPaths(arrayOf(f.absolutePath))
                .setSensitivities(floatArrayOf(0.7f))
                .build(ctx, PorcupineManagerCallback { _ -> onWake() })
            m.start()
            manager = m
            null
        } catch (e: Exception) {
            manager = null
            "Wake word failed to start: \${e.message}"
        }
    }

    fun stop() {
        val m = manager ?: return
        manager = null
        try { m.stop() } catch (_: Exception) {}
        try { m.delete() } catch (_: Exception) {}
    }
}
`;
}

function buildNativeModuleKt(pkg) {
  return `package ${pkg}

import android.app.ActivityManager
import android.content.Intent
import android.app.NotificationManager
import android.app.SearchManager
import android.content.BroadcastReceiver
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ComponentName
import android.content.ContentValues
import android.content.Context
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import android.hardware.camera2.CameraManager
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.MediaRecorder
import android.media.Ringtone
import android.media.RingtoneManager
import android.media.ToneGenerator
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.NoiseSuppressor
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.StatFs
import android.os.SystemClock
import android.provider.AlarmClock
import android.provider.CalendarContract
import android.provider.ContactsContract
import android.provider.MediaStore
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.telephony.TelephonyManager
import android.text.TextUtils
import android.util.Base64
import android.view.KeyEvent
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import java.util.Locale
import kotlin.concurrent.thread
import kotlin.math.min
import kotlin.math.sqrt

class HasiNativeModule(private val reactCtx: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactCtx) {

    companion object {
        @Volatile var activeInstance: HasiNativeModule? = null

        fun emitStaticEvent(eventName: String, params: WritableMap) {
            try {
                val inst = activeInstance ?: return
                inst.reactCtx
                    .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit(eventName, params)
            } catch (_: Exception) {}
        }
    }

    private var wakeLock: PowerManager.WakeLock? = null
    private val wakeWord = HasiWakeWord(reactCtx.applicationContext) {
        emitWakeEvent()
    }

    @Volatile private var pcmRunning = false
    private var audioRecord: AudioRecord? = null
    private var pcmThread: Thread? = null

    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var batteryAnnouncerEnabled = true
    private var batteryReceiver: BroadcastReceiver? = null
    private var callReceiver: BroadcastReceiver? = null
    private var lowBatteryAlerted = false
    private var fullBatteryAlerted = false

    init {
        activeInstance = this
        initTts()
        registerBatteryReceiver()
        registerCallReceiver()
    }

    private fun initTts() {
        try {
            tts = TextToSpeech(reactCtx.applicationContext) { status ->
                if (status == TextToSpeech.SUCCESS) {
                    val hi = Locale("hi", "IN")
                    tts?.language = hi
                    ttsReady = true
                }
            }
        } catch (_: Exception) {}
    }

    private fun speakHindiInternal(text: String) {
        try {
            if (!ttsReady) initTts()
            tts?.language = Locale("hi", "IN")
            tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "hasi_tts_" + System.currentTimeMillis())
        } catch (_: Exception) {}
    }

    private fun registerBatteryReceiver() {
        try {
            val filter = IntentFilter().apply {
                addAction(Intent.ACTION_POWER_CONNECTED)
                addAction(Intent.ACTION_POWER_DISCONNECTED)
                addAction(Intent.ACTION_BATTERY_CHANGED)
            }
            batteryReceiver = object : BroadcastReceiver() {
                override fun onReceive(context: Context?, intent: Intent?) {
                    if (!batteryAnnouncerEnabled || intent == null) return
                    when (intent.action) {
                        Intent.ACTION_POWER_CONNECTED -> {
                            lowBatteryAlerted = false
                            fullBatteryAlerted = false
                            speakHindiInternal("चार्जर कनेक्ट हो गया है। चार्जिंग शुरू हो गई है।")
                            emitBatteryEvent("connected", "चार्जर कनेक्ट हो गया है।")
                        }
                        Intent.ACTION_POWER_DISCONNECTED -> {
                            fullBatteryAlerted = false
                            speakHindiInternal("चार्जर डिस्कनेक्ट हो गया है।")
                            emitBatteryEvent("disconnected", "चार्जर डिस्कनेक्ट हो गया है।")
                        }
                        Intent.ACTION_BATTERY_CHANGED -> {
                            val level = intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
                            val scale = intent.getIntExtra(BatteryManager.EXTRA_SCALE, 100)
                            val plugged = intent.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0)
                            val status = intent.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
                            val pct = if (scale > 0) (level * 100) / scale else 100
                            if (plugged == 0 && pct in 1..15 && !lowBatteryAlerted) {
                                lowBatteryAlerted = true
                                speakHindiInternal("बैटरी कम है, केवल \${pct} प्रतिशत बची है। कृपया चार्जर लगाएं।")
                                emitBatteryEvent("low", "बैटरी \${pct}% बची है।")
                            } else if (plugged != 0 && (pct >= 100 || status == BatteryManager.BATTERY_STATUS_FULL) && !fullBatteryAlerted) {
                                fullBatteryAlerted = true
                                speakHindiInternal("बैटरी 100 प्रतिशत फुल चार्ज हो गई है। कृपया चार्जर निकाल दें।")
                                emitBatteryEvent("full", "बैटरी 100% फुल चार्ज हो गई है।")
                            }
                        }
                    }
                }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                reactCtx.registerReceiver(batteryReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
            } else {
                reactCtx.registerReceiver(batteryReceiver, filter)
            }
        } catch (_: Exception) {}
    }

    private fun emitBatteryEvent(kind: String, message: String) {
        try {
            if (reactCtx.hasActiveReactInstance()) {
                val map = Arguments.createMap().apply {
                    putString("kind", kind)
                    putString("message", message)
                }
                reactCtx
                    .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit("HasiBatteryEvent", map)
            }
        } catch (_: Exception) {}
    }

    override fun getName(): String = "HasiNativeModule"

    private fun emitWakeEvent() {
        try {
            if (reactCtx.hasActiveReactInstance()) {
                reactCtx
                    .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit("HasiWakeWordDetected", null)
            }
        } catch (_: Exception) {}
    }

    private fun emitPcmChunk(base64: String, level: Double) {
        try {
            if (reactCtx.hasActiveReactInstance()) {
                val map = Arguments.createMap().apply {
                    putString("base64", base64)
                    putDouble("level", level)
                }
                reactCtx
                    .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit("HasiPcmChunk", map)
            }
        } catch (_: Exception) {}
    }

    @ReactMethod
    fun addListener(eventName: String) {}

    @ReactMethod
    fun removeListeners(count: Int) {}

    @ReactMethod
    fun startPcmMic(promise: Promise) {
        if (pcmRunning) {
            promise.resolve(true)
            return
        }
        try {
            // Guarantee microphone foreground service is active BEFORE AudioRecord starts
            // so Android/Samsung One UI never silences the mic when switching to WhatsApp/YouTube.
            HasiWakeWordForegroundService.stop(reactCtx.applicationContext)
            HasiVoiceForegroundService.start(reactCtx.applicationContext)
            acquireWakeLockInternal()

            val sampleRate = 16000
            val minBuf = AudioRecord.getMinBufferSize(
                sampleRate,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT
            )
            val bufSize = maxOf(minBuf * 2, 5120)
            val sources = intArrayOf(
                MediaRecorder.AudioSource.VOICE_COMMUNICATION,
                MediaRecorder.AudioSource.VOICE_RECOGNITION,
                MediaRecorder.AudioSource.MIC
            )
            var rec: AudioRecord? = null
            for (src in sources) {
                try {
                    val candidate = AudioRecord(
                        src,
                        sampleRate,
                        AudioFormat.CHANNEL_IN_MONO,
                        AudioFormat.ENCODING_PCM_16BIT,
                        bufSize
                    )
                    if (candidate.state == AudioRecord.STATE_INITIALIZED) {
                        rec = candidate
                        break
                    } else {
                        candidate.release()
                    }
                } catch (_: Exception) {}
            }
            if (rec == null) {
                promise.reject("MIC_INIT_ERR", "Unable to initialize Android AudioRecord microphone.")
                return
            }
            audioRecord = rec
            // Attach hardware Echo Cancellation, Noise Suppression, and Automatic Gain Control (WebRTC-class DSP)
            try {
                val sid = rec.audioSessionId
                if (android.media.audiofx.AcousticEchoCanceler.isAvailable()) {
                    val aec = android.media.audiofx.AcousticEchoCanceler.create(sid)
                    aec?.enabled = true
                }
                if (android.media.audiofx.NoiseSuppressor.isAvailable()) {
                    val ns = android.media.audiofx.NoiseSuppressor.create(sid)
                    ns?.enabled = true
                }
                if (android.media.audiofx.AutomaticGainControl.isAvailable()) {
                    val agc = android.media.audiofx.AutomaticGainControl.create(sid)
                    agc?.enabled = true
                }
            } catch (_: Exception) {}
            pcmRunning = true
            rec.startRecording()
            pcmThread = thread(start = true, name = "hasi-pcm-mic") {
                val chunkBytes = 2560 // 1280 samples (80ms) @ 16kHz 16-bit mono
                val buf = ByteArray(chunkBytes)
                while (pcmRunning) {
                    val read = try {
                        rec.read(buf, 0, chunkBytes)
                    } catch (_: Exception) {
                        -1
                    }
                    if (read > 0) {
                        var sumSq = 0.0
                        val sampleCount = read / 2
                        var i = 0
                        while (i + 1 < read) {
                            val lo = buf[i].toInt() and 0xFF
                            val hi = buf[i + 1].toInt()
                            val sample = (hi shl 8) or lo
                            val norm = sample / 32768.0
                            sumSq += norm * norm
                            i += 2
                        }
                        val rms = if (sampleCount > 0) sqrt(sumSq / sampleCount) else 0.0
                        val level = min(1.0, rms * 6.0)
                        val b64 = Base64.encodeToString(buf, 0, read, Base64.NO_WRAP)
                        emitPcmChunk(b64, level)
                    }
                }
            }
            promise.resolve(true)
        } catch (e: Exception) {
            stopPcmMicInternal()
            promise.reject("MIC_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun stopPcmMic(promise: Promise) {
        stopPcmMicInternal()
        promise.resolve(true)
    }

    private fun stopPcmMicInternal() {
        pcmRunning = false
        try {
            audioRecord?.stop()
        } catch (_: Exception) {}
        try {
            audioRecord?.release()
        } catch (_: Exception) {}
        audioRecord = null
        pcmThread = null
    }

    @ReactMethod
    fun setBatteryAnnouncerEnabled(enabled: Boolean, promise: Promise) {
        batteryAnnouncerEnabled = enabled
        promise.resolve(true)
    }

    @ReactMethod
    fun speakHindi(text: String, promise: Promise) {
        speakHindiInternal(text)
        promise.resolve(true)
    }

    @ReactMethod
    fun speakWithLang(text: String, lang: String, promise: Promise) {
        try {
            if (!ttsReady) initTts()
            val locale = when (lang.lowercase()) {
                "bn", "bengali" -> Locale("bn", "IN")
                "en", "english" -> Locale.US
                else -> Locale("hi", "IN")
            }
            tts?.language = locale
            tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "hasi_tts_" + System.currentTimeMillis())
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    private var activeSiren: Ringtone? = null

    @ReactMethod
    fun playEmergencySiren(durationMs: Int, promise: Promise) {
        try {
            activeSiren?.stop()
            val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
            val rt = RingtoneManager.getRingtone(reactCtx.applicationContext, uri)
            activeSiren = rt
            rt?.play()
            if (rt == null) {
                val tg = ToneGenerator(AudioManager.STREAM_ALARM, 100)
                tg.startTone(ToneGenerator.TONE_CDMA_EMERGENCY_RINGBACK, durationMs.coerceIn(1000, 10000))
            } else {
                android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({
                    try {
                        rt.stop()
                    } catch (_: Exception) {}
                }, durationMs.coerceIn(1000, 15000).toLong())
            }
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun stopEmergencySiren(promise: Promise) {
        try {
            activeSiren?.stop()
            activeSiren = null
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun setFlashlight(enabled: Boolean, promise: Promise) {
        try {
            val cm = reactCtx.getSystemService(Context.CAMERA_SERVICE) as CameraManager
            val camId = cm.cameraIdList.firstOrNull()
            if (camId != null) {
                cm.setTorchMode(camId, enabled)
                promise.resolve(true)
            } else {
                promise.resolve(false)
            }
        } catch (e: Exception) {
            promise.reject("TORCH_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun setRingerMode(mode: String, promise: Promise) {
        try {
            val am = reactCtx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            am.ringerMode = when (mode.lowercase()) {
                "silent" -> AudioManager.RINGER_MODE_SILENT
                "vibrate" -> AudioManager.RINGER_MODE_VIBRATE
                else -> AudioManager.RINGER_MODE_NORMAL
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("RINGER_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun setMediaVolumePercent(percent: Int, promise: Promise) {
        try {
            val am = reactCtx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
            val target = ((percent.coerceIn(0, 100) / 100.0) * max).toInt()
            am.setStreamVolume(AudioManager.STREAM_MUSIC, target, AudioManager.FLAG_SHOW_UI)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("VOL_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun controlMedia(action: String, promise: Promise) {
        try {
            val am = reactCtx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val keyCode = when (action.lowercase()) {
                "play" -> KeyEvent.KEYCODE_MEDIA_PLAY
                "pause" -> KeyEvent.KEYCODE_MEDIA_PAUSE
                "next" -> KeyEvent.KEYCODE_MEDIA_NEXT
                "previous", "prev" -> KeyEvent.KEYCODE_MEDIA_PREVIOUS
                else -> KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE
            }
            val now = SystemClock.uptimeMillis()
            am.dispatchMediaKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_DOWN, keyCode, 0))
            am.dispatchMediaKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_UP, keyCode, 0))
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("MEDIA_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun setAutoRotation(enabled: Boolean, promise: Promise) {
        try {
            if (!Settings.System.canWrite(reactCtx)) {
                val intent = Intent(
                    Settings.ACTION_MANAGE_WRITE_SETTINGS,
                    Uri.parse("package:\${reactCtx.packageName}")
                ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                reactCtx.startActivity(intent)
                promise.resolve(false)
                return
            }
            Settings.System.putInt(
                reactCtx.contentResolver,
                Settings.System.ACCELEROMETER_ROTATION,
                if (enabled) 1 else 0
            )
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ROT_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun setDndEnabled(enabled: Boolean, promise: Promise) {
        try {
            val nm = reactCtx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (!nm.isNotificationPolicyAccessGranted) {
                val intent = Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                reactCtx.startActivity(intent)
                promise.resolve(false)
                return
            }
            nm.setInterruptionFilter(
                if (enabled) NotificationManager.INTERRUPTION_FILTER_PRIORITY
                else NotificationManager.INTERRUPTION_FILTER_ALL
            )
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("DND_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun openDevicePanel(panel: String, promise: Promise) {
        try {
            val action = when (panel.lowercase()) {
                "wifi" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) Settings.Panel.ACTION_WIFI else Settings.ACTION_WIFI_SETTINGS
                "bluetooth" -> Settings.ACTION_BLUETOOTH_SETTINGS
                "hotspot" -> Settings.ACTION_WIRELESS_SETTINGS
                "battery" -> Settings.ACTION_BATTERY_SAVER_SETTINGS
                "display", "rotation" -> Settings.ACTION_DISPLAY_SETTINGS
                "sound", "volume" -> Settings.ACTION_SOUND_SETTINGS
                "storage" -> Settings.ACTION_INTERNAL_STORAGE_SETTINGS
                "accessibility" -> Settings.ACTION_ACCESSIBILITY_SETTINGS
                "notifications" -> "android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS"
                else -> Settings.ACTION_SETTINGS
            }
            val intent = Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            reactCtx.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            try {
                reactCtx.startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                promise.resolve(true)
            } catch (_: Exception) {
                promise.reject("PANEL_ERR", e.message, e)
            }
        }
    }

    @ReactMethod
    fun openAppByName(query: String, promise: Promise) {
        try {
            val q = query.trim().lowercase()
            val pm = reactCtx.packageManager
            val known = mapOf(
                "whatsapp" to "com.whatsapp",
                "youtube" to "com.google.android.youtube",
                "yt music" to "com.google.android.apps.youtube.music",
                "spotify" to "com.spotify.music",
                "instagram" to "com.instagram.android",
                "facebook" to "com.facebook.katana",
                "chrome" to "com.android.chrome",
                "maps" to "com.google.android.apps.maps",
                "gmail" to "com.google.android.gm",
                "camera" to "com.android.camera",
                "settings" to "com.android.settings"
            )
            var pkgName = known.entries.firstOrNull { q.contains(it.key) }?.value
            if (pkgName == null || pm.getLaunchIntentForPackage(pkgName) == null) {
                val apps = pm.getInstalledApplications(PackageManager.GET_META_DATA)
                for (app in apps) {
                    val label = pm.getApplicationLabel(app).toString().lowercase()
                    if (label.contains(q) || q.contains(label)) {
                        if (pm.getLaunchIntentForPackage(app.packageName) != null) {
                            pkgName = app.packageName
                            break
                        }
                    }
                }
            }
            val launch = pkgName?.let { pm.getLaunchIntentForPackage(it) }
            if (launch != null) {
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                reactCtx.startActivity(launch)
                promise.resolve(pkgName)
            } else {
                promise.resolve(null)
            }
        } catch (e: Exception) {
            promise.reject("OPEN_APP_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun setAlarm(hour: Int, minute: Int, message: String, promise: Promise) {
        try {
            val intent = Intent(AlarmClock.ACTION_SET_ALARM).apply {
                putExtra(AlarmClock.EXTRA_HOUR, hour.coerceIn(0, 23))
                putExtra(AlarmClock.EXTRA_MINUTES, minute.coerceIn(0, 59))
                putExtra(AlarmClock.EXTRA_MESSAGE, message)
                putExtra(AlarmClock.EXTRA_SKIP_UI, true)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactCtx.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ALARM_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun setTimer(seconds: Int, message: String, promise: Promise) {
        try {
            val intent = Intent(AlarmClock.ACTION_SET_TIMER).apply {
                putExtra(AlarmClock.EXTRA_LENGTH, seconds.coerceAtLeast(1))
                putExtra(AlarmClock.EXTRA_MESSAGE, message)
                putExtra(AlarmClock.EXTRA_SKIP_UI, false)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactCtx.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("TIMER_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun addCalendarEvent(title: String, description: String, startMillis: Double, promise: Promise) {
        try {
            val intent = Intent(Intent.ACTION_INSERT).apply {
                data = CalendarContract.Events.CONTENT_URI
                putExtra(CalendarContract.Events.TITLE, title)
                putExtra(CalendarContract.Events.DESCRIPTION, description)
                putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, startMillis.toLong())
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactCtx.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("CAL_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun getClipboardText(promise: Promise) {
        try {
            val cm = reactCtx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            val text = cm.primaryClip?.getItemAt(0)?.coerceToText(reactCtx)?.toString() ?: ""
            promise.resolve(text)
        } catch (_: Exception) {
            promise.resolve("")
        }
    }

    @ReactMethod
    fun setClipboardText(text: String, promise: Promise) {
        try {
            val cm = reactCtx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("Hasi", text))
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun setScreenPinning(enabled: Boolean, promise: Promise) {
        try {
            val act = reactCtx.currentActivity
            if (act == null) {
                promise.resolve(false)
                return
            }
            if (enabled) act.startLockTask() else act.stopLockTask()
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun clearAppCache(promise: Promise) {
        try {
            fun dirSize(f: File?): Long {
                if (f == null || !f.exists()) return 0L
                if (f.isFile) return f.length()
                return f.listFiles()?.sumOf { dirSize(it) } ?: 0L
            }
            val before = dirSize(reactCtx.cacheDir) + dirSize(reactCtx.externalCacheDir)
            reactCtx.cacheDir?.deleteRecursively()
            reactCtx.externalCacheDir?.deleteRecursively()
            promise.resolve((before / 1024.0).toInt())
        } catch (_: Exception) {
            promise.resolve(0)
        }
    }

    @ReactMethod
    fun isIgnoringBatteryOptimizations(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
                promise.resolve(true)
                return
            }
            val pm = reactCtx.getSystemService(PowerManager::class.java)
            promise.resolve(pm?.isIgnoringBatteryOptimizations(reactCtx.packageName) ?: false)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun requestIgnoreBatteryOptimizations(promise: Promise) {
        try {
            val intent = Intent(
                Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                Uri.parse("package:\${reactCtx.packageName}")
            ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            reactCtx.startActivity(intent)
            promise.resolve(true)
        } catch (_: Exception) {
            try {
                val fallback = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                reactCtx.startActivity(fallback)
                promise.resolve(true)
            } catch (_: Exception) {
                try {
                    val details = Intent(
                        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:\${reactCtx.packageName}")
                    ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    reactCtx.startActivity(details)
                    promise.resolve(true)
                } catch (e: Exception) {
                    promise.reject("BATTERY_OPT_ERR", e.message, e)
                }
            }
        }
    }

    @ReactMethod
    fun hasWakeWordModel(promise: Promise) {
        promise.resolve(wakeWord.hasModelAsset())
    }

    @ReactMethod
    fun startWakeWord(accessKey: String, promise: Promise) {
        val err = wakeWord.start(accessKey.trim())
        if (err == null) {
            acquireWakeLockInternal()
            promise.resolve(null)
        } else {
            promise.resolve(err)
        }
    }

    @ReactMethod
    fun stopWakeWord(promise: Promise) {
        wakeWord.stop()
        promise.resolve(true)
    }

    @ReactMethod
    fun isWakeWordRunning(promise: Promise) {
        promise.resolve(wakeWord.isRunning)
    }

    @ReactMethod
    fun acquireWakeLock(promise: Promise) {
        acquireWakeLockInternal()
        promise.resolve(true)
    }

    @ReactMethod
    fun releaseWakeLock(promise: Promise) {
        releaseWakeLockInternal()
        promise.resolve(true)
    }

    @ReactMethod
    fun securePut(name: String, value: String, promise: Promise) {
        promise.resolve(HasiSecureStore.put(reactCtx.applicationContext, name, value))
    }

    @ReactMethod
    fun secureGet(name: String, promise: Promise) {
        promise.resolve(HasiSecureStore.get(reactCtx.applicationContext, name))
    }

    @ReactMethod
    fun secureRemove(name: String, promise: Promise) {
        HasiSecureStore.remove(reactCtx.applicationContext, name)
        promise.resolve(true)
    }

    @ReactMethod
    fun playYouTubeSong(query: String, promise: Promise) {
        val q = query.trim().ifEmpty { "trending hindi song" }
        thread {
            var extractedVideoId: String? = null
            try {
                val url = java.net.URL("https://www.youtube.com/results?search_query=" + Uri.encode(q))
                val conn = (url.openConnection() as java.net.HttpURLConnection).apply {
                    connectTimeout = 9000
                    readTimeout = 9000
                    instanceFollowRedirects = true
                    setRequestProperty(
                        "User-Agent",
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
                    )
                    setRequestProperty("Accept-Language", "en-US,en;q=0.9")
                    setRequestProperty("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
                }
                if (conn.responseCode in 200..299) {
                    val html = conn.inputStream.bufferedReader().use { it.readText() }
                    val patterns = listOf(
                        Regex("\\"videoId\\":\\"([a-zA-Z0-9_-]{11})\\""),
                        Regex("\\\\u0022videoId\\\\u0022:\\\\u0022([a-zA-Z0-9_-]{11})\\\\u0022"),
                        Regex("watch\\\\?v=([a-zA-Z0-9_-]{11})")
                    )
                    for (p in patterns) {
                        val m = p.find(html)
                        val id = m?.groupValues?.getOrNull(1)
                        if (!id.isNullOrBlank() && id.length == 11) {
                            extractedVideoId = id
                            break
                        }
                    }
                }
                conn.disconnect()
            } catch (_: Exception) {
                extractedVideoId = null
            }

            Handler(Looper.getMainLooper()).post {
                try {
                    if (!extractedVideoId.isNullOrBlank()) {
                        val playerIntent = Intent(reactCtx, HasiYouTubePlayerActivity::class.java).apply {
                            putExtra("videoId", extractedVideoId)
                            putExtra("query", q)
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                        }
                        reactCtx.startActivity(playerIntent)
                        promise.resolve(true)
                        return@post
                    }

                    // Fallback: open YouTube app search directly and auto-tap first result
                    val pm = reactCtx.packageManager
                    val ytSearchIntent = Intent(Intent.ACTION_SEARCH).apply {
                        putExtra(SearchManager.QUERY, q)
                        setPackage("com.google.android.youtube")
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    if (ytSearchIntent.resolveActivity(pm) != null) {
                        reactCtx.startActivity(ytSearchIntent)
                        Handler(Looper.getMainLooper()).postDelayed({
                            HasiAccessibilityService.instance?.autoTapFirstYouTubeResult()
                        }, 2000)
                        promise.resolve(true)
                        return@post
                    }

                    val playIntent = Intent("android.media.action.MEDIA_PLAY_FROM_SEARCH").apply {
                        putExtra(SearchManager.QUERY, q)
                        setPackage("com.google.android.youtube")
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    if (playIntent.resolveActivity(pm) != null) {
                        reactCtx.startActivity(playIntent)
                        Handler(Looper.getMainLooper()).postDelayed({
                            HasiAccessibilityService.instance?.autoTapFirstYouTubeResult()
                        }, 2200)
                        promise.resolve(true)
                        return@post
                    }

                    val webIntent = Intent(
                        Intent.ACTION_VIEW,
                        Uri.parse("https://www.youtube.com/results?search_query=" + Uri.encode(q))
                    ).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    reactCtx.startActivity(webIntent)
                    promise.resolve(true)
                } catch (e: Exception) {
                    promise.reject("YT_ERR", e.message, e)
                }
            }
        }
    }

    @ReactMethod
    fun startVoiceBackgroundService(promise: Promise) {
        try {
            HasiWakeWordForegroundService.stop(reactCtx.applicationContext)
            HasiVoiceForegroundService.start(reactCtx.applicationContext)
            acquireWakeLockInternal()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun stopVoiceBackgroundService(promise: Promise) {
        try {
            HasiVoiceForegroundService.stop(reactCtx.applicationContext)
            releaseWakeLockInternal()
            // Silently resume background PocketSphinx wake-word ("Hey Hasi" / "Hello Hasi" only)
            HasiWakeWordForegroundService.start(reactCtx.applicationContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun startPocketSphinxWakeWord(promise: Promise) {
        try {
            if (!HasiVoiceForegroundService.isRunning) {
                HasiWakeWordForegroundService.start(reactCtx.applicationContext)
            }
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun stopPocketSphinxWakeWord(promise: Promise) {
        try {
            HasiWakeWordForegroundService.stop(reactCtx.applicationContext)
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun playActivationChime(promise: Promise) {
        try {
            HasiWakeWordForegroundService.playActivationChime()
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun downloadMithiModel(
        variant: String,
        baseUrl: String,
        files: com.facebook.react.bridge.ReadableArray,
        promise: Promise
    ) {
        thread(start = true, name = "hasi-mithi-dl") {
            try {
                val list = mutableListOf<String>()
                for (i in 0 until files.size()) {
                    files.getString(i)?.let { list.add(it) }
                }
                val result = HasiMithiTtsEngine.downloadAndVerify(
                    reactCtx.applicationContext,
                    variant,
                    baseUrl,
                    list
                ) { file, idx, total, pct ->
                    val map = Arguments.createMap().apply {
                        putString("file", file)
                        putInt("index", idx)
                        putInt("total", total)
                        putInt("percent", pct)
                    }
                    emitStaticEvent("HasiMithiProgress", map)
                }
                val out = Arguments.createMap().apply {
                    putBoolean("ok", result.first)
                    putString("message", result.second)
                }
                promise.resolve(out)
            } catch (e: Exception) {
                val out = Arguments.createMap().apply {
                    putBoolean("ok", false)
                    putString("message", e.message ?: "Mithi model download failed.")
                }
                promise.resolve(out)
            }
        }
    }

    @ReactMethod
    fun getMithiStatus(promise: Promise) {
        try {
            promise.resolve(HasiMithiTtsEngine.getStatusMap(reactCtx.applicationContext))
        } catch (e: Exception) {
            promise.reject("MITHI_STATUS_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun clearMithiCache(promise: Promise) {
        try {
            promise.resolve(HasiMithiTtsEngine.clearCache(reactCtx.applicationContext))
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    fun speakHindiPublic(text: String) {
        speakHindiInternal(text)
    }

    @ReactMethod
    fun saveWebsiteAndOpen(fileName: String, htmlContent: String, promise: Promise) {
        try {
            val safeName = fileName.replace(Regex("[^a-zA-Z0-9_-]"), "_").ifEmpty { "hasi_site" }
            val finalName = if (safeName.lowercase().endsWith(".html")) safeName else "\${safeName}.html"
            val downloadsDir = android.os.Environment.getExternalStoragePublicDirectory(
                android.os.Environment.DIRECTORY_DOWNLOADS
            )
            val hasiDir = File(downloadsDir, "Hasi")
            if (!hasiDir.exists()) hasiDir.mkdirs()

            val outFile = File(hasiDir, finalName)
            try {
                outFile.writeText(htmlContent, Charsets.UTF_8)
            } catch (_: Exception) {
                val fallbackDir = File(reactCtx.getExternalFilesDir(android.os.Environment.DIRECTORY_DOWNLOADS), "Hasi")
                fallbackDir.mkdirs()
                val fbFile = File(fallbackDir, finalName)
                fbFile.writeText(htmlContent, Charsets.UTF_8)
                openHtmlInChrome(fbFile)
                promise.resolve(fbFile.absolutePath)
                return
            }

            openHtmlInChrome(outFile)
            promise.resolve(outFile.absolutePath)
        } catch (e: Exception) {
            promise.reject("WEB_SAVE_ERR", e.message, e)
        }
    }

    private fun openHtmlInChrome(file: File) {
        try {
            val cacheCopy = File(reactCtx.cacheDir, file.name)
            file.copyTo(cacheCopy, overwrite = true)
            val uri = FileProvider.getUriForFile(
                reactCtx,
                "\${reactCtx.packageName}.hasi.fileprovider",
                cacheCopy
            )
            val chromeIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "text/html")
                setPackage("com.android.chrome")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (chromeIntent.resolveActivity(reactCtx.packageManager) != null) {
                reactCtx.startActivity(chromeIntent)
                return
            }
            val fallback = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "text/html")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactCtx.startActivity(fallback)
        } catch (_: Exception) {}
    }

    @ReactMethod
    fun startScreenShare(promise: Promise) {
        try {
            val intent = Intent(reactCtx, HasiScreenCaptureActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactCtx.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("SCREEN_SHARE_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun stopScreenShare(promise: Promise) {
        try {
            HasiScreenCaptureService.stop(reactCtx.applicationContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun isScreenSharing(promise: Promise) {
        promise.resolve(HasiScreenCaptureService.isRunning)
    }

    @ReactMethod
    fun openFaceScanner(mode: String, promise: Promise) {
        try {
            val intent = Intent(reactCtx, HasiFaceScannerActivity::class.java).apply {
                putExtra("mode", mode)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactCtx.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("FACE_SCAN_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun hasEnrolledFace(promise: Promise) {
        try {
            val prefs = reactCtx.getSharedPreferences("hasi_face_lock", Context.MODE_PRIVATE)
            val sig = prefs.getString("face_sig", "") ?: ""
            promise.resolve(sig.isNotEmpty())
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun clearEnrolledFace(promise: Promise) {
        try {
            val prefs = reactCtx.getSharedPreferences("hasi_face_lock", Context.MODE_PRIVATE)
            prefs.edit().clear().apply()
            val f = File(reactCtx.filesDir, "hasi_boss_face.jpg")
            if (f.exists()) f.delete()
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun shareMediaToSocial(fileUri: String, platform: String, isStory: Boolean, promise: Promise) {
        try {
            val rawUri = Uri.parse(fileUri)
            var shareUri: Uri = rawUri
            if (rawUri.scheme == "file" || rawUri.scheme == null) {
                val srcFile = File(rawUri.path ?: fileUri)
                if (srcFile.exists()) {
                    val dest = File(reactCtx.cacheDir, "share_" + System.currentTimeMillis() + "_" + srcFile.name)
                    srcFile.copyTo(dest, overwrite = true)
                    shareUri = FileProvider.getUriForFile(
                        reactCtx,
                        "\${reactCtx.packageName}.hasi.fileprovider",
                        dest
                    )
                }
            }
            val lower = fileUri.lowercase()
            val mime = if (lower.endsWith(".mp4") || lower.endsWith(".mov") || lower.endsWith(".mkv")) {
                "video/*"
            } else {
                "image/*"
            }
            val isInsta = platform.lowercase().contains("insta")
            val targetPkg = if (isInsta) "com.instagram.android" else "com.facebook.katana"

            if (isInsta && isStory) {
                val storyIntent = Intent("com.instagram.share.ADD_TO_STORY").apply {
                    setDataAndType(shareUri, mime)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                if (storyIntent.resolveActivity(reactCtx.packageManager) != null) {
                    reactCtx.startActivity(storyIntent)
                    promise.resolve(true)
                    return
                }
            }

            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = mime
                putExtra(Intent.EXTRA_STREAM, shareUri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                setPackage(targetPkg)
            }
            if (sendIntent.resolveActivity(reactCtx.packageManager) != null) {
                reactCtx.startActivity(sendIntent)
                promise.resolve(true)
            } else {
                val chooser = Intent.createChooser(
                    Intent(Intent.ACTION_SEND).apply {
                        type = mime
                        putExtra(Intent.EXTRA_STREAM, shareUri)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    },
                    "Share via Hasi"
                ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                reactCtx.startActivity(chooser)
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.reject("SHARE_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun isAccessibilityEnabled(promise: Promise) {
        try {
            val expected = ComponentName(reactCtx, HasiAccessibilityService::class.java).flattenToString()
            val enabled = Settings.Secure.getString(
                reactCtx.contentResolver,
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
            ) ?: ""
            val splitter = TextUtils.SimpleStringSplitter(':')
            splitter.setString(enabled)
            while (splitter.hasNext()) {
                if (splitter.next().equals(expected, ignoreCase = true)) {
                    promise.resolve(true)
                    return
                }
            }
            promise.resolve(HasiAccessibilityService.instance != null)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun openAccessibilitySettings(promise: Promise) {
        try {
            val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            reactCtx.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ACC_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun performAccessibilityAction(action: String, arg: String, promise: Promise) {
        val svc = HasiAccessibilityService.instance
        if (svc == null) {
            promise.resolve(false)
            return
        }
        try {
            val ok = svc.executeAction(action, arg)
            promise.resolve(ok)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun isNotificationListenerEnabled(promise: Promise) {
        try {
            val expected = ComponentName(reactCtx, HasiNotificationListenerService::class.java).flattenToString()
            val flat = Settings.Secure.getString(
                reactCtx.contentResolver,
                "enabled_notification_listeners"
            ) ?: ""
            promise.resolve(flat.contains(expected, ignoreCase = true))
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun openNotificationListenerSettings(promise: Promise) {
        try {
            val intent = Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            reactCtx.startActivity(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("NL_ERR", e.message, e)
        }
    }

    fun emitIncomingMessage(appLabel: String, sender: String, text: String, isWhatsApp: Boolean) {
        try {
            val map = Arguments.createMap().apply {
                putString("app", appLabel)
                putString("sender", sender)
                putString("text", text)
                putBoolean("isWhatsApp", isWhatsApp)
            }
            reactCtx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit("HasiIncomingMessage", map)
        } catch (_: Exception) {}
    }

    @ReactMethod
    fun setBrightnessPercent(percent: Int, promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.System.canWrite(reactCtx)) {
                val intent = Intent(
                    Settings.ACTION_MANAGE_WRITE_SETTINGS,
                    Uri.parse("package:\${reactCtx.packageName}")
                ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                reactCtx.startActivity(intent)
                promise.resolve(false)
                return
            }
            val value = ((percent.coerceIn(5, 100) * 255) / 100).coerceIn(10, 255)
            Settings.System.putInt(
                reactCtx.contentResolver,
                Settings.System.SCREEN_BRIGHTNESS_MODE,
                Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL
            )
            Settings.System.putInt(reactCtx.contentResolver, Settings.System.SCREEN_BRIGHTNESS, value)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("BRIGHT_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun getDeviceHealthInfo(promise: Promise) {
        try {
            val bm = reactCtx.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
            val batteryPct = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
            val isCharging = bm.isCharging

            val stat = StatFs(Environment.getDataDirectory().path)
            val availBytes = stat.availableBytes
            val totalBytes = stat.totalBytes
            val freeGb = String.format(Locale.US, "%.1f", availBytes / (1024.0 * 1024.0 * 1024.0))
            val totalGb = String.format(Locale.US, "%.1f", totalBytes / (1024.0 * 1024.0 * 1024.0))

            val am = reactCtx.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
            val mi = ActivityManager.MemoryInfo()
            am.getMemoryInfo(mi)
            val availRamMb = (mi.availMem / (1024 * 1024)).toInt()
            val totalRamMb = (mi.totalMem / (1024 * 1024)).toInt()

            val map = Arguments.createMap().apply {
                putInt("batteryPercent", batteryPct)
                putBoolean("isCharging", isCharging)
                putString("freeStorageGb", freeGb)
                putString("totalStorageGb", totalGb)
                putInt("availRamMb", availRamMb)
                putInt("totalRamMb", totalRamMb)
                putString("deviceModel", "\${Build.MANUFACTURER} \${Build.MODEL}")
                putString("androidVersion", Build.VERSION.RELEASE ?: "")
            }
            promise.resolve(map)
        } catch (e: Exception) {
            promise.reject("HEALTH_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun getRecentNotifications(promise: Promise) {
        try {
            val arr = Arguments.createArray()
            for (item in HasiNotificationListenerService.getRecentList()) {
                val m = Arguments.createMap().apply {
                    putString("app", item["app"] ?: "")
                    putString("sender", item["sender"] ?: "")
                    putString("text", item["text"] ?: "")
                }
                arr.pushMap(m)
            }
            promise.resolve(arr)
        } catch (_: Exception) {
            promise.resolve(Arguments.createArray())
        }
    }

    @ReactMethod
    fun getScreenContext(promise: Promise) {
        val svc = HasiAccessibilityService.instance
        if (svc == null) {
            promise.resolve("")
            return
        }
        try {
            promise.resolve(svc.getScreenText())
        } catch (_: Exception) {
            promise.resolve("")
        }
    }

    @ReactMethod
    fun navigateToDestination(destination: String, promise: Promise) {
        try {
            val q = destination.trim()
            if (q.isEmpty()) {
                promise.resolve(false)
                return
            }
            val navIntent = Intent(
                Intent.ACTION_VIEW,
                Uri.parse("google.navigation:q=" + Uri.encode(q))
            ).apply {
                setPackage("com.google.android.apps.maps")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (navIntent.resolveActivity(reactCtx.packageManager) != null) {
                reactCtx.startActivity(navIntent)
                promise.resolve(true)
                return
            }
            val webIntent = Intent(
                Intent.ACTION_VIEW,
                Uri.parse("https://www.google.com/maps/dir/?api=1&destination=" + Uri.encode(q))
            ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            reactCtx.startActivity(webIntent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("NAV_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun searchGalleryMedia(query: String, kind: String, promise: Promise) {
        try {
            val arr = Arguments.createArray()
            val q = query.trim().lowercase()
            val uri = if (kind.lowercase() == "video") {
                MediaStore.Video.Media.EXTERNAL_CONTENT_URI
            } else {
                MediaStore.Images.Media.EXTERNAL_CONTENT_URI
            }
            val proj = arrayOf(
                MediaStore.MediaColumns.DISPLAY_NAME,
                MediaStore.MediaColumns.DATA,
                MediaStore.MediaColumns.DATE_ADDED
            )
            reactCtx.contentResolver.query(
                uri,
                proj,
                null,
                null,
                "\${MediaStore.MediaColumns.DATE_ADDED} DESC"
            )?.use { cursor ->
                var count = 0
                while (cursor.moveToNext() && count < 10) {
                    val name = cursor.getString(0) ?: ""
                    val path = cursor.getString(1) ?: ""
                    val matchesKind = kind.lowercase() != "screenshot" ||
                        path.lowercase().contains("screenshot") ||
                        name.lowercase().contains("screenshot")
                    val matchesQuery = q.isEmpty() || name.lowercase().contains(q) || path.lowercase().contains(q)
                    if (matchesKind && matchesQuery) {
                        val m = Arguments.createMap().apply {
                            putString("name", name)
                            putString("path", path)
                        }
                        arr.pushMap(m)
                        count++
                    }
                }
            }
            promise.resolve(arr)
        } catch (_: Exception) {
            promise.resolve(Arguments.createArray())
        }
    }

    @ReactMethod
    fun searchDeviceDocuments(query: String, promise: Promise) {
        try {
            val arr = Arguments.createArray()
            val q = query.trim().lowercase()
            val dirs = listOfNotNull(
                Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
                Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS)
            )
            val exts = setOf("pdf", "txt", "doc", "docx", "csv", "md")
            var count = 0
            for (dir in dirs) {
                if (!dir.exists() || !dir.isDirectory) continue
                val files = dir.listFiles() ?: continue
                for (f in files) {
                    if (count >= 12) break
                    if (!f.isFile) continue
                    val ext = f.extension.lowercase()
                    if (ext !in exts) continue
                    if (q.isNotEmpty() && !f.name.lowercase().contains(q)) continue
                    val m = Arguments.createMap().apply {
                        putString("name", f.name)
                        putString("path", f.absolutePath)
                        putInt("sizeKb", (f.length() / 1024).toInt())
                    }
                    arr.pushMap(m)
                    count++
                }
            }
            promise.resolve(arr)
        } catch (_: Exception) {
            promise.resolve(Arguments.createArray())
        }
    }

    private fun registerCallReceiver() {
        try {
            val filter = IntentFilter(TelephonyManager.ACTION_PHONE_STATE_CHANGED)
            callReceiver = object : BroadcastReceiver() {
                override fun onReceive(context: Context?, intent: Intent?) {
                    if (intent?.action != TelephonyManager.ACTION_PHONE_STATE_CHANGED) return
                    val state = intent.getStringExtra(TelephonyManager.EXTRA_STATE) ?: return
                    if (state != TelephonyManager.EXTRA_STATE_RINGING) return
                    val incomingNum = intent.getStringExtra(TelephonyManager.EXTRA_INCOMING_NUMBER) ?: ""
                    val callerName = if (incomingNum.isNotBlank()) {
                        resolveContactForCall(incomingNum)
                    } else {
                        "Unknown number"
                    }
                    val callMsg = if (callerName == "Unknown number" || callerName == incomingNum) {
                        "Boss, unknown number से कॉल आ रहा है!"
                    } else {
                        "Boss, \${callerName} का कॉल आ रहा है!"
                    }
                    speakHindiInternal(callMsg)
                }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                reactCtx.registerReceiver(callReceiver, filter, Context.RECEIVER_EXPORTED)
            } else {
                reactCtx.registerReceiver(callReceiver, filter)
            }
        } catch (_: Exception) {}
    }

    private fun resolveContactForCall(phone: String): String {
        return try {
            val uri = Uri.withAppendedPath(
                ContactsContract.PhoneLookup.CONTENT_FILTER_URI,
                Uri.encode(phone)
            )
            reactCtx.contentResolver.query(
                uri,
                arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME),
                null,
                null,
                null
            )?.use { c ->
                if (c.moveToFirst()) c.getString(0)?.takeIf { it.isNotBlank() } ?: phone else phone
            } ?: phone
        } catch (_: Exception) {
            phone
        }
    }

    @ReactMethod
    fun createRealPdf(title: String, body: String, fileName: String, promise: Promise) {
        try {
            val outDir = File(reactCtx.filesDir, "hasi_creations").apply { mkdirs() }
            val safeName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_").let {
                if (it.lowercase().endsWith(".pdf")) it else "\$it.pdf"
            }
            val outFile = File(outDir, safeName)
            val doc = PdfDocument()
            val pageWidth = 595
            val pageHeight = 842
            val titlePaint = Paint().apply {
                color = Color.parseColor("#6A1B9A")
                textSize = 18f
                isFakeBoldText = true
            }
            val bodyPaint = Paint().apply {
                color = Color.parseColor("#222222")
                textSize = 12f
            }

            val words = body.replace("\\r", "").split("\\n")
            val wrappedLines = mutableListOf<String>()
            for (para in words) {
                var line = ""
                for (w in para.split(" ")) {
                    val candidate = if (line.isEmpty()) w else "\$line \$w"
                    if (bodyPaint.measureText(candidate) > pageWidth - 80) {
                        if (line.isNotEmpty()) wrappedLines.add(line)
                        line = w
                    } else {
                        line = candidate
                    }
                }
                wrappedLines.add(line)
            }

            var pageNum = 1
            var idx = 0
            while (idx < wrappedLines.size || pageNum == 1) {
                val pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNum).create()
                val page = doc.startPage(pageInfo)
                val canvas = page.canvas
                var y = 55f
                if (pageNum == 1 && title.isNotBlank()) {
                    canvas.drawText(title.take(60), 40f, y, titlePaint)
                    y += 32f
                }
                while (idx < wrappedLines.size && y < pageHeight - 50f) {
                    canvas.drawText(wrappedLines[idx], 40f, y, bodyPaint)
                    y += 18f
                    idx++
                }
                doc.finishPage(page)
                pageNum++
                if (idx >= wrappedLines.size) break
            }

            outFile.outputStream().use { doc.writeTo(it) }
            doc.close()

            val res = Arguments.createMap().apply {
                putString("path", "file://" + outFile.absolutePath)
                putInt("sizeBytes", outFile.length().toInt())
            }
            promise.resolve(res)
        } catch (e: Exception) {
            promise.reject("PDF_ERR", e.message, e)
        }
    }

    @ReactMethod
    fun saveImageBase64ToGallery(base64Data: String, fileName: String, promise: Promise) {
        try {
            val cleanB64 = base64Data.substringAfter("base64,", base64Data)
            val bytes = Base64.decode(cleanB64, Base64.DEFAULT)
            val safeName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
            val values = ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, safeName)
                put(MediaStore.Images.Media.MIME_TYPE, "image/png")
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Hasi")
                }
            }
            val uri = reactCtx.contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
            if (uri == null) {
                promise.resolve(false)
                return
            }
            reactCtx.contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun installApkFile(filePath: String, promise: Promise) {
        try {
            val cleanPath = filePath.removePrefix("file://")
            val apkFile = File(cleanPath)
            if (!apkFile.exists() || apkFile.length() < 10240) {
                promise.resolve("INVALID_FILE")
                return
            }
            val header = ByteArray(2)
            apkFile.inputStream().use { it.read(header) }
            if (header[0].toInt() != 0x50 || header[1].toInt() != 0x4B) {
                promise.resolve("INVALID_APK")
                return
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !reactCtx.packageManager.canRequestPackageInstalls()) {
                val permIntent = Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:\${reactCtx.packageName}")
                ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                reactCtx.startActivity(permIntent)
                promise.resolve("NEED_INSTALL_PERMISSION")
                return
            }

            val apkUri = FileProvider.getUriForFile(
                reactCtx,
                "\${reactCtx.packageName}.hasi.fileprovider",
                apkFile
            )
            val installIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(apkUri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactCtx.startActivity(installIntent)
            promise.resolve("STARTED")
        } catch (e: Exception) {
            promise.reject("INSTALL_ERR", e.message, e)
        }
    }

    private fun acquireWakeLockInternal() {
        try {
            if (wakeLock?.isHeld == true) return
            val pm = reactCtx.getSystemService(PowerManager::class.java)
            wakeLock = pm?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "hasi:voice")?.apply {
                setReferenceCounted(false)
                acquire(12 * 60 * 60 * 1000L)
            }
        } catch (_: Exception) {}
    }

    private fun releaseWakeLockInternal() {
        try {
            if (wakeLock?.isHeld == true) wakeLock?.release()
        } catch (_: Exception) {}
        wakeLock = null
    }

    override fun invalidate() {
        if (activeInstance === this) activeInstance = null
        stopPcmMicInternal()
        wakeWord.stop()
        releaseWakeLockInternal()
        try {
            batteryReceiver?.let { reactCtx.unregisterReceiver(it) }
        } catch (_: Exception) {}
        try {
            callReceiver?.let { reactCtx.unregisterReceiver(it) }
        } catch (_: Exception) {}
        try {
            tts?.shutdown()
        } catch (_: Exception) {}
        super.invalidate()
    }
}
`;
}

function buildAccessibilityServiceKt(pkg) {
  return `package ${pkg}

import android.accessibilityservice.AccessibilityService
import android.os.Build
import android.os.Bundle
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

class HasiAccessibilityService : AccessibilityService() {

    companion object {
        @Volatile var instance: HasiAccessibilityService? = null
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // Passive monitoring for on-demand screen actions
    }

    override fun onInterrupt() {}

    override fun onDestroy() {
        if (instance === this) instance = null
        super.onDestroy()
    }

    fun executeAction(action: String, arg: String): Boolean {
        return when (action.lowercase()) {
            "back" -> performGlobalAction(GLOBAL_ACTION_BACK)
            "home" -> performGlobalAction(GLOBAL_ACTION_HOME)
            "recents" -> performGlobalAction(GLOBAL_ACTION_RECENTS)
            "notifications" -> performGlobalAction(GLOBAL_ACTION_NOTIFICATIONS)
            "lock" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                performGlobalAction(GLOBAL_ACTION_LOCK_SCREEN)
            } else false
            "screenshot" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                performGlobalAction(GLOBAL_ACTION_TAKE_SCREENSHOT)
            } else false
            "scroll_down" -> scrollScreen(true)
            "scroll_up" -> scrollScreen(false)
            "click_text" -> clickNodeByText(arg)
            "type_text" -> typeTextFocused(arg)
            else -> false
        }
    }

    private fun scrollScreen(forward: Boolean): Boolean {
        val root = rootInActiveWindow ?: return false
        val act = if (forward) AccessibilityNodeInfo.ACTION_SCROLL_FORWARD else AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD
        fun tryScroll(node: AccessibilityNodeInfo?): Boolean {
            if (node == null) return false
            if (node.isScrollable && node.performAction(act)) return true
            for (i in 0 until node.childCount) {
                if (tryScroll(node.getChild(i))) return true
            }
            return false
        }
        return tryScroll(root)
    }

    private fun tapScreenPoint(x: Float, y: Float): Boolean {
        if (android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.N) return false
        return try {
            val path = android.graphics.Path().apply { moveTo(x, y) }
            val stroke = android.accessibilityservice.GestureDescription.StrokeDescription(path, 0, 80)
            val gesture = android.accessibilityservice.GestureDescription.Builder().addStroke(stroke).build()
            dispatchGesture(gesture, null, null)
        } catch (_: Exception) {
            false
        }
    }

    private fun clickNodeByText(target: String): Boolean {
        val needle = target.trim().lowercase()
        if (needle.isEmpty()) return false
        val roots = mutableListOf<AccessibilityNodeInfo>()
        try {
            rootInActiveWindow?.let { roots.add(it) }
            windows?.forEach { w -> w.root?.let { if (!roots.contains(it)) roots.add(it) } }
        } catch (_: Exception) {}

        // 1) Fast system text search + clickable ancestor walk
        for (root in roots) {
            val matches = try { root.findAccessibilityNodeInfosByText(target) } catch (_: Exception) { emptyList() }
            for (node in matches) {
                var cur: AccessibilityNodeInfo? = node
                while (cur != null) {
                    if (cur.isClickable && cur.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return true
                    cur = cur.parent
                }
                val rect = android.graphics.Rect()
                node.getBoundsInScreen(rect)
                if (!rect.isEmpty && tapScreenPoint(rect.exactCenterX(), rect.exactCenterY())) return true
            }
        }

        // 2) Recursive case-insensitive search across text + contentDescription (handles WebViews, Flipkart, Meesho, Amazon)
        fun findMatch(node: AccessibilityNodeInfo?): AccessibilityNodeInfo? {
            if (node == null) return null
            val t = node.text?.toString()?.trim()?.lowercase() ?: ""
            val d = node.contentDescription?.toString()?.trim()?.lowercase() ?: ""
            if ((t.isNotEmpty() && t.contains(needle)) || (d.isNotEmpty() && d.contains(needle))) {
                return node
            }
            for (i in 0 until node.childCount) {
                val found = findMatch(node.getChild(i))
                if (found != null) return found
            }
            return null
        }

        for (root in roots) {
            val matched = findMatch(root) ?: continue
            var cur: AccessibilityNodeInfo? = matched
            while (cur != null) {
                if (cur.isClickable && cur.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return true
                cur = cur.parent
            }
            val rect = android.graphics.Rect()
            matched.getBoundsInScreen(rect)
            if (!rect.isEmpty && tapScreenPoint(rect.exactCenterX(), rect.exactCenterY())) return true
        }
        return false
    }

    private fun typeTextFocused(text: String): Boolean {
        val root = rootInActiveWindow ?: return false
        var target: AccessibilityNodeInfo? = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
        if (target == null) {
            fun findEditable(node: AccessibilityNodeInfo?): AccessibilityNodeInfo? {
                if (node == null) return null
                if (node.isEditable || (node.className?.toString()?.contains("EditText") == true)) return node
                for (i in 0 until node.childCount) {
                    val found = findEditable(node.getChild(i))
                    if (found != null) return found
                }
                return null
            }
            target = findEditable(root)
            target?.performAction(AccessibilityNodeInfo.ACTION_CLICK)
            target?.performAction(AccessibilityNodeInfo.ACTION_FOCUS)
        }
        if (target == null) return false
        val args = Bundle().apply {
            putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text)
        }
        return target.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
    }

    fun autoTapFirstYouTubeResult(): Boolean {
        val root = rootInActiveWindow ?: return false
        val pkgName = root.packageName?.toString() ?: ""
        if (!pkgName.contains("youtube")) return false
        fun findFirstVideo(node: AccessibilityNodeInfo?): Boolean {
            if (node == null) return false
            val desc = node.contentDescription?.toString() ?: ""
            if (node.isClickable && desc.length > 15 && !desc.lowercase().contains("search") && !desc.lowercase().contains("filter")) {
                return node.performAction(AccessibilityNodeInfo.ACTION_CLICK)
            }
            for (i in 0 until node.childCount) {
                if (findFirstVideo(node.getChild(i))) return true
            }
            return false
        }
        return findFirstVideo(root)
    }

    fun getScreenText(): String {
        val root = rootInActiveWindow ?: return ""
        val sb = StringBuilder()
        val pkgName = root.packageName?.toString() ?: ""
        if (pkgName.isNotEmpty()) sb.append("App: ").append(pkgName).append("\\n")
        fun collect(node: AccessibilityNodeInfo?) {
            if (node == null || sb.length > 4500) return
            val t = node.text?.toString()?.trim()
            val d = node.contentDescription?.toString()?.trim()
            val label = if (!t.isNullOrEmpty()) t else if (!d.isNullOrEmpty()) d else ""
            if (label.isNotEmpty()) {
                when {
                    node.isEditable -> sb.append("[INPUT: ").append(label).append("] | ")
                    node.isClickable -> sb.append("[BTN: ").append(label).append("] | ")
                    else -> sb.append(label).append(" | ")
                }
            } else if (node.isEditable) {
                sb.append("[INPUT: empty] | ")
            }
            for (i in 0 until node.childCount) {
                collect(node.getChild(i))
            }
        }
        collect(root)
        return sb.toString().trim()
    }
}
`;
}

function buildNotificationListenerKt(pkg) {
  return `package ${pkg}

import android.app.Notification
import android.content.Context
import android.net.Uri
import android.provider.ContactsContract
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import java.util.concurrent.CopyOnWriteArrayList

class HasiNotificationListenerService : NotificationListenerService() {

    companion object {
        private val recent = CopyOnWriteArrayList<Map<String, String>>()
        fun getRecentList(): List<Map<String, String>> = recent.toList()
    }

    private var lastAnnouncedKey = ""
    private var lastAnnouncedAt = 0L

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val pkg = sbn.packageName ?: return
        if (pkg == applicationContext.packageName) return
        val isWhatsApp = pkg == "com.whatsapp" || pkg == "com.whatsapp.w4b"
        val isSms = pkg == "com.google.android.apps.messaging" ||
            pkg == "com.android.mms" ||
            pkg == "com.samsung.android.messaging" ||
            pkg == "com.oneplus.mms"

        val notif = sbn.notification ?: return
        if ((notif.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return
        if ((notif.flags and Notification.FLAG_ONGOING_EVENT) != 0) return

        val extras = notif.extras ?: return
        val rawTitle = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim() ?: ""
        val body = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim() ?: ""
        if (rawTitle.isEmpty() || body.isEmpty()) return

        val senderName = if (isWhatsApp || isSms) resolveContactName(applicationContext, rawTitle) else rawTitle
        val appLabel = if (isWhatsApp) "WhatsApp" else if (isSms) "SMS" else pkg.substringAfterLast('.')

        recent.add(0, mapOf("app" to appLabel, "sender" to senderName, "text" to body))
        while (recent.size > 15) {
            recent.removeAt(recent.size - 1)
        }

        val now = System.currentTimeMillis()
        val dedupKey = "\$pkg:\$rawTitle:\$body"
        if (dedupKey == lastAnnouncedKey && now - lastAnnouncedAt < 4000) return
        lastAnnouncedKey = dedupKey
        lastAnnouncedAt = now

        val shortBody = body.take(80)
        val announceMsg = if (isWhatsApp) {
            "Boss, WhatsApp par \${senderName} का मैसेज आया है: \${shortBody}"
        } else if (isSms) {
            "Boss, \${senderName} से SMS आया है: \${shortBody}"
        } else {
            "Boss, \${appLabel} से नोटिफिकेशन आया है: \${senderName}"
        }
        try {
            HasiNativeModule.activeInstance?.speakHindiPublic(announceMsg)
        } catch (_: Exception) {}
        HasiNativeModule.activeInstance?.emitIncomingMessage(appLabel, senderName, body, isWhatsApp)
    }

    private fun resolveContactName(ctx: Context, rawSender: String): String {
        val digits = rawSender.replace(Regex("[^+0-9]"), "")
        if (digits.length < 6) return rawSender
        return try {
            val uri = Uri.withAppendedPath(
                ContactsContract.PhoneLookup.CONTENT_FILTER_URI,
                Uri.encode(digits)
            )
            ctx.contentResolver.query(
                uri,
                arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME),
                null,
                null,
                null
            )?.use { cursor ->
                if (cursor.moveToFirst()) {
                    cursor.getString(0)?.takeIf { it.isNotBlank() } ?: rawSender
                } else rawSender
            } ?: rawSender
        } catch (_: Exception) {
            rawSender
        }
    }
}
`;
}

const ACCESSIBILITY_CONFIG_XML = `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeWindowStateChanged|typeWindowContentChanged"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:accessibilityFlags="flagDefault|flagReportViewIds|flagRetrieveInteractiveWindows"
    android:canPerformGestures="true"
    android:canRetrieveWindowContent="true"
    android:notificationTimeout="100" />
`;

const FILE_PATHS_XML = `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <cache-path name="cache" path="." />
    <files-path name="files" path="." />
    <external-path name="external" path="." />
</paths>
`;

function buildNativePackageKt(pkg) {
  return `package ${pkg}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class HasiNativePackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
        return listOf(HasiNativeModule(reactContext))
    }

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
        return emptyList()
    }
}
`;
}

const withHasiAndroid = (config) => {
  const pkg = config.android?.package || 'com.minarulmalitha.hasi';

  config = withAndroidManifest(config, (mod) => {
    mod.modResults = ensureManifestPermissions(mod.modResults);
    mod.modResults = ensureManifestServices(mod.modResults, pkg);
    return mod;
  });

  config = withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language === 'groovy' || mod.modResults.language === 'kt') {
      mod.modResults.contents = addPorcupineDependency(mod.modResults.contents);
    }
    return mod;
  });

  config = withMainApplication(config, (mod) => {
    mod.modResults.contents = registerPackageInMainApplication(
      mod.modResults.contents,
      pkg
    );
    return mod;
  });

  config = withDangerousMod(config, [
    'android',
    async (mod) => {
      const projectRoot = mod.modRequest.projectRoot;
      const androidRoot = mod.modRequest.platformProjectRoot;
      const pkgPath = pkg.replace(/\./g, path.sep);
      const srcDir = path.join(androidRoot, 'app', 'src', 'main', 'java', pkgPath);
      fs.mkdirSync(srcDir, { recursive: true });

      fs.writeFileSync(path.join(srcDir, 'HasiSecureStore.kt'), buildSecureStoreKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiWakeWord.kt'), buildWakeWordKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiNativeModule.kt'), buildNativeModuleKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiNativePackage.kt'), buildNativePackageKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiAccessibilityService.kt'), buildAccessibilityServiceKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiNotificationListenerService.kt'), buildNotificationListenerKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiYouTubePlayerActivity.kt'), buildYouTubePlayerActivityKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiVoiceForegroundService.kt'), buildVoiceForegroundServiceKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiScreenCaptureActivity.kt'), buildScreenCaptureActivityKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiScreenCaptureService.kt'), buildScreenCaptureServiceKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiFaceScannerActivity.kt'), buildFaceScannerActivityKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiWakeWordForegroundService.kt'), buildWakeWordForegroundServiceKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiBootReceiver.kt'), buildBootReceiverKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiVoiceInteractionService.kt'), buildVoiceInteractionServiceKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiVoiceInteractionSessionService.kt'), buildVoiceInteractionSessionServiceKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiRecognitionService.kt'), buildRecognitionServiceKt(pkg));

      const xmlDir = path.join(androidRoot, 'app', 'src', 'main', 'res', 'xml');
      fs.mkdirSync(xmlDir, { recursive: true });
      fs.writeFileSync(path.join(xmlDir, 'hasi_accessibility_config.xml'), ACCESSIBILITY_CONFIG_XML);
      fs.writeFileSync(path.join(xmlDir, 'hasi_file_paths.xml'), FILE_PATHS_XML);
      fs.writeFileSync(path.join(xmlDir, 'hasi_voice_interaction.xml'), buildVoiceInteractionXml(pkg));

      const ppnSrc = path.join(projectRoot, 'assets', 'hey_hasi.ppn');
      const androidAssetsDir = path.join(androidRoot, 'app', 'src', 'main', 'assets');
      fs.mkdirSync(androidAssetsDir, { recursive: true });
      if (fs.existsSync(ppnSrc)) {
        fs.copyFileSync(ppnSrc, path.join(androidAssetsDir, 'hey_hasi.ppn'));
      }

      // Copy PocketSphinx AAR to android/app/libs/
      const psAarSrc = path.join(projectRoot, 'android-libs', 'pocketsphinx-android-5prealpha-release.aar');
      const androidLibsDir = path.join(androidRoot, 'app', 'libs');
      fs.mkdirSync(androidLibsDir, { recursive: true });
      if (fs.existsSync(psAarSrc)) {
        fs.copyFileSync(psAarSrc, path.join(androidLibsDir, 'pocketsphinx-android-5prealpha-release.aar'));
      }

      // Copy PocketSphinx en-us-ptm acoustic model + strict hasi.dict / hasi.kws to assets
      const psModelSrc = path.join(projectRoot, 'assets', 'pocketsphinx', 'sync');
      const psModelDst = path.join(androidAssetsDir, 'pocketsphinx', 'sync');
      if (fs.existsSync(psModelSrc)) {
        fs.cpSync(psModelSrc, psModelDst, { recursive: true, force: true });
      }

      // Copy bundled fonts (JetBrains Mono, Lilita One, Nunito, Rajdhani)
      const fontsSrc = path.join(projectRoot, 'assets', 'fonts');
      if (fs.existsSync(fontsSrc)) {
        fs.cpSync(fontsSrc, path.join(androidAssetsDir, 'fonts'), { recursive: true, force: true });
      }

      // Copy curated Microsoft Fluent Emoji SVGs
      const feSrc = path.join(projectRoot, 'assets', 'fluent-emoji');
      if (fs.existsSync(feSrc)) {
        fs.cpSync(feSrc, path.join(androidAssetsDir, 'fluent-emoji'), { recursive: true, force: true });
      }

      // Copy DTLN-aec 128 TFLite models & YAMNet class map
      const modelsSrc = path.join(projectRoot, 'assets', 'models');
      if (fs.existsSync(modelsSrc)) {
        fs.cpSync(modelsSrc, path.join(androidAssetsDir, 'models'), { recursive: true, force: true });
      }

      fs.writeFileSync(path.join(srcDir, 'HasiMlBackend.kt'), buildMlBackendKt(pkg));
      fs.writeFileSync(path.join(srcDir, 'HasiMithiTtsEngine.kt'), buildMithiTtsEngineKt(pkg));
      return mod;
    },
  ]);

  return config;
};

function buildYouTubePlayerActivityKt(pkg) {
  return `package ${pkg}

import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import com.pierfrancescosoffritti.androidyoutubeplayer.core.player.PlayerConstants
import com.pierfrancescosoffritti.androidyoutubeplayer.core.player.YouTubePlayer
import com.pierfrancescosoffritti.androidyoutubeplayer.core.player.listeners.AbstractYouTubePlayerListener
import com.pierfrancescosoffritti.androidyoutubeplayer.core.player.views.YouTubePlayerView

class HasiYouTubePlayerActivity : AppCompatActivity() {

    private var youTubePlayerView: YouTubePlayerView? = null
    private var fallbackLaunched = false

    private fun openExternalYouTube(videoId: String, query: String) {
        if (fallbackLaunched) return
        fallbackLaunched = true
        try {
            val ytIntent = Intent(Intent.ACTION_VIEW, Uri.parse("vnd.youtube:$videoId")).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (ytIntent.resolveActivity(packageManager) != null) {
                startActivity(ytIntent)
                finish()
                return
            }
        } catch (_: Exception) {}
        try {
            val url = if (videoId.isNotEmpty()) {
                "https://www.youtube.com/watch?v=$videoId"
            } else {
                "https://www.youtube.com/results?search_query=" + Uri.encode(query)
            }
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            })
        } catch (_: Exception) {}
        finish()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val videoId = intent.getStringExtra("videoId") ?: ""
        val query = intent.getStringExtra("query") ?: "YouTube"

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        val playerView = YouTubePlayerView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.CENTER
            )
        }
        youTubePlayerView = playerView
        lifecycle.addObserver(playerView)
        root.addView(playerView)

        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.parseColor("#B3000000"))
            setPadding(36, 48, 36, 28)
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.TOP
            )
        }

        val titleView = TextView(this).apply {
            text = query
            setTextColor(Color.WHITE)
            textSize = 15f
            maxLines = 1
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }

        val openAppBtn = TextView(this).apply {
            text = "YouTube"
            setTextColor(Color.parseColor("#FFFFFF"))
            textSize = 13f
            setPadding(16, 8, 16, 8)
            setOnClickListener { openExternalYouTube(videoId, query) }
        }

        val closeBtn = TextView(this).apply {
            text = "Close"
            setTextColor(Color.parseColor("#FF66B2"))
            textSize = 15f
            setPadding(18, 8, 8, 8)
            setOnClickListener { finish() }
        }

        topBar.addView(titleView)
        topBar.addView(openAppBtn)
        topBar.addView(closeBtn)
        root.addView(topBar)
        topBarView = topBar

        setContentView(root)

        if (videoId.isNotEmpty()) {
            playerView.addYouTubePlayerListener(object : AbstractYouTubePlayerListener() {
                override fun onReady(youTubePlayer: YouTubePlayer) {
                    youTubePlayer.loadVideo(videoId, 0f)
                }

                override fun onError(youTubePlayer: YouTubePlayer, error: PlayerConstants.PlayerError) {
                    // Many copyrighted songs block WebView embed (error 101/150); open directly in YouTube app!
                    openExternalYouTube(videoId, query)
                }
            })
        } else {
            openExternalYouTube("", query)
        }
    }

    private var topBarView: LinearLayout? = null

    override fun onUserLeaveHint() {
        super.onUserLeaveHint()
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            try {
                val params = android.app.PictureInPictureParams.Builder()
                    .setAspectRatio(android.util.Rational(16, 9))
                    .build()
                enterPictureInPictureMode(params)
            } catch (_: Exception) {}
        }
    }

    override fun onPictureInPictureModeChanged(
        isInPictureInPictureMode: Boolean,
        newConfig: android.content.res.Configuration
    ) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
        topBarView?.visibility = if (isInPictureInPictureMode) android.view.View.GONE else android.view.View.VISIBLE
    }

    override fun onDestroy() {
        youTubePlayerView?.release()
        super.onDestroy()
    }
}
`;
}

function buildVoiceForegroundServiceKt(pkg) {
  return `package ${pkg}

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat

class HasiVoiceForegroundService : Service() {

    private var wakeLock: PowerManager.WakeLock? = null

    companion object {
        private const val CHANNEL_ID = "hasi_voice_bg_channel"
        private const val NOTIF_ID = 9001
        @Volatile var isRunning = false

        fun start(ctx: Context) {
            val intent = Intent(ctx, HasiVoiceForegroundService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ctx.startForegroundService(intent)
            } else {
                ctx.startService(intent)
            }
        }

        fun stop(ctx: Context) {
            try {
                ctx.stopService(Intent(ctx, HasiVoiceForegroundService::class.java))
            } catch (_: Exception) {}
        }
    }

    override fun onCreate() {
        super.onCreate()
        isRunning = true
        createNotificationChannel()
        val notification = buildNotification()
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                startForeground(
                    NOTIF_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE or ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
                )
            } else {
                startForeground(NOTIF_ID, notification)
            }
        } catch (_: Exception) {
            try { startForeground(NOTIF_ID, notification) } catch (_: Exception) {}
        }

        try {
            val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager
            wakeLock = pm?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "hasi:bgvoice")?.apply {
                setReferenceCounted(false)
                acquire(60 * 60 * 1000L)
            }
        } catch (_: Exception) {}
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        isRunning = false
        try {
            wakeLock?.let { if (it.isHeld) it.release() }
        } catch (_: Exception) {}
        wakeLock = null
        super.onDestroy()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                CHANNEL_ID,
                "Hasi Background Voice",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Keeps Hasi AI listening and replying in background"
                setShowBadge(false)
            }
            val nm = getSystemService(NotificationManager::class.java)
            nm?.createNotificationChannel(ch)
        }
    }

    private fun buildNotification(): Notification {
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
        val pi = PendingIntent.getActivity(
            this,
            0,
            launchIntent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Hasi AI Active")
            .setContentText("Listening & replying in background...")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .setContentIntent(pi)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }
}
`;
}

function buildScreenCaptureActivityKt(pkg) {
  return `package ${pkg}

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Bundle
import com.facebook.react.bridge.Arguments

class HasiScreenCaptureActivity : Activity() {

    companion object {
        private const val REQ_CODE = 9412
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        try {
            val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            startActivityForResult(mpm.createScreenCaptureIntent(), REQ_CODE)
        } catch (e: Exception) {
            val map = Arguments.createMap().apply {
                putString("status", "error")
                putString("message", e.message ?: "Unable to request screen share permission")
            }
            HasiNativeModule.emitStaticEvent("HasiScreenShareStatus", map)
            finish()
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_CODE) {
            if (resultCode == RESULT_OK && data != null) {
                val svcIntent = Intent(this, HasiScreenCaptureService::class.java).apply {
                    putExtra("resultCode", resultCode)
                    putExtra("data", data)
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    startForegroundService(svcIntent)
                } else {
                    startService(svcIntent)
                }
                val map = Arguments.createMap().apply {
                    putString("status", "started")
                }
                HasiNativeModule.emitStaticEvent("HasiScreenShareStatus", map)
            } else {
                val map = Arguments.createMap().apply {
                    putString("status", "denied")
                }
                HasiNativeModule.emitStaticEvent("HasiScreenShareStatus", map)
            }
        }
        finish()
    }
}
`;
}

function buildScreenCaptureServiceKt(pkg) {
  return `package ${pkg}

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.util.Base64
import android.util.DisplayMetrics
import android.view.WindowManager
import androidx.core.app.NotificationCompat
import com.facebook.react.bridge.Arguments
import java.io.ByteArrayOutputStream

class HasiScreenCaptureService : Service() {

    companion object {
        private const val CHANNEL_ID = "hasi_screen_share_channel"
        private const val NOTIF_ID = 9002
        @Volatile var isRunning = false

        fun stop(ctx: Context) {
            try {
                ctx.stopService(Intent(ctx, HasiScreenCaptureService::class.java))
            } catch (_: Exception) {}
        }
    }

    private var mediaProjection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null
    private var bgThread: HandlerThread? = null
    private var bgHandler: Handler? = null
    private var lastFrameAt = 0L

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        isRunning = true
        createNotificationChannel()
        val notif = buildNotification()
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
            } else {
                startForeground(NOTIF_ID, notif)
            }
        } catch (_: Exception) {
            try { startForeground(NOTIF_ID, notif) } catch (_: Exception) {}
        }
        bgThread = HandlerThread("hasi-screen-share").apply { start() }
        bgHandler = Handler(bgThread!!.looper)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent == null) {
            stopSelf()
            return START_NOT_STICKY
        }
        val resultCode = intent.getIntExtra("resultCode", Activity.RESULT_CANCELED)
        val data: Intent? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableExtra("data", Intent::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent.getParcelableExtra("data")
        }

        if (resultCode == Activity.RESULT_OK && data != null) {
            startProjection(resultCode, data)
        } else {
            stopSelf()
        }
        return START_NOT_STICKY
    }

    private fun startProjection(resultCode: Int, data: Intent) {
        try {
            val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            mediaProjection = mpm.getMediaProjection(resultCode, data)
            mediaProjection?.registerCallback(object : MediaProjection.Callback() {
                override fun onStop() {
                    stopSelf()
                }
            }, bgHandler)

            val wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
            val metrics = DisplayMetrics()
            @Suppress("DEPRECATION")
            wm.defaultDisplay.getRealMetrics(metrics)
            val width = 540
            val ratio = if (metrics.widthPixels > 0) metrics.heightPixels.toFloat() / metrics.widthPixels.toFloat() else 2.0f
            val height = (width * ratio).toInt().coerceIn(720, 1280)
            val dpi = metrics.densityDpi

            imageReader = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 2)
            imageReader?.setOnImageAvailableListener({ reader ->
                val image = try { reader.acquireLatestImage() } catch (_: Exception) { null } ?: return@setOnImageAvailableListener
                val now = System.currentTimeMillis()
                if (now - lastFrameAt < 2500L) {
                    image.close()
                    return@setOnImageAvailableListener
                }
                lastFrameAt = now
                try {
                    val planes = image.planes
                    val buffer = planes[0].buffer
                    val pixelStride = planes[0].pixelStride
                    val rowStride = planes[0].rowStride
                    val rowPadding = rowStride - pixelStride * width
                    val bmp = Bitmap.createBitmap(
                        width + rowPadding / pixelStride,
                        height,
                        Bitmap.Config.ARGB_8888
                    )
                    bmp.copyPixelsFromBuffer(buffer)
                    val cropped = Bitmap.createBitmap(bmp, 0, 0, width, height)
                    bmp.recycle()

                    val out = ByteArrayOutputStream()
                    cropped.compress(Bitmap.CompressFormat.JPEG, 55, out)
                    cropped.recycle()
                    val b64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)

                    val map = Arguments.createMap().apply {
                        putString("base64", b64)
                        putString("mimeType", "image/jpeg")
                    }
                    HasiNativeModule.emitStaticEvent("HasiScreenFrame", map)
                } catch (_: Exception) {
                } finally {
                    image.close()
                }
            }, bgHandler)

            virtualDisplay = mediaProjection?.createVirtualDisplay(
                "HasiScreenShare",
                width,
                height,
                dpi,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                imageReader?.surface,
                null,
                bgHandler
            )
        } catch (_: Exception) {
            stopSelf()
        }
    }

    override fun onDestroy() {
        isRunning = false
        try { virtualDisplay?.release() } catch (_: Exception) {}
        try { imageReader?.close() } catch (_: Exception) {}
        try { mediaProjection?.stop() } catch (_: Exception) {}
        try { bgThread?.quitSafely() } catch (_: Exception) {}
        val map = Arguments.createMap().apply {
            putString("status", "stopped")
        }
        HasiNativeModule.emitStaticEvent("HasiScreenShareStatus", map)
        super.onDestroy()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                CHANNEL_ID,
                "Hasi Screen Share",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Active while sharing your screen with Hasi AI"
            }
            getSystemService(NotificationManager::class.java)?.createNotificationChannel(ch)
        }
    }

    private fun buildNotification(): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Hasi Screen Share Active")
            .setContentText("Hasi can see your screen right now")
            .setSmallIcon(android.R.drawable.ic_menu_view)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }
}
`;
}

function buildFaceScannerActivityKt(pkg) {
  return `package ${pkg}

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.SurfaceTexture
import android.graphics.drawable.GradientDrawable
import android.hardware.Camera
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.TextureView
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import java.io.File
import java.io.FileOutputStream
import kotlin.math.abs

@Suppress("DEPRECATION")
class HasiFaceScannerActivity : AppCompatActivity(), TextureView.SurfaceTextureListener {

    private var camera: Camera? = null
    private lateinit var textureView: TextureView
    private lateinit var statusTitle: TextView
    private lateinit var statusSub: TextView
    private lateinit var bossBanner: TextView
    private lateinit var actionBtn: TextView
    private var mode = "verify"
    private val mainHandler = Handler(Looper.getMainLooper())
    private var busyCapturing = false
    private var finishedOk = false
    private var verifyAttempts = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        mode = intent.getStringExtra("mode") ?: "verify"

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#0D0714"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        textureView = TextureView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            surfaceTextureListener = this@HasiFaceScannerActivity
        }
        root.addView(textureView)

        // Glowing oval scanner ring
        val ringDrawable = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(Color.TRANSPARENT)
            setStroke(8, Color.parseColor("#E91E8C"))
        }
        val ring = View(this).apply {
            background = ringDrawable
            layoutParams = FrameLayout.LayoutParams(620, 760, Gravity.CENTER)
        }
        root.addView(ring)

        val topBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setBackgroundColor(Color.parseColor("#990D0714"))
            setPadding(40, 84, 40, 36)
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.TOP
            )
        }

        bossBanner = TextView(this).apply {
            text = "বস"
            textSize = 44f
            setTextColor(Color.parseColor("#00E676"))
            gravity = Gravity.CENTER
            visibility = View.GONE
            setShadowLayer(20f, 0f, 0f, Color.parseColor("#00E676"))
        }

        statusTitle = TextView(this).apply {
            text = if (mode == "enroll") "Capture Your Face" else "Scanning Boss Face..."
            textSize = 22f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
        }

        statusSub = TextView(this).apply {
            text = if (mode == "enroll") {
                "Look straight at the camera and tap Capture Face"
            } else {
                "Hold steady — unlocking automatically"
            }
            textSize = 14f
            setTextColor(Color.parseColor("#F5C6E0"))
            gravity = Gravity.CENTER
            setPadding(0, 10, 0, 0)
        }

        topBox.addView(bossBanner)
        topBox.addView(statusTitle)
        topBox.addView(statusSub)
        root.addView(topBox)

        val bottomBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            setPadding(40, 32, 40, 64)
            setBackgroundColor(Color.parseColor("#990D0714"))
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM
            )
        }

        val cancelBg = GradientDrawable().apply {
            cornerRadius = 50f
            setColor(Color.parseColor("#44FFFFFF"))
        }
        val cancelBtn = TextView(this).apply {
            text = "Cancel"
            textSize = 16f
            setTextColor(Color.WHITE)
            background = cancelBg
            setPadding(56, 26, 56, 26)
            setOnClickListener {
                emitResult(if (mode == "enroll") "enroll_cancelled" else "verify_cancelled", false)
                finish()
            }
        }

        val actionBg = GradientDrawable().apply {
            cornerRadius = 50f
            setColor(Color.parseColor("#E91E8C"))
        }
        actionBtn = TextView(this).apply {
            text = if (mode == "enroll") "Capture Face" else "Scan Now"
            textSize = 16f
            setTextColor(Color.WHITE)
            background = actionBg
            setPadding(64, 26, 64, 26)
            val lp = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { leftMargin = 28 }
            layoutParams = lp
            setOnClickListener {
                if (mode == "enroll") captureAndEnroll() else captureAndVerify(true)
            }
        }

        bottomBar.addView(cancelBtn)
        bottomBar.addView(actionBtn)
        root.addView(bottomBar)

        setContentView(root)

        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.CAMERA), 321)
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 321 && grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            if (textureView.isAvailable) openFrontCamera(textureView.surfaceTexture)
        } else {
            emitResult("permission_denied", false)
            finish()
        }
    }

    override fun onSurfaceTextureAvailable(surface: SurfaceTexture, width: Int, height: Int) {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            openFrontCamera(surface)
        }
    }

    override fun onSurfaceTextureSizeChanged(surface: SurfaceTexture, width: Int, height: Int) {}
    override fun onSurfaceTextureUpdated(surface: SurfaceTexture) {}
    override fun onSurfaceTextureDestroyed(surface: SurfaceTexture): Boolean {
        releaseCamera()
        return true
    }

    private fun openFrontCamera(surface: SurfaceTexture?) {
        if (surface == null) return
        try {
            var frontId = -1
            val info = Camera.CameraInfo()
            for (i in 0 until Camera.getNumberOfCameras()) {
                Camera.getCameraInfo(i, info)
                if (info.facing == Camera.CameraInfo.CAMERA_FACING_FRONT) {
                    frontId = i
                    break
                }
            }
            camera = if (frontId >= 0) Camera.open(frontId) else Camera.open()
            camera?.setDisplayOrientation(90)
            camera?.setPreviewTexture(surface)
            camera?.startPreview()

            if (mode == "verify") {
                mainHandler.postDelayed({ scheduleAutoVerify() }, 700)
            }
        } catch (_: Exception) {
            statusSub.text = "Unable to open camera"
        }
    }

    private fun scheduleAutoVerify() {
        if (finishedOk || isFinishing || isDestroyed) return
        captureAndVerify(false)
    }

    private fun computeSignature(bmp: Bitmap): String {
        val scaled = Bitmap.createScaledBitmap(bmp, 16, 16, true)
        val vals = IntArray(256)
        var sum = 0L
        for (y in 0 until 16) {
            for (x in 0 until 16) {
                val c = scaled.getPixel(x, y)
                val lum = (Color.red(c) * 30 + Color.green(c) * 59 + Color.blue(c) * 11) / 100
                vals[y * 16 + x] = lum
                sum += lum
            }
        }
        val mean = (sum / 256.0).toInt().coerceAtLeast(1)
        scaled.recycle()
        return vals.joinToString(",") { (it - mean).toString() }
    }

    private fun similarity(sigA: String, sigB: String): Double {
        val a = sigA.split(",").mapNotNull { it.toDoubleOrNull() }
        val b = sigB.split(",").mapNotNull { it.toDoubleOrNull() }
        if (a.size != 256 || b.size != 256) return 0.0
        var dot = 0.0
        var na = 0.0
        var nb = 0.0
        for (i in 0 until 256) {
            dot += a[i] * b[i]
            na += a[i] * a[i]
            nb += b[i] * b[i]
        }
        if (na == 0.0 || nb == 0.0) return 0.0
        return dot / (Math.sqrt(na) * Math.sqrt(nb))
    }

    private fun captureAndEnroll() {
        if (busyCapturing || finishedOk) return
        val bmp = textureView.bitmap ?: return
        busyCapturing = true
        try {
            val savedFile = File(filesDir, "hasi_boss_face.jpg")
            FileOutputStream(savedFile).use { fos ->
                bmp.compress(Bitmap.CompressFormat.JPEG, 82, fos)
            }
            val sig = computeSignature(bmp)
            val prefs = getSharedPreferences("hasi_face_lock", Context.MODE_PRIVATE)
            prefs.edit().putString("face_sig", sig).putLong("enrolled_at", System.currentTimeMillis()).apply()

            finishedOk = true
            bossBanner.text = "বস"
            bossBanner.visibility = View.VISIBLE
            statusTitle.text = "Face Saved Successfully!"
            statusSub.text = "Your face is stored locally on this device"
            emitResult("enrolled", true)
            mainHandler.postDelayed({ finish() }, 950)
        } catch (_: Exception) {
            busyCapturing = false
            statusSub.text = "Capture failed, please try again"
        }
    }

    private fun captureAndVerify(manual: Boolean) {
        if (busyCapturing || finishedOk || isFinishing || isDestroyed) return
        val prefs = getSharedPreferences("hasi_face_lock", Context.MODE_PRIVATE)
        val storedSig = prefs.getString("face_sig", "") ?: ""
        if (storedSig.isEmpty()) {
            // No face captured yet; let user know cleanly
            statusTitle.text = "No Face Enrolled Yet"
            statusSub.text = "Capture your face first in Settings -> Face Lock"
            emitResult("not_enrolled", false)
            mainHandler.postDelayed({ finish() }, 1200)
            return
        }
        val bmp = textureView.bitmap ?: run {
            mainHandler.postDelayed({ scheduleAutoVerify() }, 450)
            return
        }
        verifyAttempts++
        val liveSig = computeSignature(bmp)
        val score = similarity(storedSig, liveSig)
        if (score >= 0.42 || (manual && score >= 0.25)) {
            finishedOk = true
            bossBanner.text = "বস"
            bossBanner.visibility = View.VISIBLE
            statusTitle.text = "Verified! Unlocking..."
            statusSub.text = "Welcome back Boss"
            emitResult("verified", true)
            mainHandler.postDelayed({ finish() }, 700)
        } else {
            statusSub.text = "Matching face... hold still (\${(score * 100).toInt().coerceAtLeast(0)}%)"
            if (verifyAttempts < 25) {
                mainHandler.postDelayed({ scheduleAutoVerify() }, 450)
            } else {
                emitResult("failed", false)
                statusTitle.text = "Face Not Matched"
                statusSub.text = "Tap Scan Now to try again"
            }
        }
    }

    private fun emitResult(action: String, ok: Boolean) {
        val map = Arguments.createMap().apply {
            putString("action", action)
            putBoolean("ok", ok)
            putString("label", if (ok) "বস" else "")
        }
        HasiNativeModule.emitStaticEvent("HasiFaceEvent", map)
    }

    private fun releaseCamera() {
        try {
            camera?.stopPreview()
            camera?.release()
        } catch (_: Exception) {}
        camera = null
    }

    override fun onDestroy() {
        mainHandler.removeCallbacksAndMessages(null)
        releaseCamera()
        super.onDestroy()
    }
}
`;
}

function buildWakeWordForegroundServiceKt(pkg) {
  return `package ${pkg}

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import edu.cmu.pocketsphinx.Hypothesis
import edu.cmu.pocketsphinx.RecognitionListener
import edu.cmu.pocketsphinx.SpeechRecognizer
import edu.cmu.pocketsphinx.SpeechRecognizerSetup
import java.io.File
import java.io.FileOutputStream
import kotlin.concurrent.thread

class HasiWakeWordForegroundService : Service(), RecognitionListener {

    companion object {
        private const val CHANNEL_ID = "hasi_wakeword_channel"
        private const val NOTIF_ID = 9003
        private const val KWS_SEARCH = "hasi_wakeup"
        @Volatile var isRunning = false

        fun start(ctx: Context) {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                return
            }
            try {
                val intent = Intent(ctx, HasiWakeWordForegroundService::class.java)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    ctx.startForegroundService(intent)
                } else {
                    ctx.startService(intent)
                }
            } catch (_: Exception) {}
        }

        fun stop(ctx: Context) {
            try {
                ctx.stopService(Intent(ctx, HasiWakeWordForegroundService::class.java))
            } catch (_: Exception) {}
        }

        fun playActivationChime() {
            thread(start = true) {
                try {
                    val sampleRate = 44100
                    val note1Ms = 95
                    val note2Ms = 155
                    val totalSamples = (sampleRate * (note1Ms + note2Ms)) / 1000
                    val pcm = ShortArray(totalSamples)
                    val n1Samples = (sampleRate * note1Ms) / 1000
                    val f1 = 659.25 // E5
                    val f2 = 987.77 // B5

                    for (i in 0 until totalSamples) {
                        val isFirst = i < n1Samples
                        val freq = if (isFirst) f1 else f2
                        val localIdx = if (isFirst) i else i - n1Samples
                        val localLen = if (isFirst) n1Samples else (totalSamples - n1Samples)
                        val progress = localIdx.toDouble() / localLen.coerceAtLeast(1)
                        val attack = (localIdx / 180.0).coerceAtMost(1.0)
                        val decay = (1.0 - progress) * (1.0 - progress)
                        val env = attack * decay * 0.42
                        val t = localIdx.toDouble() / sampleRate
                        val s = (Math.sin(2.0 * Math.PI * freq * t) + 0.18 * Math.sin(4.0 * Math.PI * freq * t)) * env
                        pcm[i] = (s * 32767.0).toInt().coerceIn(-32767, 32767).toShort()
                    }

                    val track = android.media.AudioTrack.Builder()
                        .setAudioAttributes(
                            android.media.AudioAttributes.Builder()
                                .setUsage(android.media.AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
                                .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION)
                                .build()
                        )
                        .setAudioFormat(
                            android.media.AudioFormat.Builder()
                                .setSampleRate(sampleRate)
                                .setEncoding(android.media.AudioFormat.ENCODING_PCM_16BIT)
                                .setChannelMask(android.media.AudioFormat.CHANNEL_OUT_MONO)
                                .build()
                        )
                        .setBufferSizeInBytes(pcm.size * 2)
                        .setTransferMode(android.media.AudioTrack.MODE_STATIC)
                        .build()
                    track.write(pcm, 0, pcm.size)
                    track.play()
                    Thread.sleep(360)
                    track.release()
                } catch (_: Exception) {}
            }
        }
    }

    private var recognizer: SpeechRecognizer? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    @Volatile private var lastTriggerAt = 0L
    @Volatile private var destroyed = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        isRunning = true
        destroyed = false
        createNotificationChannel()
        val notif = buildNotification()
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
            } else {
                startForeground(NOTIF_ID, notif)
            }
        } catch (_: Exception) {
            try { startForeground(NOTIF_ID, notif) } catch (_: Exception) {}
        }

        try {
            val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager
            wakeLock = pm?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "hasi:wakeword")?.apply {
                setReferenceCounted(false)
                acquire(12 * 60 * 60 * 1000L)
            }
        } catch (_: Exception) {}

        thread(start = true) {
            initPocketSphinx()
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        return START_STICKY
    }

    private fun copyAssetFolder(assetPath: String, destDir: File) {
        val entries = try { assets.list(assetPath) } catch (_: Exception) { null } ?: return
        if (entries.isEmpty()) {
            destDir.parentFile?.mkdirs()
            assets.open(assetPath).use { input ->
                FileOutputStream(destDir).use { output ->
                    input.copyTo(output)
                }
            }
        } else {
            destDir.mkdirs()
            for (name in entries) {
                copyAssetFolder("$assetPath/$name", File(destDir, name))
            }
        }
    }

    private fun initPocketSphinx() {
        if (destroyed) return
        try {
            val syncDir = File(filesDir, "pocketsphinx_sync")
            val mdefFile = File(syncDir, "en-us-ptm/mdef")
            val kwsFile = File(syncDir, "hasi.kws")
            val dictFile = File(syncDir, "hasi.dict")
            if (!mdefFile.exists() || !kwsFile.exists() || !dictFile.exists()) {
                copyAssetFolder("pocketsphinx/sync", syncDir)
            }

            if (destroyed) return

            val rec = SpeechRecognizerSetup.defaultSetup()
                .setAcousticModel(File(syncDir, "en-us-ptm"))
                .setDictionary(dictFile)
                .setKeywordThreshold(1e-8f)
                .recognizer

            rec.addListener(this)
            rec.addKeywordSearch(KWS_SEARCH, kwsFile)
            if (destroyed) {
                rec.shutdown()
                return
            }
            recognizer = rec
            mainHandler.post {
                if (!destroyed) {
                    try { rec.startListening(KWS_SEARCH) } catch (_: Exception) {}
                }
            }
        } catch (_: Exception) {
            // Silently ignore if assets/model fail on unsupported ABI
        }
    }

    private fun handleHypothesis(hypothesis: Hypothesis?) {
        val raw = hypothesis?.hypstr?.trim()?.lowercase() ?: return
        if (raw.isEmpty()) return

        // STRICT FILTER: respond ONLY to "hey hasi" or "hello hasi"
        val isAllowedWakeWord =
            raw == "hey hasi" ||
            raw == "hello hasi" ||
            Regex("\\\\b(hey|hello)\\\\s+hasi\\\\b").containsMatchIn(raw)

        if (!isAllowedWakeWord) return

        val now = System.currentTimeMillis()
        if (now - lastTriggerAt < 2500L) return
        lastTriggerAt = now

        val matched = if (raw.contains("hello")) "hello hasi" else "hey hasi"

        // Restart search cleanly on main thread
        mainHandler.post {
            try {
                recognizer?.stop()
            } catch (_: Exception) {}

            // Play sweet ascending chime
            playActivationChime()

            // Wake up screen even if phone is on lock screen
            try {
                val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager
                @Suppress("DEPRECATION")
                val screenWl = pm?.newWakeLock(
                    PowerManager.SCREEN_BRIGHT_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP or PowerManager.ON_AFTER_RELEASE,
                    "hasi:screenwake"
                )
                screenWl?.acquire(4000L)
            } catch (_: Exception) {}

            // Wake up app & bring MainActivity to front
            try {
                val launchIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
                    addFlags(
                        Intent.FLAG_ACTIVITY_NEW_TASK or
                        Intent.FLAG_ACTIVITY_SINGLE_TOP or
                        Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
                    )
                    putExtra("hasi_wake_phrase", matched)
                }
                if (launchIntent != null) startActivity(launchIntent)
            } catch (_: Exception) {}

            // Emit event to JS internal listener
            val map = Arguments.createMap().apply {
                putString("phrase", matched)
            }
            HasiNativeModule.emitStaticEvent("HasiWakeWordDetected", map)
        }
    }

    override fun onBeginningOfSpeech() {}

    override fun onEndOfSpeech() {
        if (!destroyed) {
            try {
                recognizer?.stop()
                recognizer?.startListening(KWS_SEARCH)
            } catch (_: Exception) {}
        }
    }

    override fun onPartialResult(hypothesis: Hypothesis?) {
        handleHypothesis(hypothesis)
    }

    override fun onResult(hypothesis: Hypothesis?) {
        handleHypothesis(hypothesis)
        if (!destroyed && !HasiVoiceForegroundService.isRunning) {
            mainHandler.postDelayed({
                if (!destroyed && !HasiVoiceForegroundService.isRunning) {
                    try { recognizer?.startListening(KWS_SEARCH) } catch (_: Exception) {}
                }
            }, 400)
        }
    }

    override fun onError(error: Exception?) {
        if (!destroyed) {
            mainHandler.postDelayed({
                if (!destroyed && !HasiVoiceForegroundService.isRunning) {
                    try { recognizer?.startListening(KWS_SEARCH) } catch (_: Exception) {}
                }
            }, 1000)
        }
    }

    override fun onTimeout() {
        if (!destroyed) {
            try {
                recognizer?.startListening(KWS_SEARCH)
            } catch (_: Exception) {}
        }
    }

    override fun onDestroy() {
        destroyed = true
        isRunning = false
        mainHandler.removeCallbacksAndMessages(null)
        try {
            recognizer?.cancel()
            recognizer?.shutdown()
        } catch (_: Exception) {}
        recognizer = null
        try {
            wakeLock?.let { if (it.isHeld) it.release() }
        } catch (_: Exception) {}
        wakeLock = null
        super.onDestroy()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                CHANNEL_ID,
                "Hasi AI Service",
                NotificationManager.IMPORTANCE_MIN
            ).apply {
                description = "Background service"
                setShowBadge(false)
            }
            getSystemService(NotificationManager::class.java)?.createNotificationChannel(ch)
        }
    }

    private fun buildNotification(): Notification {
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
        val pi = PendingIntent.getActivity(
            this,
            0,
            launchIntent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Hasi AI Ready")
            .setContentText("Listening for Hey Hasi / Hello Hasi")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .setContentIntent(pi)
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .build()
    }
}
`;
}

function buildBootReceiverKt(pkg) {
  return `package ${pkg}

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class HasiBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
            HasiWakeWordForegroundService.start(context.applicationContext)
        }
    }
}
`;
}

function buildVoiceInteractionXml(pkg) {
  return `<?xml version="1.0" encoding="utf-8"?>
<voice-interaction-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:sessionService="${pkg}.HasiVoiceInteractionSessionService"
    android:recognitionService="${pkg}.HasiRecognitionService"
    android:supportsAssist="true"
    android:supportsLaunchVoiceAssistFromKeyguard="true"
    android:supportsLocalInteraction="true" />
`;
}

function buildVoiceInteractionServiceKt(pkg) {
  return `package ${pkg}

import android.service.voice.VoiceInteractionService

class HasiVoiceInteractionService : VoiceInteractionService() {
    override fun onReady() {
        super.onReady()
        HasiWakeWordForegroundService.start(applicationContext)
    }
}
`;
}

function buildVoiceInteractionSessionServiceKt(pkg) {
  return `package ${pkg}

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.service.voice.VoiceInteractionSession
import android.service.voice.VoiceInteractionSessionService

class HasiVoiceInteractionSessionService : VoiceInteractionSessionService() {
    override fun onNewSession(args: Bundle?): VoiceInteractionSession {
        return HasiVoiceSession(this)
    }
}

private class HasiVoiceSession(context: Context) : VoiceInteractionSession(context) {
    override fun onShow(args: Bundle?, showFlags: Int) {
        super.onShow(args, showFlags)
        HasiWakeWordForegroundService.playActivationChime()
        val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                Intent.FLAG_ACTIVITY_SINGLE_TOP or
                Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
            )
            putExtra("hasi_wake_phrase", "assist")
        }
        if (launch != null) {
            try { context.startActivity(launch) } catch (_: Exception) {}
        }
        val map = com.facebook.react.bridge.Arguments.createMap().apply {
            putString("phrase", "assist")
        }
        HasiNativeModule.emitStaticEvent("HasiWakeWordDetected", map)
        hide()
    }
}
`;
}

function buildRecognitionServiceKt(pkg) {
  return `package ${pkg}

import android.content.Intent
import android.speech.RecognitionService

class HasiRecognitionService : RecognitionService() {
    override fun onStartListening(recognizerIntent: Intent?, listener: Callback?) {}
    override fun onCancel(listener: Callback?) {}
    override fun onStopListening(listener: Callback?) {}
}
`;
}

function buildMlBackendKt(pkg) {
  return `package ${pkg}

import android.content.Context
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.AutomaticGainControl
import android.media.audiofx.NoiseSuppressor
import ai.onnxruntime.OrtEnvironment

object HasiMlBackend {
    @Volatile private var ortEnv: OrtEnvironment? = null

    fun ensureOrtInitialized(): Boolean {
        return try {
            if (ortEnv == null) {
                ortEnv = OrtEnvironment.getEnvironment()
            }
            ortEnv != null
        } catch (_: Throwable) {
            false
        }
    }

    fun hasAsset(ctx: Context, assetPath: String): Boolean {
        return try {
            ctx.assets.open(assetPath).use { true }
        } catch (_: Exception) {
            false
        }
    }

    fun countAssets(ctx: Context, folder: String): Int {
        return try {
            ctx.assets.list(folder)?.size ?: 0
        } catch (_: Exception) {
            0
        }
    }

    fun isAecAvailable(): Boolean = try { AcousticEchoCanceler.isAvailable() } catch (_: Exception) { false }
    fun isNsAvailable(): Boolean = try { NoiseSuppressor.isAvailable() } catch (_: Exception) { false }
    fun isAgcAvailable(): Boolean = try { AutomaticGainControl.isAvailable() } catch (_: Exception) { false }
}
`;
}

function buildMithiTtsEngineKt(pkg) {
  return `package ${pkg}

import android.content.Context
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.zip.GZIPInputStream

object HasiMithiTtsEngine {
    private const val PREFS = "hasi_mithi_prefs"
    private const val KEY_VARIANT = "active_variant"
    private const val KEY_SESSIONS = "verified_sessions"

    private fun modelRootDir(ctx: Context): File {
        val dir = File(ctx.filesDir, "mithi_models")
        if (!dir.exists()) dir.mkdirs()
        return dir
    }

    fun clearCache(ctx: Context): Boolean {
        return try {
            val ok = modelRootDir(ctx).deleteRecursively()
            ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
            ok
        } catch (_: Exception) {
            false
        }
    }

    fun getStatusMap(ctx: Context): WritableMap {
        val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val variant = prefs.getString(KEY_VARIANT, "mithi-v1-edge") ?: "mithi-v1-edge"
        val dir = File(modelRootDir(ctx), variant)
        val files = dir.listFiles() ?: emptyArray()
        var totalBytes = 0L
        for (f in files) {
            if (f.isFile) totalBytes += f.length()
        }
        val onnxReady = HasiMlBackend.ensureOrtInitialized()
        val sessions = prefs.getInt(KEY_SESSIONS, 0)
        val downloaded = files.size >= 8 && totalBytes > 5_000_000L

        return Arguments.createMap().apply {
            putBoolean("downloaded", downloaded)
            putString("variant", variant)
            putInt("cachedFiles", files.size)
            putDouble("totalSizeMb", Math.round((totalBytes / (1024.0 * 1024.0)) * 100.0) / 100.0)
            putBoolean("onnxRuntimeReady", onnxReady)
            putInt("loadedSessions", sessions)
            putBoolean("synthesisPipelineReady", false)
            putString(
                "pipelineNote",
                if (downloaded) {
                    "ONNX Runtime 1.20.0 verified ($sessions sessions loaded). Native espeak-ng G2P + SentencePiece 0.2.1 NDK libs are required to synthesize raw text offline; active speech uses Gemini 3.8 Live / Android TTS."
                } else {
                    "Download Oomni Mithi v1 Edge (38.9 MB) or Mithi Tiny (12.2 MB) to cache ONNX weights locally."
                }
            )
        }
    }

    fun downloadAndVerify(
        ctx: Context,
        variant: String,
        baseUrl: String,
        files: List<String>,
        onProgress: (file: String, index: Int, total: Int, percent: Int) -> Unit
    ): Pair<Boolean, String> {
        val targetDir = File(modelRootDir(ctx), variant)
        if (!targetDir.exists()) targetDir.mkdirs()

        val total = files.size.coerceAtLeast(1)
        for ((idx, remoteName) in files.withIndex()) {
            val localName = if (remoteName.endsWith(".gz")) remoteName.removeSuffix(".gz") else remoteName
            val destFile = File(targetDir, localName)
            val pct = ((idx * 100) / total).coerceIn(0, 99)
            onProgress(localName, idx + 1, total, pct)

            if (!destFile.exists() || destFile.length() < 64) {
                val url = URL(baseUrl + remoteName)
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    connectTimeout = 20000
                    readTimeout = 60000
                    instanceFollowRedirects = true
                    setRequestProperty("User-Agent", "HasiAI-Android/1.0")
                }
                if (conn.responseCode !in 200..299) {
                    conn.disconnect()
                    return Pair(false, "HTTP \${conn.responseCode} downloading \$remoteName")
                }
                conn.inputStream.use { rawIn ->
                    val stream = if (remoteName.endsWith(".gz")) GZIPInputStream(rawIn) else rawIn
                    stream.use { input ->
                        FileOutputStream(destFile).use { output ->
                            input.copyTo(output, bufferSize = 32768)
                        }
                    }
                }
                conn.disconnect()
            }
        }

        // Verify real ONNX Runtime 1.20.0 session loading (then release to save RAM/battery)
        var verifiedSessions = 0
        try {
            if (HasiMlBackend.ensureOrtInitialized()) {
                val env = OrtEnvironment.getEnvironment()
                val opts = OrtSession.SessionOptions().apply {
                    setIntraOpNumThreads(2)
                    setOptimizationLevel(OrtSession.SessionOptions.OptLevel.BASIC_OPT)
                }
                val onnxFiles = targetDir.listFiles()?.filter { it.isFile && it.name.endsWith(".onnx") } ?: emptyList()
                for (modelFile in onnxFiles) {
                    try {
                        val session = env.createSession(modelFile.absolutePath, opts)
                        session.close()
                        verifiedSessions++
                    } catch (_: Throwable) {}
                }
                opts.close()
            }
        } catch (_: Throwable) {}

        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(KEY_VARIANT, variant)
            .putInt(KEY_SESSIONS, verifiedSessions)
            .apply()

        onProgress("Done", total, total, 100)
        return Pair(
            true,
            "Cached \$variant locally & verified \$verifiedSessions ONNX Runtime 1.20.0 sessions. (Raw-text offline synthesis still requires native espeak-ng G2P + SentencePiece 0.2.1 NDK libs.)"
        )
    }
}
`;
}

module.exports = withHasiAndroid;

