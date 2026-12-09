# tangram-agent-releases

TGA 闭源应用的公开**构建产物**通道，同时承载官网静态页面。

- 各平台 Release 安装包（Windows / macOS / Linux / Android / iOS），供 OTA 检查与下载。
- 官网静态页（`index.html` / `styles.css` / `app.js` / `motion.js`）与 Pages Functions（`/dl/*` 下载加速、`/api/announcements` 公告代理）。

## 官网实现要点

- **视觉基线**：参照 muse.ai 的当代产品站语言 —— 近白底色（`#FCFCFC`）、超大黑体标题、内联表情符号、Meta 蓝（`#0064D4`）主按钮、灰色圆角选择框、居中单列、浅灰分节、极细分割线。
- **进入即首页**：无开场动画、无过场遮罩，HTML 到达即绘制首屏；首屏关键样式内联，`styles.css` 以 `preload` 加载。
- 纯静态、零外部依赖：不使用字体 CDN、不使用前端框架、不引入第三方脚本、无位图背景。
- 动效：首屏逐词上浮、鹿形标志入场、品牌区「七巧板拼合」逐块归位、打字机副标题、终端逐行输出、滚动揭示、浮层视差、卡片倾斜、按钮磁吸、滚动进度条；全部基于 `IntersectionObserver` + `transform/opacity`，单一 `requestAnimationFrame` 队列。
- 性能取舍：整页不使用 `backdrop-filter`（仅顶栏滚动后启用）、无 SVG 位移滤镜、无 canvas 粒子；单页体积约 60 KB（HTML + CSS + 2 个脚本）。
- `prefers-reduced-motion` 下动效全部降级为静态，内容完整可读。
- `_headers` 为 Cloudflare Pages 缓存与安全策略；HTML 短缓存并校验，CSS/JS 10 分钟缓存。

下载链接固定指向 `releases/latest`，发版时无需改动官网，页面不展示版本号，只读取安装包大小与构建日期。
更新公告固定为「已修复已知问题」。

## 品牌资产（`assets/brand/`）

全部由用户提供的原始标志（1920×1920 位图）矢量描摹生成，无第三方素材。

| 文件 | 用途 |
| --- | --- |
| `mark.svg` | 鹿形主标记，`currentColor`，导航 / 首屏 / 页脚内联引用 |
| `logo.svg` | 鹿形 + `Tangram` 字标纵向锁定组合 |
| `logo-horizontal.svg` | 横向锁定组合，用于横幅 / 邮件签名等 |
| `favicon.svg` | 深色圆角底 + 白色鹿形，站点图标 |
| `icon-512.png` | 512×512 应用图标（PWA / 商店素材） |
| `apple-touch-icon.png` | 180×180 iOS 主屏图标 |
| `og.png` | 1200×630 社交分享卡片（Open Graph / Twitter） |

品牌区（`#brand`）在页面滚动到视口时，把鹿形拆成 9 个拼块从不同方向旋入归位，配合 `Tangram` 字标淡入；`prefers-reduced-motion` 下直接静态呈现。

本仓库不包含任何应用源代码。源代码为专有闭源（All rights reserved）。
