import { useEditorActions, useEditorState } from "../hooks/useEditor";

export function FilterControls() {
  const { filters } = useEditorState();
  const { setFilters } = useEditorActions();

  return (
    <div style={{ marginTop: 12, padding: 12, border: "1px solid #eee", borderRadius: 12 }}>
      <h3 style={{ marginTop: 0 }}>Filters</h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
        <Slider label="Brightness" min={0} max={2} step={0.01} value={filters.brightness} onChange={(v) => setFilters({ brightness: v })} />
        <Slider label="Contrast"   min={0} max={2} step={0.01} value={filters.contrast}   onChange={(v) => setFilters({ contrast: v })} />
        <Slider label="Saturation" min={0} max={2} step={0.01} value={filters.saturation} onChange={(v) => setFilters({ saturation: v })} />
        <Slider label="Hue"        min={-180} max={180} step={1} value={filters.hue}        onChange={(v) => setFilters({ hue: v })} />
        <Slider label="Blur"       min={0} max={10} step={0.1} value={filters.blur}       onChange={(v) => setFilters({ blur: v })} />
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, step, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void;
}) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
        <span>{label}</span>
        <code>{value.toFixed(2)}</code>
      </div>
      <input type="range" min={min} max={max} step={step ?? 0.01} value={value} onChange={(e) => onChange(parseFloat(e.currentTarget.value))} />
    </label>
  );
}
