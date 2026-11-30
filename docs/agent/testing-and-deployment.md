# Testing & Deployment

## Unit Tests (Jest)

### Running Tests

```bash
cd frontend && npm test                    # Run all Jest tests
cd frontend && npx jest <path>             # Run a specific test file
cd frontend && npx jest --watch            # Watch mode
cd frontend && npx jest --coverage         # Generate coverage report
```

Config: `frontend/jest.config.js` with `jest-environment-jsdom`. Setup file: `frontend/jest.setup.ts` (imports `@testing-library/jest-dom` matchers).

### Backend Tests (Strapi v5 lifecycle hooks)

```bash
npm --prefix backend test                              # All backend tests (jest --maxWorkers=2)
npm --prefix backend test -- tests/lifecycles/droplet  # One file
```

A Jest `globalSetup` (`backend/tests/global-setup.js`) compiles the TypeScript app into `dist/` once per run. Then each test file boots a real Strapi v5 instance on a throwaway SQLite database (`backend/.tmp/test-*.db`, removed in teardown), using `better-sqlite3`. Needs no Postgres, S3 or `.env`. `better-sqlite3` is pinned to 12.9.0 until Dependabot #1373 (13.x) lands; 12.9.0 supports Node 20-25.

- `backend/tests/helpers/strapi.js` sets the test env in code (dummy secrets, `DATABASE_CLIENT=sqlite`, `SLACK_WEBHOOK_URL`), runs `compileStrapi` + `createStrapi().load()`, mounts the server and tears it down.
- `backend/config/env/test/plugins.ts` turns the documentation plugin off (so the boot doesn't rewrite tracked docs JSON) and uses the local upload provider.
- `backend/tests/helpers/api-token.js` makes a full-access API token for REST tests with supertest.
- `backend/tests/helpers/admin-auth.js` (`createSuperAdminToken`) creates a super-admin and logs in through `POST /admin/login`, for admin and content-manager routes (`tests/admin/`). TS source under `src/` can't be required from Jest; require the compiled `dist/src/...` that `setupStrapi` builds.
- `backend/tests/helpers/slack.js` counts Slack sends by spying on `fetch`; `fixtures.js` has minimal valid payloads.
- DB-level duplicate tests (raw driver errors) use `expectUniqueViolation` from `backend/tests/helpers/unique.js` (`.rejects.toThrow()` can miss raw driver errors). Import it, don't copy it.
- `test.failing` marks known issues; when one is fixed Jest reports it as failing, and it gets flipped to `it`.
- Tooling: regenerate the lockfile fresh (it can't be upgraded in place from v4). The 5.56.0 pins are intentional. Bump `ckeditor5` only together with `@_sh/strapi-plugin-ckeditor`. `backend/.prettierrc.json` is required.

A run must leave `git status` clean. Needs Node 22.19 or later. CI runs these as the `backend` entry of the matrix in `.github/workflows/test.yml`, on Node 24.22.3 (the ECS image version). CI and the backend images use npm 11 (bundled with 24.22.3), so a local npm 11 `npm install` writes a correct `backend/package-lock.json`; the old `npx npm@10.7.0` workaround is retired.

### Test Directory Structure

```
frontend/
├── testing/                    Unit test utilities and mocks
│   ├── mocks/                  Reusable mock data (droplets, enrollments, users, etc.)
│   └── requests/               Tests for lib/requests/ functions
│       ├── droplet.test.ts
│       ├── enrollment.test.ts
│       └── ...
├── tests/                      Component tests
│   └── components/
│       ├── droplets/
│       ├── dashboard/
│       └── ...
└── coverage/                   Generated coverage reports
```

### Testing Patterns

**Request function tests** — Mock `fetchAPI`, verify query params and response handling:

```typescript
// testing/requests/droplet.test.ts
jest.mock("@/lib/utils", () => ({
  fetchAPI: jest.fn(),
}));

import { fetchAPI } from "@/lib/utils";
import { getDropletBySlug } from "@/lib/requests/droplet";
import { CACHE_TAGS } from "@/lib/cache-tags";

describe("getDropletBySlug", () => {
  it("fetches a droplet with correct filters and cache tags", async () => {
    (fetchAPI as jest.Mock).mockResolvedValue([
      { id: 1, name: "Test", slug: "test" },
    ]);

    const result = await getDropletBySlug("test");

    expect(fetchAPI).toHaveBeenCalledWith(
      "/droplets",
      expect.objectContaining({
        urlParams: expect.objectContaining({
          filters: { slug: { $eq: "test" } },
        }),
        next: expect.objectContaining({
          tags: expect.arrayContaining([CACHE_TAGS.droplets]),
        }),
      }),
    );
    expect(result).toEqual({ id: 1, name: "Test", slug: "test" });
  });

  it("returns null when no droplet found", async () => {
    (fetchAPI as jest.Mock).mockResolvedValue([]);
    const result = await getDropletBySlug("nonexistent");
    expect(result).toBeNull();
  });
});
```

**Key point:** `fetchAPI` auto-flattens responses. Mock return values should be the already-flattened shape (plain objects, not wrapped in `{ data: { attributes: {} } }`).

**Component tests** — Render with Testing Library, mock actions and data:

```typescript
// tests/components/droplets/droplet-card.test.tsx
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

jest.mock("@/lib/actions");
import { completeLesson } from "@/lib/actions";

describe("DropletCard", () => {
  const mockDroplet = { id: 1, name: "Test Droplet", slug: "test", type: "knowledge" };

  it("renders droplet name", () => {
    render(<DropletCard droplet={mockDroplet} />);
    expect(screen.getByText("Test Droplet")).toBeInTheDocument();
  });

  it("calls action on button click", async () => {
    render(<DropletCard droplet={mockDroplet} />);
    await userEvent.click(screen.getByRole("button", { name: /complete/i }));
    await waitFor(() => {
      expect(completeLesson).toHaveBeenCalled();
    });
  });
});
```

**What to mock:**

- `@/lib/utils` → `fetchAPI` (for request function tests)
- `@/lib/actions` → individual Server Actions (for component tests)
- `next/navigation` → `useRouter`, `usePathname`, `redirect` (for routing tests)
- `next-auth/react` → `useSession` (for auth-dependent components)

**Reusable mock data** lives in `frontend/testing/mocks/`. Create mock factories for frequently used types rather than inline mock objects.

**Shared test helpers** live in `frontend/testing/helpers/` — `server-action-auth.ts` (the `describeServerActionAuth` auth-test pattern) and `use-server-directive.ts` (the `"use server"` directive detector). See `docs/agent/server-action-auth.md`.

### Test Conventions

- One test file per source file, mirroring the source directory structure
- Test both happy path and error cases (`mockRejectedValue`, `{ ok: false }`)
- Run specific test files during development: `npx jest testing/requests/droplet.test.ts`
- Run full suite before submitting a pull request: `cd frontend && npm test`
- The quality-gate hook runs Prettier automatically, but does NOT run ESLint or tests — you must run those explicitly

## E2E Tests (Playwright)

### Running E2E Tests

```bash
cd frontend && npm run test:e2e           # Run all E2E tests (Firefox)
cd frontend && npx playwright test         # Run with default config
cd frontend && npx playwright test --ui    # Interactive UI mode
cd frontend && npx playwright show-report  # View HTML report
```

Config: `frontend/playwright.config.ts`. Default browser: Firefox.

### Test Organization by Role

```
frontend/e2e/
├── unauthorizedUser/      Tests for unauthenticated visitors
├── user/                  Tests for basic User role
├── faculty/               Tests for Faculty role
├── academicAdmin/         Tests for admin workflows
├── contentCreator/        Tests for content creation flows
├── contentEditor/         Tests for content editing flows
├── systemAdmin/           Tests for System Admin features
├── websiteCreator/        Tests for website-level features
├── footer/                Footer link tests
└── benchmarks/            Performance benchmark tests
```

Each role directory contains tests scoped to that role's permissions. Tests authenticate as the appropriate role before running.

### Reports

- Playwright HTML reports: `frontend/playwright-report/`
- Test results/artifacts: `frontend/test-results/`

## CI Pipeline

### What CI Runs (GitHub Actions)

The CI pipeline runs on pull requests to `develop` and `production`:

1. **Prettier** — Format check on all files
2. **ESLint** — the frontend flat config (`frontend/eslint.config.mjs`: core recommended + Next) on `app`, `components`, `lib`, `hooks` and `types`
3. **Jest** — All unit tests
4. **Frontend build** — `next build` (catches TypeScript errors)
5. **Backend build** — Strapi build

### Running CI Locally

Use the `/ci` slash command in Claude Code:

```
/ci          # Full pipeline: prettier + lint + tests + builds
/ci quick    # Skip builds, just prettier + lint + tests
```

The command runs each check sequentially, reports pass/fail with relevant output, and gives a final verdict (READY TO PUSH or NOT READY TO PUSH).

### Dependency audits (feature/strapi-v5, temporary)

Dependabot only targets `develop`, and reads its config from `production`. At every `develop` → `feature/strapi-v5` merge and before the ODY-602 rehearsal, run `cd backend && npm audit`.
Compare advisory names against the Decision Record in `docs/plans/ODY-701.md`, and triage any new name before merging.
Delete this subsection when v5 merges to `develop`.

### Quality Gate Hook

The `quality-gate.sh` hook runs automatically after every agent turn (Stop and SubagentStop events):

- Auto-fixes formatting with Prettier on all changed files
- Does NOT run ESLint — use `npm run lint` to check
- Always exits 0 (never blocks the agent)
- Linting is checked by `npm run lint` in CI and the `/ci` command

This means formatting is always clean, but you must run linting and tests explicitly.

## Deployment

### Environments

| Environment | Frontend              | Backend (Strapi)           | Database          |
| ----------- | --------------------- | -------------------------- | ----------------- |
| Production  | khouryodyssey.org     | data.khouryodyssey.org     | AWS RDS           |
| Development | dev.khouryodyssey.org | dev.data.khouryodyssey.org | AWS RDS           |
| Local       | localhost:3000        | localhost:1337             | Docker PostgreSQL |

### Deployment Pipeline

1. Feature branches merge into `develop` via PR
2. `develop` deploys to dev environment automatically (GitHub Actions → Docker image → AWS ECS)
3. `develop` merges into `production` for production release
4. `production` deploys to production via the same pipeline

Docker images are built by GitHub Actions (`prod-image-push.yml`, `dev2-image-push.yml`) and pushed to a container registry. AWS ECS pulls the images and runs them behind an ALB with SSL termination.

### Infrastructure

Managed by Terraform in the `terraform/` directory. **Never modify Terraform files** — infrastructure changes go through a separate process.

- AWS ECS (Fargate) — container orchestration
- AWS ALB — load balancing with SSL
- AWS RDS (PostgreSQL) — database
- AWS S3 — media storage
- AWS CloudFront / CDN — media delivery

### Branch Strategy

```
production (live site)
  ↑ merge when ready
develop (staging)
  ↑ PR from feature branches
feature/description
bug/description
improvement/description
```

All work starts from `develop`. Branch naming: `feature/[description]`, `bug/[description]`, or `improvement/[description]`. Cloud agent sessions push `claude/[description]`; CI accepts those too (`.github/workflows/pull-request.yml`).

### Local Development

```bash
# First time setup
git clone -b develop https://github.com/KhourySpecialProjects/odyssey.git
cd odyssey
npm run setup          # Install all dependencies

# Running locally
docker compose build   # Build containers (first time or after dependency changes)
docker compose up      # Start all services (frontend :3000, backend :1337, PostgreSQL)

# Or without Docker (frontend + backend separately)
npm run dev            # Runs both via concurrently (clears .next first)
```

Environment variables: copy `.env.example` → `.env` (backend) and `.env.example` → `.env.local` (frontend). See README.md for detailed setup instructions including API key generation.
