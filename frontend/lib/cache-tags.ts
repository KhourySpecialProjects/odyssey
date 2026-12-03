/**
 * Centralized cache tag taxonomy.
 *
 * Every `next: { tags }` fetch option and every `revalidateTag()` call should
 * reference constants from this file so invalidation stays consistent.
 *
 * publishDraftToOriginal and the four review workflow actions also flush on a
 * 5xx or network error (the write may have committed), never on a 4xx.
 *
 * ── Tag → Invalidated by ──────────────────────── Revalidate ────────────
 *
 * droplets        createDroplet, updateDroplet, deepDeleteDroplet,          900s
 *                 duplicateDroplet, publishDraftToOriginal, addLesson,
 *                 updateLesson, deleteLesson, duplicateLessonToDroplet,
 *                 updateDropletFunFact, updateDropletLearningObjective,
 *                 submitForReview, withdrawFromReview, sendFeedback,
 *                 publishWithReview
 *                 (favoriteDroplet does NOT invalidate: explore hearts read
 *                 the per-user favorites-{userId} tag instead)
 *                 (updateDropletAverageRating does NOT invalidate: the
 *                 average is an aggregate and may be up to 900s stale; the
 *                 rater's own rating refreshes via enrollments-{userId})
 * enrollments     Two-level tag system:                                      900s
 *                 ↳ Per-user tag "enrollments-{userId}":
 *                   createEnrollment, createEnrollmentFromEmail,
 *                   createEnrollmentDirect, deleteEnrollment,
 *                   archiveDroplet, togglePlaylistEnrollment,
 *                   enrollInPlaylist, changeEnrollmentRating,
 *                   updateEnrollmentFirstTime, updateViewedLessons,
 *                   recordMissingCompletion, favoriteDroplet
 *                   (markLessonAsComplete, completeLesson and
 *                   updateCompletionDate also do, but have no callers)
 *                 ↳ Global tag "enrollments" (sweeps all users):
 *                   updateDroplet (incl. draft saves), deepDeleteDroplet,
 *                   duplicateDroplet, publishDraftToOriginal,
 *                   publishWithReview, addLesson, deleteLesson,
 *                   duplicateLessonToDroplet
 *                 ↳ shared by all presets: minimal, withLessonIds,
 *                   dashboard, favorites (see enrollment-populates.ts)
 * playlists       createPlaylist, updatePlaylist, deletePlaylist,           900s
 *                 archivePlaylist, togglePlaylistEnrollment,
 *                 enrollInPlaylist, updateDroplet (not draft saves),
 *                 publishDraftToOriginal, publishWithReview
 *                 (playlist reads carry authorized_users, which is how the
 *                 playlist page decides "enrolled" — so enrollment toggles
 *                 still sweep this tag)
 * groups          createGroup, updateGroup, updateGroupMembers,             900s
 *                 deleteGroup, archiveGroup, setGroupArchivedForMe,
 *                 deletePlaylist, updateDroplet (not draft saves),
 *                 publishDraftToOriginal, publishWithReview
 * authors         createDroplet, updateDroplet (draft saves only when       900s
 *                 authorized_users changes), deepDeleteDroplet,
 *                 duplicateDroplet, publishDraftToOriginal,
 *                 publishWithReview, deletePlaylist, deleteGroup,
 *                 approveCreationRequest,
 *                 updateUserInfo (only when name/bio/photo/links/roles/
 *                 isEnabled change), deleteAuthorizedUser
 * notes           createNote, updateNoteContent, updateNotePosition,        900s
 *                 deleteNote, updateHighlight, deleteHighlight (notes show
 *                 their highlight). getHighlightsByAuthorizedUserAndLesson
 *                 also carries it, since it populates each highlight's note.
 * highlights      createHighlight, updateHighlight, deleteHighlight         900s
 * lesson          addLesson, updateLesson, deleteLesson,                    900s
 *                 duplicateLessonToDroplet, deepDeleteDroplet,
 *                 publishDraftToOriginal, publishWithReview
 *                 (getLessonBySlug carries only this tag — it returns no
 *                 droplet data, so droplet-level mutations don't flush it)
 * voyages         publishDraftToOriginal, publishWithReview,                900s
 *                 updateDroplet (on publish),
 *                 createVoyageWithNodes, publishVoyage,
 *                 updateVoyageWithNodes, deleteVoyage, archiveVoyage,
 *                 claimNodeForUser, unclaimVoyageDropletNode,
 *                 approveCreationRequest
 * friendships     sendFriendRequest, acceptFriendRequest,                   900s
 *                 rejectFriendRequest, cancelFriendRequest,
 *                 removeFriend, BlockUser, unblockUser
 * announcements   Two-level tag system:                                      900s
 *                 ↳ Global tag "announcements":
 *                   createFriendAnnouncement, giveKudos,
 *                   createPlaylistAnnouncement, createGroupAnnouncement,
 *                   createDropletAnnouncement, createWelcomeAnnouncements
 *                   (lib/system-announcement.ts),
 *                   createSystemBroadcast, sendFeedback,
 *                   publishWithReview
 *                 ↳ Per-user tag "user-feed-{userId}" (fetchAnnouncements):
 *                   markAnnouncementRead/Unread (read state is per user)
 * tags           createNewTag                                              3600s
 * due-dates       assignDropletDueDate, assignPlaylistDueDate,              900s
 *                 updateGroup, updateGroupMembers, deleteGroup,
 *                 archiveGroup (global tag only)
 * reports         createBugReport, deleteReport                             900s
 * access-requests createAccessRequest, deleteAccessRequest                  900s
 * creation-reqs   createCreationRequest, approveCreationRequest,            900s
 *                 deleteCreationRequest
 * datasets        createDataset, deleteDataset                              900s
 *                 (global tag; datasets are scoped to droplets)
 * users           Two-level tag system:                                      900s
 *                 ↳ Global tag "users" (user lists + every record read):
 *                   createAuthorizedUser, createBatchAuthorizedUsers,
 *                   updateUserInfo (admin edits, or self edits of
 *                   fields shown in user lists/search), deleteAuthorizedUser,
 *                   approveCreationRequest
 *                 ↳ Per-user tag "user-{email}" (every
 *                   getAuthorizedUserByEmail read, incl. getCachedUser):
 *                   setTimeZone, updateUserInfo (self edits),
 *                   togglePlaylistEnrollment, saveLearnerProfile
 *                 (profile fields, roles, account data only)
 * user-content    Two-level tag system (getCachedUserCreation):              900s
 *                 ↳ Per-user tag "user-content-{userId}":
 *                   createDroplet, duplicateDroplet (every author of the
 *                   new draft), createPlaylist
 *                 ↳ Global tag "user-content" (co-authors / playlist
 *                   creators affected): updateDroplet, deepDeleteDroplet,
 *                   updatePlaylist, deletePlaylist, archivePlaylist,
 *                   publishDraftToOriginal, voyage mutations,
 *                   submitForReview, withdrawFromReview, sendFeedback,
 *                   publishWithReview
 *                 (droplets + playlists on /my-content)
 * user-dashboard  Two-level tag system (getCachedUserDashboardFull):         900s
 *                 ↳ Per-user tag "user-dashboard-{userId}":
 *                   togglePlaylistEnrollment, enrollInPlaylist,
 *                   createPlaylist
 *                 ↳ Global tag "user-dashboard" (many users affected):
 *                   archivePlaylist, updatePlaylist, deletePlaylist,
 *                   createGroup, updateGroup, updateGroupMembers,
 *                   deleteGroup, archiveGroup, updateDroplet (not draft
 *                   saves), deepDeleteDroplet, archiveVoyage,
 *                   publishDraftToOriginal, publishWithReview
 *                 (playlists + groups on /dashboard)
 * voyage-enrollments Two-level tag system:                                   900s
 *                 ↳ Per-user tag "voyage-enrollments-{userId}":
 *                   enrollInVoyage, enrollInVoyageDirect,
 *                   unenrollFromVoyage, markVoyageNodeComplete
 *                 ↳ Global tag "voyage-enrollments": no per-user action
 *                   sweeps it (every read also carries the per-user tag of
 *                   each user it returns; voyage reads hold no enrollment
 *                   data)
 * user-social    Per-user tag "user-social-{userId}":                       900s
 *                 sendFriendRequest, acceptFriendRequest,
 *                 rejectFriendRequest, cancelFriendRequest,
 *                 removeFriend, BlockUser, unblockUser
 *                 (friend requests, blocked users, friendships)
 * user-groups     Per-user tag "user-groups-{userId}": refreshUserGroups        900s
 *                 (manual refresh on /g/dashboard). Also swept by the global
 *                 "groups" tag, since getUserGroups carries both.
 * favorites      Per-user tag "favorites-{userId}"                          900s
 *                 (getFavoritedDropletIds, explore hearts): favoriteDroplet
 * review          Per-droplet tag "review-{dropletId}": read by              900s
 *                 getReviewForDroplet; invalidated by getOrOpenReview
 *                 (create), addComment, editComment, deleteComment,
 *                 resolveComment, saveReviewScore, acceptAiScores,
 *                 unconfirmScores, submitForReview, withdrawFromReview,
 *                 sendFeedback, publishWithReview and publishDraftToOriginal
 *                 (both also flush the live droplet's tag; ODY-803 adds
 *                 its own)
 * overview-scan   Per-droplet tag "overview-scan-{dropletId}": read by      900s
 *                 getLatestOverviewScan; invalidated by runOverviewScan
 * mentor-setting  Global tag: read by getMentorSetting (Ask Mentor gate);     60s
 *                 no action invalidates it, it just expires (admins edit
 *                 the setting in Strapi)
 * co-completion   Global tag: read by getCoCompletion (rec. rules 3 and 5);    3600s
 *                 no action invalidates it, it just expires (aggregate counts)
 * streak          Per-user tag "streak-{userId}": read by getStreakFor (the     900s
 *                 learner's streak days); invalidated by recordStreakDay,
 *                 which updateViewedLessons calls on a lesson's first view
 * recommendations Per-user tag "recommendations-{userId}": read by            900s
 *                 getDismissedDropletIds and the engine's voyage and
 *                 playlist reads (lib/recommendations/candidates.ts), only
 *                 on per-student URLs (never a shared one). Invalidated by
 *                 dismissRecommendation. Enrollment, voyage and quiz changes
 *                 reach the picks through enrollments-{id},
 *                 voyage-enrollments-{id} and learner-profile-{id}, which
 *                 the engine's reads also carry.
 * mentor-chats   Per-user tag "mentor-chats-{userId}": read by                60s
 *                 listMentorChats; invalidated by saveMentorExchange and
 *                 the delete actions (ODY-937)
 * learner-profile Per-user tag "learner-profile-{userId}": read by            900s
 *                 getLearnerProfile (engine, Settings);
 *                 invalidated by saveLearnerProfile
 * droplet-badge   Per-droplet tag "droplet-badge-{dropletId}": every read of    900s
 *                 that droplet's picked badge or stored options
 *                 (getPickedBadges, getBadgeOptions); invalidated by
 *                 saveBadgeOptions and pickBadge (ODY-987)
 *                 ↳ Global tag "droplet-badges" (sweeps every droplet's
 *                   badge reads): carried by every read; no action sweeps
 *                   it yet, for a bulk reset by hand in the Strapi admin
 */

export const CACHE_TAGS = {
  // Global (shared across all users)
  users: "users", // profile fields, roles, account-level data (global sweep; see user(email))
  allUserContent: "user-content", // global sweep for /my-content (droplets + playlists)
  allUserDashboards: "user-dashboard", // global sweep for /dashboard (playlists + groups)
  userSocial: (userId: number) => `user-social-${userId}`, // friend requests, blocked, friendships
  droplets: "droplets",
  playlists: "playlists",
  authors: "authors",
  lesson: "lesson",
  announcements: "announcements",
  dropletBadges: "droplet-badges", // every droplet's badge reads (ODY-987); expires after 900s
  mentorSetting: "mentor-setting", // Ask Mentor gate; expires after 60s
  coCompletion: "co-completion", // droplet pair and completion counts (ODY-962, ODY-976); expires after 3600s
  tags: "tags",
  reports: "reports",
  accessRequests: "access-requests",
  creationRequests: "creation-requests",
  allGroups: "groups", // all group queries (getManagedGroups, getGroupBySlug, getGroupByID, getUserGroups, getGroupBySlugV2, fetchAnnouncements)
  allDueDates: "due-dates", // all due date queries (getGroupDueDates, getUserDueDates)
  allEnrollments: "enrollments", // global sweep for content mutations (updateDroplet, addLesson, etc.)
  datasets: "datasets", // global tag for dataset metadata
  voyages: "voyages", // voyages and voyage-node records
  allVoyageEnrollments: "voyage-enrollments", // global sweep; per-user voyage actions use voyageEnrollments(userId)

  // Per-user (scoped to individual user)
  // One user's own authorized-user record. Keyed by email because every
  // cached record read goes through getAuthorizedUserByEmail. Emails always
  // contain "@", so these can't collide with the other "user-*" tags.
  user: (email: string) => `user-${email.trim().toLowerCase()}`,
  userContent: (userId: number) => `user-content-${userId}`, // one user's /my-content
  userDashboard: (userId: number) => `user-dashboard-${userId}`, // one user's /dashboard
  userFeed: (userId: number) => `user-feed-${userId}`, // one user's announcement feed (read state)
  enrollments: (userId: number) => `enrollments-${userId}`,
  voyageEnrollments: (userId: number) => `voyage-enrollments-${userId}`,
  friendships: (userId: number) => `friendships-${userId}`,
  notes: (userId: number) => `notes-${userId}`,
  highlights: (userId: number) => `highlights-${userId}`,
  userGroups: (userId: number) => `user-groups-${userId}`, // a user's group list (getUserGroups); invalidated by refreshUserGroups
  favorites: (userId: number) => `favorites-${userId}`, // droplet ids the user favorited (explore hearts)
  streak: (userId: number) => `streak-${userId}`, // the days a user finished a new lesson (ODY-918)
  recommendations: (userId: number) => `recommendations-${userId}`, // one student's picks (ODY-952)
  dropletBadge: (dropletId: number) => `droplet-badge-${dropletId}`, // one droplet's picked badge and options (ODY-987)
  mentorChats: (userId: number) => `mentor-chats-${userId}`, // one student's saved Mentor chats (ODY-937)
  learnerProfile: (userId: number) => `learner-profile-${userId}`, // one student's quiz answers (ODY-953)

  // Per-droplet (scoped to one droplet)
  review: (dropletId: number) => `review-${dropletId}`, // one droplet's reviews, comments, scores
  overviewScan: (dropletId: number) => `overview-scan-${dropletId}`, // one droplet's saved overview scans and their dismissals (ODY-905)
};
