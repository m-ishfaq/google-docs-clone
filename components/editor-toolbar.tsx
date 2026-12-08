"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { Bold, Italic, List, ListOrdered, Redo2, Underline, Undo2 } from "lucide-react";

export function EditorToolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive("bold"),
      italic: current.isActive("italic"),
      underline: current.isActive("underline"),
      h1: current.isActive("heading", { level: 1 }),
      h2: current.isActive("heading", { level: 2 }),
      h3: current.isActive("heading", { level: 3 }),
      bullet: current.isActive("bulletList"),
      ordered: current.isActive("orderedList"),
      canUndo: current.can().undo(),
      canRedo: current.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();

  return (
    <div className="flex flex-wrap items-center gap-0.5">
      <button
        type="button"
        className="tool-btn"
        title="Undo (Ctrl/Cmd+Z)"
        disabled={!state.canUndo}
        onClick={() => chain().undo().run()}
      >
        <Undo2 size={15} />
      </button>
      <button
        type="button"
        className="tool-btn"
        title="Redo (Ctrl/Cmd+Shift+Z)"
        disabled={!state.canRedo}
        onClick={() => chain().redo().run()}
      >
        <Redo2 size={15} />
      </button>

      <span className="divider" />

      <button
        type="button"
        className="tool-btn"
        title="Heading 1"
        data-active={state.h1}
        onClick={() => chain().toggleHeading({ level: 1 }).run()}
      >
        H1
      </button>
      <button
        type="button"
        className="tool-btn"
        title="Heading 2"
        data-active={state.h2}
        onClick={() => chain().toggleHeading({ level: 2 }).run()}
      >
        H2
      </button>
      <button
        type="button"
        className="tool-btn"
        title="Heading 3"
        data-active={state.h3}
        onClick={() => chain().toggleHeading({ level: 3 }).run()}
      >
        H3
      </button>
      <button
        type="button"
        className="tool-btn"
        title="Body text"
        onClick={() => chain().setParagraph().run()}
      >
        ¶
      </button>

      <span className="divider" />

      <button
        type="button"
        className="tool-btn"
        title="Bold (Ctrl/Cmd+B)"
        data-active={state.bold}
        onClick={() => chain().toggleBold().run()}
      >
        <Bold size={15} />
      </button>
      <button
        type="button"
        className="tool-btn"
        title="Italic (Ctrl/Cmd+I)"
        data-active={state.italic}
        onClick={() => chain().toggleItalic().run()}
      >
        <Italic size={15} />
      </button>
      <button
        type="button"
        className="tool-btn"
        title="Underline (Ctrl/Cmd+U)"
        data-active={state.underline}
        onClick={() => chain().toggleUnderline().run()}
      >
        <Underline size={15} />
      </button>

      <span className="divider" />

      <button
        type="button"
        className="tool-btn"
        title="Bulleted list"
        data-active={state.bullet}
        onClick={() => chain().toggleBulletList().run()}
      >
        <List size={15} />
      </button>
      <button
        type="button"
        className="tool-btn"
        title="Numbered list"
        data-active={state.ordered}
        onClick={() => chain().toggleOrderedList().run()}
      >
        <ListOrdered size={15} />
      </button>
    </div>
  );
}
