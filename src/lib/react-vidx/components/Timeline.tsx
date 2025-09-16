import { useEditorActions, useEditorState } from "../hooks/useEditor";

export function Timeline() {
  const { duration, inPoint, outPoint } = useEditorState();
  const { setIn, setOut, setCurrentTime } = useEditorActions();

  if (duration <= 0) return null;

  return (
    <div style={{ marginTop: 12, padding: 12, border: "1px solid #eee", borderRadius: 12 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <label>
          In: {inPoint.toFixed(2)}s
          <input
            type="range"
            min={0}
            max={duration}
            step={0.01}
            value={inPoint}
            onChange={(e) => {
              const v = clamp(parseFloat(e.currentTarget.value), 0, outPoint);
              setIn(v);
              setCurrentTime(v);
            }}
          />
        </label>
        <label>
          Out: {outPoint.toFixed(2)}s
          <input
            type="range"
            min={0}
            max={duration}
            step={0.01}
            value={outPoint}
            onChange={(e) => {
              const v = clamp(parseFloat(e.currentTarget.value), inPoint, duration);
              setOut(v);
              setCurrentTime(v - 0.001);
            }}
          />
        </label>
      </div>
    </div>
  );
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}
