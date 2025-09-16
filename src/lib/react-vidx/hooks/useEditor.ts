import { useContext } from "react";
import { EditorStateCtx, EditorActionsCtx } from "../context/EditorProvider";

const useEditorState = () => {
  const ctx = useContext(EditorStateCtx);
  if (!ctx) throw new Error("useEditorState must be used inside <EditorProvider>");
  return ctx;
}

const useEditorActions = () => {
  const ctx = useContext(EditorActionsCtx);
  if (!ctx) throw new Error("useEditorActions must be used inside <EditorProvider>");
  return ctx;
}

export { useEditorState, useEditorActions };
