import React, { useEffect, useRef, useState } from 'react';

interface HlsVideoPlayerProps {
  src: string;
  poster?: string;
  vttSrc?: string;
  vttLabel?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * 跨端高清 HLS 播放器：
 * - Safari / iOS / macOS / 微信 iOS 端：优先走系统原生 HLS（零额外 JS 体积）；
 * - Chrome / Edge / Firefox / 安卓端：按需动态加载 hls.js 流式播放；
 * - 完整保留高清原画质且单分片 < 5 MB，全面兼容 EdgeOne Pages / Cloudflare Pages 25 MB 单文件限制。
 */
export const HlsVideoPlayer: React.FC<HlsVideoPlayerProps> = ({
  src,
  poster,
  vttSrc,
  vttLabel = '中文字幕（画面已内嵌字幕）',
  ariaLabel,
  className = 'aspect-video w-full bg-black object-cover',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    let hlsInstance: { destroy: () => void } | null = null;
    setErrorMsg(null);

    // 1. 原生支持 HLS（Safari / iOS）
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src;
      return () => {
        video.removeAttribute('src');
        video.load();
      };
    }

    // 2. 其他现代浏览器按需懒加载 hls.js
    (async () => {
      try {
        const mod = await import('hls.js');
        if (cancelled || !videoRef.current) return;
        const Hls = mod.default;
        if (Hls.isSupported()) {
          const hls = new Hls({
            enableWorker: true,
            maxBufferLength: 24,
            maxMaxBufferLength: 45,
          });
          hlsInstance = hls;
          hls.loadSource(src);
          hls.attachMedia(videoRef.current);
          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (!data.fatal) return;
            if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
              hls.startLoad();
            } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              hls.recoverMediaError();
            } else {
              setErrorMsg('视频流加载遇到问题，请刷新页面重试。');
              hls.destroy();
            }
          });
        } else {
          setErrorMsg('当前浏览器暂不支持 HLS 流媒体播放，建议使用 Safari、Chrome 或新版微信浏览器打开。');
        }
      } catch {
        if (!cancelled) {
          setErrorMsg('播放器组件加载失败，请检查网络后刷新重试。');
        }
      }
    })();

    return () => {
      cancelled = true;
      hlsInstance?.destroy();
    };
  }, [src]);

  return (
    <div className="relative w-full">
      <video
        ref={videoRef}
        className={className}
        controls
        playsInline
        preload="metadata"
        controlsList="nodownload"
        poster={poster}
        aria-label={ariaLabel}
      >
        {vttSrc && <track kind="captions" src={vttSrc} srcLang="zh-CN" label={vttLabel} />}
      </video>
      {errorMsg && (
        <div className="bg-black/80 px-3 py-2 text-center text-xs text-amber-200">{errorMsg}</div>
      )}
    </div>
  );
};
