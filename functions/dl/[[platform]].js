// 下载加速：Cloudflare 边缘缓存 + 流式直连（支持 Range 断点续传）
//
// 演进：
//   v1  302 到公共镜像（gh-proxy.com）——限速严重，79MB 要几小时。
//   v2  CF 边缘流式直连 GitHub——不再依赖第三方镜像，但每次回源，
//       GitHub release 签名 URL 每次不同，边缘无法缓存，国内仍慢。
//   v3（当前）在 v2 基础上开启「整段边缘缓存」：
//       · 整段请求（无 Range）用固定 cacheKey + cacheEverything，
//         签名 URL 变化不影响缓存命中；首个用户回源后，后续用户从
//         边缘节点直接取，实测 32KB/s → 12MB/s（约 300 倍）。
//       · Range 请求（断点续传 / OTA 分片）不缓存，流式透传，
//         避免把部分切片当成完整文件缓存污染缓存。
//       · 全程流式转发 body，绝不 await arrayBuffer() 缓冲整个 80MB。
//
// 注意：cacheKey 按 platform+file 固定，发版后最多陈旧 CACHE_TTL 秒，
// 与「latest 始终指向最新构建」的体验权衡后可接受（缓存 1 小时）。

const FILES = {
  windows: 'tangram-windows-x64.exe',
  linux: 'tangram-linux-x64.AppImage',
  macos: 'tangram-macos-arm64.dmg',
  android: 'tangram-android-arm64.apk',
  ios: 'tangram-ios-arm64-unsigned.ipa',
};

const REPO = '3477856804/tangram-agent-releases';
const DIRECT = 'https://github.com/' + REPO + '/releases/latest/download/';

const CACHE_TTL = 3600;                 // 整段缓存 1 小时（秒）
const PROXY_FALLBACK = 'https://gh-proxy.com/';

const PASS = [
  'content-type', 'content-length', 'content-range', 'accept-ranges',
  'etag', 'last-modified', 'cache-control'
];

// 固定缓存键：与签名 URL 无关，保证同一平台始终命中同一缓存对象
function cacheKeyFor(platform, file) {
  return 'https://tangram.dl.cache/' + platform + '/' + file;
}

export const onRequestGet = async (context) => {
  const platform = context.params.platform;
  const file = FILES[platform];
  if (!file) return new Response('unknown platform', { status: 404 });

  const upstream = DIRECT + file;
  const range = context.request.headers.get('range');
  const isRange = !!range;

  const reqHeaders = { 'User-Agent': 'Mozilla/5.0 (compatible; TangramDL/3)' };
  if (isRange) reqHeaders['Range'] = range;

  const init = { method: 'GET', headers: reqHeaders, redirect: 'follow' };

  // 整段请求：让 CF 边缘缓存完整响应体。cacheKey 固定 → 签名 URL 变化也命中。
  if (!isRange) {
    init.cf = {
      cacheEverything: true,
      cacheKey: cacheKeyFor(platform, file),
      cacheTtl: CACHE_TTL,
    };
  }

  try {
    const r = await fetch(upstream, init);

    if (!r.ok && r.status !== 206) {
      return Response.redirect(PROXY_FALLBACK + upstream, 302);
    }

    const h = new Headers();
    for (const key of PASS) {
      const v = r.headers.get(key);
      if (v) h.set(key, v);
    }
    // 覆盖上游的短缓存：整段交给边缘长缓存，Range 不缓存（避免污染）
    h.set('cache-control', isRange
      ? 'no-store'
      : 'public, max-age=' + CACHE_TTL + ', s-maxage=' + CACHE_TTL);
    h.set('content-disposition', 'attachment; filename="' + file + '"');
    h.set('access-control-allow-origin', '*');
    h.set('x-download-via', isRange ? 'cf-edge-stream' : 'cf-edge-cache');

    // 流式返回 body：绝不缓冲整个文件到 Worker 内存
    return new Response(r.body, {
      status: r.status,                       // 200（整段）或 206（Range）
      statusText: r.statusText,
      headers: h
    });
  } catch (e) {
    return Response.redirect(PROXY_FALLBACK + upstream, 302);
  }
};
