import { convertBlockNoteToMarkdown } from "@/lib/utils";
import { formatName } from "@/lib/author-names";
import { getDropletBySlug } from "@/lib/requests/droplet";

/** Builds the droplet's Markdown export and downloads it as `<name>.md`. */
export async function downloadDropletMarkdown(slug: string) {
  const fullDroplet = await getDropletBySlug(slug, {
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
