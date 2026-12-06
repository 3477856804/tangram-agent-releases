// 下载加速：Cloudflare 边缘流式直连代理（支持 Range 断点续传）
//
// 旧实现只做 HEAD 探测就 302 到公共镜像（gh-proxy.com 等），
// 这些镜像限速严重且经常失效——79MB 的 APK 要几小时。
// 新实现让用户的下载走 CF 边缘 → CF 骨干网 → GitHub：
//   · 全程流式转发，不在 Worker 内存里缓冲整个 80MB 文件
//   · 透传 Range / If-Range，浏览器与下载器可断点续传
//   · GitHub 的 302 会指向临时 Azure blob，用 redirect:'follow' 自动跟随
//   · latest 指向 CI 最新发布产物，发版无需改官网
//
// 注意：Workers 免费版出站流量不限，但单次响应体需流式处理，
// 因此绝不 await r.arrayBuffer()，直接把 r.body 交给 Response。

const FILES = {
  windows: 'tangram-windows-x64.exe',
  linux: 'tangram-linux-x64.AppImage',
  macos: 'tangram-macos-arm64.dmg',
  android: 'tangram-android-arm64.apk',
  ios: 'tangram-ios-arm64-unsigned.ipa',
};

const REPO = '3477856804/tangram-agent-releases';
const DIRECT = 'https://github.com/' + REPO + '/releases/latest/download/';

const PASS = [
  'content-type', 'content-length', 'content-range', 'accept-ranges',
  'etag', 'last-modified', 'cache-control'
];

export const onRequestGet = async (context) => {
  const platform = context.params.platform;
  const file = FILES[platform];
  if (!file) return new Response('unknown platform', { status: 404 });

  const upstream = DIRECT + file;

  // 只把与范围请求相关的头透传给 GitHub，避免透传 Host/Origin 等
  const reqHeaders = {};
  const range = context.request.headers.get('range');
  if (range) reqHeaders['Range'] = range;

  try {
    const r = await fetch(upstream, {
      method: 'GET',
      headers: reqHeaders,
      redirect: 'follow'                     // 跟随 302 → 临时 blob 直链
      // 不缓存文件本体：GitHub release 资源带签名 URL，
      // 缓存整个 80MB 响应会占满边缘缓存配额，且签名会过期。
    });

    if (!r.ok && r.status !== 206) {
      return Response.redirect('https://gh-proxy.com/' + upstream, 302);
    }

    const h = new Headers();
    for (const key of PASS) {
      const v = r.headers.get(key);
      if (v) h.set(key, v);
    }
    h.set('content-disposition', 'attachment; filename="' + file + '"');
    h.set('cache-control', 'public, max-age=300');
    h.set('access-control-allow-origin', '*');
    h.set('x-download-via', 'cf-edge-stream');

    // 关键：流式返回 body，绝不缓冲整个文件
    return new Response(r.body, {
      status: r.status,                       // 200 或 206（Range）
      statusText: r.statusText,
      headers: h
    });
  } catch (e) {
    return Response.redirect('https://gh-proxy.com/' + upstream, 302);
  }
};
