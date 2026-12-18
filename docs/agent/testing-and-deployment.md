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

- `backend/tests/helpers/strapi.js` sets the test env in code (dummy secrets, `DATABASE_CLIENT=sqlite`, an empty `SLACK_WEBHOOK_URL`; `useSlackSpy` sets it per test), runs `compileStrapi` + `createStrapi().load()`, mounts the server and tears it down.
- `backend/config/env/test/plugins.ts` turns the documentation plugin off (so the boot doesn't rewrite tracked docs JSON) and uses the local upload provider.
- `backend/tests/helpers/api-token.js` makes a full-access API token for REST tests with supertest.
- `backend/tests/helpers/admin-auth.js` (`createSuperAdminToken`) creates a super-admin and logs in through `POST /admin/login`, for admin and content-manager routes (`tests/admin/`). TS source under `src/` can't be required from Jest; require the compiled `dist/src/...` that `setupStrapi` builds.
- `backend/tests/helpers/slack.js` counts Slack sends by spying on `fetch`; `fixtures.js` has minimal valid payloads.
- DB-level duplicate tests (raw driver errors) use `expectUniqueViolation` from `backend/tests/helpers/unique.js` (`.rejects.toThrow()` can miss raw driver errors). Import it, don't copy it.
- `test.failing` marks known issues; when one is fixed Jest reports it as failing, and it gets flipped to `it`.
- Tooling: update the lockfile in place with npm 11; never delete it. Bump `ckeditor5` only together with `@_sh/strapi-plugin-ckeditor`. `backend/.prettierrc.json` is required.

A run must leave `git status` clean. Needs Node 22.19 or later. CI runs these as the `backend` entry of the matrix in `.github/workflows/test.yml`, on Node 24.22.3 (the ECS image version). Backend installs need npm 11 (bundled with Node 24.22.3, as in CI and the images); npm 10 fails `npm ci` on this lockfile.

### Test Directory Structure

```
frontend/
├── testing/                    Unit tests, helpers and mocks
│   ├── mocks/                  Reusable mock data (droplets, enrollments, users, etc.)
│   ├── helpers/                Shared test helpers (see below)
│   ├── requests/               Tests for lib/requests/ functions
│   │   ├── droplet.test.js
│   │   ├── enrollments.test.js
│   │   └── ...
│   ├── lib/, hooks/, auth/, app/
│   ├── security/               Guard tests (server-action auth, client query actions)
│   └── contract/               Strapi query catalog
├── tests/                      Component tests (plus tests/lib, tests/app, …)
│   └── components/
│       ├── droplets/
│       ├── draft/
│       └── ...
└── coverage/                   Generated coverage reports (gitignored)
```

### Testing Patterns

**Request function tests** — Mock `fetchAPI`, verify query params and response handling:

```javascript
// testing/requests/droplet.test.js
jest.mock("@/lib/utils", () => ({
  fetchAPI: jest.fn(),
}));

import { fetchAPI } from "@/lib/utils";
import { getDropletBySlug } from "@/lib/requests/droplet";
import { CACHE_TAGS } from "@/lib/cache-tags";

describe("getDropletBySlug", () => {
  it("fetches a droplet with correct filters and cache tags", async () => {
    fetchAPI.mockResolvedValue([{ id: 1, name: "Test", slug: "test" }]);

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
    fetchAPI.mockResolvedValue([]);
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
- Run specific test files during development: `npx jest testing/requests/droplet.test.js`
- Run full suite before submitting a pull request: `cd frontend && npm test`
- The quality-gate hook runs Prettier automatically, but does NOT run ESLint or tests — you must run those explicitly

## E2E Tests (Playwright)

### Running E2E Tests

```bash
cd frontend && npm run test:e2e            # All E2E tests, in Docker (docker-compose.playwright.yml)
cd frontend && npm run test:e2e:local      # Playwright directly, no Docker
cd frontend && npx playwright test --ui    # Interactive UI mode
cd frontend && npm run e2e:show            # View HTML report
```

Config: `frontend/playwright.config.ts`. The site under test is `E2E_BASE_URL`, the dev site by default. Default browser: Firefox (`E2E_BROWSER=chromium` or `PLAYWRIGHT_CHROMIUM_PATH` switch to Chromium). Details: `frontend/e2e/README.md`.

### Test Organization by Role

```
frontend/e2e/
├── public/                Unauthenticated pages (no auth state needed)
├── unauthorizedUser/      Signed-in users without app access
├── user/                  Basic User role (incl. mentor, streaks)
├── faculty/               Faculty role
├── contentCreator/        Content creation flows
├── contentEditor/         Content editing flows
├── systemAdmin/           System Admin features
├── footer/                Footer links and bug report flow
├── local/                 Role smoke tests for the local verify stack
├── global-setup.ts        Signs in the seeded roles (no-op unless E2E_TEST_SIGNIN=1)
└── fixtures.ts            Shared helpers (BASE_URL)
```

Role directories hold `allowed-features.spec.ts` and `blocked-features.spec.ts`. Against the dev site they use a saved `auth.json` per role, recorded by hand with `npm run save:<role>` (gitignored).

### Local verify stack

`bash scripts/verify/stack.sh up|status|down|reset` (ODY-978) runs Strapi on SQLite plus Next on 127.0.0.1, with fake seed users (one per role) and droplets; no Docker. The script doesn't source or copy `.env*` files, but Strapi and Next still load them, so values it doesn't override can leak in (see the README's warning). It also starts Next with the test-only sign-in (ODY-979), so `global-setup.ts` saves one state per role in `frontend/e2e/.auth/` and `e2e/local` can run. Usage and safety rules: `scripts/verify/README.md`.

### Reports

- Playwright HTML reports: `frontend/playwright-report/`
- Test results/artifacts: `frontend/test-results/` and `frontend/e2e/test-results.json`

## CI Pipeline

### What CI Runs (GitHub Actions)

The workflows run on pushes to `develop` and `production` and on pull requests into them (and into `feature/**`, `bug/**`, `improvement/**`, `dependabot/**` and `claude/**`):

1. **Prettier** (`prettier.yml`) — `npx prettier . --check` on all files
2. **ESLint** (`prettier.yml`, `lint` job) — the frontend flat config (`frontend/eslint.config.mjs`: core recommended + Next) on `app`, `components`, `lib`, `hooks` and `types`
3. **Jest** (`test.yml`) — frontend and backend, as a matrix (backend on Node 24.22.3)
4. **Frontend build** (`build.yml`) — `next build` (catches TypeScript errors)
5. **Backend build** (`build.yml`) — Strapi build, after checking the lockfile has one `ckeditor5`

`pull-request.yml` also checks branch names: PRs into `production` must come from `develop`, and PRs into `develop` from `feature/`, `bug/`, `improvement/`, `dependabot/` or `claude/`.

### Running CI Locally

Use the `/ci` slash command in Claude Code:

```
/ci          # Full pipeline: prettier + lint + tests + builds
/ci quick    # Skip builds, just prettier + lint + tests
/ci agent    # scripts/ci-local.sh --agent: adds backend Jest, one summary line
```

The command runs each check sequentially, reports pass/fail with relevant output, and gives a final verdict (READY TO PUSH or NOT READY TO PUSH).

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
2. A push to `develop` deploys to the dev environment (`dev2-image-push.yml`: Docker images → ECR → AWS ECS)
3. `develop` merges into `production` for production release (the only branch allowed to)
4. A push to `production` deploys to production (`prod-image-push.yml`, same steps)

Each workflow builds a frontend and a backend image and pushes them to AWS ECR as `:latest`, then registers a new task definition and forces a new ECS deployment. AWS ECS pulls the images and runs them behind an ALB with SSL termination.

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
