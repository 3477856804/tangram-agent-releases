# tangram-agent-releases

TGA 闭源应用的公开**构建产物**通道，同时承载官网静态页面。

- 各平台 Release 安装包（Windows / macOS / Linux / Android / iOS），供 OTA 检查与下载。
- 官网静态页（`index.html` / `styles.css` / `app.js` / `motion.js` / `flow.js`）与 Pages Functions（`/dl/*` 下载加速、`/api/announcements` 公告代理）。

## 官网实现要点

- **视觉基线**：参照 muse.ai 的当代产品站语言 —— 近白底色（`#FCFCFC`）、超大黑体标题、内联表情符号、Meta 蓝（`#0064D4`）主按钮、灰色圆角选择框、居中单列、浅灰分节、极细分割线。
- **进入即首页**：无开场动画、无过场遮罩，HTML 到达即绘制首屏；首屏关键样式内联，`styles.css` 以 `preload` 加载。
- 纯静态、零外部依赖：不使用字体 CDN、不使用前端框架、不引入第三方脚本、无位图背景。
- 动效（原有）：首屏逐词上浮、鹿形标志入场、打字机副标题、终端逐行输出、滚动揭示、浮层视差、卡片倾斜、按钮磁吸、滚动进度条。
- 动效（增量）：
  - 首屏氛围：单层径向光晕缓慢漂移（`skyDrift`）+ 鹿形标志外的锥形旋转光环 + 指针光斑跟随；首屏底部渐隐过渡。
  - 关键词跑马灯：首屏下沿 8 个关键词无缝循环（两组内容 `translate3d(-50%)`），悬停暂停、离屏暂停。
  - 数据条：`[data-count]` 数字滚动到目标值（5 个平台 / 0 字节 / 100% 端侧）。
  - 右侧章节导轨：滚动到 220px 后浮现，`IntersectionObserver` 以 `-45%/-45%` 收窄视口高亮当前章节。
  - 吸底下载条：越过首屏下沿且不在下载区/页脚时滑入，平台随选择器同步，隐藏时同步 `aria-hidden`/`tabindex`。
  - 舞台：指针驱动 3D 倾斜（弹簧插值）+ 跟随高光；`is-live` 后界面分块错峰入场。
  - 卡片指针聚光、下载卡扫光与「本机」标记、播放按钮呼吸环、FAQ 原生展开过渡（`details::details-content`）、页脚 TANGRAM 描边水印。
  - 章节标题逐字上浮（`data-split`，纯 JS 拆字 + `--ci` 序号错峰）、首屏七巧板三角缓慢漂浮、进度条光点、按钮点击涟漪、卡片描边光（`mask-composite` 只留 1px 边框）、页脚 TANGRAM 水印随滚动位移。
  - 社区带：深色分节 + 二维码卡（扫描线、四角括号随悬停外扩、`data-tilt` 倾斜）+ 三个渠道卡（悬停位移与掠过高光）。
  - 现场感字带：三条方向与速度各异的动态大字（实心／描边交替），进入视口即循环，悬停暂停。
  - v3 精度层：`styles.css` 合并同名规则、剔除废弃的 `.watch*`（61.1 KB → 57.0 KB，gzip 14.7 → 13.4 KB），层叠结果逐元素比对一致；首屏加极细 68px 网格（径向遮罩淡出）、分节线改为两端淡出的发丝线、下载卡新增指针光斑、舞台内描边高光、数据条逐条起立（`statIn`）、问答加 `01–05` 编号、进度条光带流动（`barFlow`）、深色带中心提亮；标题启用 `palt` 中西文混排、字距按字号收敛，正文 `text-wrap: pretty`。
  - 首屏滚动淡出：`hero-inner` 随滚动位移 + 透明衰减，形成浅景深。
  - v5：移除原「产品走查」视频区（及演示剧场整套 DOM/CSS/JS，样式表 −7.3 KB、动效层 −3.2 KB），原位换成三条方向与速度各异的动态字带（`kMove`，34–62s，悬停暂停，实心／描边交替，两侧遮罩淡出）；功能浮层改为 `uiBob` 呼吸（7.4s，`@property --bob`，与入场 `translate/scale` 互不干扰）。
  - v4 动效层：首屏标题逐字翻起（`charIn`，19 字错峰 24ms）；分节氛围光斑（`auroraA/B`，34–44 秒一轮回，左右交替、蓝／暖两色）；首屏标志外一颗沿轨道慢转的光点（`orbit`）；舞台随滚动错位（`--sy`，±18px）；问答逐条起立（`qIn`）；按钮悬停掠光、品牌与渠道图标回弹；深色带光斑跟随指针（`--ax/--ay`）；分节发丝线用 `animation-timeline: view()` 从左画出（不支持则该动画静默跳过）。
  - v5.1 动感层：首屏网格上一道 9.6 秒一轮的扫描光（`heroScan`）；字带整体横向掠光（`kSweep`）与分隔点依次呼吸（`dotPulse`）；右侧导轨随滚动生长的进度线（`--rp`，复用既有 rAF，不新增循环）；现场感脚注前的活点（`dotLive`）；卡片图标悬停轻挑。全部只写 `transform/opacity`。
  - v6 精度层：章节眉标用 CSS 计数器补 `01–06` 编号（零 DOM 改动）；标题下方一条 48px 渐隐发丝线随揭示画出（`scaleX`）；导轨当前项圆点外扩一圈脉冲（`dotRing`）；卡片顶沿加受光内高光；数值条悬停轻抬；新增 `:focus-visible` 焦点环、品牌蓝选区、`scroll-margin-top` 锚点落位。样式表净增约 2.6 KB，未新增文件。
  - v7 持续动画层：舞台新增一枚自动演示光标沿界面滑行、两处按压、末段淡出（`demoPath`，15 秒一轮无限循环）；功能区每行边框一道浅蓝描边光缓行一周（`edgeRun` 11s，`conic-gradient` + `@property --fa` 角度注册，不支持的浏览器静默降级为常亮局部光）；深色带三步渠道图标错峰脉冲（`icPulse`，延迟 1.2s/2.4s）；主按钮右缘一枚与掠光同节奏的脉冲点（`btnDot` 5.6s）；终端标题 b 标签与下载系统标签悬停轻移。全部只写 `transform/opacity`，样式表净增约 3.4 KB，未新增文件。
  - v8 微光层：数值条数字表面一道缓缓流过的品牌蓝光（复用 `barFlow`，渐隐文字有 `@supports` 守卫，不支持则保持原色）；六处章节眉标蓝点错峰呼吸（复用 `dotPulse`，偶数分节反相，与 v4 氛围光斑交替严格对齐）；页脚极淡蓝／暖双色光斑缓慢漂移（复用 `auroraB` 38s，页脚巨型字标视差沿用既有 rAF）；吸底快捷条按钮掠光与主按钮同款错相（复用 `sheen` 3.8s 错相）。同时清掉两个无引用的剧场残留 keyframes（`footSpark`/`playRing`）。全部复用既有 keyframes，零 JS 改动，未新增文件。
  - v9 流动层（新增 `flow.js`）：下载卡片悬停流光（`flowShine`，仅 hover 触发、非常驻）；首屏徽标呼吸光环（`flowHalo`，纯 transform/opacity）；桌面端光标彗尾（轻量 `canvas`，20 点、页面隐藏即停、触屏与减弱偏好旁路）；下载区真实测速徽标（拉 `/dl/android` 2MB 样本计时，失败降级为「边缘加速通道已就绪」）。新增文件 `flow.js`，样式表净增约 1.4 KB。
  - v10 光影层（在 v9 基础上纯追加，styles.css +3.6 KB、motion.js +1 行声明与同帧写入、index.html +2 行）：顶栏滚动收缩（`--nav-s` 0→1 驱动高度 68→62px 与渐显投影，复用既有单一 rAF，不新增循环）；深色带 12 颗三色星点错峰呼吸（`v10StarBreath`，JS 一次性生成，离屏暂停）；FAQ 问题编号 01–05（CSS 计数器，零 DOM 改动）与悬停整行轻移；统计数字悬停轻抬＋品牌蓝映射；「了解详情」箭头持续微引动（悬停暂停）；平台选择器选中项弹出勾选标（`v10CheckPop`）；Toast 重现弹入（`v10ToastIn`）；页脚链接发丝下划线从左画出；下载卡主行动箭头斜向滑入（`v10ArrowSlide`）；页脚水印描边再淡一档；吸底快捷条小屏安全区留白；`<head>` 增加动效层异常 8s 强制显示揭示元素的兜底保险（正常路径不触发）。全部只写 `transform/opacity/颜色`，`prefers-reduced-motion` 全量旁路。
  - v10 提速层：`_headers` 将 CSS/JS 缓存从 10 分钟改为一年 `immutable`（无指纹文件名，改用 `?v=10` 查询串破坏缓存，index.html 七处资产引用同步携带版本参数）；新增 `cdn.jsdelivr.net` 预连接（og 图提前建连）。回访加载不再重复下载 CSS/JS。
- 性能取舍：整页不使用 `backdrop-filter`（仅顶栏与吸底条启用）、无 SVG 位移滤镜、无常驻 3D 合成层（仅交互时置 `perspective`）；首屏光晕合并为单层；离屏动效（首屏、跑马灯）自动暂停；`will-change` 收敛为 `auto`；唯一 canvas 为 v9 光标彗尾（桌面端、稀疏点、空闲即停、减弱偏好关闭）。
- 下载加速：`/dl/*` 整段请求走 CF 边缘缓存（`cacheEverything` + 固定 `cacheKey`，规避 release 签名 URL 每次变化导致缓存失效），实测 32 KB/s → 12 MB/s；Range 请求（断点续传 / OTA 分片）不缓存、流式透传。
- 首屏加载：关键样式内联 + `preload` 提示 CSS/JS，`dns-prefetch`/`preconnect` 预连 `api.github.com`，样式表保持同步阻塞以避免换装跳版（CLS）。
- 社区二维码：`assets/qq.svg`（历史版本资源，矢量描摹，约 52 KB，`loading="lazy"`），来源提交 `03ec6790`。
- `prefers-reduced-motion` 下动效全部降级为静态，内容完整可读。
- `_headers` 为 Cloudflare Pages 缓存与安全策略；HTML 短缓存并校验，CSS/JS 一年 `immutable`（以 `?v=` 查询串破坏缓存）。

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

本仓库不包含任何应用源代码。源代码为专有闭源（All rights reserved）。
