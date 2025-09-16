import {
  CanvasPreview,
  ProjectSettings,
  Timeline,
  FilterControls,
  LayersBar,
  useExportWebM,
} from "./lib/react-vidx";

export default function App() {
  const { exportWebM, isExporting, progress, lastBlobUrl } = useExportWebM();
  return (
    <div style={{ maxWidth: 1440, margin: "40px auto" }}>
      <h1>react-vidx — compose from scratch</h1>
      <ProjectSettings />
      <CanvasPreview previewHeight={720} />
      <Timeline />
      <FilterControls />
      <LayersBar />
      <button onClick={() => exportWebM()} disabled={isExporting}>
        {isExporting ? `Exporting… ${Math.round(progress * 100)}%` : "Export WebM"}
      </button>
      {lastBlobUrl && <a href={lastBlobUrl} download="export.webm">Download</a>}
    </div>
  );
}
