import { Node } from "@tiptap/react";
import { NodeSelection, TextSelection, type Transaction } from "@tiptap/pm/state";
import { imageAlt, imageUrl, validImageId } from "../../lib/note-images.ts";

export function noteImage(previews: Map<string, string>) {
  return Node.create({
    name: "image", group: "block", atom: true, draggable: true,
    addAttributes() {
      return { imageId: { default: null, parseHTML: el => el.getAttribute("data-note-image") }, alt: { default: "" } };
    },
    parseHTML() {
      return [{ tag: "img[data-note-image]", getAttrs: el => {
        const id = el.getAttribute("data-note-image");
        return validImageId(id) ? { imageId: id, alt: imageAlt(el.getAttribute("alt")) } : false;
      } }];
    },
    renderHTML({ node }) {
      const { imageId: id, alt } = node.attrs;
      return ["img", { "data-note-image": id, src: previews.get(id) ?? imageUrl(id), alt }];
    },
  });
}

// Typing or pasting again should continue after the image instead of replacing it.
export function continueAfterImage({ tr }: { tr: Transaction }) {
  const { selection, doc } = tr;
  if (selection instanceof NodeSelection && selection.node.type.name === "image") {
    const after = selection.to;
    if (!doc.resolve(after).nodeAfter?.isTextblock) tr.insert(after, doc.type.schema.nodes.paragraph.create());
    tr.setSelection(TextSelection.create(tr.doc, after + 1));
  }
  return true;
}
