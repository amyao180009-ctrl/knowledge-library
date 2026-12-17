import { Fragment, type ReactNode } from "react";
import { imageUrl } from "@/lib/note-images";
import { richLines, type RichDocument, type RichNode } from "@/lib/rich-notes";

type Context = { line?: number; renderText: (text: string) => ReactNode };

function inline(node: RichNode, context: Context): ReactNode {
  if (node.type === "hardBreak") return <br />;
  if (node.type !== "text") {
    return (node.content ?? []).map((child, index) => <Fragment key={index}>{inline(child, context)}</Fragment>);
  }
  let content = context.renderText(node.text ?? "");
  for (const mark of node.marks ?? []) {
    switch (mark.type) {
      case "bold": content = <strong>{content}</strong>; break;
      case "italic": content = <em>{content}</em>; break;
      case "underline": content = <u>{content}</u>; break;
      case "strike": content = <s>{content}</s>; break;
      case "code": content = <code>{content}</code>; break;
      case "textStyle": content = <span style={mark.attrs}>{content}</span>; break;
    }
  }
  return content;
}

function Blocks({ nodes, line: start, context }: { nodes: RichNode[]; line: number; context: Context }) {
  let line = start;
  return nodes.map((node, key) => {
    const count = richLines(node).length;
    const startLine = line;
    line += count;
    return <Fragment key={key}>{block(node, startLine, count, context)}</Fragment>;
  });
}

function block(node: RichNode, line: number, count: number, context: Context): ReactNode {
  const nodes = node.content ?? [];
  const selected = context.line !== undefined && context.line >= line && context.line < line + count;
  const match = selected ? { "data-found-line": "true", className: "matched-line" } : {};
  switch (node.type) {
    case "image": {
      const src = imageUrl(node.attrs!.imageId!);
      return <a {...match} href={src} title="查看原图" target="_blank" rel="noopener noreferrer">
        <img src={src} alt={node.attrs?.alt || "笔记图片"} loading="lazy" decoding="async" />
      </a>;
    }
    case "table":
      return <div className="table-scroll"><table className="kb-table"><tbody>
        {nodes.map((row, rowIndex) => <tr key={rowIndex} data-found-line={context.line === line + rowIndex ? "true" : undefined}>
          {(row.content ?? []).map((cell, cellIndex) => {
            const Cell = cell.type === "tableHeader" ? "th" : "td";
            return <Cell key={cellIndex} colSpan={cell.attrs?.colspan} rowSpan={cell.attrs?.rowspan}>
              <Blocks nodes={cell.content ?? []} line={0} context={{ renderText: context.renderText }} />
            </Cell>;
          })}
        </tr>)}
      </tbody></table></div>;
    case "bulletList":
      return <ul><Blocks nodes={nodes} line={line} context={context} /></ul>;
    case "orderedList":
      return <ol start={node.attrs?.start}><Blocks nodes={nodes} line={line} context={context} /></ol>;
    case "listItem":
      return <li><Blocks nodes={nodes} line={line} context={context} /></li>;
    case "blockquote":
      return <blockquote><Blocks nodes={nodes} line={line} context={context} /></blockquote>;
    case "heading": {
      const Heading = node.attrs?.level === 1 ? "h3" : node.attrs?.level === 2 ? "h4" : "h5";
      return <Heading {...match}>{inline(node, context)}</Heading>;
    }
    case "codeBlock":
      return <pre {...match}><code>{inline(node, context)}</code></pre>;
    case "horizontalRule":
      return <hr />;
    default:
      return <p {...match}>{nodes.length ? inline(node, context) : <br />}</p>;
  }
}

export default function RichContent({ document, line, renderText = text => text }: {
  document: RichDocument; line?: number; renderText?: (text: string) => ReactNode;
}) {
  return <div className="formatted-body"><Blocks nodes={document.content} line={0} context={{ line, renderText }} /></div>;
}
