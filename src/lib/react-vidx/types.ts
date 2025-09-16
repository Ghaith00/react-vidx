export type Filters = {
    brightness: number;
    contrast: number;
    saturation: number;
    hue: number;
    blur: number;
};

export type LayerKind = 'video' | 'audio' | 'image' | 'caption';

export type BaseClip<TPayload> = {
    id: string;
    kind: LayerKind;
    start: number; // frames
    end: number;   // frames (exclusive)
    name?: string;
    payload: TPayload;
};

export type VideoClip = BaseClip<{ src: string; muted?: boolean }>;
export type AudioClip = BaseClip<{ src: string; volume?: number; fadeIn?: number; fadeOut?: number }>;
export type ImageClip = BaseClip<{ src: string }>;
export type CaptionClip = BaseClip<{ text: string }>;
export type Clip = VideoClip | AudioClip | ImageClip | CaptionClip;

export type EditorState = {
    source?: string;
    duration: number;
    currentTime: number;
    inPoint: number;
    outPoint: number;
    fps: number;
    playing: boolean;
    width: number;
    height: number;
    background: string;
    filters: Filters;
    clips: Clip[];
};

export type EditorActions = {
    setSource: (url?: string) => void;
    setDuration: (s: number) => void;
    setCurrentTime: (s: number) => void;
    setIn: (s: number) => void;
    setOut: (s: number) => void;
    setPlaying: (p: boolean) => void;
    setFps: (fps: number) => void;
    setSize: (w: number, h: number) => void;
    setBackground: (css: string) => void;
    setFilters: (f: Partial<Filters>) => void;
    addClip: (clip: Clip) => void;
    updateClip: (id: string, patch: Partial<Clip>) => void;
    removeClip: (id: string) => void;
};
