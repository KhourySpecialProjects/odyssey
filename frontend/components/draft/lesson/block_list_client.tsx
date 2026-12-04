"use client";
import { useCallback } from "react";
import { Block } from "@/types";
import BlockTile from "./block_tile";
import {
  Message,
  MessageDescription,
  MessageHeader,
} from "@/components/message";
// `id` is only unique within one component type, so two blocks of different
// types can share it. Not-yet-saved blocks have no id and fall back to their
// position (ODY-754).
function blockKey(block: Block, index: number): string {
  return `${block.__component}-${block.id ?? `new-${index}`}`;
}

export function BlockListClient({
  blocks,
  setBlock,
  deleteBlock,
  onMoveBlock,
}: {
  blocks: Block[];
  setBlock: (index: number) => (block: Block) => void;
  deleteBlock: (index: number) => () => void | Promise<void>;
  onMoveBlock: (fromIndex: number, toIndex: number) => void;
}) {
  const moveBlockUp = useCallback(
    (index: number) => {
      if (index === 0) return;
      onMoveBlock(index, index - 1);
    },
    [onMoveBlock],
  );

  const moveBlockDown = useCallback(
    (index: number) => {
      if (index === blocks.length - 1) return;
      onMoveBlock(index, index + 1);
    },
    [onMoveBlock, blocks.length],
  );

  if (blocks.length === 0) {
    return (
      <>
        <Message className="mb-8 rounded-md dark:border-slate-500 dark:bg-slate-800">
          <MessageHeader subtitle="" title="No Blocks" />
          <MessageDescription>
            Use the add button to get started!
          </MessageDescription>
        </Message>
      </>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 space-y-8">
        {blocks.map((block, index) => (
          <div
            key={blockKey(block, index)}
            // A scan flag's link scrolls here (ODY-913): the scan's id for a Classic block
            data-block-id={block.id ?? undefined}
            className="flex w-full flex-col items-center justify-center"
          >
            <BlockTile
              block={block}
              index={index}
              totalBlocks={blocks.length}
              moveBlockUp={moveBlockUp}
              moveBlockDown={moveBlockDown}
              setBlock={setBlock}
              deleteBlock={deleteBlock}
            />
          </div>
        ))}
      </div>
    </>
  );
}
