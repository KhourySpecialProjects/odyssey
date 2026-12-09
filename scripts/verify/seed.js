/* Seeds fake data into the throwaway SQLite Strapi and writes an API token. Document Service only. */
const fs = require("fs");
const path = require("path");

const backendDir = path.resolve(__dirname, "../../backend");
const stateDir = process.env.VERIFY_STACK_DIR;
const users = require("./seed-users.json");
const strapiPkg = require.resolve("@strapi/strapi", { paths: [backendDir] });
const { createStrapi } = require(strapiPkg);

const DROPLET = "api::droplet.droplet";
const LESSON = "api::lesson.lesson";

const para = (text) => `<p>${text}</p>`;
const q = (text, options) => ({
  content: para(text),
  answerOptions: options.map(([content, isCorrect]) => ({
    content,
    isCorrect,
  })),
});

// Names must slugify to the fixed slugs (the lifecycle rebuilds slugs from names): one droplet per lesson format, one with a quiz.
const droplets = [
  {
    slug: "verify-classic-droplet",
    name: "Verify Classic Droplet",
    lessons: [
      {
        slug: "verify-classic-lesson",
        name: "Verify Classic Lesson",
        blocksVersion: "v1",
        blocks: [
          {
            __component: "droplets.generic",
            content: para("Fake classic lesson text."),
          },
        ],
      },
    ],
  },
  {
    slug: "verify-blocknote-droplet",
    name: "Verify Blocknote Droplet",
    lessons: [
      {
        slug: "verify-blocknote-lesson",
        name: "Verify Blocknote Lesson",
        blocksVersion: "v2",
        blocksV2: [
          {
            id: "verify-b1",
            type: "paragraph",
            props: {},
            content: [
              { type: "text", text: "Fake BlockNote lesson text.", styles: {} },
            ],
            children: [],
          },
        ],
      },
    ],
  },
  {
    slug: "verify-quiz-droplet",
    name: "Verify Quiz Droplet",
    lessons: [
      {
        slug: "verify-quiz-lesson",
        name: "Verify Quiz Lesson",
        blocksVersion: "v1",
        blocks: [
          {
            __component: "droplets.quiz",
            questions: [
              q("Is this data fake?", [
                ["Yes", true],
                ["No", false],
              ]),
            ],
          },
        ],
      },
    ],
  },
];

async function findOne(strapi, uid, filters) {
  const rows = await strapi.documents(uid).findMany({ filters, limit: 1 });
  return rows[0] ?? null;
}

async function ensure(strapi, uid, filters, data) {
  return (
    (await findOne(strapi, uid, filters)) ??
    strapi.documents(uid).create({ data })
  );
}

async function seedUsers(strapi) {
  const out = {};
  for (const u of users) {
    const role = await ensure(
      strapi,
      "api::authorized-user-role.authorized-user-role",
      { title: u.role },
      { title: u.role },
    );
    out[u.email] = await ensure(
      strapi,
      "api::authorized-user.authorized-user",
      { email: u.email },
      {
        email: u.email,
        isEnabled: true,
        firstName: u.firstName,
        lastName: u.lastName,
        firstTime: false,
        roles: { connect: [role.documentId] },
      },
    );
    // A pre-existing user keeps its row but must still hold the role.
    await strapi.documents("api::authorized-user.authorized-user").update({
      documentId: out[u.email].documentId,
      data: { roles: { connect: [role.documentId] } },
    });
  }
  return out;
}

async function seedDroplets(strapi) {
  const rows = [];
  for (const d of droplets) {
    const lessons = [];
    for (const [i, l] of d.lessons.entries()) {
      const { slug, ...rest } = l;
      lessons.push(
        await ensure(
          strapi,
          LESSON,
          { slug },
          { slug, orderIndex: i, type: "general", ...rest },
        ),
      );
    }
    const droplet = await ensure(
      strapi,
      DROPLET,
      { slug: d.slug },
      {
        slug: d.slug,
        name: d.name,
        type: "knowledge",
        focusArea: "technical",
        difficulty: "beginner",
        description: "Fake droplet for local checks.",
        status: "published",
        isHidden: false,
        learningObjectives: [{ objective: "Check the local stack." }],
        lessons: { connect: lessons.map((l) => l.documentId) },
      },
    );
    for (const [i, l] of lessons.entries()) {
      await ensure(
        strapi,
        "api::droplet-lesson.droplet-lesson",
        {
          droplet: { documentId: droplet.documentId },
          lesson: { documentId: l.documentId },
        },
        { droplet: droplet.documentId, lesson: l.documentId, orderIndex: i },
      );
    }
    rows.push(droplet);
  }
  return rows;
}

async function seedPlaylistAndEnrollment(strapi, droplets, userRows) {
  await ensure(
    strapi,
    "api::playlist.playlist",
    { slug: "verify-playlist" },
    {
      slug: "verify-playlist",
      name: "Verify Playlist",
      description: "Fake playlist for local checks.",
      duration: "short",
      isPublic: true,
      droplets: { connect: droplets.map((d) => d.documentId) },
    },
  );
  const learner = userRows["verify-user@example.test"];
  await ensure(
    strapi,
    "api::enrollment.enrollment",
    {
      authorizedUser: { documentId: learner.documentId },
      droplet: { documentId: droplets[0].documentId },
    },
    {
      authorizedUser: learner.documentId,
      droplet: droplets[0].documentId,
      isComplete: false,
    },
  );
}

// The key is shown once, so a missing token file means regenerate.
async function ensureToken(strapi) {
  const file = path.join(stateDir, "strapi-token");
  const svc = strapi.admin.services["api-token"];
  const existing = await svc.getByName("verify-stack");
  if (existing && fs.existsSync(file)) return;
  const token = existing
    ? await svc.regenerate(existing.id)
    : await svc.create({
        name: "verify-stack",
        description: "Throwaway local stack",
        type: "full-access",
        lifespan: null,
      });
  fs.writeFileSync(file, token.accessKey, { mode: 0o600 });
}

async function main() {
  if (!stateDir) throw new Error("VERIFY_STACK_DIR is required");
  process.chdir(backendDir);
  const strapi = await createStrapi({
    appDir: backendDir,
    distDir: path.join(backendDir, "dist"),
  }).load();
  try {
    const userRows = await seedUsers(strapi);
    const dropletRows = await seedDroplets(strapi);
    await seedPlaylistAndEnrollment(strapi, dropletRows, userRows);
    await ensureToken(strapi);
    console.log("seed: ok");
  } finally {
    await strapi.destroy();
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
