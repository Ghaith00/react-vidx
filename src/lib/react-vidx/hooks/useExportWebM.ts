import { useCallback, useRef, useState } from "react";
import { useEditorState } from "./useEditor";
import { filtersToCss } from "../utils/filters";
import type { AudioClip, CaptionClip, ImageClip, VideoClip } from "../types";

type IMediaRecorder = typeof MediaRecorder;

function pickSupportedMime(): string {
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm;codecs=vp9",
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && (MediaRecorder as IMediaRecorder).isTypeSupported && (MediaRecorder as IMediaRecorder).isTypeSupported(c)) return c;
  }
  return "video/webm";
}

export function useExportWebM() {
  const { source, inPoint, outPoint, filters, fps, clips, width, height, background } = useEditorState();
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lastBlobUrl, setLastBlobUrl] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);

  const exportWebM = useCallback(async (opts?: { width?: number; height?: number; fps?: number; onChunk?: (chunk: Blob) => void; }) => {
    setIsExporting(true);
    setProgress(0);

    const outW = opts?.width ?? width;
    const outH = opts?.height ?? height;
    const outFps = opts?.fps ?? fps ?? 30;

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d")!;

    const imageMap = new Map<string, HTMLImageElement>();
    const videoMap = new Map<string, HTMLVideoElement>();

    async function preload() {
      const loads: Promise<void>[] = [];
      for (const c of clips) {
        if (c.kind === 'image') {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = (c.payload as ImageClip['payload']).src;
          imageMap.set((c.payload as ImageClip['payload']).src, img);
          loads.push(new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = rej; }));
        }
        if (c.kind === 'video') {
          const v = document.createElement('video');
          v.crossOrigin = 'anonymous';
          v.muted = false;
          v.src = (c.payload as VideoClip['payload']).src;
          videoMap.set((c.payload as VideoClip['payload']).src, v);
          loads.push(new Promise<void>((res) => { v.onloadedmetadata = () => res(); }));
        }
      }
      await Promise.allSettled(loads);
    }

    await preload();

    // Video from canvas
    const canvasStream = canvas.captureStream(outFps);

    // Audio mix graph feeding the recorder
    const audioCtx = new AudioContext();
    await audioCtx.resume();
    const audioDest = audioCtx.createMediaStreamDestination();


    if (clips.every(c => c.kind !== "audio") && !source) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      gain.gain.value = 0.00001;       // effectively silent
      osc.connect(gain).connect(audioDest);
      osc.start();
    }
    // Merge streams into a single MediaStream
    const mixedStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...audioDest.stream.getAudioTracks(),
    ]);



    const mimeType = pickSupportedMime();
    const recorder = new MediaRecorder(mixedStream, { mimeType });
    recorderRef.current = recorder;

    const chunks: Blob[] = [];
    recorder.ondataavailable = (e: BlobEvent) => {
      const data: Blob = e.data;
      if (data && data.size > 0) {
        chunks.push(data as Blob);
        opts?.onChunk?.(data as Blob);
      }
    };

    const startFrame = Math.floor(inPoint * outFps);
    const endFrame = Math.floor(outPoint * outFps);
    const totalFrames = Math.max(0, endFrame - startFrame);

    const connectElement = (el: HTMLMediaElement, initialGain = 1) => {
      const srcNode = audioCtx.createMediaElementSource(el);
      const gain = audioCtx.createGain();
      gain.gain.value = 0;
      srcNode.connect(gain).connect(audioDest);
      return { srcNode, gain, target: initialGain };
    };

    const audioClips = clips.filter(c => c.kind === 'audio') as AudioClip[];
    const audioEls = audioClips.map(c => {
      const a = document.createElement('audio');
      a.crossOrigin = 'anonymous';
      a.src = c.payload.src;
      a.preload = 'auto';
      a.muted = false;

      const baseVol = c.payload.volume ?? 1;
      const fadeIn = c.payload.fadeIn ?? 0;
      const fadeOut = c.payload.fadeOut ?? 0;

      const { gain, target } = connectElement(a, baseVol);
      return {
        el: a,
        gain,
        target,
        startSec: c.start / (fps || 30),
        endSec: c.end / (fps || 30),
        fadeIn,
        fadeOut,
      };
    });

    recorder.start(Math.max(200, 1000 / outFps));

    if (source) {
      const hiddenVideo = document.createElement("video");
      hiddenVideo.src = source;
      hiddenVideo.crossOrigin = "anonymous";
      hiddenVideo.muted = true;
      await hiddenVideo.play().catch((e) => { console.error(e) });
      await new Promise<void>((resolve) => {
        if (hiddenVideo.readyState >= 1) return resolve();
        hiddenVideo.onloadedmetadata = () => resolve();
      });
      hiddenVideo.pause();
      hiddenVideo.currentTime = inPoint;
      await new Promise<void>((resolve) => { hiddenVideo.onseeked = () => resolve(); });

      //const base = connectElement(hiddenVideo, 1);
      hiddenVideo.muted = true;

      audioEls.forEach(({ el, gain, target, startSec, endSec, fadeIn, fadeOut }) => {
        const relStart = startSec - inPoint;
        const relEnd = endSec - inPoint;

        setTimeout(() => {
          try {
            el.currentTime = Math.max(0, -relStart);
            el.play();
            const now = audioCtx.currentTime;
            gain.gain.cancelScheduledValues(now);
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(target, now + Math.max(0, fadeIn));
          } catch (error) {
            console.error(error);
          }
        }, Math.max(0, relStart * 1000));

        setTimeout(() => {
          try {
            const now = audioCtx.currentTime;
            gain.gain.cancelScheduledValues(now);
            gain.gain.setValueAtTime(gain.gain.value, now);
            gain.gain.linearRampToValueAtTime(0, now + Math.max(0, Math.min(fadeOut, Math.max(0, relEnd))));
          } catch (error) {
            console.error(error);
          }
        }, Math.max(0, (relEnd - Math.max(0, fadeOut)) * 1000));

        setTimeout(() => {
          try { el.pause(); el.currentTime = 0; }
          catch (error) { console.error(error); }
        }, Math.max(0, relEnd * 1000));
      });

      const start = performance.now();
      const totalMs = (outPoint - inPoint) * 1000;

      await new Promise<void>((resolve) => {
        function draw() {
          const now = performance.now();
          const elapsed = now - start;
          setProgress(Math.min(1, elapsed / totalMs));

          const t = hiddenVideo.currentTime;
          const frameAbs = Math.floor(t * (fps || 30));

          if (t >= outPoint - 1 / outFps) {
            ctx.clearRect(0, 0, outW, outH);
            recorder.stop();
            resolve();
            return;
          }

          ctx.fillStyle = background || '#000';
          ctx.fillRect(0, 0, outW, outH);

          ctx.filter = filtersToCss(filters);
          ctx.drawImage(hiddenVideo, 0, 0, outW, outH);
          ctx.filter = 'none';

          for (const c of clips) {
            if (frameAbs < c.start || frameAbs >= c.end) continue;
            if (c.kind === 'image') {
              const src = (c.payload as ImageClip['payload']).src; const img = imageMap.get(src);
              if (img) { const w = Math.floor(outW * 0.32); const h = Math.floor(img.naturalHeight * (w / img.naturalWidth)); ctx.drawImage(img, 16, 16, w, h); }
            }
            if (c.kind === 'video') {
              const src = (c.payload as VideoClip['payload']).src; const v = videoMap.get(src);
              if (v) { const localT = (frameAbs - c.start) / (fps || 30); if (Math.abs((v.currentTime || 0) - localT) > 0.05) v.currentTime = localT; const w = Math.floor(outW * 0.35); const h = Math.floor((v.videoHeight || outH) * (w / (v.videoWidth || outW))); ctx.drawImage(v, outW - w - 16, 16, w, h); }
            }
            if (c.kind === 'caption') {
              const text = (c.payload as CaptionClip['payload']).text as string; if (text) {
                const pad = 10; const fontSize = Math.max(20, Math.round(outW * 0.028));
                ctx.font = `${fontSize}px ui-sans-serif, system-ui, -apple-system`;
                ctx.textBaseline = 'bottom';
                const metrics = ctx.measureText(text); const textW = metrics.width; const textH = fontSize * 1.4; const x = Math.floor((outW - textW) / 2) - pad; const y = outH - 20;
                ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y - textH, textW + pad * 2, textH);
                ctx.fillStyle = '#fff'; ctx.fillText(text, x + pad, y - pad);
              }
            }
          }
          requestAnimationFrame(draw);
        }
        requestAnimationFrame(draw);
      });
    } else {
      audioEls.forEach(({ el, gain, target, startSec, endSec, fadeIn, fadeOut }) => {
        const relStart = startSec - inPoint;
        const relEnd = endSec - inPoint;

        setTimeout(() => {
          try {
            el.currentTime = Math.max(0, -relStart);
            el.play();
            const now = audioCtx.currentTime;
            gain.gain.cancelScheduledValues(now);
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(target, now + Math.max(0, fadeIn));
          } catch (error) { console.error(error) }
        }, Math.max(0, relStart * 1000));

        setTimeout(() => {
          try {
            const now = audioCtx.currentTime;
            gain.gain.cancelScheduledValues(now);
            gain.gain.setValueAtTime(gain.gain.value, now);
            gain.gain.linearRampToValueAtTime(0, now + Math.max(0, Math.min(fadeOut, Math.max(0, relEnd))));
          } catch (error) { console.error(error) }
        }, Math.max(0, (relEnd - Math.max(0, fadeOut)) * 1000));

        setTimeout(() => {
          try { el.pause(); el.currentTime = 0 }
          catch (error) { console.error(error) }
        }, Math.max(0, relEnd * 1000));
      });

      let frame = 0;
      await new Promise<void>((resolve) => {
        const interval = setInterval(() => {
          const progressFrames = frame;
          setProgress(totalFrames > 0 ? Math.min(1, progressFrames / totalFrames) : 1);

          const frameAbs = startFrame + frame;
          if (frameAbs >= endFrame) {
            recorder.stop();
            clearInterval(interval);
            resolve();
            return;
          }

          ctx.clearRect(0, 0, outW, outH);
          ctx.fillStyle = background || '#000';
          ctx.fillRect(0, 0, outW, outH);

          for (const c of clips) {
            if (frameAbs < c.start || frameAbs >= c.end) continue;
            if (c.kind === 'image') {
              const src = (c.payload as ImageClip['payload']).src; const img = imageMap.get(src);
              if (img) { const w = Math.floor(outW * 0.32); const h = Math.floor(img.naturalHeight * (w / img.naturalWidth)); ctx.drawImage(img, 16, 16, w, h); }
            }
            if (c.kind === 'video') {
              const src = (c.payload as VideoClip['payload']).src; const v = videoMap.get(src);
              if (v) {
                const localT = (frameAbs - c.start) / outFps;
                if (Math.abs((v.currentTime || 0) - localT) > 0.05) v.currentTime = localT; const w = Math.floor(outW * 0.35); const h = Math.floor((v.videoHeight || outH) * (w / (v.videoWidth || outW))); ctx.drawImage(v, outW - w - 16, 16, w, h);
              }
            }
            if (c.kind === 'caption') {
              const text = (c.payload as CaptionClip['payload']).text as string; if (text) {
                const pad = 10; const fontSize = Math.max(20, Math.round(outW * 0.028));
                ctx.font = `${fontSize}px ui-sans-serif, system-ui, -apple-system`;
                ctx.textBaseline = 'bottom';
                const metrics = ctx.measureText(text); const textW = metrics.width; const textH = fontSize * 1.4; const x = Math.floor((outW - textW) / 2) - pad; const y = outH - 20;
                ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y - textH, textW + pad * 2, textH);
                ctx.fillStyle = '#fff'; ctx.fillText(text, x + pad, y - pad);
              }
            }
          }

          frame++;
        }, Math.max(4, Math.floor(1000 / outFps)));
      });
    }

    const blob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        try {
          audioEls.forEach(({ el, gain }) => {
            try { el.pause(); el.currentTime = 0; } catch (error) { console.error(error) }
            try { gain.gain.setValueAtTime(0, audioCtx.currentTime); } catch (error) { console.error(error) }
          });
        } catch (error) { console.error(error) }
        const b = new Blob(chunks, { type: mimeType });
        resolve(b);
      };

    });

    const url = URL.createObjectURL(blob);
    if (lastBlobUrl) URL.revokeObjectURL(lastBlobUrl);
    setLastBlobUrl(url);

    setIsExporting(false);
    setProgress(1);

    return blob;
  }, [source, inPoint, outPoint, filters, fps, clips, width, height, background, lastBlobUrl]);

  return { exportWebM, isExporting, progress, lastBlobUrl };
}
