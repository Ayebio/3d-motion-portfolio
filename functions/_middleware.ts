interface KVNamespaceLike {
  get(key: string): Promise<string | null>
}

interface Env {
  /**
   * 免密开关（总开关）：
   * - "true" / "1" / "on"：开启全站口令锁
   * - "false" / "0" / "off" 或未配置：免密开放（默认）
   */
  PORTFOLIO_LOCK_ENABLED?: string
  /**
   * 允许的访问码列表，支持英文逗号分隔多个口令（大小写不敏感），例如：
   * "ay2026" 或 "ay2026,byte26,dji26"
   * 开启口令锁但留空时，表示彻底闭站（拒绝所有访问）。
   */
  PORTFOLIO_ACCESS_CODES?: string
  /**
   * 可选：Cookie 签名密钥（不填则自动基于访问码派生）
   */
  PORTFOLIO_COOKIE_SECRET?: string
  /**
   * 可选：免密 Cookie 有效天数（默认 14 天）
   */
  PORTFOLIO_COOKIE_DAYS?: string
  /**
   * 可选：Cloudflare KV 绑定（若配置了 KV，则优先读取 KV 中的 lock_enabled / access_codes，
   * 可实现改口令/开关 1 秒全网实时生效、无需重新部署）
   */
  PORTFOLIO_GATE_KV?: KVNamespaceLike
}

interface PagesContext {
  request: Request
  env: Env
  next: () => Promise<Response>
}

interface GateConfig {
  enabled: boolean
  codes: string[]
  secret: string
  cookieMaxAgeSeconds: number
}

interface SessionPayload {
  v: 1
  cid: string
  exp: number
}

const COOKIE_NAME = "ayebioo_gate"
const UNLOCK_PATH = "/__gate/unlock"
const LOGOUT_PATH = "/__gate/logout"
const FALLBACK_SALT = "ayebioo-portfolio-gate-v1"
const PUBLIC_PATHS = new Set(["/favicon.ico", "/favicon.svg", "/robots.txt"])

const NON_HTML_EXTENSIONS = new Set([
  ".mp4",
  ".m3u8",
  ".ts",
  ".webm",
  ".mov",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
  ".svg",
  ".ico",
  ".avif",
  ".css",
  ".js",
  ".mjs",
  ".json",
  ".map",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".pdf",
  ".xml",
  ".txt",
])

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function parseBooleanFlag(value: string | null | undefined): boolean {
  if (!value) return false
  const normalized = value.trim().toLowerCase()
  return normalized === "true" || normalized === "1" || normalized === "on" || normalized === "yes"
}

function normalizeCode(raw: string): string {
  return raw.trim().toLowerCase()
}

function parseCodes(raw: string | null | undefined): string[] {
  if (!raw) return []
  const seen = new Set<string>()
  for (const part of raw.split(/[,，\r\n]+/)) {
    const code = normalizeCode(part)
    if (code) seen.add(code)
  }
  return Array.from(seen)
}

function parseCookieMaxAge(raw: string | undefined): number {
  const days = Number.parseInt((raw ?? "").trim(), 10)
  const validDays = Number.isFinite(days) && days > 0 && days <= 365 ? days : 14
  return validDays * 86400
}

async function resolveGateConfig(env: Env): Promise<GateConfig> {
  let enabledRaw = env.PORTFOLIO_LOCK_ENABLED
  let codesRaw = env.PORTFOLIO_ACCESS_CODES

  if (env.PORTFOLIO_GATE_KV) {
    try {
      const [kvEnabled, kvCodes] = await Promise.all([
        env.PORTFOLIO_GATE_KV.get("lock_enabled"),
        env.PORTFOLIO_GATE_KV.get("access_codes"),
      ])
      if (kvEnabled !== null) enabledRaw = kvEnabled
      if (kvCodes !== null) codesRaw = kvCodes
    } catch {
      // KV 读取异常时回退到环境变量，避免阻断正常判断
    }
  }

  const enabled = parseBooleanFlag(enabledRaw)
  const codes = parseCodes(codesRaw)
  const secretSource = (env.PORTFOLIO_COOKIE_SECRET ?? "").trim()
  const secret = secretSource
    ? `${FALLBACK_SALT}:${secretSource}`
    : `${FALLBACK_SALT}:${codes.join("|")}`

  return {
    enabled,
    codes,
    secret,
    cookieMaxAgeSeconds: parseCookieMaxAge(env.PORTFOLIO_COOKIE_DAYS),
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ""
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const base64 = input.replace(/-/g, "+").replace(/_/g, "/")
    const padLen = (4 - (base64.length % 4)) % 4
    const padded = base64 + "=".repeat(padLen)
    const binary = atob(padded)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i)
    }
    return bytes
  } catch {
    return null
  }
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(input))
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

async function codeFingerprint(normalizedCode: string): Promise<string> {
  const hex = await sha256Hex(`${FALLBACK_SALT}:code:${normalizedCode}`)
  return hex.slice(0, 24)
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  )
}

async function createSessionToken(normalizedCode: string, config: GateConfig): Promise<string> {
  const payload: SessionPayload = {
    v: 1,
    cid: await codeFingerprint(normalizedCode),
    exp: Math.floor(Date.now() / 1000) + config.cookieMaxAgeSeconds,
  }
  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify(payload)))
  const key = await importHmacKey(config.secret)
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payloadB64))
  return `${payloadB64}.${toBase64Url(new Uint8Array(signature))}`
}

async function verifySessionToken(token: string | null, config: GateConfig): Promise<boolean> {
  if (!token || config.codes.length === 0) return false
  const dotIndex = token.indexOf(".")
  if (dotIndex <= 0 || dotIndex !== token.lastIndexOf(".")) return false

  const payloadB64 = token.slice(0, dotIndex)
  const sigB64 = token.slice(dotIndex + 1)
  const sigBytes = fromBase64Url(sigB64)
  const payloadBytes = fromBase64Url(payloadB64)
  if (!sigBytes || !payloadBytes) return false

  const key = await importHmacKey(config.secret)
  const validSig = await crypto.subtle.verify(
    "HMAC",
    key,
    sigBytes,
    encoder.encode(payloadB64),
  )
  if (!validSig) return false

  let payload: SessionPayload
  try {
    payload = JSON.parse(decoder.decode(payloadBytes)) as SessionPayload
  } catch {
    return false
  }

  if (payload.v !== 1 || typeof payload.cid !== "string" || typeof payload.exp !== "number") {
    return false
  }
  if (payload.exp <= Math.floor(Date.now() / 1000)) {
    return false
  }

  // 确认该 Cookie 对应的口令仍在当前有效列表内（改密码或删掉某个口令后立即失效）
  const activeFingerprints = await Promise.all(config.codes.map(codeFingerprint))
  return activeFingerprints.includes(payload.cid)
}

function getCookieValue(request: Request, name: string): string | null {
  const header = request.headers.get("Cookie")
  if (!header) return null
  for (const part of header.split(";")) {
    const trimmed = part.trim()
    if (!trimmed.startsWith(`${name}=`)) continue
    return trimmed.slice(name.length + 1)
  }
  return null
}

function buildSessionCookie(token: string, maxAgeSeconds: number, isHttps: boolean): string {
  const attrs = [
    `${COOKIE_NAME}=${token}`,
    "Path=/",
    `Max-Age=${maxAgeSeconds}`,
    "HttpOnly",
    "SameSite=Lax",
  ]
  if (isHttps) attrs.push("Secure")
  return attrs.join("; ")
}

function buildClearCookie(isHttps: boolean): string {
  const attrs = [
    `${COOKIE_NAME}=`,
    "Path=/",
    "Max-Age=0",
    "HttpOnly",
    "SameSite=Lax",
  ]
  if (isHttps) attrs.push("Secure")
  return attrs.join("; ")
}

function sanitizeNextPath(raw: string | null | undefined): string {
  if (!raw) return "/"
  const trimmed = raw.trim()
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return "/"
  }
  if (trimmed === UNLOCK_PATH || trimmed === LOGOUT_PATH) {
    return "/"
  }
  return trimmed
}

function isLikelyAssetRequest(request: Request, pathname: string): boolean {
  const lowerPath = pathname.toLowerCase()
  const dotIndex = lowerPath.lastIndexOf(".")
  if (dotIndex !== -1) {
    const ext = lowerPath.slice(dotIndex)
    if (NON_HTML_EXTENSIONS.has(ext)) return true
  }
  if (
    lowerPath.startsWith("/_astro/") ||
    lowerPath.startsWith("/videos/") ||
    lowerPath.startsWith("/thumbnails/") ||
    lowerPath.startsWith("/qr/") ||
    lowerPath.startsWith("/breakdowns/")
  ) {
    return true
  }
  const accept = request.headers.get("Accept") ?? ""
  if (accept && !accept.includes("text/html") && !accept.includes("*/*")) {
    return true
  }
  return false
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

function renderGatePage(options: {
  nextPath: string
  errorMessage?: string
  closed?: boolean
}): Response {
  const { nextPath, errorMessage = "", closed = false } = options
  const safeNext = escapeHtml(nextPath)
  const safeError = escapeHtml(errorMessage)

  const html = `<!doctype html>
<html lang="zh-CN" class="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="robots" content="noindex, nofollow, noarchive" />
    <meta name="referrer" content="no-referrer" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="作品集访问验证" />
    <meta property="og:description" content="当前作品集仅限受邀访问，请输入访问码查看。" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="icon" type="image/x-icon" href="/favicon.ico" />
    <title>作品集访问验证</title>
    <style>
      :root {
        color-scheme: dark;
      }
      * {
        box-sizing: border-box;
      }
      html, body {
        margin: 0;
        padding: 0;
        min-height: 100dvh;
        background: linear-gradient(180deg, rgb(8 8 8), rgb(13 13 13) 46%, rgb(8 8 8));
        color: rgb(242 242 240);
        font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", "Noto Sans SC", sans-serif;
        -webkit-font-smoothing: antialiased;
      }
      body {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: max(24px, env(safe-area-inset-top)) 20px max(24px, env(safe-area-inset-bottom));
      }
      .card {
        width: 100%;
        max-width: 392px;
        border-radius: 16px;
        border: 1px solid rgba(255, 255, 255, 0.11);
        background: rgba(20, 20, 20, 0.86);
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        padding: 32px 26px 28px;
        box-shadow: 0 24px 72px rgba(0, 0, 0, 0.65);
      }
      .eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        font-size: 11px;
        letter-spacing: 0.16em;
        text-transform: uppercase;
        color: rgba(255, 255, 255, 0.5);
        margin-bottom: 14px;
      }
      .eyebrow svg {
        width: 13px;
        height: 13px;
        opacity: 0.75;
      }
      h1 {
        margin: 0 0 8px;
        font-size: 20px;
        font-weight: 600;
        letter-spacing: -0.01em;
        color: rgba(255, 255, 255, 0.96);
      }
      .desc {
        margin: 0 0 24px;
        font-size: 13px;
        line-height: 1.65;
        color: rgba(255, 255, 255, 0.58);
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .input {
        width: 100%;
        height: 46px;
        border-radius: 10px;
        border: 1px solid rgba(255, 255, 255, 0.15);
        background: rgba(8, 8, 8, 0.85);
        color: rgb(246 246 244);
        padding: 0 14px;
        font-size: 16px;
        letter-spacing: 0.14em;
        text-align: center;
        outline: none;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
      }
      .input::placeholder {
        letter-spacing: 0.04em;
        color: rgba(255, 255, 255, 0.3);
        font-size: 14px;
      }
      .input:focus {
        border-color: rgba(255, 255, 255, 0.48);
        box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.08);
      }
      .btn {
        width: 100%;
        height: 44px;
        border-radius: 10px;
        border: none;
        background: rgb(238 238 235);
        color: rgb(12 12 12);
        font-size: 14px;
        font-weight: 600;
        letter-spacing: 0.02em;
        cursor: pointer;
        transition: opacity 0.2s ease, transform 0.15s ease;
      }
      .btn:hover {
        opacity: 0.92;
      }
      .btn:active {
        transform: scale(0.99);
      }
      .btn:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }
      .error {
        min-height: 18px;
        margin: 12px 0 0;
        font-size: 12px;
        line-height: 1.5;
        color: rgb(248 113 113);
        text-align: center;
      }
      .footnote {
        margin-top: 20px;
        padding-top: 16px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        font-size: 11px;
        color: rgba(255, 255, 255, 0.36);
        text-align: center;
        letter-spacing: 0.04em;
      }
      @keyframes shake {
        0%, 100% { transform: translateX(0); }
        20% { transform: translateX(-5px); }
        45% { transform: translateX(5px); }
        70% { transform: translateX(-3px); }
        85% { transform: translateX(3px); }
      }
      .shake {
        animation: shake 0.32s ease;
      }
      @media (prefers-reduced-motion: reduce) {
        .shake { animation: none; }
        .btn, .input { transition: none; }
      }
    </style>
  </head>
  <body>
    <main class="card" id="gate-card">
      <div class="eyebrow">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="4" y="11" width="16" height="10" rx="2"></rect>
          <path d="M8 11V7a4 4 0 0 1 8 0v4"></path>
        </svg>
        <span>PRIVATE ARCHIVE</span>
      </div>
      <h1>${closed ? "暂未对外开放" : "受保护的作品集"}</h1>
      <p class="desc">${
        closed
          ? "当前个人商业视觉作品集已暂时关闭对外访问，如需浏览请联系作者获取最新链接。"
          : "请输入简历中附带的访问码。验证通过后，当前设备将自动保持免密浏览。"
      }</p>
      ${
        closed
          ? ""
          : `<form class="field" id="gate-form" method="post" action="${UNLOCK_PATH}">
        <input type="hidden" name="next" value="${safeNext}" />
        <input
          class="input"
          id="gate-code"
          name="code"
          type="text"
          inputmode="text"
          autocomplete="one-time-code"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          enterkeyhint="go"
          placeholder="输入访问码"
          aria-label="访问码"
          required
          autofocus
        />
        <button class="btn" id="gate-submit" type="submit">进入作品集</button>
      </form>
      <p class="error" id="gate-error" role="alert" aria-live="polite">${safeError}</p>`
      }
      <div class="footnote">Protected Personal Visual Archive</div>
    </main>
    ${
      closed
        ? ""
        : `<script>
      (function () {
        var form = document.getElementById("gate-form");
        var input = document.getElementById("gate-code");
        var btn = document.getElementById("gate-submit");
        var errorEl = document.getElementById("gate-error");
        var card = document.getElementById("gate-card");
        if (!form || !input || !btn || !errorEl) return;

        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var code = (input.value || "").trim();
          if (!code) {
            errorEl.textContent = "请输入访问码";
            input.focus();
            return;
          }
          btn.disabled = true;
          btn.textContent = "验证中...";
          errorEl.textContent = "";

          var body = new URLSearchParams();
          body.set("code", code);
          body.set("next", ${JSON.stringify(nextPath)});

          fetch("${UNLOCK_PATH}", {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
              "Accept": "application/json"
            },
            body: body.toString(),
            credentials: "same-origin"
          })
            .then(function (res) {
              return res.json().then(function (data) {
                return { ok: res.ok, data: data };
              });
            })
            .then(function (result) {
              if (result.ok && result.data && result.data.ok) {
                window.location.replace(result.data.redirectTo || "/");
                return;
              }
              errorEl.textContent = (result.data && result.data.message) || "访问码不正确，请重新输入";
              if (card) {
                card.classList.remove("shake");
                void card.offsetWidth;
                card.classList.add("shake");
              }
              input.select();
              btn.disabled = false;
              btn.textContent = "进入作品集";
            })
            .catch(function () {
              form.submit();
            });
        });
      })();
    </script>`
    }
  </body>
</html>`

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store, no-cache, must-revalidate",
      "Pragma": "no-cache",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "X-Content-Type-Options": "nosniff",
    },
  })
}

async function handleUnlockPost(
  request: Request,
  url: URL,
  config: GateConfig,
): Promise<Response> {
  const isHttps = url.protocol === "https:"
  const wantsJson = (request.headers.get("Accept") ?? "").includes("application/json")
  const contentType = (request.headers.get("Content-Type") ?? "").toLowerCase()

  let rawCode = ""
  let rawNext = "/"

  try {
    if (contentType.includes("application/json")) {
      const data = (await request.json()) as { code?: unknown; next?: unknown }
      rawCode = typeof data.code === "string" ? data.code : ""
      rawNext = typeof data.next === "string" ? data.next : "/"
    } else {
      const form = await request.formData()
      rawCode = String(form.get("code") ?? "")
      rawNext = String(form.get("next") ?? "/")
    }
  } catch {
    rawCode = ""
  }

  const nextPath = sanitizeNextPath(rawNext)
  const submitted = normalizeCode(rawCode)

  if (!config.enabled) {
    if (wantsJson) {
      return Response.json(
        { ok: true, redirectTo: nextPath },
        { headers: { "Cache-Control": "private, no-store" } },
      )
    }
    return new Response(null, {
      status: 302,
      headers: {
        Location: nextPath,
        "Cache-Control": "private, no-store",
      },
    })
  }

  if (config.codes.length === 0) {
    const message = "当前作品集暂未对外开放"
    if (wantsJson) {
      return Response.json(
        { ok: false, message },
        { status: 403, headers: { "Cache-Control": "private, no-store" } },
      )
    }
    return renderGatePage({ nextPath, closed: true })
  }

  if (!submitted || !config.codes.includes(submitted)) {
    const message = "访问码不正确，请检查后重试"
    if (wantsJson) {
      return Response.json(
        { ok: false, message },
        { status: 401, headers: { "Cache-Control": "private, no-store" } },
      )
    }
    return renderGatePage({ nextPath, errorMessage: message })
  }

  const token = await createSessionToken(submitted, config)
  const setCookie = buildSessionCookie(token, config.cookieMaxAgeSeconds, isHttps)

  if (wantsJson) {
    return Response.json(
      { ok: true, redirectTo: nextPath },
      {
        status: 200,
        headers: {
          "Set-Cookie": setCookie,
          "Cache-Control": "private, no-store",
        },
      },
    )
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: nextPath,
      "Set-Cookie": setCookie,
      "Cache-Control": "private, no-store",
    },
  })
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, env, next } = context
  const url = new URL(request.url)
  const pathname = url.pathname
  const isHttps = url.protocol === "https:"

  // 手动退出验证（方便调试重新弹出密码框）
  if (pathname === LOGOUT_PATH) {
    return new Response(null, {
      status: 302,
      headers: {
        Location: "/",
        "Set-Cookie": buildClearCookie(isHttps),
        "Cache-Control": "private, no-store",
      },
    })
  }

  const config = await resolveGateConfig(env)

  // 免密开关关闭时（或未启用），直接放行全站
  if (!config.enabled) {
    // 若用户误点了之前发出的带 ?k= 链接，顺手清掉 URL 上的敏感参数
    if (request.method === "GET" && url.searchParams.has("k")) {
      const cleanUrl = new URL(url.toString())
      cleanUrl.searchParams.delete("k")
      return new Response(null, {
        status: 302,
        headers: {
          Location: `${cleanUrl.pathname}${cleanUrl.search}`,
          "Cache-Control": "private, no-store",
        },
      })
    }
    return next()
  }

  // 基础图标与 robots.txt 放行
  if (PUBLIC_PATHS.has(pathname)) {
    return next()
  }

  // 表单提交解锁接口
  if (pathname === UNLOCK_PATH) {
    if (request.method === "POST") {
      return handleUnlockPost(request, url, config)
    }
    return new Response(null, {
      status: 302,
      headers: { Location: "/", "Cache-Control": "private, no-store" },
    })
  }

  // 1. 优先处理带 ?k=xxxx 参数的免密直达链接
  if (request.method === "GET" && url.searchParams.has("k")) {
    const queryCode = normalizeCode(url.searchParams.get("k") ?? "")
    const cleanUrl = new URL(url.toString())
    cleanUrl.searchParams.delete("k")
    const cleanTarget = sanitizeNextPath(`${cleanUrl.pathname}${cleanUrl.search}`)

    if (queryCode && config.codes.includes(queryCode)) {
      const token = await createSessionToken(queryCode, config)
      return new Response(null, {
        status: 302,
        headers: {
          Location: cleanTarget,
          "Set-Cookie": buildSessionCookie(token, config.cookieMaxAgeSeconds, isHttps),
          "Cache-Control": "private, no-store",
        },
      })
    }

    if (config.codes.length === 0) {
      return renderGatePage({ nextPath: cleanTarget, closed: true })
    }

    return renderGatePage({
      nextPath: cleanTarget,
      errorMessage: "访问链接已失效或访问码不正确，请重新输入",
    })
  }

  // 2. 校验已有免密 Cookie
  const cookieToken = getCookieValue(request, COOKIE_NAME)
  const isAuthorized = await verifySessionToken(cookieToken, config)

  if (isAuthorized) {
    const response = await next()
    const contentType = (response.headers.get("Content-Type") ?? "").toLowerCase()
    // HTML 页面不走共享/磁盘缓存，确保后台改密码后刷新立刻失效
    if (contentType.includes("text/html")) {
      const headers = new Headers(response.headers)
      headers.set("Cache-Control", "private, no-store, no-cache, must-revalidate")
      headers.set("X-Robots-Tag", "noindex, nofollow, noarchive")
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      })
    }
    return response
  }

  // 3. 未通过验证：静态媒体/资源返回 403，页面请求返回极简黑底密码页
  if (isLikelyAssetRequest(request, pathname)) {
    return new Response("Forbidden", {
      status: 403,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "private, no-store",
      },
    })
  }

  const nextPath = sanitizeNextPath(`${url.pathname}${url.search}`)
  return renderGatePage({
    nextPath,
    closed: config.codes.length === 0,
  })
}
