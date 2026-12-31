<#
.SYNOPSIS
    Builds `rust-dl-ffi` for Android (arm64-v8a & x86_64) using `cargo-ndk`,
    packages cross-compiled `libffmpeg.so` & `libffprobe.so` into jniLibs,
    and generates TypeScript/JSI bindings via `uniffi-bindgen-react-native`
    into `../hamelli-mobile/modules/rust-dl-native/`.
#>

param(
    [switch]$Release = $true,
    [string]$FfmpegBinariesDir = "$PSScriptRoot\..\android-ffmpeg-prebuilt"
)

$ErrorActionPreference = "Stop"

$CoreRoot = Resolve-Path "$PSScriptRoot\.."
$UiRoot = Resolve-Path (Join-Path $CoreRoot "..\hamelli-mobile")
$UiNativeRoot = Join-Path $UiRoot "modules\rust-dl-native"
$JniLibsDir = Join-Path $UiRoot "android\app\src\main\jniLibs"
$BindingsOutDir = Join-Path $UiNativeRoot "src\generated"

Write-Host "=== Hameli Rust Core -> Android Build Pipeline ===" -ForegroundColor Cyan
Write-Host "Core Root: $CoreRoot"
Write-Host "Target jniLibs: $JniLibsDir"

# Auto-detect ANDROID_NDK_HOME if unset
if (-not $env:ANDROID_NDK_HOME -or -not (Test-Path (Join-Path $env:ANDROID_NDK_HOME "source.properties"))) {
    $sdkCandidates = @($env:ANDROID_HOME, $env:ANDROID_SDK_ROOT, "$env:LOCALAPPDATA\Android\Sdk") | Where-Object { $_ -and (Test-Path $_) }
    foreach ($sdk in $sdkCandidates) {
        $ndkParent = Join-Path $sdk "ndk"
        if (Test-Path $ndkParent) {
            $preferred = Join-Path $ndkParent "26.1.10909125"
            if (Test-Path (Join-Path $preferred "source.properties")) {
                $env:ANDROID_NDK_HOME = $preferred
                break
            }
            $latest = Get-ChildItem -Path $ndkParent -Directory | Sort-Object Name -Descending | Where-Object { Test-Path (Join-Path $_.FullName "source.properties") } | Select-Object -First 1
            if ($latest) {
                $env:ANDROID_NDK_HOME = $latest.FullName
                break
            }
        }
    }
}
if ($env:ANDROID_NDK_HOME) {
    Write-Host "Using NDK: $env:ANDROID_NDK_HOME" -ForegroundColor DarkGray
}

foreach ($tool in @("cargo", "cargo-ndk")) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
        throw "Required tool '$tool' not found in PATH. Install Rust (https://rustup.rs) and `cargo install cargo-ndk`."
    }
}

Push-Location $CoreRoot
try {
    # 1. Ensure Android Rust targets are installed
    rustup target add aarch64-linux-android x86_64-linux-android | Out-Null

    # 2. Build shared libraries via cargo-ndk
    New-Item -ItemType Directory -Force -Path $JniLibsDir | Out-Null
    $ProfileFlag = if ($Release) { "--release" } else { "" }

    Write-Host "[1/3] Compiling rust-dl-ffi for arm64-v8a & x86_64..." -ForegroundColor Yellow
    cargo ndk `
        -t arm64-v8a `
        -t x86_64 `
        -o $JniLibsDir `
        build -p rust-dl-ffi $ProfileFlag

    if ($LASTEXITCODE -ne 0) { throw "cargo-ndk build failed." }

    # 3. Package Android ffmpeg/ffprobe as libffmpeg.so & libffprobe.so so Android extracts them into nativeLibraryDir
    Write-Host "[2/3] Packaging libffmpeg.so & libffprobe.so into jniLibs/<abi>/..." -ForegroundColor Yellow
    foreach ($abi in @("arm64-v8a", "x86_64")) {
        $srcAbi = Join-Path $FfmpegBinariesDir $abi
        $dstAbi = Join-Path $JniLibsDir $abi
        New-Item -ItemType Directory -Force -Path $dstAbi | Out-Null
        foreach ($bin in @("libffmpeg.so", "libffprobe.so")) {
            $srcFile = Join-Path $srcAbi $bin
            if (Test-Path $srcFile) {
                Copy-Item -Force $srcFile (Join-Path $dstAbi $bin)
                Write-Host "  Copied $abi/$bin" -ForegroundColor Green
            } else {
                Write-Warning "  Prebuilt $srcFile not found (place cross-compiled Android binary here before APK packaging)."
            }
        }
    }

    # 4. Generate TypeScript / JSI bindings via uniffi-bindgen-react-native
    Write-Host "[3/3] Generating TypeScript/JSI bindings into $BindingsOutDir..." -ForegroundColor Yellow
    New-Item -ItemType Directory -Force -Path $BindingsOutDir | Out-Null
    $HostLibPath = if ($Release) {
        Join-Path $CoreRoot "target\aarch64-linux-android\release\librust_dl_ffi.so"
    } else {
        Join-Path $CoreRoot "target\aarch64-linux-android\debug\librust_dl_ffi.so"
    }

    if (Get-Command "uniffi-bindgen-react-native" -ErrorAction SilentlyContinue) {
        uniffi-bindgen-react-native generate jsi bindings `
            --library `
            --ts-dir $BindingsOutDir `
            --cpp-dir (Join-Path $UiNativeRoot "cpp\generated") `
            $HostLibPath
    } else {
        Write-Warning "uniffi-bindgen-react-native not found in PATH; keeping existing TypeScript bridge definitions in $UiNativeRoot."
    }

    Write-Host "=== Android Rust build complete! ===" -ForegroundColor Green
} finally {
    Pop-Location
}
