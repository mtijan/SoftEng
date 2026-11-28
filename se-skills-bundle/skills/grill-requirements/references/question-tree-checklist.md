# Socratic Question Tree Checklist (Mapped to Technical Documentation)

Walk only the clusters and questions relevant to the task's scale and risk. Always inspect the repository and existing `docs/` first—never ask what the codebase or contracts already answer.

Ask **1–2 focused questions per turn** (one cluster at a time) and **always propose a recommended default with a brief rationale**. If the user asks to proceed with recommended defaults, record the chosen defaults explicitly in the Decision Brief rather than skipping unasked dimensions.

---

## Cluster 1 — Business Context, Product Model, Tenancy & Scope (`01_BRD`, `02_PRD`, `GLOSSARY.md`)

- **Problem & Measurable Outcome (`01_BRD`):** What concrete user or business problem does this solve, who are the stakeholders/target users, and which KPI or observable signal proves success?
- **Product & Tenancy Model (`01_BRD`, `02_PRD`):** Is this a single-user/internal tool, a public B2C product, or a multi-tenant B2B system (organizations/workspaces, seat/usage quotas, billing tiers)?
- **MVP Scope & Explicit Exclusions (`02_PRD`):** Which capabilities are mandatory for the first release (`P0` MVP) versus deferred (`P1`/`P2`), and what is explicitly **out of scope** to prevent scope creep?
- **Ubiquitous Domain Language (`GLOSSARY.md`):** Which core business terms could be overloaded across product, UI, database, and API (for example, `User` vs `Member` vs `Customer`, `Order` vs `Invoice`)?

---

## Cluster 2 — Actors, Core Flows, Lifecycle & UI/UX Surface (`03_SRS`, `04_Flows`, `05_UX`)

- **Actors & Authorization Matrix (`03_SRS`):** Who are the distinct roles/actors (for example, Guest, Member, Admin, Approver, System/Job), and what permission boundaries must be enforced server-side?
- **End-to-End Flows & State Lifecycle (`03_SRS`, `04_Flows`):** What is the primary happy path, what are the valid business states of core entities (`draft -> active -> completed/cancelled`), which transitions are forbidden, and can published/completed records be edited, reversed, or archived?
- **Target Surfaces & UX Standards (`05_UX` — skip if strictly headless/backend):**
  - Which user surfaces are in scope: responsive web (desktop/mobile), PWA, native mobile, admin portal, CLI, or API-only?
  - What are the requirements for localization (`i18n` languages, timezones, currencies), theming (`light`/`dark`), browser/Baseline compatibility, offline/poor-network behavior, and accessibility conformance (for example, WCAG 2.2 AA)?
  - How should empty, loading, validation-error, and partial-failure states behave?

---

## Cluster 3 — Architecture, Tech Stack, Data, APIs & Security (`06_Architecture` – `09_Security_Quality`)

- **Tech Stack Constraints & Execution Topology (`06_Architecture`):**
  - Must this follow an established team/company stack, language, database, or monorepo convention, or should the architecture recommend the simplest fitting stack from requirements?
  - Does any workflow require background jobs/queues, scheduled tasks (cron), or real-time push (WebSocket/SSE)?
- **Data Integrity, Concurrency & Lifecycle (`07_Data_Model`):**
  - What are the core entities, expected data volume/growth, and non-negotiable invariants (uniqueness, balances, quotas, transactional atomicity)?
  - How are concurrent edits, duplicate submissions, soft-delete vs hard-delete, audit trails, and data retention/expiry handled?
- **API Contracts & External Integrations (`08_API_Integration`):**
  - Which consumers call the interfaces (internal UI only, mobile clients, webhooks, or third-party/public API consumers requiring strict backward compatibility)?
  - Which external providers are required (payments, OAuth/SSO, email/SMS/messaging, object storage, AI/LLM APIs), and what is the timeout, retry, idempotency, and fallback reconciliation strategy when an upstream provider fails?
- **Authentication, Isolation & Privacy Compliance (`09_Security_Quality`):**
  - How do users or services authenticate (email/password, OAuth/OIDC, Passkeys/WebAuthn, API keys, MFA)?
  - How is tenant/owner data isolated (`Row-Level Security` / scoped queries), which fields contain PII/secrets requiring masking or encryption, what rate-limit/anti-abuse budgets apply, and do legal/privacy regulations apply (for example, GDPR, local data-protection law, PCI-DSS, HIPAA)?

---

## Cluster 4 — NFRs, Verification, Operations, Documentation Profile & Governance (`10_Test_Plan` – `13_Operations`, `A1`–`A3`)

- **Measurable NFRs & Test Strategy (`03_SRS`, `10_Test_Plan`, `11_Traceability`):**
  - What concrete targets apply for latency (`p95`/`p99`), peak concurrency/throughput, max upload/payload size, and availability (`RPO`/`RTO`)?
  - Which verification layers are expected before sign-off (unit, integration/DB, negative security/authz, browser E2E, performance/load)?
- **Deployment Target & Operations (`13_Operations`):**
  - Where will the software run (Docker/VPS, managed Cloud PaaS, serverless/edge, on-premise), which environments exist (`local`, `staging`/integration, `production`, formal `UAT`), and what CI/CD, backup/restore, and observability (structured logs, metrics, error alerts) baseline is expected?
- **Documentation Depth & Standards (`00_README`, `12_Implementation_Plan`, `A1_Standards` – `A3_Diagram_Catalogue`):**
  - Which documentation profile fits this project: **`minimal`** (compact spec, ADR, test/traceability summary for MVPs and focused features) or **`full`** (complete 18-document baseline, 6 JSON catalogs, UML/BPMN/ERD/C4 diagrams, and zero-CDN offline HTML portal)?
  - Are any organizational or ISO standards mandatory by contract, selected as engineering references, or not applicable?
- **Session Authorization Scope:**
  - Where should this session stop for review: after the Decision Brief & formal specifications (`domain-and-spec`), after architecture & API/security contracts (`design-architecture`), or proceed into slice planning (`spec-to-plan`) and TDD implementation (`tdd-implement`)?
