import { AuthorizedUser } from "@/components/admin/users/authorized-users";
import { AuthorizedUserRoleTitle } from "@/lib/globals";

export type FocusArea = "personal" | "professional" | "technical";

export type DropletType = "knowledge" | "skill";

export type Dataset = {
  id: number;
  documentId?: string;
  name: string;
  fileUrl: string;
  format: string;
  fileSize: number;
};

export type DropletDifficulty = "beginner" | "intermediate" | "advanced";

export type DropletStatus = "draft" | "edit" | "published";

export type AnnouncementType =
  | "playlist"
  | "droplet"
  | "friend"
  | "system"
  | "group"
  | "kudos"
  | "review_feedback"
  | "review_published"
  | "reminder";

export type HighlightColor =
  | "#f9a8d4"
  | "#fbd38d"
  | "#fff300"
  | "#86efac"
  | "#93c5fd";

/**
 * The exact text a highlight covered when it was saved, and up to 30
 * characters either side of it, so it can be found again after the lesson
 * is edited. Highlights saved before ODY-198 have none.
 */
export type HighlightContext = {
  quote: string;
  prefix: string;
  suffix: string;
};

export type AuthorizedUserRole = {
  id: number;
  documentId?: string;
  title: AuthorizedUserRoleTitle;
  authorizedUsers?: AuthorizedUser[];
};

export type Highlight = {
  id?: number;
  documentId?: string;
  authorized_user?: AuthorizedUser;
  text: string;
  position: {
    start: number;
    end: number;
  };
  color: HighlightColor;
  lesson?: Lesson;
  yLevel?: number;
  blockId: number;
  context?: HighlightContext | null;
  createdAt?: string;
  /**
   * The note linked to this highlight (one-to-one). Only the lesson viewer's
   * highlight fetch populates it; `id` is unknown for a note made since.
   */
  note?: { id?: number } | null;
};

export type User = {
  /** Strapi authorized-user id. Absent on tokens issued before it was added, or when the account no longer exists. */
  id?: number;
  /** Strapi v5 documentId. Absent on pre-v5 tokens. */
  documentId?: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  nuid?: string;
  roles: AuthorizedUserRoleTitle[];
  isActive: boolean;
};

export type AuthorizedUser = {
  groups: unknown;
  id: number;
  documentId?: string;
  email: string;
  roles: AuthorizedUserRole[];
  isEnabled: boolean;
  isPublic: boolean;
  enrollments?: Enrollment[];
  playlists?: Playlist[];
  linkedin: string;
  github: string;
  website: string;
  firstTime: boolean;
  mentorPersonalization?: boolean; // self-only; missing counts as on (ODY-935)
  onboardedAt?: string | null; // set once by saveLearnerProfile (ODY-953)
  firstName: string;
  lastName: string;
  bio: string;
  friendships: Friendship[];
  sent_requests: AuthorizedUser[];
  received_requests: AuthorizedUser[];
  profilePhoto: string;
  blocked: AuthorizedUser[];
  was_blocked: AuthorizedUser[];
  timeZone: TimeZone;
  groups?: Group[];
  droplets?: Droplet[];
  created_playlists?: Playlist[];
  dropletsFavorited?: Droplet[];
  playlists_archived?: Playlist[];
  creationRequest?: CreationRequest;
};

export type Media = {
  url: string;
  formats?: {
    thumbnail?: {
      url: string;
    };
  };
};

export type GalleryItem = {
  title?: string;
  description?: string;
  image_urls?: string[];
};

export type Gallery = {
  id: number;
  documentId?: string;
  title?: string;
  slug: string;
  items: GalleryItem[];
  subtitle: string;
};

export type NavItem = {
  href: string;
  label: string;
  isHidden?: boolean;
  icon?: React.ReactNode;
  /** Path prefix that marks the link current, when it differs from href's path */
  activePrefix?: string;
  /** Pages under this section, in the top bar's dropdown */
  menu?: NavItem[];
};

export type GeneralConfig = {
  /** The top bar's links */
  mainNav: NavItem[];
};

export type Block =
  | {
      __component: "droplets.generic";
      content: string;
      id?: number;
      sourceBlockIds?: number[]; // For grouped blocks - all source BlockNote block IDs
      _clientId?: string;
      nextSlideLayout?: "default" | "two-columns";
    }
  | {
      __component: "droplets.expandable";
      title: string;
      content: string;
      id?: number;
      _clientId?: string;
    }
  | {
      __component: "droplets.callout";
      content: { type: string; children: { type: string; text: string }[] }[];
      color: string;
      type: string;
      id?: number;
      _clientId?: string;
      iconEnabled?: boolean;
    }
  | {
      __component: "droplets.video";
      url: string;
      id?: number;
      _clientId?: string;
    }
  | {
      __component: "droplets.quiz";
      questions: {
        id: number;
        content: string;
        answerOptions: { id: number; content: string; isCorrect: boolean }[];
      }[];
      id?: number;
      _clientId?: string;
    }
  | {
      __component: "droplets.open-ended-quiz";
      questions: { id: number; content: string; correctAnswer: string }[];
      id?: number;
      _clientId?: string;
    }
  | {
      __component: "droplets.code-block";
      id?: number;
      language: string;
      code: string;
      editable: boolean;
      runnable: boolean;
      _clientId?: string;
    }
  | {
      __component: "droplets.sandpack-block";
      id?: number;
      template: string;
      files: string;
      showPreview: boolean;
      editable: boolean;
      description?: string;
      lockedFiles?: string;
      _clientId?: string;
    };

export type Lesson = {
  id: number;
  documentId?: string;
  name: string;
  slug: string;
  type: string;
  blocks: Block[]; // v1 blocks
  blocksV2?: CustomBlockNoteBlock[]; // v2 BlockNote JSON blocks
  blocksVersion?: "v1" | "v2";
  droplets: Droplet[];
  notes: string;
  orderIndex: number;
  originalLessonId?: number | null; // [EDIT]-draft lessons only: id of the live lesson this was cloned from
  updatedAt?: string;
};

export type Tag = {
  id: number;
  documentId?: string;
  slug: string;
  name: string;
  droplets: Droplet[];
};

export type LearnerGoal = "class" | "career" | "self" | "browsing";

/** One student's quiz answers (ODY-953). Student data: never log or capture it. */
export type LearnerProfile = {
  id: number;
  documentId?: string;
  goal: LearnerGoal | null;
  focusAreas: FocusArea[];
  interests: Pick<Tag, "id" | "name" | "slug">[];
  interestNote: string | null;
};

/** What saveLearnerProfile accepts. An omitted key is left unchanged, and null or [] clears it. */
export type LearnerProfileInput = {
  goal?: LearnerGoal | null;
  focusAreas?: FocusArea[];
  interestTagIds?: number[];
  interestNote?: string | null;
};

export type LearningObjective = {
  id: number;
  objective: string;
};

export type Resource = {
  id: number;
  label?: string;
  url: string;
};

export type Droplet = {
  id: number;
  documentId?: string;
  slug: string;
  name: string;
  description?: string;
  overview?: string;
  type: DropletType;
  focusArea: FocusArea;
  difficulty?: DropletDifficulty | null;
  tags?: Tag[];
  learningObjectives: LearningObjective[];
  lessons?: Lesson[];
  nextSteps?: Resource[];
  prerequisites?: Droplet[];
  postrequisites?: Droplet[];
  isHidden: boolean;
  status: DropletStatus;
  originalDropletId?: number;
  authorized_users?: AuthorizedUser[];
  isArchived?: boolean;
  inReview?: boolean;
  /** Create list: set when a reviewer sent changes back (not fetched yet) */
  changesRequested?: boolean;
  /** Create list: the reviewer's summary note shown under the title (not fetched yet) */
  reviewNote?: string | null;
  reviewRound?: number | null;
  submittedAt?: string | null;
  submittedBy?: Pick<AuthorizedUser, "id" | "firstName" | "lastName"> | null;
  funFact?: string;
  averageRating?: number;
  usersFavorited?: AuthorizedUser[];
  datasets?: Dataset[];
  presentationEnabled?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type RecommendationSurface =
  | "activity"
  | "recap"
  | "completion"
  | "onboarding";

export type RecommendationRule =
  | "next-in-voyage" // rule 1, voyage
  | "next-in-playlist" // rule 1, playlist
  | "postrequisite" // rule 2
  | "co-completion" // rule 3
  | "interest" // rule 4, quiz tags and focus areas
  | "popular"; // rule 5, rating/popularity fallback (also the stub)

/** The droplet fields every recommendation carries, with nested relations trimmed to what is fetched. */
export type RecommendedDroplet = Omit<
  Pick<
    Droplet,
    | "id"
    | "documentId"
    | "name"
    | "slug"
    | "type"
    | "focusArea"
    | "difficulty"
    | "description"
    | "averageRating"
    | "tags"
    | "lessons"
    | "authorized_users"
  >,
  "lessons" | "tags" | "authorized_users" | "documentId"
> & {
  documentId: string;
  lessons?: Pick<Lesson, "id" | "documentId">[];
  tags?: Pick<Tag, "id" | "documentId" | "name" | "slug">[];
  authorized_users?: Pick<
    AuthorizedUser,
    "id" | "documentId" | "firstName" | "lastName"
  >[];
};

/** One recommended droplet, why it was picked and by which rule. */
export type Recommendation = {
  droplet: RecommendedDroplet;
  reason: string;
  rule: RecommendationRule;
};

export type RecommendationOptions = {
  surface: RecommendationSurface;
  limit: number;
  excludeDropletIds?: number[];
};

export type QuizAnswerOption = {
  id: number;
  content: string;
  isCorrect: boolean;
};

export type QuizQuestion = {
  id: number;
  content: string;
  answerOptions: QuizAnswerOption[];
};

export type OpenEndedQuizQuestion = {
  id: number;
  content: string;
  correctAnswer: string;
};

export type Quiz = {
  id: number;
  questions: QuizQuestion[];
};

export type OpenEndedQuiz = {
  id: number;
  questions: OpenEndedQuizQuestion[];
};

export type Enrollment = {
  id: string;
  documentId?: string;
  authorizedUser: AuthorizedUser;
  droplet: Droplet | null;
  viewedLessons: Lesson[];
  isComplete: boolean;
  rating: number;
  isFirstTime: boolean;
  isArchived: boolean;
  notes: Note[];
  completionDate: Date;
  lastProgressDate?: string | null;
};

export type EnrollmentWithDroplet = Enrollment & { droplet: Droplet };

export interface Playlist {
  id: number;
  documentId?: string;
  name: string;
  slug: string;
  isPublic: boolean;
  description?: string;
  duration: "short" | "medium" | "long";
  droplets?: Droplet[];
  authorized_users?: {
    id: number;
    email: string;
  }[];
  authors?: AuthorizedUser[];
  users_archived?: AuthorizedUser[];
  isArchived?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type PlaylistListResponse = {
  data: Playlist[];
  meta: {
    pagination: {
      page: number;
      pageSize: number;
      pageCount: number;
      total: number;
    };
  };
};

export type GroupSemester =
  | "Open Membership"
  | "Spring 2025"
  | "Summer 1 2025"
  | "Summer 2 2025"
  | "Summer 2025"
  | "Fall 2025"
  | "Spring 2026"
  | "Summer 1 2026"
  | "Summer 2 2026"
  | "Summer 2026"
  | "Fall 2026"
  | "Spring 2027"
  | "Summer 1 2027"
  | "Summer 2 2027"
  | "Summer 2027"
  | "Fall 2027";

export type Group = {
  id: number;
  documentId?: string;
  groupName: string;
  slug: string;
  description?: string;
  semester: GroupSemester;
  isArchived: boolean;
  creator?: AuthorizedUser;
  admins?: AuthorizedUser[];
  managers?: AuthorizedUser[];
  members?: AuthorizedUser[];
  droplets?: Droplet[];
  playlists?: Playlist[];
  voyages?: Voyage[];
  users_archived?: AuthorizedUser[];
};

export type GroupListResponse = {
  data: Group[];
  meta: {
    pagination: {
      page: number;
      pageSize: number;
      pageCount: number;
      total: number;
    };
  };
};

export type ActionResponse<T = unknown> = {
  ok: boolean;
  data?: T | null;
  error?: unknown;
  message?: string;
};

export type Friendship = {
  authorized_users: AuthorizedUser[];
};

/** Worked out when the feed loads, never stored on the reminder. */
export type ReminderFeedData = {
  headline: string;
  progress: { viewed: number; total: number } | null;
  nextLesson: { name: string; slug: string } | null;
  started: boolean;
  dueDate?: string;
  dueGroupName?: string;
};

export type Announcement = {
  id: number;
  documentId?: string;
  type: AnnouncementType;
  firstCreated: Date;
  content: string;
  droplet?: Droplet;
  group?: Group;
  authorized_user?: AuthorizedUser;
  playlist?: Playlist;
  kudosGiven?: AuthorizedUser[];
  reminderCount?: number | null;
  reminderSnoozedUntil?: string | null;
  reminderMutedUntil?: string | null;
  reminder?: ReminderFeedData;
};

export type ReviewState = "open" | "sent" | "published";

export type ReviewCommentField =
  | "blocks"
  | "description"
  | "overview"
  | "objective"
  // The Overview's title, and its other sections (whole-section comments)
  | "name"
  | "authors"
  | "nextSteps"
  | "prerequisites"
  | "postrequisites"
  | "funFact"
  | "datasets";

export type AiScoringRunState =
  | "queued"
  | "running"
  | "done"
  | "partial"
  | "failed";

/**
 * Text in a block or field (with its quote and context), a whole block, or a
 * whole Overview section
 */
export type ReviewAnchor =
  | {
      v: 1;
      field: ReviewCommentField;
      blockId?: string;
      /** Across BlockNote blocks: the last block, which `end` is in */
      endBlockId?: string;
      start?: number;
      end?: number;
      quote: string;
      prefix: string;
      suffix: string;
      /** At one spot: just before the quote, or just after it */
      point?: "before" | "after";
    }
  | { v: 1; field: ReviewCommentField; blockId: string }
  | { v: 1; field: ReviewCommentField; blockId?: never };

/** The text-quote member of ReviewAnchor */
export type ReviewTextAnchor = Extract<ReviewAnchor, { quote: string }>;

/** A passage the AI flagged in a score (ODY-805 contract) */
export type AiFinding = {
  id: string;
  quote: string;
  reason: string;
  /** Null: an Overview field */
  lessonId: number | null;
  anchor: ReviewTextAnchor;
};

export type AiRunSection = number | "overall";

export type AiRunProgress = {
  done: AiRunSection[];
  current: AiRunSection | null;
};

export type ReviewCriterion = {
  id: number;
  documentId?: string;
  name: string;
  lessonDescription: string;
  overallDescription: string;
  order: number;
  active: boolean;
};

export type ReviewCriterionSnapshot = Pick<
  ReviewCriterion,
  "id" | "name" | "lessonDescription" | "overallDescription" | "order"
>;

export type ReviewLessonChange = {
  id: number;
  title: string;
  change: "added" | "changed" | "unchanged";
};

export type ReviewChanges = {
  liveCopy: boolean;
  lessons: ReviewLessonChange[];
  removed: { id: number; title: string }[];
};

export type Review = {
  id: number;
  documentId?: string;
  droplet?: Droplet | null;
  reviewer?: AuthorizedUser | null;
  round: number;
  key: string;
  state: ReviewState;
  summaryNote?: string | null;
  sentAt?: string | null;
  comments?: ReviewComment[];
  scores?: ReviewScore[];
  aiScoringRuns?: AiScoringRun[];
};

export type ReviewComment = {
  id: number;
  documentId?: string;
  review?: Review | null;
  lesson?: Lesson | null;
  field: ReviewCommentField;
  anchor: ReviewAnchor;
  body: string;
  author?: AuthorizedUser | null;
  resolvedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  /** Set on a reply: the root comment it belongs to */
  parent?: Pick<ReviewComment, "id"> | null;
  /** The root's thread, oldest first; attached by the read (ODY-881) */
  replies?: ReviewComment[];
  /** The viewer wrote this comment or reply */
  mine?: boolean;
  /**
   * A comment carried into a later round is a copy: this is the comment as
   * first written, with its date and its review's round (ODY-807)
   */
  carriedFrom?: Pick<ReviewComment, "id" | "createdAt" | "review"> | null;
};

export type ReviewScore = {
  id: number;
  documentId?: string;
  review?: Review | null;
  lesson?: Lesson | null;
  criterion?: ReviewCriterion | null;
  criterionName: string;
  value: number | null;
  aiValue: number | null;
  aiRationale?: string | null;
  /** Reviewer-only: never returned to authors */
  aiFindings?: AiFinding[] | null;
  key: string;
};

export type AiScoringRun = {
  id: number;
  documentId?: string;
  review?: Review | null;
  runState: AiScoringRunState;
  model?: string | null;
  promptVersion?: string | null;
  criteria?: ReviewCriterionSnapshot[] | null;
  failedLessons?: AiRunSection[] | null;
  progress?: AiRunProgress | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  error?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
};

export type Note = {
  id: number;
  documentId?: string;
  content: string;
  lesson: Lesson;
  enrollment: Enrollment;
  positionY: number;
  highlight?: Highlight;
};

export type TimeZone =
  | "America/New_York"
  | "America/Chicago"
  | "America/Denver"
  | "America/Phoenix"
  | "America/Los_Angeles"
  | "America/Anchorage"
  | "Pacific/Honolulu"
  | "America/Bogota"
  | "America/Lima"
  | "America/Caracas"
  | "America/Santiago"
  | "America/Argentina/Buenos_Aires"
  | "America/Sao_Paulo"
  | "Europe/London"
  | "Europe/Berlin"
  | "Europe/Paris"
  | "Europe/Madrid"
  | "Europe/Rome"
  | "Europe/Athens"
  | "Europe/Istanbul"
  | "Europe/Moscow"
  | "Asia/Dubai"
  | "Asia/Kolkata"
  | "Asia/Shanghai"
  | "Asia/Tokyo"
  | "Asia/Seoul"
  | "Asia/Bangkok"
  | "Asia/Singapore"
  | "Asia/Jakarta"
  | "Asia/Hong_Kong"
  | "Australia/Sydney"
  | "Australia/Melbourne"
  | "Australia/Brisbane"
  | "Pacific/Auckland"
  | "Pacific/Fiji"
  | "Africa/Cairo"
  | "Africa/Johannesburg"
  | "Africa/Lagos"
  | "Africa/Nairobi";

export type DueDate = {
  dueDate: DateTime;
  authorized_user: AuthorizedUser;
  droplet?: Droplet;
  playlist?: Playlist;
  group: Group;
};

export type CreationRequest = {
  id: number;
  documentId?: string;
  motivation: string;
  dropletIdea: string;
  user: AuthorizedUser;
  voyageNode?: VoyageNode;
};

export interface Voyage {
  id: number;
  documentId?: string;
  name: string;
  slug: string;
  description: string;
  status: "draft" | "published";
  isSequential: boolean;
  isArchived?: boolean;
  authors?: AuthorizedUser[];
  voyage_nodes?: VoyageNode[];
  createdAt?: string;
  updatedAt?: string;
}

export interface VoyageNode {
  id: number;
  documentId?: string;
  isMainPath: boolean;
  branchType: "required" | "optional";
  nodeType: "playlist" | "droplet";
  orderIndex: number;
  label: string;
  voyage?: Voyage;
  playlist?: Playlist;
  droplet?: Droplet;
  claimedBy?: AuthorizedUser;
  claimStatus?: "unclaimed" | "claimed" | "authored" | null;
  parentNode?: VoyageNode | null;
  childNodes?: VoyageNode[];
}

export interface VoyageEnrollment {
  id: number;
  documentId?: string;
  enrolledAt: string;
  completionPercentage: number;
  authorizedUser?: AuthorizedUser;
  voyage?: Voyage;
}

export interface VoyageNodeCompletion {
  id: number;
  documentId?: string;
  completedAt: string;
  authorizedUser?: AuthorizedUser;
  voyageNode?: VoyageNode;
  voyageEnrollment?: VoyageEnrollment;
}

/** A day a learner finished at least one new lesson, in their time zone (ODY-918) */
export interface StreakDayEntry {
  id: number;
  documentId?: string;
  /** `<userId>:<date>`, unique */
  key: string;
  /** YYYY-MM-DD */
  date: string;
  /** The lessons finished for the first time that day */
  lessonIds: number[];
  /** A missed day the learner spent a revive on (ODY-920) */
  revived?: boolean;
  user?: AuthorizedUser;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- BlockNote block props/content are dynamic, and consumers read arbitrary keys */
interface CustomBlockNoteBlock {
  id: string;
  type: string;
  props: Record<string, any>;
  content?:
    | any[]
    | {
        rows: any[];
        type: string;
        columnWidths: (number | null)[];
      };
  children: any[];
}
/* eslint-enable @typescript-eslint/no-explicit-any */
