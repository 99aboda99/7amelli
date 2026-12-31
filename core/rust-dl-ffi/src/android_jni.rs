use std::sync::{Arc, OnceLock};

use jni::objects::{GlobalRef, JClass, JObject, JString, JValue};
use jni::sys::jstring;
use jni::{JNIEnv, JavaVM};

use rust_dl_core::types::{
    DownloadProgress, DownloadRequest, ExtractOptions, PostProcessOptions, ProgressListener,
};
use rust_dl_core::DownloadEngine;

static RUNTIME: OnceLock<tokio::runtime::Runtime> = OnceLock::new();

fn runtime() -> &'static tokio::runtime::Runtime {
    RUNTIME.get_or_init(|| {
        tokio::runtime::Builder::new_multi_thread()
            .enable_all()
            .build()
            .expect("failed to create tokio runtime")
    })
}

fn jstr(env: &mut JNIEnv, input: JString) -> Result<String, String> {
    env.get_string(&input)
        .map(|s| s.into())
        .map_err(|e| format!("JNI string read error: {e}"))
}

fn to_jstring(env: &mut JNIEnv, val: &str) -> jstring {
    env.new_string(val)
        .map(|s| s.into_raw())
        .unwrap_or(std::ptr::null_mut())
}

fn wrap_ok(data: serde_json::Value) -> String {
    serde_json::json!({ "ok": true, "data": data }).to_string()
}

fn wrap_err(msg: impl ToString) -> String {
    serde_json::json!({ "ok": false, "error": msg.to_string() }).to_string()
}

struct JniProgressBridge {
    vm: JavaVM,
    callback: GlobalRef,
}

impl ProgressListener for JniProgressBridge {
    fn on_progress(&self, progress: DownloadProgress) {
        if let Ok(json) = serde_json::to_string(&progress) {
            if let Ok(mut env) = self.vm.attach_current_thread() {
                if let Ok(jjson) = env.new_string(json) {
                    let _ = env.call_method(
                        self.callback.as_obj(),
                        "emitProgressJson",
                        "(Ljava/lang/String;)V",
                        &[JValue::Object(&JObject::from(jjson))],
                    );
                }
            }
        }
    }
}

#[no_mangle]
pub extern "system" fn Java_com_hameli_downloader_RustDlNativeModule_nativeInitEngine(
    mut env: JNIEnv,
    _class: JClass,
    cache_dir: JString,
    ffmpeg_path: JString,
    ffprobe_path: JString,
) -> jstring {
    let res = (|| -> Result<String, String> {
        let c = jstr(&mut env, cache_dir)?;
        let ff = jstr(&mut env, ffmpeg_path)?;
        let fp = jstr(&mut env, ffprobe_path)?;
        DownloadEngine::init_global(c, ff, fp).map_err(|e| e.to_string())?;
        Ok(wrap_ok(serde_json::json!({ "initialized": true })))
    })();
    let out = res.unwrap_or_else(wrap_err);
    to_jstring(&mut env, &out)
}

#[no_mangle]
pub extern "system" fn Java_com_hameli_downloader_RustDlNativeModule_nativeExtractMediaInfo(
    mut env: JNIEnv,
    _class: JClass,
    url: JString,
    options_json: JString,
) -> jstring {
    let res = (|| -> Result<String, String> {
        let u = jstr(&mut env, url)?;
        let opts_raw = jstr(&mut env, options_json)?;
        let opts: ExtractOptions = serde_json::from_str(&opts_raw).unwrap_or_default();
        let engine = DownloadEngine::global().map_err(|e| e.to_string())?;
        let info = runtime()
            .block_on(engine.extract_media_info(&u, &opts))
            .map_err(|e| e.to_string())?;
        Ok(wrap_ok(serde_json::to_value(info).map_err(|e| e.to_string())?))
    })();
    let out = res.unwrap_or_else(wrap_err);
    to_jstring(&mut env, &out)
}

#[no_mangle]
pub extern "system" fn Java_com_hameli_downloader_RustDlNativeModule_nativeStartDownload(
    mut env: JNIEnv,
    this: JObject,
    request_json: JString,
    post_process_json: JString,
) -> jstring {
    let res = (|| -> Result<String, String> {
        let req_raw = jstr(&mut env, request_json)?;
        let pp_raw = jstr(&mut env, post_process_json)?;
        let req: DownloadRequest = serde_json::from_str(&req_raw).map_err(|e| e.to_string())?;
        let pp: PostProcessOptions = serde_json::from_str(&pp_raw).map_err(|e| e.to_string())?;
        let vm = env.get_java_vm().map_err(|e| e.to_string())?;
        let callback = env.new_global_ref(this).map_err(|e| e.to_string())?;
        let listener = Arc::new(JniProgressBridge { vm, callback });

        let engine = DownloadEngine::global().map_err(|e| e.to_string())?;
        let path = runtime()
            .block_on(engine.start_download(req, pp, listener))
            .map_err(|e| e.to_string())?;
        Ok(wrap_ok(serde_json::json!(path)))
    })();
    let out = res.unwrap_or_else(wrap_err);
    to_jstring(&mut env, &out)
}

#[no_mangle]
pub extern "system" fn Java_com_hameli_downloader_RustDlNativeModule_nativeCancelDownload(
    mut env: JNIEnv,
    _class: JClass,
    task_id: JString,
) -> jstring {
    let res = (|| -> Result<String, String> {
        let tid = jstr(&mut env, task_id)?;
        let engine = DownloadEngine::global().map_err(|e| e.to_string())?;
        engine.cancel_download(&tid).map_err(|e| e.to_string())?;
        Ok(wrap_ok(serde_json::json!({ "cancelled": true })))
    })();
    let out = res.unwrap_or_else(wrap_err);
    to_jstring(&mut env, &out)
}

#[no_mangle]
pub extern "system" fn Java_com_hameli_downloader_RustDlNativeModule_nativeProbeMediaFile(
    mut env: JNIEnv,
    _class: JClass,
    file_path: JString,
) -> jstring {
    let res = (|| -> Result<String, String> {
        let fp = jstr(&mut env, file_path)?;
        let engine = DownloadEngine::global().map_err(|e| e.to_string())?;
        let info = runtime()
            .block_on(engine.probe_media_file(&fp))
            .map_err(|e| e.to_string())?;
        Ok(wrap_ok(serde_json::to_value(info).map_err(|e| e.to_string())?))
    })();
    let out = res.unwrap_or_else(wrap_err);
    to_jstring(&mut env, &out)
}

#[no_mangle]
pub extern "system" fn Java_com_hameli_downloader_RustDlNativeModule_nativeCheckAndUpdateExtractors(
    mut env: JNIEnv,
    _class: JClass,
) -> jstring {
    let res = (|| -> Result<String, String> {
        let engine = DownloadEngine::global().map_err(|e| e.to_string())?;
        let status = runtime()
            .block_on(engine.check_and_update_extractors())
            .map_err(|e| e.to_string())?;
        Ok(wrap_ok(serde_json::to_value(status).map_err(|e| e.to_string())?))
    })();
    let out = res.unwrap_or_else(wrap_err);
    to_jstring(&mut env, &out)
}

#[no_mangle]
pub extern "system" fn Java_com_hameli_downloader_RustDlNativeModule_nativeGetExtractorsVersion(
    mut env: JNIEnv,
    _class: JClass,
) -> jstring {
    let res = (|| -> Result<String, String> {
        let engine = DownloadEngine::global().map_err(|e| e.to_string())?;
        Ok(wrap_ok(serde_json::json!(engine.get_extractors_version())))
    })();
    let out = res.unwrap_or_else(wrap_err);
    to_jstring(&mut env, &out)
}
