# @reelvault/sdk

The typed contract shared by server and clients: `@reelvault/sdk` is the **origin**
of every shared shape, enum, error code and plugin contract. A contract change
lands here first, then bumps in `reelvault/`, `website/`, `app/` and plugins.
Load the `karpathy-guidelines` skill before starting; if unavailable, ask.

## Commands (run from this repo root)

```sh
bun install
bun run build            # tsdown → dist/ (never edit dist/ by hand)
bun run lint             # bun lint (reads .oxlintrc.json + bunfig.toml [lint])
bun run lint:fix         # bun lint --fix + bun fmt
bun run check-types      # bun check (tsc)
bun run deadcode         # knip
bun run test             # bun test — accepts a file: bun test <path>.test.ts
bun run coverage         # bun test with line coverage; fails below the 95% floor (accepts a file too)
bun run generate:contract  # WRITE generated/plugin-contract.json (never hand-edit it)
bun run check:contract     # verify the generated contract is up to date (~0.3s)
bun fmt <files>                   # scoped format
bun lint --no-script --fix <files> # scoped lint+fix
```

## Verification — proportional to the diff

Classify **your** changes (`git status --porcelain`); unrelated WIP is not yours.

| Tier              | Diff                                                                                                                          | Run                                                                                                                                                                                                                                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 Docs only       | `README.md`, comments                                                                                                         | Nothing. No build/lint/types/test. Verify any link/path/command name you touched exists.                                                                                                                                                                               |
| 1 Isolated        | one module + its co-located `*.test.ts`                                                                                       | `bun test <that test file>` + `bun fmt <changed>` + `bun lint --no-script <changed>`                                                                                                                                                                                   |
| 2 Behavior        | a resource client, schema family, or plugin-vocabulary change confined to one area                                            | Tier 1 for the area + `bun run check-types` + (plugin contract surface touched → `bun run generate:contract`, then `bun run check:contract`; commit the regenerated JSON, never hand-edit it)                                                                          |
| 3 Shared/breaking | entry points or `exports` in `package.json`, `common/contract`, error shapes, version bump, anything consumers import broadly | Full gate: `bun run build` + `bun run lint` + `bun run check-types` + `bun run deadcode` + `bun test` + `bun run check:contract`. Report the exact consumer version bumps due in `reelvault/`, `website/`, `app/`, `plugins/`; do not perform them or publish unasked. |

Rules:

- During development run the narrowest check that can fail; widen once at the
  end. An edit invalidates earlier results for its scope only.
- Format/fix scoped to changed files; never whole-repo `--write` on a dirty tree.
- A contract test that pins a shape is an output contract: update its expected
  literal only when the shape change is intended, and say so in the report.
- Pre-existing failure: prove it (failing files outside your diff; scoped checks
  green), report, don't fix drive-by, don't silence.
- Report tier + commands actually run + outcome. "Tier 0 — nothing run, by
  design" is complete.
- This repo has no lefthook config and installs no hook tooling; CI
  (`.github/workflows/ci.yml`, also run as the publish fallback) is the only
  backstop, so nothing runs locally on commit or push unless run by hand.

## Layout

| Path                             | What lives there                                                                                                                               |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `common/`                        | request/response schemas (`Static<typeof Schema>` contracts), errors, shared constants; `common/contract/` holds page/filter/action primitives |
| `client/`                        | `ReelVaultClient` and resource clients; follows operationIds, never hand-rolled shapes                                                         |
| `plugin/`                        | `definePlugin`, `PluginHost`, manifest/operations/events vocabulary                                                                            |
| `ui/`, `ui/schema`               | plugin UI kit and schema builders                                                                                                              |
| `testing/`                       | `createPluginTestHost` / in-memory host for plugin tests                                                                                       |
| `generated/plugin-contract.json` | generated from `plugin/` vocabulary + limits — regenerate (`generate:contract`), never edit                                                    |
| `dist/`                          | build output — never edit; consumers read it via `exports`                                                                                     |

## Standards

- Entry points are the stable surface (`package.json` `exports`): `.`, `./client`,
  `./common`, `./common/fields`, `./common/images`, `./plugin`, `./ui`, `./ui/schema`, `./testing`,
  plus deep `./<area>/*`. There is no compat entry point: the frozen 1.6
  details-view DTOs live in the server's compat layer, not in the SDK.
  Adding/removing/renaming an entry point is Tier 3.
- Compatibility is the server's contract version, not field optionality: SDK N
  supports server contract N, fields of the current contract are required
  (nullable where a value can be absent), and capability differences are read
  from `apiContractVersion`/`ServerCapabilities`, never coded around a
  missing field. Older clients keep their older SDK releases.
- Schemas are named (`$id`), exported under their type's name, and described so
  OpenAPI generation in the server can consume them. Clients never derive types
  via `ReturnType<typeof client.x>`.
- No `any`, no suppression comments, no config weakening, no knip ignores — delete
  dead code. If a rule seems wrong, stop and ask; fix the model, not the cast.
- Both formats (ESM + CJS with declarations) ship from one source via tsdown;
  don't add a per-format code path.
- A behavior/contract change updates `CHANGELOG.md` in the same task (unreleased
  heading = `package.json` version without a git tag; English, no hashes, no
  implementation history). Refactors, test cleanups and docs-only edits are not
  logged. A `### Fixes` entry describes behavior that shipped in the last release
  (check with `git tag --list 'v*' --sort=-v:refname | head -1` and
  `git log --oneline <last-tag>..HEAD`); a fix for code new in the unreleased
  version folds into its Features entry.
- **Never log a fix or optimization for functionality added in the same
  unreleased version** - fold it into that feature's entry or drop it. Write for
  a reader who does not know the codebase: one outcome per entry, 1-2 short
  sentences, result first; no root causes, benchmark-harness details or
  intermediate measurements, and a performance entry keeps only its headline
  Before → After numbers.

## Publication

Publication is tag-driven (`v*` publishes to npm) and a **human** step. Never
tag, publish, bump consumer versions, or copy `dist/` into a sibling repo
unasked. When a contract change lands, report: what changed for consumers, the
new version due, and which repos must bump `@reelvault/sdk` to it.
