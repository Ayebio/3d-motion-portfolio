import * as React from "react"
import { Check, Copy, Mail, MessageSquare, MapPin, Clock } from "lucide-react"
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
        <p className="text-balance text-xs font-medium tracking-wide text-muted-foreground sm:tracking-[0.12em]">
          {PROFILE.title} · {PROFILE.location}
        </p>
        <h1 className="mt-3 text-balance text-[1.75rem] font-bold tracking-tight text-foreground sm:mt-4 sm:text-5xl leading-[1.2] sm:leading-[1.15]">
          期待新的工作机会
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:mt-6 sm:text-base">
          我是杨宗烨，正在寻找产品视觉导演、三维与 AI 动态设计方向的全职机会。欢迎招聘负责人和设计团队通过微信或邮件联系我，交流岗位需求或安排面试。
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
            <p className="font-medium text-foreground">意向城市</p>
            <p className="mt-0.5">广州 / 深圳 / 东莞</p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <Clock className="size-4 shrink-0 text-primary" />
          <div>
            <p className="font-medium text-foreground">消息回复</p>
            <p className="mt-0.5">工作日 24 小时内及时回复</p>
          </div>
        </div>
      </div>
    </div>
  )
}
