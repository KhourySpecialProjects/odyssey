"use client";

import { Badge } from "@/components/ui/badge";
import {
  convertBlockNoteToMarkdown,
  uppercaseFirstChar,
  getDifficultyBadgeColor,
  cn,
} from "@/lib/utils";
import { getTagColors } from "@/lib/tag-colors";
import { authorByline, authorNames, formatName } from "@/lib/author-names";
import { Droplet } from "@/types";
import Link from "next/link";

import { StarRating } from "@/components/ui/rating-stars";
import { useState, useEffect, useRef } from "react";
import { Button } from "../ui/button";
import { toast } from "sonner";
import { Clock } from "lucide-react";
import { getDueDateBadgeColor } from "@/lib/utils";
import { DateTime } from "luxon";
import {
  archiveDroplet,
  favoriteDroplet,
  getDropletBySlug,
  setDropletHidden,
} from "@/lib/requests/droplet";
import { IconDownload, IconHeart, IconHeartFilled } from "@tabler/icons-react";
import { ArchiveButton } from "../ui/archive-button";

interface DropletTileProps {
  droplet: Droplet;
  isEnrolled?: boolean;
  completedLessonIds?: number[];
  profilePage?: boolean;
  compact?: boolean;
  isArchived?: boolean;
  isFavorited?: boolean;
  dueDate?: string;
  isAdmin?: boolean;
  isCreator?: boolean;
  creatorArchive?: boolean;
  showCreatedDate?: boolean;
}

export function DropletTile({
  droplet,
  isEnrolled = false,
  completedLessonIds = [],
  profilePage,
  compact,
  isArchived,
  isFavorited: initialIsFavorited,
  dueDate,
  isAdmin,
  isCreator,
  creatorArchive,
  showCreatedDate = false,
}: DropletTileProps) {
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [isTextClamped, setIsTextClamped] = useState(false);
  const [isScreenChanged, setIsScreenChanged] = useState(false);
  const textRef = useRef(null);
  const [isHovering, setIsHovering] = useState(false);
  const [isFavorited, setIsFavorited] = useState(initialIsFavorited || false);
  const [isFavoritePending, setIsFavoritePending] = useState(false);

  const strippedDescription = droplet.description
    ?.replace(/<\/p>\s*<p>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?p>/gi, "")
    .replace(/<[^>]+>/g, "")
    .trim();
  // Null where the page's query doesn't load author names (ODY-863)
  const byline = authorByline(droplet.authorized_users);
  const bylineText = byline && (
    <span
      title={authorNames(droplet.authorized_users).join(", ")}
      className="min-w-0 truncate text-sm text-slate-600 dark:text-slate-400"
    >
      By {byline}
    </span>
  );
  const hasRating = !!droplet.averageRating && droplet.averageRating != 0;

  useEffect(() => {
    if (textRef.current && strippedDescription) {
      const element = textRef.current as HTMLParagraphElement;
      const isClamped = element.scrollHeight > element.clientHeight;
      setIsTextClamped(isClamped);
    }
  }, [strippedDescription, descriptionExpanded]);

  useEffect(() => {
    const handleResize = () => {
      setIsScreenChanged(true);
    };

    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  useEffect(() => {
    if (isScreenChanged) {
      if (textRef.current && strippedDescription) {
        const element = textRef.current as HTMLParagraphElement;
        const isClamped = element.scrollHeight > element.clientHeight;
        setIsTextClamped(isClamped);
      }
      setIsScreenChanged(false);
    }
  }, [isScreenChanged, strippedDescription, descriptionExpanded]);

  const dropletLessonIds = droplet.lessons?.map((l) => l.id) || [];
  const completedLessonsInDroplet = completedLessonIds.filter((id) =>
    dropletLessonIds.includes(id),
  );
  const completionPercentage =
    dropletLessonIds.length > 0
      ? Math.round(
          (completedLessonsInDroplet.length / dropletLessonIds.length) * 100,
        )
      : 0;

  let daysUntil = 0;
  if (dueDate && dueDate !== "") {
    const dueDateObject = DateTime.fromISO(dueDate);
    const today = DateTime.local().startOf("day");
    const diffDays = dueDateObject.startOf("day").diff(today, "days").days;
    daysUntil = Math.ceil(diffDays);
  }

  const getCompletionBadgeColor = () => {
    if (completionPercentage === 0) return "border-red-400 text-red-600";
    if (completionPercentage < 100) return "border-amber-400 text-amber-600";
    return "border-emerald-400 text-emerald-600";
  };

  async function changeVisibility() {
    try {
      const result = creatorArchive
        ? await setDropletHidden(droplet.id, !isArchived)
        : await archiveDroplet(droplet, isArchived ? false : true);
      if (result.success) {
        toast.success(
          isArchived
            ? `${droplet.name} is now unarchived!`
            : `${droplet.name} is now archived!`,
        );
      } else {
        toast.error("Failed to update droplet visibility");
      }
    } catch (error) {
      toast.error("An error occurred while updating the droplet");
      console.error(error);
    }
  }

  async function toggleFavorite() {
    if (isFavoritePending) return;

    setIsFavoritePending(true);
    const newFavoriteState = !isFavorited;

    try {
      const result = await favoriteDroplet(droplet, newFavoriteState);

      if (result.success) {
        setIsFavorited((prev) => !prev);
        toast.success(
          newFavoriteState
            ? `${droplet.name} added to favorites!`
            : `${droplet.name} removed from favorites!`,
        );
      } else {
        toast.error("Failed to update favorite status");
      }
    } catch (error) {
      toast.error("An error occurred while updating favorites");
      console.error(error);
    } finally {
      setIsFavoritePending(false);
    }
  }

  async function exportDropletMarkdown() {
    const fullDroplet = await getDropletBySlug(droplet.slug, {
      populate: {
        authorized_users: { fields: ["firstName", "lastName"] },
        learningObjectives: { fields: ["objective"] },
        nextSteps: { fields: ["label", "url"] },
        prerequisites: { fields: ["name"] },
        postrequisites: { fields: ["name"] },
        tags: { fields: ["name"] },
        lessons: {
          fields: ["*"],
          populate: {
            blocks: {
              on: {
                "droplets.generic": { fields: ["content"] },
                "droplets.expandable": { fields: ["title", "content"] },
                "droplets.callout": {
                  fields: ["content", "type", "color", "iconEnabled"],
                },
                "droplets.video": { fields: ["url"] },
                "droplets.quiz": {
                  populate: {
                    questions: { populate: { answerOptions: true } },
                  },
                },
                "droplets.open-ended-quiz": {
                  populate: { questions: true },
                },
              },
            },
          },
        },
      },
    });
    if (!fullDroplet) throw new Error("Droplet not found");

    const contentMeta = `# ${fullDroplet.name}

## **Metadata**

Type: ${fullDroplet.type}
Focus Area: ${fullDroplet.focusArea}
Difficulty: ${fullDroplet.difficulty || "Not set"}

### Tags
${fullDroplet.tags?.map((tag) => `* ${tag.name}`).join("\n") || "No tags"}

### Authors
${
  fullDroplet.authorized_users
    ?.map(formatName)
    .filter(Boolean)
    .map((name) => `* ${name}`)
    .join("\n") || "No authors"
}

### Description
${fullDroplet.description ? fullDroplet.description.concat("\n") : "No description"}

### Overview
${fullDroplet.overview ? fullDroplet.overview.concat("\n") : "No overview"}

### Learning Objectives
${fullDroplet.learningObjectives?.map((objective) => `* ${objective.objective}`).join("\n") || "No objectives"}

### Next Steps
${fullDroplet.nextSteps?.map((resource) => `* ${resource.label} linked to: ${resource.url}`).join("\n") || "No next steps"}

### Prerequisites
${fullDroplet.prerequisites?.map((prereq) => `* ${prereq.name}`).join("\n") || "No prereqs"}

### Postrequisites
${fullDroplet.postrequisites?.map((postreq) => `* ${postreq.name}`).join("\n") || "No postreqs"}`;

    const contentLessons = `
## **Lessons**
${
  fullDroplet.lessons
    ?.map(
      (lesson) => `
### ${lesson.name}

${
  lesson.blocksVersion === "v2" && lesson.blocksV2
    ? convertBlockNoteToMarkdown(lesson.blocksV2)
    : lesson.blocks
        ?.map((block) => {
          if (block.__component === "droplets.generic") {
            return `#### Generic Droplet\n\n${block.content}`;
          }

          if (block.__component === "droplets.expandable") {
            return `#### Expandable Droplet\n\n##### ${block.title}\n\n${block.content}`;
          }

          if (block.__component === "droplets.callout") {
            const calloutContent = block.content
              .map((contentBlock) =>
                contentBlock.children.map((child) => child.text).join(""),
              )
              .join("\n");
            return `#### Callout Droplet\n\nColor: ${block.color}\nType: ${block.type}\n\n${calloutContent}`;
          }

          if (block.__component === "droplets.video") {
            return `#### Video\n\nVideo Link: ${block.url}`;
          }

          if (block.__component === "droplets.quiz") {
            const quizContent = block.questions
              .map(
                (question, qIndex) =>
                  `${qIndex + 1}. ${question.content}\n${question.answerOptions
                    .map(
                      (answer, aIndex) =>
                        `   ${aIndex + 1}. Answer: ${answer.content} is ${answer.isCorrect ? "correct" : "incorrect"}`,
                    )
                    .join("\n")}`,
              )
              .join("\n");
            return `#### Quiz\n\n${quizContent}`;
          }

          if (block.__component === "droplets.open-ended-quiz") {
            const openEndedContent = block.questions
              .map(
                (question, qIndex) =>
                  `${qIndex + 1}. ${question.content}\n   * Answer: ${question.correctAnswer}`,
              )
              .join("\n");
            return `#### Open-Ended Quiz\n\n${openEndedContent}`;
          }

          return "";
        })
        .join("\n\n") || ""
}
`,
    )
    .join("\n") || "No lessons"
}
`;

    // creating a binary large object file of markdown type
    const blob = new Blob([contentMeta.concat(contentLessons)], {
      type: "text/markdown",
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = `${fullDroplet.name}.md`;

    document.body.appendChild(link);
    link.click();

    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  if (compact) {
    return (
      <li className="rounded-md border border-slate-200 bg-slate-50 transition-colors hover:border-slate-300 dark:bg-slate-800">
        <Link
          className="relative inline-flex h-full w-full p-2"
          draggable={false}
          href={`/d/${droplet.slug}`}
        >
          <div className="flex flex-col items-center justify-center gap-1 text-center">
            <span className="text-center text-sm font-medium text-slate-900 dark:text-white">
              {droplet.name}
            </span>
          </div>
        </Link>
      </li>
    );
  }

  if (profilePage) {
    return (
      <li className="rounded-md border border-slate-200 bg-slate-50 transition-colors hover:border-slate-300 dark:border-slate-500 dark:bg-slate-800">
        <Link
          className="relative inline-flex h-full w-full p-6"
          draggable={false}
          href={
            (droplet.status == "draft" ? `/draft` : "") + `/d/${droplet.slug}`
          }
        >
          <div className="flex h-full w-full flex-col items-center justify-center gap-3">
            <span className="block text-center font-black text-slate-950 dark:text-slate-300">
              {droplet.name}
            </span>
          </div>
        </Link>
      </li>
    );
  }

  return (
    <Link
      draggable={false}
      className="block h-full"
      href={(droplet.status == "draft" ? `/draft` : "") + `/d/${droplet.slug}`}
    >
      <li className="flex h-full flex-col overflow-hidden rounded-lg border border-[#D0D5DD] bg-[#fcfcfd] p-2 transition-colors hover:border-slate-300 dark:border-slate-500 dark:bg-slate-800">
        <div className="flex flex-1 flex-col gap-3 p-4">
          <div className="space-y-3">
            <div className="flex flex-none flex-row flex-wrap gap-1.5">
              {droplet.status == "draft" ? (
                <span className="inline-flex items-center rounded-[16px] bg-slate-200 px-[9px] py-[4px] text-sm leading-[18px] font-medium text-slate-600 opacity-90 dark:bg-slate-600 dark:text-slate-300">
                  Draft
                </span>
              ) : null}

              {completionPercentage != 100 && dueDate && dueDate !== "" && (
                <Badge
                  className={getDueDateBadgeColor(daysUntil, true)}
                  variant="outline"
                >
                  <Clock size={15} className="mr-1" />

                  {(() => {
                    if (
                      DateTime.fromISO(dueDate).toISODate() ==
                      DateTime.local().toISODate()
                    ) {
                      return "Due today!";
                    } else if (daysUntil === 1) {
                      return `Due in 1 day`;
                    } else if (daysUntil > 0) {
                      return `Due in ${daysUntil} days`;
                    } else {
                      return daysUntil === -1
                        ? `One Day Late!`
                        : `${Math.abs(daysUntil)} Days Late!`;
                    }
                  })()}
                </Badge>
              )}

              {isEnrolled && dropletLessonIds.length > 0 && (
                <Badge
                  variant="outline"
                  className={cn(
                    "pointer-events-none rounded-[16px] border bg-white px-[9px] py-[4px] text-sm leading-[18px] font-medium dark:bg-transparent",
                    getCompletionBadgeColor(),
                  )}
                >
                  {completionPercentage}% Complete
                </Badge>
              )}

              <Badge
                variant="outline"
                className={cn(
                  "pointer-events-none rounded-[16px] border-0 px-[9px] py-[4px] text-sm leading-[18px] font-medium",
                  getTagColors(droplet.focusArea).bg,
                  getTagColors(droplet.focusArea).text,
                )}
              >
                {uppercaseFirstChar(droplet.focusArea)}
              </Badge>
              <Badge
                variant="outline"
                className={cn(
                  "pointer-events-none rounded-[16px] border-0 px-[9px] py-[4px] text-sm leading-[18px] font-medium",
                  getTagColors(droplet.type).bg,
                  getTagColors(droplet.type).text,
                )}
              >
                {uppercaseFirstChar(droplet.type)}
              </Badge>
              {droplet.tags?.map((tag) => (
                <Badge
                  key={tag.id}
                  variant="outline"
                  className={cn(
                    "pointer-events-none rounded-[16px] border-0 px-[9px] py-[4px] text-sm leading-[18px] font-medium",
                    getTagColors(tag.name).bg,
                    getTagColors(tag.name).text,
                  )}
                >
                  {tag.name}
                </Badge>
              ))}
              {droplet.difficulty && (
                <Badge
                  className={cn(
                    "pointer-events-none rounded-[16px] border-0 px-[9px] py-[4px] text-sm leading-[18px] font-medium",
                    getDifficultyBadgeColor(droplet.difficulty),
                  )}
                  variant="outline"
                >
                  {uppercaseFirstChar(droplet.difficulty)}
                </Badge>
              )}
            </div>
            <div className="flex flex-col justify-center gap-1">
              <span className="line-clamp-2 w-full place-self-end text-3xl font-black text-slate-950 dark:text-slate-300">
                {droplet.name}
              </span>

              {strippedDescription &&
                strippedDescription.trim() !== "<p></p>" &&
                strippedDescription.trim() !== "" && (
                  <>
                    <p
                      ref={textRef}
                      className={`${
                        descriptionExpanded ? "line-clamp-none" : "line-clamp-2"
                      } text-base text-slate-700 dark:text-slate-300`}
                    >
                      {strippedDescription}
                    </p>

                    {isTextClamped && !descriptionExpanded && (
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          setDescriptionExpanded(true);
                        }}
                        className="text-left text-sm text-sky-700 dark:text-sky-500"
                      >
                        See More
                      </button>
                    )}

                    {descriptionExpanded && (
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          setDescriptionExpanded(false);
                        }}
                        className="text-left text-sm text-sky-700 dark:text-sky-500"
                      >
                        See Less
                      </button>
                    )}
                  </>
                )}
            </div>
          </div>

          {/* The stars sit just above the author row (mt-auto), so the author
              keeps the whole row. zoom, not scale, so they only take the room
              they show (ODY-863). */}
          {hasRating && (
            <div className="mt-auto -mb-4 w-fit [zoom:0.55]">
              <StarRating
                value={droplet.averageRating || 0}
                enrollmentID={""}
                average={true}
                uniqueId={droplet.id.toString()}
              />
            </div>
          )}

          <div
            className={cn(
              "flex w-full flex-nowrap items-center justify-between gap-2",
              !hasRating && "mt-auto",
            )}
          >
            <div className="flex min-w-0 items-center gap-2">
              {bylineText}
              {showCreatedDate && droplet.createdAt && (
                <span className="flex flex-col text-xs text-slate-400 dark:text-slate-400">
                  <span>Created on</span>
                  <span>
                    {DateTime.fromISO(droplet.createdAt).toFormat(
                      "MMM d, yyyy",
                    )}
                  </span>
                </span>
              )}
            </div>

            <div className="ml-2 flex flex-shrink-0 items-center gap-1">
              <Button
                size="sm"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  exportDropletMarkdown().catch((error) => {
                    console.error("Error exporting droplet:", error);
                    toast.error("Failed to export Markdown. Please try again.");
                  });
                }}
                className={`${isAdmin ? "visible" : "hidden"} bg-transparent shadow-none hover:bg-transparent dark:bg-transparent dark:hover:bg-transparent`}
              >
                <div className="group relative">
                  <IconDownload
                    className="h-[18px] w-[18px] text-black dark:text-white"
                    stroke={1.8}
                  />
                  <span className="absolute top-full left-1/2 mt-1 w-max -translate-x-1/2 transform rounded bg-gray-800 px-2 py-1 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
                    Export Markdown
                  </span>
                </div>
              </Button>

              {typeof isArchived === "boolean" && (
                <>
                  {isCreator && (
                    <ArchiveButton
                      isArchived={isArchived}
                      onToggle={changeVisibility}
                    />
                  )}
                  <Button
                    size="sm"
                    aria-label="Favorite"
                    disabled={isFavoritePending}
                    onMouseEnter={() => setIsHovering(true)}
                    onMouseLeave={() => setIsHovering(false)}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      toggleFavorite();
                    }}
                    className="bg-transparent shadow-none hover:bg-transparent disabled:opacity-50 dark:bg-transparent dark:hover:bg-transparent"
                  >
                    <div className="group relative">
                      {isFavorited || isHovering ? (
                        <IconHeartFilled
                          className="h-5 w-5 text-black dark:text-white"
                          stroke={1.8}
                        />
                      ) : (
                        <IconHeart
                          className="h-5 w-5 text-black dark:text-white"
                          stroke={1.8}
                        />
                      )}
                      <span className="absolute top-full left-1/2 mt-1 w-max -translate-x-1/2 transform rounded bg-gray-800 px-2 py-1 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
                        {isFavorited ? "Unfavorite" : "Favorite"}
                      </span>
                    </div>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </li>
    </Link>
  );
}
