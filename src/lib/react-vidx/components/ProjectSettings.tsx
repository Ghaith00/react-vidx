import { useEditorActions, useEditorState } from '../hooks/useEditor';

export function ProjectSettings() {
  const { width, height, background, duration, fps } = useEditorState();
  const { setSize, setBackground, setDuration, setFps } = useEditorActions();

  const setPreset = (w: number, h: number) => setSize(w, h);

  return (
    <div style={{ marginBottom: 12, border: '1px solid #eee', borderRadius: 12, padding: 12 }}>
      <strong>Project</strong>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))',
          gap: 12,
          marginTop: 8,
        }}
      >
        <label>
          Width
          <br />
          <input
            type="number"
            value={width}
            onChange={(e) => setSize(parseInt(e.currentTarget.value || '0', 10), height)}
          />
        </label>
        <label>
          Height
          <br />
          <input
            type="number"
            value={height}
            onChange={(e) => setSize(width, parseInt(e.currentTarget.value || '0', 10))}
          />
        </label>
        <label>
          Background
          <br />
          <input
            type="text"
            value={background}
            onChange={(e) => setBackground(e.currentTarget.value)}
            placeholder="#000 or any CSS color"
          />
        </label>
        <label>
          Duration (s)
          <br />
          <input
            type="number"
            min={0.1}
            step={0.1}
            value={duration}
            onChange={(e) => setDuration(parseFloat(e.currentTarget.value || '0'))}
          />
        </label>
        <label>
          FPS
          <br />
          <input
            type="number"
            min={1}
            max={60}
            value={fps}
            onChange={(e) => setFps(parseInt(e.currentTarget.value || '30', 10))}
          />
        </label>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
        <button onClick={() => setPreset(1280, 720)}>1280×720</button>
        <button onClick={() => setPreset(1920, 1080)}>1920×1080</button>
        <button onClick={() => setPreset(1080, 1920)}>1080×1920 (vertical)</button>
        <button onClick={() => setPreset(1024, 1024)}>1024×1024</button>
      </div>
    </div>
  );
}
