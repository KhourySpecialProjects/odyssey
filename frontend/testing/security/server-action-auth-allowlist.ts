/** Intentionally unauthenticated. Each entry needs a reason a reviewer can check. */
export const PUBLIC_ACTIONS: Record<string, string> = {
  "lib/requests/voyage.ts#getVoyages":
    "Takes no arguments and runs one fixed query: published, non-archived voyages only, the same list the public explore page shows (ODY-505).",
};

/** Known unguarded exports, owned by an ODY-501 sub-issue. This list may only shrink. */
export const PENDING_AUTH: Record<string, `ODY-${number}`> = {
  // ODY-503

  // ODY-504
  "lib/actions/auto-format-slides.ts#autoFormatSlides": "ODY-504",
  "lib/import/custom-prompt-ai.ts#customPromptAI": "ODY-504",
  "lib/import/expand-with-ai.ts#expandLessonContent": "ODY-504",
  "lib/import/split-with-ai.ts#splitTextWithAI": "ODY-504",
  "lib/requests/dataset.ts#getDatasetsByDropletId": "ODY-504",
  "lib/requests/droplet.ts#archiveDroplet": "ODY-504",
  "lib/requests/droplet.ts#createDroplet": "ODY-504",
  "lib/requests/droplet.ts#createNewTag": "ODY-504",
  "lib/requests/droplet.ts#duplicateDroplet": "ODY-504",
  "lib/requests/droplet.ts#favoriteDroplet": "ODY-504",
  "lib/requests/droplet.ts#getDraftDroplets": "ODY-504",
  "lib/requests/droplet.ts#getDropletById": "ODY-504",
  "lib/requests/droplet.ts#getDropletBySlug": "ODY-504",
  "lib/requests/droplet.ts#getDroplets": "ODY-504",
  "lib/requests/droplet.ts#getFavoritedDropletIds": "ODY-504",
  "lib/requests/droplet.ts#getInReviewDroplets": "ODY-504",
  "lib/requests/droplet.ts#getRandomFunFactDroplet": "ODY-504",
  "lib/requests/droplet.ts#updateDropletAverageRating": "ODY-504",
  "lib/requests/galleries.ts#getGalleryBySlug": "ODY-504",
  "lib/requests/lesson-lock.ts#getCurrentAuthorizedUserId": "ODY-504",
  "lib/requests/lesson.ts#getLessonBySlug": "ODY-504",
  "lib/requests/lesson.ts#markLessonAsComplete": "ODY-504",
  "lib/requests/lesson.ts#revalidateLesson": "ODY-504",

  // ODY-506
  "lib/kudos.ts#giveKudos": "ODY-506",
  "lib/requests/feed.ts#createDropletAnnouncement": "ODY-506",
  "lib/requests/feed.ts#createFriendAnnouncement": "ODY-506",
  "lib/requests/feed.ts#createGroupAnnouncement": "ODY-506",
  "lib/requests/feed.ts#createKudosAnnouncement": "ODY-506",
  "lib/requests/feed.ts#createPlaylistAnnouncement": "ODY-506",
  "lib/requests/feed.ts#createSystemAnnouncement": "ODY-506",
  "lib/requests/feed.ts#fetchAnnouncements": "ODY-506",
  "lib/requests/feed.ts#fetchUserAnnouncements": "ODY-506",
  "lib/requests/feed.ts#getUnreadAnnouncementCount": "ODY-506",
  "lib/requests/feed.ts#markAnnouncementRead": "ODY-506",
  "lib/requests/feed.ts#markAnnouncementUnread": "ODY-506",
  "lib/requests/friends.ts#acceptFriendRequest": "ODY-506",
  "lib/requests/friends.ts#BlockUser": "ODY-506",
  "lib/requests/friends.ts#cancelFriendRequest": "ODY-506",
  "lib/requests/friends.ts#fetchFriends": "ODY-506",
  "lib/requests/friends.ts#fetchFriendshipsById": "ODY-506",
  "lib/requests/friends.ts#fetchFriendshipsByUserIds": "ODY-506",
  "lib/requests/friends.ts#fetchSuggestionsById": "ODY-506",
  "lib/requests/friends.ts#getSentRequestIds": "ODY-506",
  "lib/requests/friends.ts#rejectFriendRequest": "ODY-506",
  "lib/requests/friends.ts#removeFriend": "ODY-506",
  "lib/requests/friends.ts#sendFriendRequest": "ODY-506",
  "lib/requests/friends.ts#unblockUser": "ODY-506",

  // ODY-507
  "lib/requests/enrollment.ts#calculateDropletAverageRating": "ODY-507",
  "lib/requests/enrollment.ts#changeEnrollmentRating": "ODY-507",
  "lib/requests/enrollment.ts#createEnrollment": "ODY-507",
  "lib/requests/enrollment.ts#createEnrollmentDirect": "ODY-507",
  "lib/requests/enrollment.ts#createEnrollmentFromEmail": "ODY-507",
  "lib/requests/enrollment.ts#deleteEnrollment": "ODY-507",
  "lib/requests/enrollment.ts#fetchEnrollmentMetadata": "ODY-507",
  "lib/requests/enrollment.ts#getEnrollByID": "ODY-507",
  "lib/requests/enrollment.ts#getEnrollmentByUserAndDroplet": "ODY-507",
  "lib/requests/enrollment.ts#getEnrollmentsByAuthorizedUser": "ODY-507",
  "lib/requests/enrollment.ts#getEnrollmentsForGroupMembers": "ODY-507",
  "lib/requests/enrollment.ts#recordMissingCompletion": "ODY-507",
  "lib/requests/enrollment.ts#updateCompletionDate": "ODY-507",
  "lib/requests/enrollment.ts#updateEnrollmentFirstTime": "ODY-507",
  "lib/requests/enrollment.ts#updateViewedLessons": "ODY-507",
  "lib/requests/playlist-enrollment.ts#enrollInPlaylist": "ODY-507",
  "lib/requests/playlist-enrollment.ts#togglePlaylistEnrollment": "ODY-507",
  "lib/requests/voyage-enrollment.ts#checkAndCompleteVoyageNode": "ODY-507",
  "lib/requests/voyage-enrollment.ts#checkDropletVoyageNode": "ODY-507",
  "lib/requests/voyage-enrollment.ts#enrollInVoyageDirect": "ODY-507",
  "lib/requests/voyage-enrollment.ts#getVoyageEnrollment": "ODY-507",
  "lib/requests/voyage-enrollment.ts#getVoyageEnrollmentsByUser": "ODY-507",
  "lib/requests/voyage-enrollment.ts#getVoyageEnrollmentsForGroupMembers":
    "ODY-507",
  "lib/requests/voyage-enrollment.ts#getVoyageNodeCompletions": "ODY-507",
  "lib/requests/voyage-enrollment.ts#markVoyageNodeComplete": "ODY-507",
  "lib/requests/voyage-enrollment.ts#unenrollFromVoyage": "ODY-507",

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

<<<<<<< HEAD
=======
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

>>>>>>> origin/develop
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
