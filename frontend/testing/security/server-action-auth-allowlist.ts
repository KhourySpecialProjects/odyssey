/** Intentionally unauthenticated. Each entry needs a reason a reviewer can check. */
export const PUBLIC_ACTIONS: Record<string, string> = {
  "lib/requests/galleries.ts#getGalleryBySlug":
    "The logged-out /features page shows a gallery. A fixed query by slug: the caller picks no fields or populate, and galleries are marketing content with no drafts.",
  "lib/requests/droplet.ts#getRandomFunFactDroplet":
    "Logged-out Explore pages show a fun fact. A fixed query that takes no arguments and returns only published, visible droplets (id, name, slug, funFact).",
  "lib/requests/voyage.ts#getVoyages":
    "Takes no arguments and runs one fixed query: published, non-archived voyages only, the same list the public explore page shows (ODY-505).",
};

/** Known unguarded exports, owned by an ODY-501 sub-issue. This list may only shrink. */
export const PENDING_AUTH: Record<string, `ODY-${number}`> = {
  // ODY-503

  // ODY-504
  "lib/requests/droplet.ts#getDropletById": "ODY-504",
  "lib/requests/droplet.ts#getDropletBySlug": "ODY-504",
  "lib/requests/droplet.ts#getDroplets": "ODY-504",

  // ODY-508
  "lib/requests/highlights.ts#getAllHighlightsByUser": "ODY-508",
  "lib/requests/highlights.ts#getHighlightsByAuthorizedUserAndLesson":
    "ODY-508",
  "lib/requests/highlights.ts#getHighlightsByDroplet": "ODY-508",
  "lib/requests/notes.ts#createNote": "ODY-508",
  "lib/requests/notes.ts#deleteNote": "ODY-508",
  "lib/requests/notes.ts#getAllNotesByUser": "ODY-508",
  "lib/requests/notes.ts#getNotesByDroplet": "ODY-508",
  "lib/requests/notes.ts#updateNoteContent": "ODY-508",
  "lib/requests/notes.ts#updateNotePosition": "ODY-508",

  // ODY-509
  "lib/requests/admin-stats.ts#getAdminDashboardStats": "ODY-509",
  "lib/requests/analytics.ts#getRetentionData": "ODY-509",
  "lib/requests/authorized-user.ts#fetchAuthorizedUsers": "ODY-509",
  "lib/requests/authorized-user.ts#fetchAuthorizedUsersMetadata": "ODY-509",
  "lib/requests/authorized-user.ts#fetchContentCreators": "ODY-509",
  "lib/requests/authorized-user.ts#fetchIsAuthorizedUser": "ODY-509",
  "lib/requests/authorized-user.ts#fetchWebsiteCreators": "ODY-509",
  "lib/requests/authorized-user.ts#getAuthorizedUserByEmail": "ODY-509",
  "lib/requests/authorized-user.ts#getAuthorizedUsersByEmails": "ODY-509",
  "lib/requests/authorized-user.ts#searchAuthorizedUsers": "ODY-509",
  "lib/requests/droplet-analytics.ts#getDropletAnalytics": "ODY-509",

  // ODY-510
  "lib/actions.ts#createAccessRequest": "ODY-510",
  "lib/actions.ts#createAuthorizedUserWithState": "ODY-510",
  "lib/actions.ts#createBugReport": "ODY-510",
  "lib/actions.ts#createCreationRequest": "ODY-510",
  "lib/actions.ts#deleteAccessRequest": "ODY-510",
  "lib/actions.ts#deleteCreationRequest": "ODY-510",
  "lib/actions.ts#deleteDataset": "ODY-510",
  "lib/actions.ts#deleteImage": "ODY-510",
  "lib/actions.ts#fetchCreationRequestByUser": "ODY-510",
  "lib/actions.ts#fetchCreationRequests": "ODY-510",
  "lib/actions.ts#saveNotebookContent": "ODY-510",
  "lib/actions.ts#uploadDataset": "ODY-510",
  "lib/actions.ts#uploadImage": "ODY-510",
};
