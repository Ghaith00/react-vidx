import React, { useEffect, useRef } from 'react';
import { useEditorActions, useEditorState } from '../hooks/useEditor';
import type { CaptionClip, ImageClip, VideoClip } from '../types';

export function CanvasPreview({ previewHeight = 600 }: { previewHeight?: number }) {
  const { duration, currentTime, playing, width, height, background, fps, clips, source, filters } = useEditorState();
  const { setCurrentTime, setPlaying } = useEditorActions();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagesRef = useRef(new Map<string, HTMLImageElement>());
  const videosRef = useRef(new Map<string, HTMLVideoElement>());

  useEffect(() => {
    for (const c of clips) {
      if (c.kind === 'image') {
        const src = (c.payload as ImageClip['payload']).src; 
        if (!imagesRef.current.has(src)) { 
          const img = new Image(); img.crossOrigin = 'anonymous'; img.src = src; imagesRef.current.set(src, img); 
        }
      }
      if (c.kind === 'video') {
        const src = (c.payload as VideoClip['payload']).src; 
        if (!videosRef.current.has(src)) { 
          const v = document.createElement('video'); v.crossOrigin = 'anonymous'; v.muted = true; v.src = src; videosRef.current.set(src, v); 
        }
      }
    }
  }, [clips]);

  useEffect(() => {
    let raf = 0;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;

    function draw() {
      if (!ctx) return;
      const canvas = ctx.canvas;
      canvas.width = width; canvas.height = height;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = background || '#000';
      ctx.fillRect(0, 0, width, height);
      const frameAbs = Math.floor(currentTime * (fps || 30));

      if (source) {
        const v = videosRef.current.get(source) || (() => { 
          const nv = document.createElement('video'); nv.crossOrigin='anonymous'; nv.muted=true; nv.src = source!; videosRef.current.set(source!, nv); return nv; 
        })();
        ctx.filter = `brightness(${(filters).brightness}) contrast(${filters.contrast}) saturate(${filters.saturation}) hue-rotate(${filters.hue}deg) blur(${filters.blur}px)`;
        try { ctx.drawImage(v, 0, 0, width, height); } catch (error) { console.error(error) }
        ctx.filter = 'none';
      }
      

      for (const c of clips) {
        if (frameAbs < c.start || frameAbs >= c.end) continue;
        if (c.kind === 'image') {
          const src = (c.payload as ImageClip['payload']).src; const img = imagesRef.current.get(src);
          if (img) { const w = Math.floor(width * 0.32); const h = Math.floor(img.naturalHeight * (w / img.naturalWidth)); ctx.drawImage(img, 16, 16, w, h); }
        }
        if (c.kind === 'video') {
          const src = (c.payload as VideoClip['payload']).src; const v = videosRef.current.get(src);
          if (v) { const localT = (frameAbs - c.start) / (fps || 30); if (Math.abs((v.currentTime || 0) - localT) > 0.05) v.currentTime = localT; const w = Math.floor(width * 0.35); const h = Math.floor((v.videoHeight || height) * (w / (v.videoWidth || width))); ctx.drawImage(v, width - w - 16, 16, w, h); }
        }
        if (c.kind === 'caption') {
          const text = (c.payload as CaptionClip['payload']).text as string; if (text) {
            const pad = 10; const fontSize = Math.max(20, Math.round(width * 0.028));
            ctx.font = `${fontSize}px ui-sans-serif, system-ui, -apple-system`;
            ctx.textBaseline = 'bottom';
            const metrics = ctx.measureText(text); const textW = metrics.width; const textH = fontSize * 1.4; const x = Math.floor((width - textW) / 2) - pad; const y = height - 20;
            ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y - textH, textW + pad * 2, textH);
            ctx.fillStyle = '#fff'; ctx.fillText(text, x + pad, y - pad);
          }}
      }

      if (playing) {
        const dt = 1 / (fps || 30);
        const next = Math.min(currentTime + dt, duration);
        if (next >= duration) { setPlaying(false); }
        setCurrentTime(next);
      }
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [playing, currentTime, width, height, background, fps, clips, source, filters, duration, setCurrentTime, setPlaying]);

  const containerStyle: React.CSSProperties = { position: 'relative', width: '100%', height: previewHeight };
  const canvasStyle: React.CSSProperties = { position: 'absolute', inset: 0, background: '#000', borderRadius: 8, objectFit: 'contain' as const };

  return (
    <div style={{ width: '100%', border: '1px solid #e6e6e6', borderRadius: 12, padding: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <button onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
        <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>{formatTime(currentTime)} / {formatTime(duration || 0)}</span>
        <input type="range" min={0} max={duration} step={0.01} value={currentTime} onChange={(e) => setCurrentTime(parseFloat(e.currentTarget.value))} style={{ flex: 1 }} />
      </div>
      <div style={containerStyle}>
        <canvas ref={canvasRef} style={canvasStyle} />
      </div>
    </div>
  );
}

function formatTime(seconds: number) {
  const s = Math.floor(seconds % 60).toString().padStart(2, '0');
  const m = Math.floor((seconds / 60) % 60).toString().padStart(2, '0');
  const h = Math.floor(seconds / 3600);
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}
