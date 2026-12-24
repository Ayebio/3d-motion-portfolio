import type HlsType from "hls.js"

export interface AttachVideoOptions {
  hlsSrc?: string
  mp4Src?: string
  startTime?: number
  autoPlay?: boolean
  mutedFallbackOnAutoplayBlock?: boolean
  onFallbackToMp4?: () => void
  onFatalError?: () => void
}

function isAppleTouchDevice() {
  if (typeof navigator === "undefined") return false
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  )
}

function canPlayNativeHls(video: HTMLVideoElement) {
  return (
    video.canPlayType("application/vnd.apple.mpegurl") !== "" ||
    video.canPlayType("application/x-mpegURL") !== ""
  )
}

/**
 * Attach an HLS stream (with automatic MP4 fallback) or a plain MP4 source to a <video> element.
 * - Uses native HLS synchronously on iOS/iPadOS (including WeChat iOS) so tap-to-play works cleanly.
 * - Dynamically imports hls.js only when an HLS stream is played on MSE-capable browsers.
 * - Automatically falls back to mp4Src if the HLS manifest/stream hits a fatal error.
 */
export function attachVideoSource(
  video: HTMLVideoElement,
  options: AttachVideoOptions
): () => void {
  const {
    hlsSrc,
    mp4Src,
    startTime = 0,
    autoPlay = true,
    mutedFallbackOnAutoplayBlock = false,
    onFallbackToMp4,
    onFatalError,
  } = options

  let disposed = false
  let hlsInstance: HlsType | null = null
  let fellBackToMp4 = false
  let pendingMetaHandler: (() => void) | null = null
  let nativeHlsErrorHandler: (() => void) | null = null
  let mp4ErrorHandler: (() => void) | null = null

  const clearMetaHandler = () => {
    if (pendingMetaHandler) {
      video.removeEventListener("loadedmetadata", pendingMetaHandler)
      pendingMetaHandler = null
    }
  }

  const clearNativeHlsErrorHandler = () => {
    if (nativeHlsErrorHandler) {
      video.removeEventListener("error", nativeHlsErrorHandler)
      nativeHlsErrorHandler = null
    }
  }

  const clearMp4ErrorHandler = () => {
    if (mp4ErrorHandler) {
      video.removeEventListener("error", mp4ErrorHandler)
      mp4ErrorHandler = null
    }
  }

  const applyStartTime = () => {
    if (!startTime || startTime <= 0) return
    if (video.readyState >= 1) {
      try {
        video.currentTime = startTime
      } catch {
        // Ignore seek errors before buffer is ready
      }
      return
    }
    clearMetaHandler()
    pendingMetaHandler = () => {
      clearMetaHandler()
      if (disposed) return
      try {
        video.currentTime = startTime
      } catch {
        // Ignore seek errors
      }
    }
    video.addEventListener("loadedmetadata", pendingMetaHandler, { once: true })
  }

  const tryPlay = () => {
    if (!autoPlay || disposed) return
    const playPromise = video.play()
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        if (disposed || !mutedFallbackOnAutoplayBlock) return
        video.muted = true
        video.play().catch(() => {})
      })
    }
  }

  const destroyHls = () => {
    if (hlsInstance) {
      hlsInstance.destroy()
      hlsInstance = null
    }
  }

  const attachMp4 = (isFallback: boolean) => {
    if (disposed) return
    clearNativeHlsErrorHandler()
    clearMp4ErrorHandler()
    destroyHls()

    if (!mp4Src) {
      if (isFallback) onFatalError?.()
      return
    }

    if (isFallback) {
      if (fellBackToMp4) {
        onFatalError?.()
        return
      }
      fellBackToMp4 = true
      onFallbackToMp4?.()
    }

    mp4ErrorHandler = () => {
      if (disposed) return
      onFatalError?.()
    }
    video.addEventListener("error", mp4ErrorHandler, { once: true })

    video.src = mp4Src
    applyStartTime()
    tryPlay()
  }

  const attachNativeHls = (src: string) => {
    clearNativeHlsErrorHandler()
    if (mp4Src) {
      nativeHlsErrorHandler = () => {
        if (disposed || fellBackToMp4) return
        attachMp4(true)
      }
      video.addEventListener("error", nativeHlsErrorHandler, { once: true })
    }
    video.src = src
    applyStartTime()
    tryPlay()
  }

  if (!hlsSrc) {
    attachMp4(false)
  } else if (isAppleTouchDevice() && canPlayNativeHls(video)) {
    // Synchronous path for iOS Safari & WeChat iOS to preserve tap-gesture play()
    attachNativeHls(hlsSrc)
  } else {
    import("hls.js")
      .then(({ default: Hls }) => {
        if (disposed) return

        if (Hls.isSupported()) {
          let networkRetries = 0
          let mediaRetries = 0

          const hls = new Hls({
            enableWorker: true,
            startLevel: -1,
            // Start with a healthy estimate so desktop/fast mobile picks 1080p immediately;
            // ABR drops smoothly to 720p if the first segment downloads slowly.
            abrEwmaDefaultEstimate: 5_000_000,
            capLevelToPlayerSize: false,
            maxBufferLength: 20,
            maxMaxBufferLength: 40,
            backBufferLength: 15,
            startPosition: startTime > 0 ? startTime : -1,
          })

          hlsInstance = hls

          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            if (disposed) return
            tryPlay()
          })

          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (disposed || !data.fatal) return

            if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
              const statusCode = data.response?.code
              const isPermanentHttpError = statusCode === 403 || statusCode === 404
              if (!isPermanentHttpError && networkRetries < 1) {
                networkRetries += 1
                hls.startLoad()
                return
              }
              attachMp4(true)
              return
            }

            if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              if (mediaRetries < 1) {
                mediaRetries += 1
                hls.recoverMediaError()
                return
              }
              attachMp4(true)
              return
            }

            attachMp4(true)
          })

          hls.loadSource(hlsSrc)
          hls.attachMedia(video)
          return
        }

        if (canPlayNativeHls(video)) {
          attachNativeHls(hlsSrc)
          return
        }

        attachMp4(true)
      })
      .catch(() => {
        if (disposed) return
        if (canPlayNativeHls(video)) {
          attachNativeHls(hlsSrc)
        } else {
          attachMp4(true)
        }
      })
  }

  return () => {
    disposed = true
    clearMetaHandler()
    clearNativeHlsErrorHandler()
    clearMp4ErrorHandler()
    destroyHls()
    video.pause()
    if (video.hasAttribute("src")) {
      video.removeAttribute("src")
      video.load()
    }
  }
}
