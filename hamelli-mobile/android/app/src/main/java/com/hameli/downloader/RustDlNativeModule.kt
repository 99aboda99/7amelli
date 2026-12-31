package com.hameli.downloader

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import java.util.concurrent.Executors

class RustDlNativeModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private val executor = Executors.newCachedThreadPool()

  companion object {
    const val NAME = "RustDlNative"
    const val PROGRESS_EVENT = "HameliDownloadProgress"

    @Volatile
    var isNativeLoaded: Boolean = false
      private set

    init {
      try {
        System.loadLibrary("rust_dl_ffi")
        isNativeLoaded = true
      } catch (_: UnsatisfiedLinkError) {
        isNativeLoaded = false
      }
    }
  }

  override fun getName(): String = NAME

  // Called directly from Rust JNI progress thread
  @Suppress("unused")
  fun emitProgressJson(progressJson: String) {
    if (reactContext.hasActiveReactInstance()) {
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit(PROGRESS_EVENT, progressJson)
    }
  }

  private external fun nativeInitEngine(
    cacheDir: String,
    ffmpegPath: String,
    ffprobePath: String
  ): String

  private external fun nativeExtractMediaInfo(url: String, optionsJson: String): String

  private external fun nativeStartDownload(
    requestJson: String,
    postProcessJson: String
  ): String

  private external fun nativeCancelDownload(taskId: String): String

  private external fun nativeProbeMediaFile(filePath: String): String

  private external fun nativeCheckAndUpdateExtractors(): String

  private external fun nativeGetExtractorsVersion(): String

  private fun ensureLoaded(promise: Promise): Boolean {
    if (!isNativeLoaded) {
      promise.reject(
        "RUST_LIB_MISSING",
        "librust_dl_ffi.so is not bundled yet. Run core/scripts/build-android.ps1 to compile Rust for Android."
      )
      return false
    }
    return true
  }

  @ReactMethod
  fun initEngine(cacheDir: String, ffmpegPath: String, ffprobePath: String, promise: Promise) {
    if (!ensureLoaded(promise)) return
    executor.execute {
      try {
        val nativeLibDir = reactContext.applicationInfo.nativeLibraryDir
        val resolvedFfmpeg =
          if (ffmpegPath.isBlank() || ffmpegPath == "ffmpeg") {
            File(nativeLibDir, "libffmpeg.so").absolutePath
          } else {
            ffmpegPath
          }
        val resolvedFfprobe =
          if (ffprobePath.isBlank() || ffprobePath == "ffprobe") {
            File(nativeLibDir, "libffprobe.so").absolutePath
          } else {
            ffprobePath
          }
        val resolvedCache =
          if (cacheDir.isBlank()) {
            File(reactContext.cacheDir, "hameli-core").absolutePath
          } else {
            cacheDir.removePrefix("file://")
          }
        val out = nativeInitEngine(resolvedCache, resolvedFfmpeg, resolvedFfprobe)
        promise.resolve(out)
      } catch (e: Throwable) {
        promise.reject("INIT_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun extractMediaInfo(url: String, optionsJson: String, promise: Promise) {
    if (!ensureLoaded(promise)) return
    executor.execute {
      try {
        promise.resolve(nativeExtractMediaInfo(url, optionsJson))
      } catch (e: Throwable) {
        promise.reject("EXTRACT_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun startDownload(requestJson: String, postProcessJson: String, promise: Promise) {
    if (!ensureLoaded(promise)) return
    executor.execute {
      try {
        promise.resolve(nativeStartDownload(requestJson, postProcessJson))
      } catch (e: Throwable) {
        promise.reject("DOWNLOAD_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun cancelDownload(taskId: String, promise: Promise) {
    if (!ensureLoaded(promise)) return
    executor.execute {
      try {
        promise.resolve(nativeCancelDownload(taskId))
      } catch (e: Throwable) {
        promise.reject("CANCEL_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun probeMediaFile(filePath: String, promise: Promise) {
    if (!ensureLoaded(promise)) return
    executor.execute {
      try {
        promise.resolve(nativeProbeMediaFile(filePath.removePrefix("file://")))
      } catch (e: Throwable) {
        promise.reject("PROBE_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun checkAndUpdateExtractors(promise: Promise) {
    if (!ensureLoaded(promise)) return
    executor.execute {
      try {
        promise.resolve(nativeCheckAndUpdateExtractors())
      } catch (e: Throwable) {
        promise.reject("OTA_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun getExtractorsVersion(promise: Promise) {
    if (!ensureLoaded(promise)) return
    executor.execute {
      try {
        promise.resolve(nativeGetExtractorsVersion())
      } catch (e: Throwable) {
        promise.reject("VERSION_ERROR", e.message, e)
      }
    }
  }
}
