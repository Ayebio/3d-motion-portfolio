import * as React from "react"
import { Archive, Check, Copy, Mail, MapPin, MessageSquare } from "lucide-react"
import { PROFILE } from "@/data/profile"

const WECHAT_ID = "yzy18476923155"
const EMAIL = "2872594253@qq.com"

export function ContactInfo() {
  const [copiedType, setCopiedType] = React.useState<string | null>(null)

  const copyToClipboard = (text: string, type: string) => {
    navigator.clipboard.writeText(text)
    setCopiedType(type)
    setTimeout(() => setCopiedType(null), 2500)
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-muted-foreground sm:text-xs sm:tracking-[0.26em]">
          Personal Visual Archive / 个人商业视觉作品归档
        </p>
        <h1 className="mt-3 text-balance text-[1.75rem] font-bold tracking-tight text-foreground sm:mt-4 sm:text-5xl leading-[1.2] sm:leading-[1.15]">
          交流与联系
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:mt-6 sm:text-base">
          这里是杨宗烨的个人商业视觉作品归档（Personal Visual Archive），整理了近年来在智能硬件产品发布片、三维动态视觉与 3D + AI 工作流方面的已公开发布作品与个人视觉实验。欢迎同行交流、技术探讨或通过微信与邮件联系。
        </p>
      </div>

      {/* Direct Contact Cards */}
      <div className="grid gap-3 sm:grid-cols-2">
        {/* WeChat Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card/80 p-4 backdrop-blur-xl transition hover:border-foreground/30">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <MessageSquare className="size-3.5 text-emerald-500" />
              微信直连
            </span>
            <button
              type="button"
              onClick={() => copyToClipboard(WECHAT_ID, "wechat")}
              className="flex items-center gap-1 rounded-sm px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/10 transition"
            >
              {copiedType === "wechat" ? (
                <>
                  <Check className="size-3 text-emerald-500" />
                  <span className="text-emerald-500">已复制</span>
                </>
              ) : (
                <>
                  <Copy className="size-3" />
                  复制微信号
                </>
              )}
            </button>
          </div>
          <p className="mt-3 text-sm font-semibold text-foreground font-mono break-all">
            {WECHAT_ID}
          </p>
        </div>

        {/* Email Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card/80 p-4 backdrop-blur-xl transition hover:border-foreground/30">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Mail className="size-3.5" />
              电子邮箱
            </span>
            <button
              type="button"
              onClick={() => copyToClipboard(EMAIL, "email")}
              className="flex items-center gap-1 rounded-sm px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/10 transition"
            >
              {copiedType === "email" ? (
                <>
                  <Check className="size-3 text-emerald-500" />
                  <span className="text-emerald-500">已复制</span>
                </>
              ) : (
                <>
                  <Copy className="size-3" />
                  复制邮箱
                </>
              )}
            </button>
          </div>
          <a
            href={`mailto:${EMAIL}`}
            className="mt-3 text-sm font-semibold text-foreground hover:underline break-all"
          >
            {EMAIL}
          </a>
        </div>
      </div>

      {/* Meta Specs */}
      <div className="grid grid-cols-1 gap-3.5 border-t border-border/60 pt-5 text-xs text-muted-foreground sm:grid-cols-2 sm:gap-4 sm:pt-6">
        <div className="flex items-start gap-2">
          <MapPin className="size-4 shrink-0 text-primary" />
          <div>
            <p className="font-medium text-foreground">常驻城市</p>
            <p className="mt-0.5">{PROFILE.location}</p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <Archive className="size-4 shrink-0 text-primary" />
          <div>
            <p className="font-medium text-foreground">归档说明</p>
            <p className="mt-0.5">仅收录已公开发布的商业影像与个人视觉实验</p>
          </div>
        </div>
      </div>
    </div>
  )
}
