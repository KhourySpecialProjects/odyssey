"use client";

import { JSONContent } from "@tiptap/react";
import { strapiJSONToTiptapJSON, tiptapJSONToStrapiJSON } from "@/lib/utils";
import { useCallback } from "react";
import { debounce } from "lodash";
import { Trash2Icon, Ban } from "lucide-react";
import { CalloutBlockInput } from "@/components/ui/tiptap/callout-block-input";
import { useState } from "react";
import CalloutTypeTool from "@/components/ui/tiptap/toolbar/tools/callout-type-tool";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CalloutIcon } from "@/components/ui/callout-icons";
import { calloutColor, INFO_CALLOUT } from "@/lib/callout-color";
import { BlockNode } from "@/types/strapi";
import { revalidateLesson } from "@/lib/requests/lesson";

export type CalloutBlock = {
  __component: "droplets.callout";
  content: BlockNode[];
  iconEnabled?: boolean;
  type: "info";
  color?: string;
};

export function CalloutEditor({
  block,
  updateBlock,
  deleteBlock,
}: {
  block: CalloutBlock;
  updateBlock: (block: CalloutBlock) => void;
  deleteBlock: () => void;
}) {
  const [iconEnabled, setIconEnabled] = useState(block.iconEnabled);

  const handleUpdate = useCallback((content: JSONContent) => {
    const temp: BlockNode[] = JSON.parse(
      JSON.stringify(tiptapJSONToStrapiJSON(content.content ?? [])),
    );

    updateBlock({
      __component: "droplets.callout",
      content: temp,
      type: "info",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the debounced updater keeps one identity; adding updateBlock would recreate it and drop pending debounced calls
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- the debounced updater keeps one identity; adding updateBlock would recreate it and drop pending debounced calls
  useCallback(debounce(handleUpdate, 1000), []);

  const handleToggleIcon = () => {
    updateBlock({
      __component: "droplets.callout",
      content: block.content,
      type: "info",
      color: block.color,
      iconEnabled: !iconEnabled,
    });
    setIconEnabled(!iconEnabled);
  };

  const color = calloutColor(block.color) || INFO_CALLOUT;
  const isInfo = color === INFO_CALLOUT;

  return (
    <div className={`w-full rounded-md border p-4 hover:shadow-md ${color} `}>
      <div className={`mb-4 flex w-full flex-row items-center justify-between`}>
        <div className="flex flex-row items-center">
          <h2 className={cn("text-lg", !isInfo && "dark:text-black")}>
            Callout Block
          </h2>
          {block.color && !block.color.includes("sky") && (
            <div className="relative">
              <Button
                variant="ghost"
                className="rounded-lg hover:bg-slate-50 dark:hover:bg-white/10"
                onClick={handleToggleIcon}
                role="toggleButton"
              >
                <CalloutIcon color={color}></CalloutIcon>
                {!iconEnabled && (
                  <Ban className="absolute top-0 left-0 h-full w-full text-red-500" />
                )}
              </Button>
            </div>
          )}
        </div>
        <div className="flex flex-row items-center gap-2">
          <CalloutTypeTool block={block} updateBlock={updateBlock} />

          <Trash2Icon
            className="cursor-pointer text-red-600 hover:text-red-700"
            onClick={deleteBlock}
            role="trash"
          />
        </div>
      </div>
      <CalloutBlockInput
        revalidate={revalidateLesson}
        updateContent={(content: JSONContent) => {
          handleUpdate(content);
        }}
        initialContent={
          {
            type: "doc",
            content: strapiJSONToTiptapJSON(block.content),
          } as JSONContent
        }
        data-testid="text-input"
      />
    </div>
  );
}
