<!--
SYNC IMPACT REPORT
==================
Version change: (template, unversioned) → 1.0.0
Rationale: Initial ratification — first concrete population of the constitution
template into project-specific governing principles. MAJOR baseline.

Modified principles:
  - [PRINCIPLE_1] → I. Backend Contract Fidelity (NON-NEGOTIABLE)
  - [PRINCIPLE_2] → II. Type Safety & Build Integrity
  - [PRINCIPLE_3] → III. Security & Auth Hygiene (NON-NEGOTIABLE)
  - [PRINCIPLE_4] → IV. Centralized, Layered Architecture
  - [PRINCIPLE_5] → V. Consistent UI & UX System

Added sections:
  - Quality Gates & Tooling (was [SECTION_2_NAME])
  - Development Workflow (was [SECTION_3_NAME])

Removed sections: none (all template slots populated)

Templates requiring updates:
  ✅ .specify/templates/plan-template.md — Constitution Check derives gates
     dynamically from this file; no hardcoded principles; no change needed.
  ✅ .specify/templates/spec-template.md — generic; aligns; no change needed.
  ✅ .specify/templates/tasks-template.md — generic; aligns; no change needed.

Follow-up TODOs: none. RATIFICATION_DATE set to initial adoption date.
-->

# MC Platform Frontend Constitution

## Core Principles

### I. Backend Contract Fidelity (NON-NEGOTIABLE)

The Spring backend is a separate, fixed system and is the single source of truth
for all wire contracts. Frontend code MUST conform to the backend; the backend
MUST NOT be reshaped to suit the frontend.

- Endpoint paths, request/response DTOs, headers, status codes, and error shapes
  MUST be confirmed against the authoritative reference (`WEB_API.md`) or verified
  backend behavior before they are coded against.
- Inventing, guessing, or assuming endpoints, fields, or semantics is PROHIBITED.
  When a contract is unknown, it MUST be confirmed before implementation proceeds.
- All DTOs MUST be modeled explicitly in `src/lib/api/types.ts` and reflect the
  real backend shape, including optional/nullable fields and `permissions[]`-style
  gating data.
- Behaviors the backend already guarantees (e.g. synchronous default-role
  reconciliation) MUST NOT be re-implemented or polled for on the client.

**Rationale**: The backend cannot be changed from this repository. Drift between
assumed and actual contracts is the most expensive class of bug here, so contract
verification is a hard precondition, not a review nicety.

### II. Type Safety & Build Integrity

TypeScript strict mode is the contract enforcer of last resort and MUST stay green.

- `strict` mode remains enabled; code MUST compile with `tsc --noEmit` producing
  zero errors before it is considered done.
- `any`, unchecked casts, and `@ts-ignore`/`@ts-expect-error` are escape hatches
  of last resort. Each use MUST be justified in-line; prefer precise types,
  generics, or discriminated unions modeling real backend states.
- Public API-layer functions and shared components MUST have explicit, accurate
  types — no implicit `any` at module boundaries.

**Rationale**: With no automated test suite, the type system and build are the
primary correctness guarantees. A green typecheck is the floor, not the ceiling.

### III. Security & Auth Hygiene (NON-NEGOTIABLE)

Authentication, session, and authorization handling MUST preserve the established
security model. Weakening it requires an explicit, documented amendment.

- Access tokens are held in memory only (`src/lib/api/token-store.ts`); they MUST
  NOT be written to `localStorage`, `sessionStorage`, or any persistent store.
- Refresh tokens remain httpOnly cookies; refresh requests MUST carry the CSRF
  header. The single-flight refresh + one-retry-on-401 pattern in the centralized
  client MUST be preserved — no per-call ad-hoc refresh logic.
- No secrets, credentials, or privileged configuration may be committed or shipped
  in the client bundle.
- UI that exposes privileged actions MUST be gated through `hasPermission()` /
  `src/lib/permissions.ts`. Client-side gating is a UX affordance, never a
  substitute for backend enforcement; the backend remains the authority.

**Rationale**: This is a server-management console. Token leakage or broken refresh
flows directly compromise operator accounts, so the auth model is treated as
load-bearing infrastructure rather than ordinary feature code.

### IV. Centralized, Layered Architecture

HTTP access and cross-cutting concerns flow through single, designated layers.

- All backend communication MUST go through the centralized Axios instance in
  `src/lib/api/client.ts`. Direct `fetch`/new-axios calls scattered through
  components are PROHIBITED.
- The API layer stays separated by concern: `endpoints.ts` (paths), `types.ts`
  (DTOs), service modules (`auth.ts`, etc.), `errors.ts` (error handling).
  Components consume services, not raw HTTP.
- Auth state is consumed via the `useAuth()` hook / `AuthProvider`; out-of-React
  consumers use the token-store subscription pattern. Components MUST NOT reach
  around these abstractions.

**Rationale**: Centralization is what makes the security and contract principles
enforceable in one place. Bypassing the API layer silently defeats interceptors,
refresh, and typing.

### V. Consistent UI & UX System

The interface is built from one coherent, accessible component system.

- New UI MUST be composed from the shadcn/Radix component library in
  `src/components/ui/` and styled with Tailwind. Introduce a new primitive only
  when no existing one fits.
- Styling uses Tailwind utilities composed via `clsx`/`tailwind-merge` and variant
  definitions via `class-variance-authority`; avoid ad-hoc inline styles and
  one-off CSS where a utility or variant exists.
- Components built on Radix primitives MUST preserve their accessibility semantics
  (labels, focus management, keyboard support).
- Constraints and locked states MUST be communicated proactively in the UI
  (explanatory messages, contextual lock reasons) rather than letting the backend
  reject an action the UI appeared to allow.

**Rationale**: A management console earns trust through predictability. A single
component system keeps the experience consistent and keeps accessibility and state
messaging from being reinvented per feature.

## Quality Gates & Tooling

The following gates MUST pass before a change is considered complete:

- `tsc --noEmit` (typecheck) reports zero errors.
- ESLint (Next.js config) reports no errors.
- The Next.js production build succeeds.

Automated tests are not currently part of the toolchain. Tests (e.g. Vitest +
Testing Library, or Playwright for critical auth/permission flows) are RECOMMENDED
where they add durable value and SHOULD be introduced for high-risk logic; they are
not a mandatory gate today. Any future decision to mandate a test framework is a
constitutional amendment (see Governance) and MUST update this section.

Tooling baseline: Next.js 15 (App Router) + React 19, TypeScript 5 (strict),
Tailwind CSS 3, Radix UI / shadcn, Axios. The `@/*` → `src/*` path alias is the
canonical import style.

## Development Workflow

- Feature work follows the Spec Kit flow: constitution → specify → (clarify) →
  plan → tasks → implement, using the templates under `.specify/templates/`.
- Each `/speckit-plan` run MUST complete its Constitution Check gate against this
  document before design proceeds; violations go in the plan's Complexity Tracking
  table with explicit justification or the design MUST be revised.
- Changes that touch the API layer, auth/session, or permissions receive extra
  scrutiny against Principles I and III; reviewers MUST confirm contract fidelity
  and that the security model is intact.
- `WEB_API.md` is the source-of-truth API reference; when frontend assumptions and
  it disagree, `WEB_API.md` (and verified backend behavior) wins.

## Governance

This constitution supersedes other ad-hoc conventions for the frontend codebase.

- **Amendments**: Proposed changes MUST be documented in this file, with a Sync
  Impact Report and a version bump, and MUST propagate to dependent templates.
- **Versioning**: Semantic versioning applies — MAJOR for backward-incompatible
  principle removals/redefinitions, MINOR for new or materially expanded
  principles/sections, PATCH for clarifications and non-semantic refinements.
- **Compliance**: All plans and reviews MUST verify compliance with these
  principles. Non-negotiable principles (I, III) may not be waived; other
  deviations MUST be justified in the plan's Complexity Tracking and approved.
- **Runtime guidance**: `CLAUDE.md`, `WEB_API.md`, and the active plan provide
  day-to-day development guidance consistent with this constitution.

**Version**: 1.0.0 | **Ratified**: 2026-07-01 | **Last Amended**: 2026-07-01
