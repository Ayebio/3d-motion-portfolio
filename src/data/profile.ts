import { resolveHlsUrl, resolveVideoUrl } from "@/lib/media"

export interface ExperienceItem {
  period: string
  company: string
  role: string
  location: string
  summary: string
  highlights: string[]
}

export interface CoreStrengthItem {
  index: string
  title: string
  subtitle: string
  description: string
  metric: string
}

export interface SkillPipelineItem {
  title: string
  englishTitle: string
  summary: string
  items: string[]
}

export const PROFILE = {
  name: "Yang Zongye",
  title: "资深三维动态设计师｜智能硬件 · 产品视觉 · 3D + AI",
  archiveTagline: "Personal Visual Archive · 个人商业视觉作品归档",
  location: "广东 · 广州",
  wechat: "yzy18476923155",
  email: "2872594253@qq.com",
  xiaohongshuId: "1423352552",
  /**
   * Showreel 配置：
   * 剪完 90s 完整版 Showreel 后，直接放至 public/videos/showreel.mp4 并把 ready 改为 true 即可无缝切换。
   */
  showreel: {
    ready: true,
    src: resolveVideoUrl("/videos/showreel.mp4"),
    hlsSrc: resolveHlsUrl("/hls/showreel-v4/master.m3u8"),
    previewLoopSrc: resolveVideoUrl("/videos/hero-loop.mp4?v=2"),
    animatedFallbackSrc: "/thumbnails/hero-loop.webp",
    posterSrc: "/thumbnails/hero-poster.jpg",
    durationLabel: "68s",
  },
  footerPipeline: "Cinema 4D / Redshift / PFTrack / After Effects / DaVinci Resolve / 3D + AI Workflow",
} as const

export const EXPERIENCES: ExperienceItem[] = [
  {
    period: "2023.06 - 至今",
    company: "广州菲亚兰德科技股份有限公司",
    role: "三维视频设计师 / 视频创意主导",
    location: "广州",
    summary:
      "负责 Fairland、iGarden 和 Aquark 的海外新品发布片与国际展会影像。",
    highlights: [
      "独立交付 10+ 款热泵、机器人及中控产品的首发影片，以及 CES、IEW 等展会主视觉",
      "为吉尼斯世界纪录相关产品制作发布片，用结构拆解与动态标注解释能效、续航和降噪原理",
      "将 AI 场景、PFTrack 摄像机反求与三维产品合成结合，制作周期缩短 40% 以上",
    ],
  },
  {
    period: "2022.06 - 2023.06",
    company: "顺德陆叁陆创意文化有限公司",
    role: "三维动态设计师",
    location: "佛山 · 顺德",
    summary:
      "参与工业及消费硬件的三维广告、结构演示与品牌动态视觉制作。",
    highlights: [
      "根据分镜设计镜头运动，负责材质着色、灯光渲染、后期合成与多规格交付",
    ],
  },
]

export const CORE_STRENGTHS: CoreStrengthItem[] = [
  {
    index: "01",
    title: "独立制作商业产品影片",
    subtitle: "Product Film Production",
    description:
      "从创意分镜到成片交付，基于工业设计团队提供的模型，独立完成动画、灯光材质、渲染与合成。",
    metric: "10+ 款新品首发影片",
  },
  {
    index: "02",
    title: "AI 场景生成与三维合成",
    subtitle: "AI + PFTrack + 3D Compositing",
    description:
      "用 AI 生成人物和生活场景，通过 PFTrack 反求摄像机运动，让三维产品与背景的透视、光影保持一致。",
    metric: "制作周期缩短 40%+",
  },
  {
    index: "03",
    title: "工业结构与原理可视化",
    subtitle: "Technical Visualization",
    description:
      "用爆炸图拆解电机和压缩机，配合透明剖面与流体动画，展示气流路径和换热过程。",
    metric: "近 4 年智能硬件经验",
  },
]

export const SKILL_PIPELINES: SkillPipelineItem[] = [
  {
    title: "三维视效与材质渲染",
    englishTitle: "3D Lookdev & Rendering",
    summary: "模型资产轻量化处理、高精工业材质着色与写实光影表现",
    items: ["Cinema 4D", "Redshift", "粒子模拟", "模型资产轻量化", "高精材质着色"],
  },
  {
    title: "3D + AI 影像制作",
    englishTitle: "Generative 3D + AI Pipeline",
    summary: "使用生成式影像预演分镜、制作人物镜头并延展场景",
    items: ["Midjourney", "Seedance / Kling / HappyWan", "Topaz", "AI 概念分镜生成", "AI 实拍级场景延展", "微表面材质重绘"],
  },
  {
    title: "镜头反求与影视后期",
    englishTitle: "Matchmove & Post-Production",
    summary: "三维产品与实拍/AI 镜头无缝空间匹配、调色与动态信息包装",
    items: ["PFTrack（摄像机反求跟踪）", "After Effects（合成 / 调色 / 动效）", "DaVinci Resolve"],
  },
  {
    title: "全案创意与导演叙事",
    englishTitle: "Creative Direction & Delivery",
    summary: "面向出海市场的新品发布叙事编导与多终端大屏交付",
    items: ["出海新品分镜脚本编导", "工业机械视听节奏把控", "海外多语种社媒适配", "国际展会大屏工程"],
  },
]
