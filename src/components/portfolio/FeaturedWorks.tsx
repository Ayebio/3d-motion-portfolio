import * as React from "react"
import { ArrowUpRight, Images, Play, X } from "lucide-react"

import type { PortfolioProject } from "@/data/projects"
import { attachVideoSource } from "@/lib/hls"

interface FeaturedWorksProps {
  projects: PortfolioProject[]
  total: number
  studies: string[]
}

function imageUrl(project: PortfolioProject, index = 0) {
  const { src } = project.images[index]
  return typeof src === "string" ? src : src.src
}

export function FeaturedWorks({ projects, total, studies }: FeaturedWorksProps) {
  const dialog = React.useRef<HTMLDialogElement>(null)
  const player = React.useRef<HTMLVideoElement>(null)
  const cleanupPlayer = React.useRef<(() => void) | null>(null)
  const [active, setActive] = React.useState<PortfolioProject | null>(null)
  const [poster, setPoster] = React.useState(0)

  React.useEffect(() => {
    return () => {
      cleanupPlayer.current?.()
      cleanupPlayer.current = null
    }
  }, [])

  React.useEffect(() => {
    if (!active?.videoSrc && !active?.hlsSrc) return
    const resume = () => player.current?.play().catch(() => {})
    document.addEventListener("WeixinJSBridgeReady", resume)
    return () => document.removeEventListener("WeixinJSBridgeReady", resume)
  }, [active])

  function open(project: PortfolioProject) {
    cleanupPlayer.current?.()
    cleanupPlayer.current = null
    setActive(project)
    setPoster(0)
    window.dispatchEvent(new CustomEvent("portfolio:video-modal-toggle", { detail: { open: true } }))
    dialog.current?.showModal()
    const video = player.current
    if (!video || (!project.hlsSrc && !project.videoSrc)) return

    // Keep play() in the tap handler for iOS and WeChat.
    video.muted = false
    cleanupPlayer.current = attachVideoSource(video, {
      hlsSrc: project.hlsSrc,
      mp4Src: project.videoSrc,
      autoPlay: true,
      mutedFallbackOnAutoplayBlock: true,
    })
  }

  function close() {
    cleanupPlayer.current?.()
    cleanupPlayer.current = null
    setActive(null)
    window.dispatchEvent(new CustomEvent("portfolio:video-modal-toggle", { detail: { open: false } }))
  }

  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-6 sm:gap-y-10">
      {projects.map((project, i) => {
        const lead = i === 0
        const study = studies.includes(project.slug)
        const href = `/projects/${project.slug}`
        const Icon = project.videoSrc ? Play : Images
        return (
          <article key={project.slug} className={lead ? "col-span-2 overflow-hidden rounded-2xl border border-border bg-card md:grid md:grid-cols-[1.45fr_1fr] lg:grid-cols-[2fr_1fr]" : "min-w-0"}>
            <button
              type="button"
              aria-label={`${project.videoSrc ? "播放" : "查看大图"} ${project.title}`}
              aria-haspopup="dialog"
              onClick={() => open(project)}
              className={`group relative block w-full cursor-pointer overflow-hidden bg-black focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white ${lead ? "aspect-video md:h-full md:min-h-64 lg:min-h-84" : "aspect-video rounded-xl sm:rounded-2xl"}`}
            >
              <img
                src={imageUrl(project)}
                alt={project.title}
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-105"
              />
              <span className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-full border border-white/20 bg-black/60 px-2 py-1 font-mono text-[10px] text-white backdrop-blur-md group-hover:bg-white group-hover:text-black sm:bottom-4 sm:left-4 sm:px-3 sm:py-2 sm:text-xs">
                <Icon className="size-3 sm:size-3.5" fill={project.videoSrc ? "currentColor" : "none"} />
                {project.videoSrc ? project.deliverables?.split(" · ").at(-1) : `${project.images.length} 张`}
              </span>
            </button>
            <div className={lead ? "flex flex-col justify-center p-5 md:p-6 lg:p-8" : "pt-3 sm:pt-4"}>
              {lead && <p className="mb-2.5 font-mono text-xs uppercase tracking-widest text-muted-foreground lg:mb-3">{project.role} / {project.dateLabel}</p>}
              <h3>
                <a href={href} className={`flex items-start justify-between gap-1 font-semibold tracking-tight hover:underline underline-offset-4 ${lead ? "text-xl md:text-2xl lg:text-3xl" : "text-sm leading-snug sm:text-xl"}`}>
                  <span className={lead ? "break-keep" : "text-pretty"}>{project.title}</span>
                  <ArrowUpRight className="mt-0.5 size-4 shrink-0 sm:size-5" />
                </a>
              </h3>
              <p className={lead ? "mt-3 text-sm leading-6 text-muted-foreground" : "mt-1 text-[11px] leading-5 text-muted-foreground sm:text-sm"}>
                {!lead && project.category === "AIGC" && project.client === "iGarden" && (
                  <span className="mr-1.5 inline-block font-medium text-foreground">商业 AIGC</span>
                )}
                {lead ? project.description : project.keywords.join(" · ")}
              </p>
              {study && (
                <a href={`${href}#breakdown`} aria-label={`${project.title} 镜头拆解`} className="mt-2 inline-flex min-h-8 w-fit items-center gap-1.5 text-xs font-medium hover:underline underline-offset-4 sm:mt-3 sm:text-sm">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  镜头拆解
                  <ArrowUpRight className="size-3.5" />
                </a>
              )}
            </div>
          </article>
        )
      })}
      <a href="/archive" className="group flex aspect-video items-end justify-between self-start rounded-xl border border-border bg-card p-3 hover:bg-secondary sm:rounded-2xl sm:p-7">
        <span>
          <span className="mb-1 block font-mono text-[10px] tracking-widest text-muted-foreground sm:mb-3 sm:text-xs">ARCHIVE / {total}</span>
          <span className="text-sm font-semibold sm:text-2xl">全部作品</span>
        </span>
        <ArrowUpRight className="size-5 motion-safe:transition-transform motion-safe:group-hover:-translate-y-1 sm:size-9" />
      </a>

      <dialog
        ref={dialog}
        aria-label={active?.title}
        onClose={close}
        onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close() }}
        className="fixed inset-0 m-auto max-h-[92dvh] w-[94vw] max-w-5xl overflow-y-auto rounded-2xl border border-white/15 bg-neutral-950 text-white backdrop:bg-black/85 backdrop:backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-2 p-3 sm:px-5">
          <h3 className="truncate text-sm font-medium">{active?.title}</h3>
          <div className="flex shrink-0 items-center gap-3 text-xs">
            {active && <a href={`/projects/${active.slug}`} onClick={() => dialog.current?.close()} className="hover:underline">项目详情 ↗</a>}
            <button type="button" aria-label="关闭预览" onClick={() => dialog.current?.close()} className="rounded-full border border-white/20 p-2 hover:bg-white/15"><X className="size-4" /></button>
          </div>
        </div>
        <video
          ref={player}
          controls
          playsInline
          preload="none"
          {...{ "webkit-playsinline": "true", "x5-playsinline": "true", "x5-video-player-type": "h5-page" }}
          className={active?.videoSrc ? "aspect-video max-h-[75dvh] w-full bg-black" : "hidden"}
        />
        {active && !active.videoSrc && (
          <div>
            <img src={imageUrl(active, poster)} alt={active.images[poster].alt} className="max-h-[62dvh] w-full object-contain" />
            <div className="flex justify-center gap-3 py-3">
              {active.images.map((image, index) => (
                <button key={image.alt} type="button" aria-pressed={index === poster} onClick={() => setPoster(index)} className="rounded-full border border-white/20 px-4 py-2 text-xs aria-pressed:bg-white aria-pressed:text-black">
                  版本 {index + 1}
                </button>
              ))}
            </div>
          </div>
        )}
      </dialog>
    </div>
  )
}
