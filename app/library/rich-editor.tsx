"use client";

import { TableKit } from "@tiptap/extension-table";
import { TextStyleKit } from "@tiptap/extension-text-style";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { NodeSelection } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import {
  Baseline, Bold, Eraser, Highlighter, ImagePlus, Italic, List, ListOrdered, Table2, Trash2, Underline,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { acceptedImages } from "@/lib/note-images";
import { continueAfterImage, noteImage } from "./note-image";
import { preparePictures, transferPictures } from "./picture-input";
import {
  fontFamilies, maxNoteText, normalizeColor, plainToRich, richToText, validateRichDocument, type RichDocument,
} from "@/lib/rich-notes";

const fontSizes = [12, 14, 16, 18, 20, 24, 28, 32, 36, 48].map(size => size + "px");
const extensions = [
  StarterKit.configure({ link: false, heading: { levels: [1, 2, 3] } }),
  TextStyleKit.configure({ lineHeight: false }),
  TableKit.configure({ table: { resizable: false, renderWrapper: true } }),
];

type RichValue = { body: string; richBody: RichDocument };

export default function RichEditor({ body, richBody, labelId, disabled, files, onPreparing, onChange }: {
  body: string; richBody?: RichDocument; labelId: string; disabled: boolean; onChange: (value: RichValue | null) => void;
  files: Map<string, Blob>; onPreparing: (pending: boolean) => void;
}) {
  const [initial] = useState(() => richBody ?? plainToRich(body));
  const [validation, setValidation] = useState("");
  const [imageError, setImageError] = useState("");
  const [previews] = useState(() => new Map<string, string>());
  const [editorExtensions] = useState(() => [...extensions, noteImage(previews)]);
  const queued = useRef(Promise.resolve());
  const pending = useRef(0);
  const editor = useEditor({
    extensions: editorExtensions,
    content: initial,
    immediatelyRender: false,
    autofocus: "end",
    editorProps: {
      attributes: {
        class: "rich-editable",
        role: "textbox",
        "aria-labelledby": labelId,
        "aria-multiline": "true",
        "data-initial-focus": "true",
      },
    },
    onUpdate({ editor }) {
      try {
        const richBody = validateRichDocument(editor.getJSON());
        const body = richToText(richBody);
        if (body.length > maxNoteText) throw new Error("正文最多可保存 60,000 个字符。");
        setValidation("");
        onChange({ body, richBody });
      } catch (error) {
        setValidation(error instanceof Error ? error.message : "请检查正文格式。");
        onChange(null);
      }
    },
  });

  useEffect(() => { editor?.setEditable(!disabled, false); }, [editor, disabled]);

  function addImages(selectedFiles: File[], position?: number) {
    if (!editor || disabled || !selectedFiles.length) return;
    pending.current++;
    onPreparing(true);
    queued.current = queued.current.then(async () => {
      if (editor.isDestroyed) return;
      setImageError("");
      const { nodes, problem } = await preparePictures(selectedFiles, files, previews);
      if (editor.isDestroyed) return;
      setImageError(problem);
      if (!nodes.length) return;
      const chain = editor.chain().focus();
      const { selection } = editor.state;
      const point = position ?? (selection instanceof NodeSelection && selection.node.type.name === "image" ? selection.to : undefined);
      const placed = point === undefined ? chain.insertContent(nodes) : chain.insertContentAt(point, nodes);
      if (!placed.command(continueAfterImage).scrollIntoView().run()) throw new Error("请将光标移到正文后再插入图片。");
    }).catch(error => {
      setImageError(error instanceof Error ? error.message : "插入图片失败，请重试。");
    }).finally(() => {
      if (--pending.current === 0) onPreparing(false);
    });
    return queued.current;
  }

  return (
    <div className="rich-editor">
      {editor && <FormatBar editor={editor} disabled={disabled} chooseImages={addImages} />}
      {imageError && <p role="alert" className="inline-error rich-error">{imageError}</p>}
      <div className="rich-area" onPasteCapture={event => {
        const images = transferPictures(event.clipboardData);
        if (!images.length) return;
        event.preventDefault();
        event.stopPropagation();
        void addImages(images);
      }} onDragOverCapture={event => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
      }} onDropCapture={event => {
        const images = transferPictures(event.dataTransfer);
        if (!images.length && !event.dataTransfer.files.length) return;
        event.preventDefault();
        event.stopPropagation();
        const target = editor?.view.posAtCoords({ left: event.clientX, top: event.clientY });
        void addImages(images.length ? images : Array.from(event.dataTransfer.files), target?.pos);
      }}>
        <EditorContent editor={editor} />
        {(!editor || !body) && <span className="rich-placeholder">输入或粘贴笔记，也可以直接粘贴截图或拖入图片。</span>}
      </div>
      {validation && <p role="alert" className="inline-error rich-error">{validation}</p>}
    </div>
  );
}

function FormatButton({ label, active, onClick, children }: {
  label: string; active?: boolean; onClick: () => void; children: ReactNode;
}) {
  return <button type="button" className="format-button" title={label} aria-label={label} aria-pressed={active}
    onMouseDown={event => event.preventDefault()} onClick={onClick}>{children}</button>;
}

function FormatBar({ editor, disabled, chooseImages }: { editor: Editor; disabled: boolean; chooseImages: (files: File[]) => Promise<void> | undefined }) {
  const [showTable, setShowTable] = useState(false);
  const [rows, setRows] = useState("3");
  const [cols, setCols] = useState("3");
  const [header, setHeader] = useState(true);
  const state = useEditorState({
    editor,
    selector: ({ editor }) => {
      const style = editor.getAttributes("textStyle");
      return {
        bold: editor.isActive("bold"),
        italic: editor.isActive("italic"),
        underline: editor.isActive("underline"),
        bullet: editor.isActive("bulletList"),
        ordered: editor.isActive("orderedList"),
        heading: editor.isActive("heading") ? String(editor.getAttributes("heading").level) : "",
        table: editor.isActive("table"),
        image: editor.state.selection instanceof NodeSelection && editor.state.selection.node.type.name === "image",
        family: typeof style.fontFamily === "string" ? style.fontFamily : "",
        size: typeof style.fontSize === "string" ? style.fontSize : "",
        color: normalizeColor(style.color),
        background: normalizeColor(style.backgroundColor),
      };
    },
  });
  const insert = () => {
    const rowCount = Number(rows);
    const colCount = Number(cols);
    if (!Number.isInteger(rowCount) || !Number.isInteger(colCount) || rowCount < 1 || rowCount > 30 || colCount < 1 || colCount > 12) return;
    editor.chain().focus().insertTable({ rows: rowCount, cols: colCount, withHeaderRow: header }).run();
    setShowTable(false);
  };

  return <fieldset className="rich-tools" aria-label="笔记格式工具栏" disabled={disabled}>
    <div className="format-row">
      <div className="format-group">
        <select aria-label="段落样式" title="段落样式" value={state.heading} onChange={event => {
          const level = event.target.value as "" | "1" | "2" | "3";
          if (level) editor.chain().focus().setHeading({ level: Number(level) as 1 | 2 | 3 }).run();
          else editor.chain().focus().setParagraph().run();
        }}>
          <option value="">正文</option><option value="1">一级标题</option><option value="2">二级标题</option><option value="3">三级标题</option>
        </select>
        <select aria-label="字体" title="字体" value={state.family} onChange={event => {
          if (event.target.value) editor.chain().focus().setFontFamily(event.target.value).run();
          else editor.chain().focus().unsetFontFamily().run();
        }}>
          <option value="">默认字体</option>{fontFamilies.map(font => <option key={font}>{font}</option>)}
        </select>
        <select aria-label="字号" title="字号" value={state.size} onChange={event => {
          if (event.target.value) editor.chain().focus().setFontSize(event.target.value).run();
          else editor.chain().focus().unsetFontSize().run();
        }}>
          <option value="">字号</option>
          {state.size && !fontSizes.includes(state.size) && <option>{state.size}</option>}
          {fontSizes.map(size => <option key={size}>{size}</option>)}
        </select>
      </div>
      <div className="format-group">
        <FormatButton label="加粗" active={state.bold} onClick={() => editor.chain().focus().toggleBold().run()}><Bold size={17} /></FormatButton>
        <FormatButton label="斜体" active={state.italic} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic size={17} /></FormatButton>
        <FormatButton label="下划线" active={state.underline} onClick={() => editor.chain().focus().toggleUnderline().run()}><Underline size={17} /></FormatButton>
        <label className="format-color" title="文字颜色">
          <Baseline size={17} /><i style={{ background: state.color ?? "#235f49" }} />
          <input type="color" aria-label="文字颜色" value={state.color ?? "#235f49"}
            onChange={event => editor.chain().focus().setColor(event.target.value).run()} />
        </label>
        <label className="format-color" title="文字背景色">
          <Highlighter size={16} /><i style={{ background: state.background ?? "#fff0aa" }} />
          <input type="color" aria-label="文字背景色" value={state.background ?? "#fff0aa"}
            onChange={event => editor.chain().focus().setBackgroundColor(event.target.value).run()} />
        </label>
        <FormatButton label="清除文字格式" onClick={() => editor.chain().focus().unsetAllMarks().run()}><Eraser size={17} /></FormatButton>
      </div>
      <div className="format-group">
        <FormatButton label="项目符号列表" active={state.bullet} onClick={() => editor.chain().focus().toggleBulletList().run()}><List size={17} /></FormatButton>
        <FormatButton label="编号列表" active={state.ordered} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered size={17} /></FormatButton>
        {!state.table && <FormatButton label="插入表格" active={showTable} onClick={() => setShowTable(open => !open)}><Table2 size={17} />表格</FormatButton>}
        <label className="format-button image-picker" title="插入图片（PNG、JPG、WebP、GIF，每张最大 10 MB）">
          <ImagePlus size={17} />图片
          <input type="file" aria-label="插入图片" multiple accept={acceptedImages} onChange={async event => {
            const input = event.currentTarget;
            await chooseImages(Array.from(input.files ?? []));
            input.value = "";
          }} />
        </label>
        {state.image && <FormatButton label="删除图片" onClick={() => editor.chain().focus().deleteSelection().run()}><Trash2 size={16} /></FormatButton>}
        <FormatButton label="撤销" onClick={() => editor.chain().focus().undo().run()}>撤销</FormatButton>
        <FormatButton label="重做" onClick={() => editor.chain().focus().redo().run()}>重做</FormatButton>
      </div>
    </div>
    {showTable && !state.table && <div className="table-insert" role="group" aria-label="插入表格设置"
      onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); insert(); } }}>
      <label>行数 <input type="number" min={1} max={30} value={rows} onChange={event => setRows(event.target.value)} /></label>
      <label>列数 <input type="number" min={1} max={12} value={cols} onChange={event => setCols(event.target.value)} /></label>
      <label className="table-header-choice"><input type="checkbox" checked={header} onChange={event => setHeader(event.target.checked)} />首行为表头</label>
      <button type="button" className="button button-primary" onClick={insert}
        disabled={!(Number(rows) >= 1 && Number(rows) <= 30 && Number(cols) >= 1 && Number(cols) <= 12 && Number.isInteger(Number(rows)) && Number.isInteger(Number(cols)))}>插入</button>
    </div>}
    {state.table && <div className="table-actions" role="group" aria-label="表格行列操作">
      <span><Table2 size={16} />表格</span>
      <FormatButton label="在下方加行" onClick={() => editor.chain().focus().addRowAfter().run()}>加行</FormatButton>
      <FormatButton label="在右侧加列" onClick={() => editor.chain().focus().addColumnAfter().run()}>加列</FormatButton>
      <FormatButton label="删除当前行" onClick={() => editor.chain().focus().deleteRow().run()}>删行</FormatButton>
      <FormatButton label="删除当前列" onClick={() => editor.chain().focus().deleteColumn().run()}>删列</FormatButton>
      <FormatButton label="删除整张表格" onClick={() => editor.chain().focus().deleteTable().run()}>删表</FormatButton>
    </div>}
  </fieldset>;
}
