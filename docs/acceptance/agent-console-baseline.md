# Agent Console Baseline Record

- **Recorded At**: 2026-08-11T10:53:22+08:00
- **Goal**: Freeze current codebase baseline and record initial verification check outcomes before executing Travel Agent Console Master Plan.

## 1. Initial Verification Commands & Exit Codes

| Command | Exit Code | Summary / Status |
|---|---|---|
| `git status --short` | `0` | Workspace status recorded. Uncommitted files in `demo-*` and `model-evaluation-private/*` protected. |
| `npm run harness` | `0` | **PASSED**: 99 curated Beijing places, 240 bundled OpenStreetMap POI candidates, 24,227 full OpenStreetMap POI records. |
| `npm test` | `0` | **PASSED**: 16 test files passed, 43 unit/integration tests passed. |
| `npm run build` | `0` | **PASSED**: Vite production build completed cleanly in 434ms. |
| `npm audit --audit-level=high` | `0` | **PASSED**: 0 high or critical vulnerabilities (1 low severity vulnerability in dev dependency `esbuild`). |

## 2. Dataset Counts & Baseline Health

- **Curated Beijing Places**: 99 (`src/data/places.beijing.ts`)
- **Bundled OSM Candidates**: 240 (`src/data/places.beijing.osm.ts`)
- **Full OSM POI Records**: 24,227 (`public/data/beijing-osm-poi-full.json`)
- **Existing Test Coverage**: 16 test files covering AI service, recommendation service, search service, map service, planning intent service, fallback logic, and migrations.

## 3. Compatibility & Secret Security Guardrails

- No private API keys (`DEEPSEEK_API_KEY`, `AMAP_WEB_SERVICE_KEY`, `OPENAI_API_KEY`, etc.) exist in frontend source code, `localStorage`, documentation examples, or build output.
- All pre-existing routes (`/planner`, `/random`, `/wishlist`, `/footprint`, `/places/:placeId`, `/settings`, `/admin/places`, `/privacy`, `/terms`, `/sources`, `/feedback`) remain intact.
- Pre-existing deletion candidates in workspace will NOT be deleted without explicit user authorization; all candidates recorded in `docs/compatibility/deletion-candidates.md`.
