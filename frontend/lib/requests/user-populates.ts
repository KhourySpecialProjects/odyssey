const PROFILE_FIELDS = [
  "id",
  "email",
  "firstName",
  "lastName",
  "bio",
  "profilePhoto",
  "linkedin",
  "github",
  "website",
  "isPublic",
  "timeZone",
  "firstTime",
];

// Its own const, so `as const` below doesn't make it a readonly tuple.
const PROFILE_FIELDS_WITH_ONBOARDING = [
  ...PROFILE_FIELDS,
  "onboardedAt",
  "mentorPersonalization", // self view only; other users' presets omit it
];

export const USER_POPULATES = {
  minimal: {
    fields: ["id", "email"],
    populate: {},
  },
  /** A droplet's authors for "By …" on its tile (ODY-863) */
  authorName: {
    fields: ["id", "firstName", "lastName"],
  },
  profile: {
    fields: PROFILE_FIELDS_WITH_ONBOARDING,
    populate: {
      roles: { fields: ["id", "title"] },
    },
  },
  social: {
    fields: PROFILE_FIELDS,
    populate: {
      received_requests: {
        fields: ["id", "email", "firstName", "lastName", "profilePhoto"],
      },
      sent_requests: {
        fields: ["id", "email", "firstName", "lastName", "profilePhoto"],
      },
      blocked: {
        fields: ["id", "email", "firstName", "lastName", "profilePhoto"],
      },
      was_blocked: {
        fields: ["id", "email", "firstName", "lastName", "profilePhoto"],
      },
      friendships: {
        populate: {
          authorized_users: {
            fields: [
              "id",
              "email",
              "firstName",
              "lastName",
              "bio",
              "github",
              "linkedin",
              "profilePhoto",
              "website",
            ],
            populate: {
              blocked: { fields: ["id"] },
              was_blocked: { fields: ["id"] },
            },
          },
        },
      },
    },
  },
  dashboardFull: {
    fields: PROFILE_FIELDS,
    populate: {
      playlists: {
        fields: ["id", "name", "slug", "isPublic", "isArchived"],
        populate: {
          droplets: {
            populate: { lessons: { fields: ["id", "name", "slug"] } },
          },
          users_archived: { fields: ["id"] },
        },
      },
      groups: { fields: ["id"] },
    },
  },
  creation: {
    fields: PROFILE_FIELDS,
    populate: {
      droplets: {
        fields: [
          "id",
          "name",
          "slug",
          "status",
          "type",
          "focusArea",
          "difficulty",
          "isHidden",
          "inReview",
          "originalDropletId",
          "createdAt",
          "updatedAt",
        ],
        // Only the count shows ("4 lessons")
        populate: { lessons: { fields: ["id"] } },
      },
      created_playlists: {
        fields: [
          "id",
          "name",
          "slug",
          "isPublic",
          "isArchived",
          "createdAt",
          "updatedAt",
        ],
        populate: {
          droplets: {
            fields: ["id", "name", "slug"],
            populate: {
              lessons: {
                fields: ["id"],
              },
            },
          },
        },
      },
    },
  },
} as const;
