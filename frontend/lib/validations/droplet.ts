import { z } from "zod";
import { DROPLET_FILTERS } from "../globals";
const findFilterOptions = (name: string) =>
  DROPLET_FILTERS.find((f) => f.name === name)!.options.map((o) => o.value) as [
    string,
    ...string[],
  ];

const focusAreas = findFilterOptions("focusArea");
const types = findFilterOptions("type");
const difficulties = findFilterOptions("difficulty");

export const NewDropletSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Give the droplet a name of at least 2 characters.")
    .max(100, "Keep the name under 100 characters."),
  type: z.enum(types, { error: "Choose a type." }),
});

export const DropletSchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string(),
  authorized_users: z.number().array(),
  focusArea: z.enum(focusAreas),
  type: z.enum(types),
  difficulty: z.enum(difficulties),
  tagIds: z.number().array(),
  isHidden: z.boolean().optional(),
  presentationEnabled: z.boolean().optional(),
  learningObjectives: z.string().min(2).max(200).array(),
  prerequisiteIds: z.number().array(),
  postrequisiteIds: z.number().array(),
  nextSteps: z
    .object({
      label: z.string().min(2).max(100).optional(),
      url: z.string().url(),
    })
    .array(),
  datasets: z
    .object({
      name: z.string(),
      url: z.string(),
      fileType: z.string(),
      fileSize: z.number(),
    })
    .array(),
  overview: z.string(),
  description: z.string(),
  lessons: z
    .object({
      id: z.number(),
    })
    .array(),
  status: z.string(),
});
