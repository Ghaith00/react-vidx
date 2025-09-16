import React, { useMemo, useRef, useState } from "react";
import { useEditorActions, useEditorState } from "../hooks/useEditor";
import { secondsToFrames, framesToSeconds, clamp } from "../utils/frames";
import type { Clip, LayerKind } from "../types";

const PXF = 6; // pixels per frame
const TRACK_LABEL_W = 140;
const ROW_H = 36;

interface DragState {
    id: string;
    kind: 'move' | 'left' | 'right';
    startX: number; origStart: number;
    origEnd: number
}

export function LayersBar() {
    const { duration, currentTime, fps, clips } = useEditorState();

    const { setCurrentTime, setFps, addClip, updateClip, removeClip } = useEditorActions();

    const totalFrames = Math.max(1, secondsToFrames(duration, fps || 30));
    const currentFrame = secondsToFrames(currentTime, fps || 30);

    const [drag, setDrag] = useState<null | DragState>(null);
    const scrollerRef = useRef<HTMLDivElement | null>(null);

    const byKind = useMemo(() => ({
        video: clips.filter(c => c.kind === 'video'),
        image: clips.filter(c => c.kind === 'image'),
        caption: clips.filter(c => c.kind === 'caption'),
        audio: clips.filter(c => c.kind === 'audio'),
    }), [clips]);
    if (!duration || !isFinite(duration)) return null;

    const addFromFile = (accept: string, kind: LayerKind) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = accept;
        input.onchange = () => {
            const f = input.files?.[0];
            if (!f) return;
            const url = URL.createObjectURL(f);
            const start = currentFrame;
            const end = clamp(start + Math.round((fps || 30) * 3), 0, totalFrames);
            addClip({
                id: '',
                kind,
                start,
                end,
                name: f.name,
                payload:
                    kind === 'audio'
                        ? { src: url, volume: 1, fadeIn: 0.3, fadeOut: 0.3 }
                        : kind === 'caption'
                            ? { text: f.name }
                            : { src: url }
            } as Clip);
        };
        input.click();
    };

    const addCaption = () => {
        const text = window.prompt('Caption text:');
        if (!text) return;
        const start = currentFrame;
        const end = clamp(start + Math.round((fps || 30) * 2), 0, totalFrames);
        addClip({ id: '', kind: 'caption', start, end, name: 'Caption', payload: { text } });
    };

    function onGridClick(e: React.MouseEvent) {
        const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
        const x = e.clientX - rect.left;
        const frame = clamp(Math.round(x / PXF), 0, totalFrames - 1);
        setCurrentTime(framesToSeconds(frame, fps || 30));
    }

    function startDrag(e: React.PointerEvent, id: string, kind: 'move' | 'left' | 'right', start: number, end: number) {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        setDrag({ id, kind, startX: e.clientX, origStart: start, origEnd: end });
    }

    function onPointerMove(e: React.PointerEvent) {
        if (!drag) return;
        const dx = e.clientX - drag.startX;
        const df = Math.round(dx / PXF);
        let ns = drag.origStart;
        let ne = drag.origEnd;
        if (drag.kind === 'move') { ns = clamp(drag.origStart + df, 0, totalFrames - 1); ne = clamp(drag.origEnd + df, ns + 1, totalFrames); }
        if (drag.kind === 'left') { ns = clamp(drag.origStart + df, 0, drag.origEnd - 1); }
        if (drag.kind === 'right') { ne = clamp(drag.origEnd + df, drag.origStart + 1, totalFrames); }
        updateClip(drag.id, { start: ns, end: ne });
    }
    function onPointerUp(e: React.PointerEvent) {
        if (!drag) return;
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
        setDrag(null);
    }

    const gridW = totalFrames * PXF;

    return (
        <div style={{ marginTop: 12, border: '1px solid #eee', borderRadius: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 12, borderBottom: '1px solid #f0f0f0' }}>
                <strong>Layers</strong>
                <span style={{ marginLeft: 'auto' }}>
                    FPS: <input type="number" min={1} max={60} value={fps} onChange={e => setFps(parseInt(e.currentTarget.value || '30', 10))} style={{ width: 64 }} />
                </span>
                <button onClick={() => addFromFile('video/*', 'video')}>+ Video overlay</button>
                <button onClick={() => addFromFile('image/*', 'image')}>+ Image</button>
                <button onClick={addCaption}>+ Caption</button>
                <button onClick={() => addFromFile('audio/*', 'audio')}>+ Audio</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: `${TRACK_LABEL_W}px 1fr` }}>
                <div style={{ padding: '8px 12px', borderRight: '1px solid #f0f0f0' }}>
                    <RowLabel title="Video overlays" />
                    <RowLabel title="Images" />
                    <RowLabel title="Captions" />
                    <RowLabel title="Audio" />
                </div>

                <div style={{ overflow: 'auto', position: 'relative' }} ref={scrollerRef}>
                    <div style={{ position: 'relative', width: gridW }} onClick={onGridClick} onPointerMove={onPointerMove} onPointerUp={onPointerUp}>
                        {/* second grid */}
                        <Grid width={gridW} fps={fps} totalFrames={totalFrames} rowCount={4} />
                        <Track y={0} items={byKind.video} onDragStart={startDrag} onRemove={removeClip} />
                        <Track y={1} items={byKind.image} onDragStart={startDrag} onRemove={removeClip} />
                        <Track y={2} items={byKind.caption} onDragStart={startDrag} onRemove={removeClip} />
                        <Track y={3} items={byKind.audio} onDragStart={startDrag} onRemove={removeClip} />

                        {/* current frame line */}
                        <div style={{ position: 'absolute', top: 0, left: currentFrame * PXF, width: 2, height: ROW_H * 4, background: '#eb5757' }} />
                    </div>
                </div>
            </div>
        </div>
    );
}

function RowLabel({ title }: { title: string }) {
    return (
        <div style={{ height: ROW_H, display: 'flex', alignItems: 'center', padding: '0 8px', borderBottom: '1px dashed #eee', color: '#666' }}>{title}</div>
    );
}

function Grid({ width, fps, totalFrames, rowCount }: { width: number; fps: number; totalFrames: number; rowCount: number; }) {
    const secondEvery = fps;
    const majorEvery = fps * 5;
    const parts: string[] = [];
    for (let f = 0; f < totalFrames; f += secondEvery) {
        const x = f * PXF;
        const color = (f % majorEvery === 0) ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0.06)';
        parts.push(`linear-gradient(90deg, ${color} ${x}px, ${color} ${x + 1}px)`);
    }
    return (
        <div style={{ position: 'absolute', left: 0, top: 0, width, height: ROW_H * rowCount, backgroundImage: parts.join(','), backgroundSize: `${width}px ${ROW_H * rowCount}px` }} />
    );
}

function Track({ y, items, onDragStart, onRemove }: { y: number; items: Clip[]; onDragStart: (e: React.PointerEvent, id: string, kind: 'move' | 'left' | 'right', start: number, end: number) => void; onRemove: (id: string) => void; }) {
    return (
        <div style={{ position: 'absolute', left: 0, top: y * ROW_H, height: ROW_H, width: '100%' }}>
            {items.map(item => {
                const left = item.start * PXF;
                const width = Math.max(8, (item.end - item.start) * PXF);
                const color = item.kind === 'video' ? '#56CCF2' : item.kind === 'image' ? '#6FCF97' : item.kind === 'caption' ? '#BB6BD9' : '#F2C94C';
                return (
                    <div key={item.id} style={{ position: 'absolute', left, width, top: 4, height: ROW_H - 8, background: color, borderRadius: 6, boxShadow: '0 1px 0 rgba(0,0,0,0.1)', display: 'flex', alignItems: 'center' }}>
                        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 6, cursor: 'ew-resize', background: 'rgba(0,0,0,0.15)', borderTopLeftRadius: 6, borderBottomLeftRadius: 6 }} onPointerDown={(e) => onDragStart(e, item.id, 'left', item.start, item.end)} />
                        <div style={{ flex: 1, padding: '0 10px', cursor: 'grab', color: '#222', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }} onPointerDown={(e) => onDragStart(e, item.id, 'move', item.start, item.end)}>
                            {item.name || (item.kind.charAt(0).toUpperCase() + item.kind.slice(1))}
                        </div>
                        <button style={{ position: 'absolute', right: 8, top: 6, fontSize: 10 }} onClick={() => onRemove(item.id)}>✕</button>
                        <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 6, cursor: 'ew-resize', background: 'rgba(0,0,0,0.15)', borderTopRightRadius: 6, borderBottomRightRadius: 6 }} onPointerDown={(e) => onDragStart(e, item.id, 'right', item.start, item.end)} />
                    </div>
                );
            })}
        </div>
    );
}
