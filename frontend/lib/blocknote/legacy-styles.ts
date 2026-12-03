// Saved lessons may carry the old inline math style name `latex`, which clashed
// with the math block of the same name (ODY-754). The editor now calls the style
// `inlineLatex`; this renames the old one so those lessons still open.

type InlineNode = {
  type?: string;
  styles?: Record<string, unknown>;
  content?: unknown;
};

type BlockLike = { content?: unknown; children?: unknown };

function renameInInline(node: unknown): unknown {
  if (!node || typeof node !== "object") return node;
  const item = node as InlineNode;
  let next: InlineNode = item;
  if (item.styles && "latex" in item.styles) {
    const { latex, ...rest } = item.styles;
    next = {
      ...item,
      styles: latex ? { ...rest, inlineLatex: true } : rest,
    };
  }
  // Links wrap their text nodes in `content`.
  if (next.type === "link" && Array.isArray(next.content)) {
    next = { ...next, content: next.content.map(renameInInline) };
  }
  return next;
}

function renameInBlock<T>(block: T): T {
  const b = block as BlockLike;
  if (!b || typeof b !== "object") return block;
  let next: BlockLike = b;
  // Table content is an object, not an array; only arrays hold styled text.
  if (Array.isArray(b.content)) {
    next = { ...next, content: b.content.map(renameInInline) };
  }
  if (Array.isArray(b.children)) {
    next = { ...next, children: b.children.map(renameInBlock) };
  }
  return next as T;
}

export function renameLegacyInlineStyles<T>(blocks: T[] | undefined) {
  return blocks?.map(renameInBlock);
}
