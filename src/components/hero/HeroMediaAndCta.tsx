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
} as Record<string, string>

export function HeroBackgroundVideo() {
  const videoRef = React.useRef<HTMLVideoElement>(null)
  const [videoReady, setVideoReady] = React.useState(false)

  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const video = videoRef.current
    if (!video || mq.matches) return

    video.muted = true
    if (!video.paused && video.readyState >= 2) {
      setVideoReady(true)
    }
    const playPromise = video.play()
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          setVideoReady(true)
        })
        .catch(() => {
          // Fallback silently to poster image if WebView blocks autoplay
        })
    }
  }, [])

  return (
    <>
      <img
        src={PROFILE.showreel.posterSrc}
        alt="Yang Zongye 三维产品动态作品主视觉"
        className="absolute inset-0 -z-20 h-[60%] w-full object-cover object-[64%_center] sm:h-[80%] lg:left-[6%] lg:h-full"
        loading="eager"
      />
      <video
        ref={videoRef}
        src={PROFILE.showreel.previewLoopSrc}
        poster={PROFILE.showreel.posterSrc}
        muted
        loop
        playsInline
        preload="auto"
        onPlaying={() => setVideoReady(true)}
        {...WECHAT_INLINE_ATTRS}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 -z-20 h-[60%] w-full object-cover object-[64%_center] transition-opacity duration-700 motion-reduce:hidden sm:h-[80%] lg:left-[6%] lg:h-full ${
          videoReady ? "opacity-100" : "opacity-0"
        }`}
      />
    </>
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
      <div className="mt-6 flex w-full flex-col gap-2.5 sm:mt-8 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <button
          type="button"
          onClick={() => setShowreelOpen(true)}
          className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-black shadow-lg outline-none hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/60 active:scale-[0.98] sm:w-auto"
        >
          <Play className="size-3.5 fill-black" aria-hidden="true" />
          观看 Showreel（{showreel.durationLabel}）
        </button>

        <a
          href={resumePdf}
          download="Yang-Zongye-Resume.pdf"
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-white/35 bg-white/10 px-5 text-sm font-medium text-white backdrop-blur-md outline-none hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/50 active:scale-[0.98] sm:w-auto"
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
                className="fixed inset-0 z-[100] flex items-center justify-center overscroll-contain bg-black/85 p-4 backdrop-blur-md"
                onClick={() => setShowreelOpen(false)}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 10 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="relative w-full max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-neutral-950 p-4 sm:p-6 shadow-2xl"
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

                  <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black">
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
