import React, { createContext, useMemo, useState } from "react";
import type { EditorActions, EditorState, Filters, Clip } from "../types";
import { defaultFilters } from "../utils/filters";

const EditorStateCtx = createContext<EditorState | null>(null);
const EditorActionsCtx = createContext<EditorActions | null>(null);

function genId() {
  if (typeof crypto !== 'undefined' && (crypto as Crypto).randomUUID) return (crypto as Crypto).randomUUID();
  return `id_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

export function EditorProvider({ children }: { children: React.ReactNode }) {
  const [source, setSource] = useState<string | undefined>(undefined);
  const [duration, setDuration] = useState(10);
  const [currentTime, setCurrentTime] = useState(0);
  const [inPoint, setIn] = useState(0);
  const [outPoint, setOut] = useState(10);
  const [fps, setFps] = useState<number>(30);
  const [playing, setPlaying] = useState(false);
  const [width, setWidth] = useState(1280);
  const [height, setHeight] = useState(720);
  const [background, setBackground] = useState<string>("#000000");
  const [filters, setFiltersState] = useState<Filters>(defaultFilters);
  const [clips, setClips] = useState<Clip[]>([]);

  const setFilters = (f: Partial<Filters>) => setFiltersState(prev => ({ ...prev, ...f }));

  const state = useMemo<EditorState>(() => ({
    source,
    duration,
    currentTime,
    inPoint,
    outPoint: Math.max(outPoint, inPoint),
    fps,
    playing,
    width,
    height,
    background,
    filters,
    clips,
  }), [source, duration, currentTime, inPoint, outPoint, fps, playing, width, height, background, filters, clips]);

  const actions = useMemo<EditorActions>(() => ({
    setSource,
    setDuration: (s) => {
      const v = Math.max(0.1, s);
      setDuration(v);
      setOut(Math.max(inPoint, Math.min(outPoint, v)));
      setCurrentTime((t) => Math.min(t, v));
    },
    setCurrentTime,
    setIn: (s) => setIn(Math.max(0, Math.min(s, outPoint)) ),
    setOut: (s) => setOut(Math.max(inPoint, s)),
    setPlaying,
    setFps: (n) => setFps(Math.max(1, Math.min(60, Math.round(n)))),
    setSize: (w, h) => { setWidth(Math.max(16, Math.round(w))); setHeight(Math.max(16, Math.round(h))); },
    setBackground,
    setFilters,
    addClip: (clip) => setClips(prev => [...prev, { ...clip, id: clip.id || genId() }]),
    updateClip: (id, patch) => setClips(prev => prev.map(c => c.id === id ? { ...c, ...patch } as Clip : c)),
    removeClip: (id) => setClips(prev => prev.filter(c => c.id !== id)),
  }), [inPoint, outPoint]);

  return (
    <EditorStateCtx.Provider value={state}>
      <EditorActionsCtx.Provider value={actions}>
        {children}
      </EditorActionsCtx.Provider>
    </EditorStateCtx.Provider>
  );
}

export {
  EditorStateCtx,
  EditorActionsCtx
}