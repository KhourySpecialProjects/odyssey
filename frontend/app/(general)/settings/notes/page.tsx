import { Metadata } from "next";
import { getEnrollmentsByAuthorizedUser } from "@/lib/requests/enrollment-server";
import { getCurrentUser } from "@/lib/auth/session";
import { getAuthorizedUserId } from "@/lib/auth/current-user-id";
import { getAllNotesByUser } from "@/lib/requests/notes";
import { getAllHighlightsByUser } from "@/lib/requests/highlights";
import { hasDroplet } from "@/lib/enrollment-completion";
import { Note, Highlight } from "@/types";
import { PDFDocument } from "pdf-lib";
import { NoteSummary } from "@/components/droplets/lessons/note-taking/note-summary";
import { NotesManager } from "@/components/droplets/notes-manager";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Notes",
};

export default async function NotesPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser?.email) redirect("/");

  const userId = await getAuthorizedUserId(currentUser);
  if (!userId) redirect("/");
  const [rawEnrollments, allUserNotes, allUserHighlights] = await Promise.all([
    getEnrollmentsByAuthorizedUser(userId, {
      populate: {
        droplet: {
          populate: {
            lessons: {
              fields: ["id", "name", "slug"],
            },
          },
          fields: ["id", "name", "slug"],
        },
      },
    }),
    getAllNotesByUser(userId),
    getAllHighlightsByUser(userId),
  ]);

  const enrollments = rawEnrollments.filter(hasDroplet);

  // Build lessonId -> dropletId map from enrollments
  const lessonToDroplet = new Map<number, number>();
  for (const enrollment of enrollments) {
    for (const lesson of enrollment.droplet.lessons || []) {
      lessonToDroplet.set(lesson.id, enrollment.droplet.id);
    }
  }

  // Group by droplet
  const notesByDroplet = new Map<number, Note[]>();
  for (const note of allUserNotes) {
    const dropletId = lessonToDroplet.get(note.lesson?.id);
    if (dropletId == null) continue;
    if (!notesByDroplet.has(dropletId)) notesByDroplet.set(dropletId, []);
    notesByDroplet.get(dropletId)!.push(note);
  }

  const highlightsByDroplet = new Map<number, Highlight[]>();
  for (const hl of allUserHighlights) {
    if (!hl.lesson?.id) continue;
    const dropletId = lessonToDroplet.get(hl.lesson.id);
    if (dropletId == null) continue;
    if (!highlightsByDroplet.has(dropletId))
      highlightsByDroplet.set(dropletId, []);
    highlightsByDroplet.get(dropletId)!.push(hl);
  }

  // Build per-enrollment note/highlight data (keep all entries so indices align)
  const allNotesUnfiltered = enrollments.map((enrollment) => {
    const notes = notesByDroplet.get(enrollment.droplet.id) || [];
    const highlights = (
      highlightsByDroplet.get(enrollment.droplet.id) || []
    ).filter((hl) => !notes.some((n) => n.highlight?.id === hl.id));
    return { dropletId: enrollment.droplet.id, notes, highlights };
  });

  // Filtered version for the UI (only droplets with content)
  const allNotes = allNotesUnfiltered.filter(
    (d) => d.notes.length > 0 || d.highlights.length > 0,
  );

  const pdfDoc = await PDFDocument.create();

  for (let i = 0; i < enrollments.length; i++) {
    const enrollment = enrollments[i];
    const dropletData = allNotesUnfiltered[i];
    if (dropletData.notes.length === 0 && dropletData.highlights.length === 0)
      continue;
    const sectionPdfBytes = await NoteSummary({
      filteredHighlights: dropletData.highlights,
      notes: dropletData.notes,
      droplet: enrollment.droplet,
    });

    const sectionPdfDoc = await PDFDocument.load(sectionPdfBytes);
    const sectionPages = sectionPdfDoc.getPages();

    for (let j = 0; j < sectionPages.length; j++) {
      const [copiedPage] = await pdfDoc.copyPages(sectionPdfDoc, [j]);
      pdfDoc.addPage(copiedPage);
    }
  }

  const initialPdfBytes = await pdfDoc.save();

  return (
    <div className="flex w-full flex-col">
      <h1 className="mb-2 text-4xl font-semibold text-black dark:text-white">
        Notes
      </h1>
      <p className="mb-8 text-base text-slate-500 dark:text-slate-400">
        A collection of notes and highlights you have created.
      </p>
      <NotesManager
        enrollments={enrollments}
        allNotes={allNotes ? allNotes : []}
        initialPdfBytes={initialPdfBytes}
      />
    </div>
  );
}
