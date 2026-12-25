import * as React from "react"
import { createPortal } from "react-dom"
import { AnimatePresence, motion } from "framer-motion"
import { ArrowDownRight, Download, Play, Sparkles, X } from "lucide-react"

import { PROFILE } from "@/data/profile"
import { attachVideoSource } from "@/lib/hls"

const WECHAT_INLINE_ATTRS = {
  "webkit-playsinline": "true",
  "x5-playsinline": "true",
  "x5-video-player-type": "h5-page",
  "x5-video-player-fullscreen": "false",
} as Record<string, string>

const BG_VIDEO_EXTRA_ATTRS = {
  ...WECHAT_INLINE_ATTRS,
  "x-webkit-airplay": "deny",
} as Record<string, string>

const FALLBACK_LOOP_SRC = "/videos/hero-loop.mp4?v=2"
const HERO_MODAL_EVENT = "portfolio:video-modal-toggle"

interface WeixinJSBridgeLike {
  invoke?: (action: string, params: Record<string, unknown>, callback?: () => void) => void
}

declare global {
  interface Window {
    WeixinJSBridge?: WeixinJSBridgeLike
  }
}

export function HeroBackgroundVideo() {
  const videoRef = React.useRef<HTMLVideoElement>(null)
  const [videoReady, setVideoReady] = React.useState(false)
  const [videoSrc, setVideoSrc] = React.useState<string>(PROFILE.showreel.previewLoopSrc)
  const modalPausedRef = React.useRef(false)

  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const video = videoRef.current
    if (!video || mq.matches) return

    let disposed = false

    // Ensure WebKit / iOS / iPadOS & WeChat see explicit muted + inline attributes in the live DOM
    video.defaultMuted = true
    video.muted = true
    video.playsInline = true
    video.setAttribute("muted", "")
    video.setAttribute("playsinline", "")
    video.setAttribute("webkit-playsinline", "true")
    video.setAttribute("autoplay", "")

    const markReadyIfPlaying = () => {
      if (disposed) return
      if (!video.paused && video.readyState >= 2) {
        setVideoReady(true)
      }
    }

    const attemptPlay = () => {
      if (disposed || modalPausedRef.current || mq.matches || document.hidden) return
      video.defaultMuted = true
      video.muted = true
      if (!video.paused && video.readyState >= 2) {
        setVideoReady(true)
        return
      }
      const playPromise = video.play()
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            if (!disposed) setVideoReady(true)
          })
          .catch(() => {
            // Autoplay blocked (e.g. iOS Low Power Mode or strict WebView); wait for bridge or first gesture
          })
      }
    }

    const triggerWeixinPlay = () => {
      if (window.WeixinJSBridge?.invoke) {
        window.WeixinJSBridge.invoke("getNetworkType", {}, () => {
          attemptPlay()
        })
      } else {
        attemptPlay()
      }
    }

    const onReady = () => {
      if (video.paused) {
        attemptPlay()
      } else {
        markReadyIfPlaying()
      }
    }

    const onTimeUpdate = () => {
      if (video.currentTime > 0.05 && !video.paused) {
        setVideoReady(true)
        video.removeEventListener("timeupdate", onTimeUpdate)
      }
    }

    const onVisibilityOrPageShow = () => {
      if (!document.hidden && !modalPausedRef.current) {
        attemptPlay()
      }
    }

    const onModalToggle = (event: Event) => {
      const open = Boolean((event as CustomEvent<{ open?: boolean }>).detail?.open)
      modalPausedRef.current = open
      if (open) {
        video.pause()
      } else {
        attemptPlay()
      }
    }

    // Unlock autoplay on first user interaction (essential for iOS/iPadOS Low Power Mode & strict WebViews)
    const gestureEvents = ["touchstart", "pointerdown", "click"] as const
    const removeGestureListeners = () => {
      gestureEvents.forEach((evt) => {
        window.removeEventListener(evt, onUserGesture, true)
      })
    }
    const onUserGesture = () => {
      attemptPlay()
      if (!video.paused) {
        removeGestureListeners()
      }
    }

    const onPlaying = () => {
      if (disposed) return
      setVideoReady(true)
      removeGestureListeners()
    }

    video.addEventListener("loadedmetadata", onReady)
    video.addEventListener("loadeddata", onReady)
    video.addEventListener("canplay", onReady)
    video.addEventListener("playing", onPlaying)
    video.addEventListener("timeupdate", onTimeUpdate)
    document.addEventListener("WeixinJSBridgeReady", triggerWeixinPlay, false)
    document.addEventListener("visibilitychange", onVisibilityOrPageShow)
    window.addEventListener("pageshow", onVisibilityOrPageShow)
    window.addEventListener(HERO_MODAL_EVENT, onModalToggle)
    gestureEvents.forEach((evt) => {
      window.addEventListener(evt, onUserGesture, { passive: true, capture: true })
    })

    // Trigger immediately on mount (and via WeixinJSBridge if already injected)
    if (window.WeixinJSBridge) {
      triggerWeixinPlay()
    } else {
      attemptPlay()
    }

    return () => {
      disposed = true
      video.removeEventListener("loadedmetadata", onReady)
      video.removeEventListener("loadeddata", onReady)
      video.removeEventListener("canplay", onReady)
      video.removeEventListener("playing", onPlaying)
      video.removeEventListener("timeupdate", onTimeUpdate)
      document.removeEventListener("WeixinJSBridgeReady", triggerWeixinPlay, false)
      document.removeEventListener("visibilitychange", onVisibilityOrPageShow)
      window.removeEventListener("pageshow", onVisibilityOrPageShow)
      window.removeEventListener(HERO_MODAL_EVENT, onModalToggle)
      removeGestureListeners()
    }
  }, [videoSrc])

  const handleVideoError = () => {
    if (videoSrc !== FALLBACK_LOOP_SRC) {
      setVideoSrc(FALLBACK_LOOP_SRC)
    }
  }

  return (
    <div className="relative isolate z-0 aspect-[16/10] w-full overflow-hidden bg-neutral-950 md:absolute md:inset-0 md:-z-20 md:aspect-auto">
      <video
        ref={videoRef}
        src={videoSrc}
        poster={PROFILE.showreel.posterSrc}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        disablePictureInPicture
        disableRemotePlayback
        onError={handleVideoError}
        {...BG_VIDEO_EXTRA_ATTRS}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[56%_46%] motion-reduce:hidden md:object-[62%_center] lg:left-[6%] lg:object-[64%_center]"
      />
      <img
        src={PROFILE.showreel.posterSrc}
        alt="Yang Zongye 三维产品动态作品主视觉"
        loading="eager"
        className={`pointer-events-none absolute inset-0 z-10 h-full w-full object-cover object-[56%_46%] transition-opacity duration-500 md:object-[62%_center] lg:left-[6%] lg:object-[64%_center] ${
          videoReady ? "opacity-0" : "opacity-100"
        }`}
      />
      {/* Mobile-only bottom dissolve so the 16:10 video melts cleanly into the dark card body */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 bg-[linear-gradient(180deg,rgba(8,8,8,0.16)_0%,transparent_30%,rgba(8,8,8,0.68)_78%,#080808_100%)] md:hidden"
      />
    </div>
  )
}

export function HeroCtaActions() {
  const [showreelOpen, setShowreelOpen] = React.useState(false)
  const [portalRoot, setPortalRoot] = React.useState<HTMLElement | null>(null)
  const showreelVideoRef = React.useRef<HTMLVideoElement>(null)
  const { showreel, resumePdf } = PROFILE
  const activeVideoSrc = showreel.ready ? showreel.src : showreel.previewLoopSrc
  const activeHlsSrc = showreel.ready ? showreel.hlsSrc : undefined

  React.useEffect(() => {
    setPortalRoot(document.body)
  }, [])

  React.useEffect(() => {
    window.dispatchEvent(new CustomEvent(HERO_MODAL_EVENT, { detail: { open: showreelOpen } }))
    return () => {
      if (showreelOpen) {
        window.dispatchEvent(new CustomEvent(HERO_MODAL_EVENT, { detail: { open: false } }))
      }
    }
  }, [showreelOpen])

  React.useEffect(() => {
    if (!showreelOpen) return
    const prevOverflow = document.body.style.overflow
    const prevPaddingRight = document.body.style.paddingRight
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
    document.body.style.overflow = "hidden"
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowreelOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      document.body.style.overflow = prevOverflow
      document.body.style.paddingRight = prevPaddingRight
    }
  }, [showreelOpen])

  React.useEffect(() => {
    if (!showreelOpen) return
    const video = showreelVideoRef.current
    if (!video) return

    const cleanup = attachVideoSource(video, {
      hlsSrc: activeHlsSrc,
      mp4Src: activeVideoSrc,
      autoPlay: true,
      mutedFallbackOnAutoplayBlock: true,
    })

    const onWeixinReady = () => {
      video.play().catch(() => {})
    }
    document.addEventListener("WeixinJSBridgeReady", onWeixinReady, false)

    return () => {
      document.removeEventListener("WeixinJSBridgeReady", onWeixinReady, false)
      cleanup()
    }
  }, [showreelOpen, activeHlsSrc, activeVideoSrc])

  return (
    <>
      <div className="mt-5 flex w-full flex-col gap-2.5 sm:mt-7 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 lg:mt-8">
        <button
          type="button"
          onClick={() => setShowreelOpen(true)}
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-black shadow-lg outline-none hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/60 active:scale-[0.98] sm:h-10 sm:w-auto"
        >
          <Play className="size-3.5 fill-black" aria-hidden="true" />
          观看 Showreel（{showreel.durationLabel}）
        </button>

        <a
          href={resumePdf}
          download="Yang-Zongye-Resume.pdf"
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-white/35 bg-white/10 px-5 text-sm font-medium text-white backdrop-blur-md outline-none hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/50 active:scale-[0.98] sm:h-10 sm:w-auto"
        >
          <Download className="size-4" aria-hidden="true" />
          下载简历 PDF
        </a>
      </div>

      {portalRoot &&
        createPortal(
          <AnimatePresence>
            {showreelOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                role="dialog"
                aria-modal="true"
                aria-label="Yang Zongye Showreel"
                className="fixed inset-0 z-[100] flex items-center justify-center overscroll-contain bg-black/85 p-3 sm:p-4 backdrop-blur-md"
                onClick={() => setShowreelOpen(false)}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 10 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="relative max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-white/15 bg-neutral-950 p-3.5 sm:p-6 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-4 flex items-start justify-between gap-4">
                    <div className="min-w-0 text-left">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-white">
                          {PROFILE.name} · Showreel ({showreel.durationLabel})
                        </h3>
                        {showreel.ready ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                            <Sparkles className="size-3" />
                            1080P 有声精选混剪 · 30fps
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                            <Sparkles className="size-3" />
                            完整版剪辑中 · 当前为静音高光预览
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-white/65">
                        {showreel.ready
                          ? "智能硬件发布片、机械拆解与 3D + AI 镜头精选。"
                          : "完整版剪辑中，可先预览核心镜头或浏览精选案例。"}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowreelOpen(false)}
                      aria-label="关闭 Showreel 弹窗"
                      className="shrink-0 cursor-pointer rounded-full border border-white/20 p-1.5 text-white/80 hover:bg-white/15 hover:text-white transition"
                    >
                      <X className="size-4" />
                    </button>
                  </div>

                  <div className="relative aspect-video max-h-[60dvh] w-full overflow-hidden rounded-xl border border-white/10 bg-black">
                    <video
                      ref={showreelVideoRef}
                      poster={showreel.posterSrc}
                      controls
                      autoPlay
                      loop={!showreel.ready}
                      muted={!showreel.ready}
                      playsInline
                      {...WECHAT_INLINE_ATTRS}
                      className="h-full w-full object-contain"
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-white/60">
                      所有商业片均独立负责动画、灯光材质、渲染与合成（产品模型由 ID 部门提供）。
                    </p>
                    <div className="flex items-center gap-2">
                      <a
                        href="#work"
                        onClick={() => setShowreelOpen(false)}
                        className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black hover:bg-white/90 transition"
                      >
                        浏览完整精选案例
                        <ArrowDownRight className="size-3.5" />
                      </a>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          portalRoot
        )}
    </>
  )
}
