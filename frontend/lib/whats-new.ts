/** Content of the "What's new in Odyssey V3" page (/features), from work shipped 2026-10-01 to 2026-12-14. */

export interface Shot {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export interface HighlightPart {
  title?: string;
  points: string[];
  shot: Shot;
}

export interface Highlight {
  /** Section anchor, also the chart island's link. */
  id: string;
  /** Short name on the chart. */
  label: string;
  /** `cov-<focus>-<type>` island colours. */
  tone: string;
  audience: string;
  title: string;
  lede: string;
  note?: string;
  parts: HighlightPart[];
}

export interface Area {
  title: string;
  items: string[];
}

export const RELEASE = {
  version: "3.0",
  released: "December 2026",
};

export interface Pillar {
  title: string;
  body: string;
  /** Highlight ids this pillar links to. */
  sections: string[];
}

/** Why V3 exists: the two problems and the two pillars from the V3 pitch. */
export const OVERVIEW = {
  title: "Why we built V3",
  paragraphs: [
    "Odyssey is a micro-learning platform built for Northeastern students to learn a variety of topics outside of the classroom. Before V3, Odyssey had the systems for students and faculty to create content and engage with it.",
    "However, there were 2 clear problems. Many students stopped using Odyssey once CS1200 ended, and a lot of content got stuck in review because of blockers in the pipeline. V3 offers several solutions to fix these problems.",
  ],
  pillars: [
    {
      title: "Keep students coming back",
      body: "Most students opened Odyssey to complete an assignment. AI Mentor and notes help them learn more from each droplet. Streaks, badges, and reminders give them a reason to return. Recommendations help learners find the content they are actually interested in.",
      sections: ["mentor", "notes", "streaks"],
    },
    {
      title: "Get content published faster",
      body: "Reviewing a droplet was slow, and every reviewer judged it differently. The Scorecard, comment threads and pre-publish checks give authors and reviewers one shared structure. Authors catch problems before they submit, and talk directly with their reviewer to create the best possible droplet.",
      sections: ["review"],
    },
  ] satisfies Pillar[],
};

export const HIGHLIGHTS: Highlight[] = [
  {
    id: "mentor",
    label: "AI Mentor",
    tone: "cov-technical-skill",
    audience: "For students",
    title: "AI Mentor",
    lede: "Mentor is an agent that knows about how you use Odyssey such as the droplets you completed. Mentor will give you curated tips and hints to help you maximize your learning.",
    // note: "Mentor appears in lessons once it's turned on for your course.",
    parts: [
      {
        points: [
          "Ask anything about the lesson, or start with Summarize this lesson or Quiz me on this.",
          "Select any text in a lesson and choose Explain.",
          "Picked a wrong quiz answer? Explain my answer gives you a hint, not the answer.",
          "Answers link to the passages they came from.",
          "Copy an answer, save it to your notes, or vote it up or down to help improve Mentor.",
          "Your chats are saved. Pick one up in any lesson, or find them all under Mentor chats on Home.",
          "With personalization on, Mentor takes into account the droplets you've finished and the quiz questions you missed. You can turn it off in Settings.",
          "Mentor never sends your name, email or grades.",
        ],
        shot: {
          src: "/whats-new/mentor-chat.webp",
          alt: "A lesson on SQL joins with the Mentor panel open. A student asked when to use a left join, and Mentor's answer is marked as read from the lesson, with Copy, Save to notes and vote buttons.",
          width: 1600,
          height: 1300,
        },
      },
    ],
  },
  {
    id: "notes",
    label: "Notes",
    tone: "cov-personal-skill",
    audience: "For students",
    title: "Notes and highlights",
    lede: "Notes has received a glow-up in V3. The Notes and Mentor can be found in the same panel and now there is a highlighting mode for quick, easy highlights.",
    parts: [
      {
        points: [
          "Turn on highlight mode, pick a colour, and select text to highlight it. On touch screens, tap Highlight.",
          "Notes are cards in lesson order, each with the text it quotes. They save as you type.",
          "Click a note to jump to its text. Hover over either one and the other lights up.",
          "Save a Mentor answer as a note. It's labelled From Mentor.",
          "Deleted a note by mistake? Undo brings it back.",
        ],
        shot: {
          src: "/whats-new/notes.webp",
          alt: "A lesson with yellow, blue and green highlights and the Notes panel open, listing notes that quote the highlighted text.",
          width: 1200,
          height: 1200,
        },
      },
    ],
  },
  {
    id: "streaks",
    label: "Streaks and badges",
    tone: "cov-professional-skill",
    audience: "For students",
    title: "Streaks, badges and reminders",
    lede: "More incentives to come back to Odyssey. Collect all the badges Odyssey has to offer and push your streak to the limit!",
    parts: [
      {
        points: [
          "Your streak grows each day you open a new lesson. It shows in the header, under lessons and in your feed.",
          "Missed a day? You get two free revives a month.",
          "Finish a droplet that has a badge and the badge is yours. Find it on the Recap page, under Badges on Home and on your profile.",
          "Reminder cards in your feed show your progress, the due date and a link back in.",
          "Choose Remind me later or Stop reminding me, and undo either one.",
        ],
        shot: {
          src: "/whats-new/badges.webp",
          alt: "The Badges tab on Home with two earned badges: Git Branching Workflows and Acing the Behavioral Interview.",
          width: 1200,
          height: 623,
        },
      },
    ],
  },
  {
    id: "review",
    label: "Review",
    tone: "cov-professional-knowledge",
    audience: "For creators and reviewers",
    title: "Review and publishing",
    lede: "Before V3, reviewers had to send all their feedback in one big chunk. Now the review process has been heavily streamlined with more support for both reviewers and content creators.",
    parts: [
      {
        title: "Scorecard and Score with AI",
        points: [
          "Score each lesson and the whole droplet on five criteria: tone, style, flow, scaffolding and quality.",
          "AI reads through every lesson and grades for each of the five criteria, highlighting evidence for every problem it found.",
          "Comment on a whole block or only on a few words.",
        ],
        shot: {
          src: "/whats-new/review-scorecard.webp",
          alt: "A draft in review with the Scorecard open beside it. Each lesson has a row of score circles, the AI suggestions are waiting to be confirmed, and one comment on the description is pending.",
          width: 1600,
          height: 1300,
        },
      },
      {
        title: "Review comment threads",
        points: [
          "A reviewer can leave feedback directly on any part of a droplet. Now content creators know exactly where adjustments need to be made.",
          "Authors reply to each comment in a thread, and the reviewer can reply back. Replies stay open while the draft is back in review.",
          "Threads check for new replies every 30 seconds and when you come back to the tab, so there's no need to reload.",
        ],
        shot: {
          src: "/whats-new/review-threads.webp",
          alt: "An author's draft with the reviewer's feedback. Comment 1 on the description is open as a thread: the reviewer's comment, the author's reply, and a newer reply from the reviewer marked New.",
          width: 1600,
          height: 1300,
        },
      },
      {
        title: "Pre-publish checks",
        points: [
          "23 checks across content, structure, and media and accessibility.",
          "They catch spelling, lowercase headings, repeated paragraphs, vague link text, missing objectives, and images, videos, links or datasets that don't load.",
          "Go to lesson opens the exact spot that was flagged. Dismiss a flag for everyone, with Undo.",
          "Results and dismissals carry over when you publish an edit.",
        ],
        shot: {
          src: "/whats-new/review-checks.webp",
          alt: "Pre-publish checks for a draft: 17 passed and 6 need attention, grouped into content, structure, and media and accessibility.",
          width: 1600,
          height: 1300,
        },
      },
    ],
  },
];

export const AREAS: Area[] = [
  {
    title: "General UI overhaul",
    items: [
      "A new top bar and sidebar on every page.",
      "Home shows what to resume, what's due, droplets recommended for you, and your feed.",
      "Recommendations come from your interests and what you've finished. Mark one Not interested to hide it.",
      "New students take a short quiz about their goal, areas and topics, then get three droplets to start with.",
      "A notification bell with your unread count, and ⌘K search from anywhere.",
      "Explore has one filter bar with counts. Filters stay in the address bar, so you can share a search.",
      "Every card has a sea-chart cover. The boat moves as you progress, and a flag goes up when you finish.",
    ],
  },
  {
    title: "Lessons and check-ins",
    items: [
      "Lesson N of M with a progress bar, and check marks on the lessons you've finished.",
      "One Next button that also completes the lesson, with the next lesson's name on it.",
      "The droplet page has a Resume lesson button and a menu to download the droplet as Markdown.",
      "Markdown downloads keep tables.",
      "Every droplet shows who made it, and search finds droplets by author.",
      "The Recap page suggests what to take next, with a reason for each pick.",
      "The completion pop-up shows your badge and what's up next.",
    ],
  },
  {
    title: "Explore and discovery",
    items: [
      "Playlists and voyages use the same card as droplets, with a chain of islands for the droplets inside.",
      "On phones, Filters opens a bottom sheet.",
      "Back from a droplet returns Explore to the page and search you left.",
      "Picks include Popular on Odyssey and Students who finished this also finished.",
      "Change your learning interests in Settings at any time.",
    ],
  },
  {
    title: "Groups",
    items: [
      "The staff view shows a stacked progress bar, lists the students who are behind first, and saves every due date with one Save.",
      "+ Assign adds a droplet, playlist or voyage with its own due date.",
      "Students see a timeline of their assignments on the group page and on Home.",
      "Archive a group for yourself, or for every member if you run it.",
      "The Groups list shows the groups you lead and the groups you're in.",
    ],
  },
  {
    title: "Feed and notifications",
    items: [
      "Mark any feed card as read or unread.",
      "My Feed shows an unread count, with a filter for reminders.",
      "Review feedback and Published notices show in your feed.",
      "Feed times follow your time zone.",
      "Favorites show in your feed even before you start them.",
    ],
  },
  {
    title: "Accessibility and design",
    items: [
      "One set of colours, type sizes and components across the app, in light and dark mode.",
      "Names for icon buttons, labels for form fields, a skip link and page landmarks.",
      "Animations turn off when your device asks for reduced motion.",
      "Softer highlight colours, and highlight tools that work from the keyboard.",
    ],
  },
  {
    title: "Sign-in and settings",
    items: [
      "Signing in brings you back to the page you wanted.",
      "Northeastern sign-in no longer loops back to the login page.",
      "Settings has your learning interests and the Mentor personalization switch.",
      "Changing your time zone works again.",
    ],
  },
  {
    title: "Creating droplets",
    items: [
      "New droplet opens a dialog that asks for the type first.",
      "Your drafts are a table with a status filter, and each row opens its draft.",
      "The draft shows whether it's saved, with Retry if a save fails.",
      "Delete a draft you created.",
      "Paste a list of learning objectives and get one per line.",
      "Info icons explain Type and Focus area.",
      "Tags can include symbols such as parentheses.",
    ],
  },
  {
    title: "Reviewing and publishing",
    items: [
      "Submit a draft for review and withdraw it if you need to. The draft is read-only for its author while it's in review.",
      "Authors see reviewer comments inside the lesson they're editing, with counts on the Overview and in the sidebar.",
      "Nobody can review their own droplet, and Request changes needs a note.",
      "Approve shows what goes live and warns about lessons you haven't opened.",
      "Publishing an edit keeps every student's progress.",
      "Older droplets can be edited and copied again.",
      "System admins can edit the Score with AI prompt, with a live preview.",
      "Score with AI has monthly and per-run spending caps.",
    ],
  },
  {
    title: "Fixes",
    items: [
      "Answering every check-in unlocks Next straight away.",
      "Rating a droplet no longer marks it complete.",
      "Open-ended answers aren't marked wrong because of extra spaces.",
      "Group progress can't go past 100%, and due dates past row 250 show again.",
      "Voyage steps count droplets you finished before joining.",
      "Images in older lessons load again.",
      "A dollar sign in a lesson no longer turns the text into math.",
    ],
  },
  {
    title: "Under the hood",
    items: [
      "Odyssey now runs on Strapi 5, React 19, Tiptap 3 and Node 24.",
      "Every server action checks who is calling it.",
      "The production database is encrypted in transit and at rest.",
      "Lists that stopped at 25 rows now show everything.",
    ],
  },
];
