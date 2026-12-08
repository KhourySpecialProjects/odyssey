# ESLint 10 (`@eslint/js` 10) migration plan

Covers Dependabot #1595 (`@eslint/js` 9.39.5 → 10.0.1), checked on 2026-12-08.

## Summary

#1595 cannot pass on its own. `@eslint/js@10` has a peer dependency on `eslint@^10`, and `frontend` is on `eslint@^9.39.5`, so `npm ci` fails with ERESOLVE in the `lint`, `frontend-build` and `test (frontend)` jobs. Moving to ESLint 10 is not a mechanical fix. It pulls in `eslint-config-next`, which does not support ESLint 10 yet in the version we run (15.x) and only half supports it in 16.x.

**Recommendation: later.** Do it after the Next 16 migration (`docs/plans/next-16-migration.md`), which already moves `eslint-config-next` to 16 and drops `FlatCompat`. Close #1595 and add a Dependabot ignore rule for the `@eslint/js` and `eslint` semver-major updates until then, so the two always move together.

## Why the build fails

```
npm error While resolving: @eslint/js@10.0.1
npm error Found: eslint@9.39.5
```

Node is not the problem: `@eslint/js@10` needs `^20.19.0 || ^22.13.0 || >=24`, and CI runs Node 22.

## What ESLint 10 changes here

Checked in a scratch directory outside the repo (`npm install --dry-run`):

| Combination                                       | Result                                                                           |
| ------------------------------------------------- | -------------------------------------------------------------------------------- |
| `eslint@10` + `@eslint/js@10` + `eslint-config-next@15.5.26` | ERESOLVE: `eslint-config-next@15` peers `eslint ^7.23 \|\| ^8 \|\| ^9`.          |
| `eslint@10` + `@eslint/js@10` + `eslint-config-next@16.5.1`  | Installs, but only by overriding a peer: `eslint-plugin-react@7.37.5` (a dependency of `eslint-config-next`) declares `eslint` up to `^9.7`. |

- `frontend/eslint.config.mjs` uses `FlatCompat` from `@eslint/eslintrc` for `next/core-web-vitals` and `next/typescript`. That only works with `eslint-config-next@15`, which does not accept ESLint 10. `eslint-config-next@16` ships native flat configs, so the `FlatCompat` block goes away.
- `eslint-plugin-react` has no release that lists ESLint 10 as a peer. The overridden peer may work at runtime, but a peer override in `package-lock.json` is not something we should ship.
- `@eslint/js@10` `recommended` adds rules, so some new lint errors are likely. Count them in the scratch copy once the plugin question is settled.
- The Next 16 plan already counts 104 new `react-hooks` v7 errors in 58 files. Doing ESLint 10 first would mix two sets of new errors.

## Size

Once Next 16 has landed: `package.json` and `package-lock.json` (3 lines in `package.json`), plus whatever `recommended` newly flags. Estimate under 100 lines of source change. Not measurable today because of the plugin blocker.

## Steps (in merge order)

1. Next 16 migration lands (`eslint-config-next@16`, native flat config, `@eslint/eslintrc` removed).
2. Wait for an `eslint-plugin-react` release that lists ESLint 10 (check `npm view eslint-plugin-react peerDependencies`).
3. One PR: bump `eslint` and `@eslint/js` together to `^10`, fix new `recommended` findings without disabling rules, run `npm ci`, Prettier, lint, `npm test` and the build in `frontend/`.

## Risks and test plan

- A peer override hides a real incompatibility. Avoid it: no `--legacy-peer-deps`, no `overrides`.
- Test plan: the `lint` CI job, with `npm run lint` showing the same or fewer errors than develop.

## Recommendation

Later, after Next 16 and an `eslint-plugin-react` release with ESLint 10 support. Close #1595 and add a Dependabot ignore rule for `eslint` and `@eslint/js` semver-major updates in the meantime. This is the team's call.
