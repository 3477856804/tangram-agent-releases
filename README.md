# tangram-agent-releases

TGA 闭源应用的公开**构建产物**通道，同时承载官网静态页面。

- 各平台 Release 安装包（Windows / macOS / Linux / Android / iOS），供 OTA 检查与下载。
- 官网静态页（`index.html` / `styles.css` / `app.js` / `motion.js`）与 Pages Functions（`/dl/*` 下载加速、`/api/announcements` 公告代理）。
- 官网配图为来自 Unsplash 的实拍照片（免费商用），仅作页面视觉使用。

## 官网实现要点

- 纯静态、零外部依赖：不使用字体 CDN、不使用前端框架、不引入第三方脚本。
- 首屏直接进入，无开场动画；滚动揭示与演示动效全部基于 `IntersectionObserver` + `transform/opacity`。
- 不使用 `backdrop-filter` 铺满页面、不使用 SVG 位移滤镜、不使用 canvas 粒子，避免 GPU 合成层过载。
- 深浅主题已收敛为单一深色；`prefers-reduced-motion` 下动效全部降级为静态。
- `_headers` 为 Cloudflare Pages 缓存策略；`assets/*` 缓存 7 天，HTML / CSS / JS 短缓存并校验。

下载链接固定指向 `releases/latest`，发版时无需改动官网，页面不展示版本号。
更新公告固定为「已修复已知问题」。

本仓库不包含任何应用源代码。源代码为专有闭源（All rights reserved）。
