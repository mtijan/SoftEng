#!/usr/bin/env node
import { mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";

function parseArgs(argv) {
  const args = {
    target: "./docs",
    project: "Project Name",
    profile: "full",
    force: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--help" || token === "-h") {
      args.help = true;
    } else if (token === "--force") {
      args.force = true;
    } else if (token === "--target" && argv[i + 1]) {
      args.target = argv[++i];
    } else if (token === "--project" && argv[i + 1]) {
      args.project = argv[++i];
    } else if (token === "--profile" && argv[i + 1]) {
      args.profile = argv[++i];
    } else {
      throw new Error(`Unknown or incomplete argument: ${token}`);
    }
  }

  if (!["minimal", "full"].includes(args.profile)) {
    throw new Error(`Invalid --profile "${args.profile}". Expected "minimal" or "full".`);
  }

  return args;
}

function printHelp() {
  console.log(`Usage: node scaffold-docs.mjs [options]

Options:
  --target <dir>          Target docs directory (default: ./docs)
  --project <name>        Project title used in templates (default: "Project Name")
  --profile <mode>        "full" (18 docs) or "minimal" (5 docs) (default: full)
  --force                 Overwrite existing files
  -h, --help              Show this help message`);
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function writeSafe(filePath, content, force, report) {
  await mkdir(path.dirname(filePath), { recursive: true });
  if (!force && (await fileExists(filePath))) {
    report.skipped.push(filePath);
    return;
  }
  await writeFile(filePath, content, "utf8");
  report.created.push(filePath);
}

function buildFullProfile(project) {
  const groups = [
    { id: "overview", label: "Overview" },
    { id: "business", label: "Business & Product" },
    { id: "requirements", label: "Requirements & Experience" },
    { id: "design", label: "Technical Design" },
    { id: "delivery", label: "Delivery & Verification" },
    { id: "references", label: "Cross-Cutting References" },
  ];

  const documents = [
    { id: "00_README", slug: "index", title: "Documentation Index", file: "00_README.md", group: "overview" },
    { id: "01_BRD", slug: "01-brd", title: "Business Requirements (BRD)", file: "01_BRD.md", group: "business" },
    { id: "02_PRD", slug: "02-prd", title: "Product Requirements (PRD)", file: "02_PRD.md", group: "business" },
    { id: "03_SRS", slug: "03-srs", title: "System Requirements (SRS)", file: "03_SRS.md", group: "requirements" },
    { id: "04_Flows", slug: "04-flows", title: "Processes & Flows", file: "04_Flows.md", group: "requirements" },
    { id: "05_UX", slug: "05-ux", title: "UX & User Interface", file: "05_UX.md", group: "requirements" },
    { id: "06_Architecture", slug: "06-architecture", title: "Architecture & ADRs", file: "06_Architecture.md", group: "design" },
    { id: "07_Data_Model", slug: "07-data-model", title: "Data Model & Dictionary", file: "07_Data_Model.md", group: "design" },
    { id: "08_API_Integration", slug: "08-api-integration", title: "API & Integrations", file: "08_API_Integration.md", group: "design" },
    { id: "09_Security_Quality", slug: "09-security-quality", title: "Security, Privacy & Quality", file: "09_Security_Quality.md", group: "design" },
    { id: "10_Test_Plan", slug: "10-test-plan", title: "Test Plan", file: "10_Test_Plan.md", group: "delivery" },
    { id: "11_Traceability", slug: "11-traceability", title: "Traceability Matrix (RTM)", file: "11_Traceability.md", group: "delivery" },
    { id: "12_Implementation_Plan", slug: "12-implementation-plan", title: "Implementation Plan & Slices", file: "12_Implementation_Plan.md", group: "delivery" },
    { id: "13_Operations", slug: "13-operations", title: "Deployment & Operations", file: "13_Operations.md", group: "delivery" },
    { id: "14_Verification", slug: "14-verification", title: "Verification & Evidence Log", file: "14_Verification.md", group: "delivery" },
    { id: "A1_Standards", slug: "a1-standards", title: "Standards & Tailoring", file: "A1_Standards.md", group: "references" },
    { id: "A2_Engineering_Standards", slug: "a2-engineering-standards", title: "Engineering Standards", file: "A2_Engineering_Standards.md", group: "references" },
    { id: "A3_Diagram_Catalogue", slug: "a3-diagram-catalogue", title: "Diagram Catalogue", file: "A3_Diagram_Catalogue.md", group: "references" },
  ];

  const files = {
    "00_README.md": `# ${project} — Engineering Documentation

- **Status:** Baseline for Review
- **Reading Order:** Business -> Requirements -> Technical Design -> Delivery & Verification -> Cross-Cutting References

## Navigation

${documents
  .filter((doc) => doc.id !== "00_README")
  .map((doc) => `- [${doc.title}](./${doc.file})`)
  .join("\n")}

## Ubiquitous Language

Maintain canonical project terminology in [GLOSSARY.md](./GLOSSARY.md).
`,
    "GLOSSARY.md": `# Ubiquitous Language Glossary

| Term | Canonical Definition | Bounded Context | Avoid / Confused With | Invariant |
| --- | --- | --- | --- | --- |
| PrimaryRecord | Core domain entity owned by an authorized actor | Core Domain | RawPayload | Must belong to a valid server-resolved scope |
`,
    "01_BRD.md": `# Business Requirements Document (BRD)

## Problem Statement
Define the concrete business problem ${project} solves.

## Stakeholders & Goals
- **Primary Actor:** Define target user role.
- **Success Metrics:** Define measurable business outcomes (mark unverified targets as Targets).

## Scope & Non-Goals
- **In Scope:** Core P0 capabilities.
- **Out of Scope:** Explicitly list excluded features.
`,
    "02_PRD.md": `# Product Requirements Document (PRD)

## Personas & User Stories
- As an authorized actor, I want to manage PrimaryRecord safely so that business state stays consistent.

## Use Case Catalog

| UC ID | Use Case | Primary Actor | Supporting Systems | Feature | Priority | Linked FR |
| --- | --- | --- | --- | --- | --- | --- |
| UC-001 | Create PrimaryRecord | Authorized Actor | Primary Data Store | Core Records | P0 | FR-001 |

## Release Boundaries
- **P0 (MVP):** Minimum vertical capabilities required for launch.
- **P1 (Post-MVP):** Deferred enhancements.
`,
    "03_SRS.md": `# System Requirements Specification (SRS)

## Functional Requirements

### Feature: Core Records

| ID | Requirement | Use Case / Business Rule | Priority | Acceptance Criteria | Status |
| --- | --- | --- | --- | --- | --- |
| FR-001 | Authorized actor can create a PrimaryRecord within their server-resolved scope | UC-001 | P0 | Authorized request returns 201 and persists record; unauthorized request returns 403 with zero data leak | Planned |

## Non-Functional Requirements

### System-Wide

| ID | Characteristic | Metric & Unit | Target | Workload / Conditions | Method | Status |
| --- | --- | --- | --- | --- | --- | --- |
| NFR-001 | Performance | p95 API latency (ms) | TBD | Define concurrency and dataset size | Automated benchmark | Planned |

### Feature-Specific

Add rows here only when a feature tightens or adds to a system-wide \`NFR\`, naming the \`NFR\` it overrides.
`,
    "04_Flows.md": `# Processes & Flows

## Use Case Specifications

### UC-001: Create PrimaryRecord
- **Primary actor:** Authorized Actor
- **Supporting systems:** Primary Data Store
- **Trigger:** Actor submits a create-record request.
- **Preconditions:** Actor holds a verified session with owner scope.
- **Main flow:**
  1. Actor submits \`POST /api/v1/records\` with an \`Idempotency-Key\` and record payload.
  2. System resolves ownership scope from the session, persists \`PrimaryRecord\`, and returns \`201\`.
- **Alternative flows:** Duplicate replay with the same \`Idempotency-Key\` and payload returns the original response.
- **Failure flows:** Unauthorized scope returns \`403\` with zero state change; invalid payload returns \`400\`.
- **Postconditions:** \`PrimaryRecord\` is persisted on success; zero partial writes on failure.
- **Linked requirements:** \`FR-001\`, \`NFR-001\`

## System Context Overview

{{diagram:DIAG-001}}
`,
    "05_UX.md": `# UX & User Interface

Document navigation, user states (empty, loading, error, success), and accessibility criteria. Mark as Not Applicable if the system has no UI.
`,
    "06_Architecture.md": `# Architecture & Decision Records

## Context View

{{diagram:DIAG-001}}

## Architecture Decision Records (ADRs)

### ADR-001: Initial Modular Boundary
- **Status:** Baseline for Review
- **Context:** Establish a deep-module seam isolating domain logic from transport and persistence.
- **Alternatives Considered:** Direct handler-to-database access vs deep domain service boundary.
- **Decision:** Keep business invariants inside dedicated domain modules with simple public seams.
- **Revisit Trigger:** Significant change in scale, deployment model, or ownership boundaries.
`,
    "07_Data_Model.md": `# Data Model & Dictionary

## PrimaryRecord (\`primary_records\`)

| Entity | Field | Type | Key / Ref | Required | Ownership / Scope | Classification |
| --- | --- | --- | --- | --- | --- | --- |
| primary_records | id | string | PK | true | owner | Internal |
| primary_records | title | string | None | true | owner | Internal |
`,
    "08_API_Integration.md": `# API & Integrations

## Endpoint Contracts

| ID | Method & Path | Auth & Scope | Linked FR | Failure Codes | Idempotency |
| --- | --- | --- | --- | --- | --- |
| API-001 | POST /api/v1/records | Session + Owner(scope) | FR-001 | 400, 401, 403, 409 | Idempotency-Key header required |
`,
    "09_Security_Quality.md": `# Security, Privacy & Quality Controls

| Risk ID | Scenario | Server-Side Control | Verification Method | Status |
| --- | --- | --- | --- | --- |
| SEC-001 | Cross-scope record access via spoofed ID | Derive scope from verified session membership on every query/mutation | Negative integration tests | Planned |
`,
    "10_Test_Plan.md": `# Test Plan

| TC ID | Linked FR/NFR | Level | Preconditions | Expected Result | Status |
| --- | --- | --- | --- | --- | --- |
| TC-001 | FR-001 | Integration (Local) | Authenticated owner | Returns 201 and persists record | Planned |
| TC-002 | FR-001 | Integration (Local) | Unauthorized actor | Returns 403 with zero state change | Planned |
`,
    "11_Traceability.md": `# Requirements Traceability Matrix (RTM)

| FR/NFR | Use Case / Business Rule / Priority | Design / Diagram | API / Data | Test Cases | Evidence | Stage Status |
| --- | --- | --- | --- | --- | --- | --- |
| FR-001 | UC-001 / P0 | ADR-001, DIAG-001 | API-001, primary_records | TC-001, TC-002 | TBD | Planned |
| NFR-001 | System-wide / P1 | ADR-001 | API-001 | TBD | TBD | Planned |
`,
    "12_Implementation_Plan.md": `# Implementation Plan & Vertical Slices

| Slice ID | Goal | Covered FR | Public Seam | Test Cases | Status |
| --- | --- | --- | --- | --- | --- |
| SLICE-01 | Walking skeleton for PrimaryRecord creation and authz guard | FR-001 | POST /api/v1/records -> RecordService | TC-001, TC-002 | Planned |
`,
    "13_Operations.md": `# Deployment & Operations

Define target environments, release artifacts (\`releaseId\`), health/readiness endpoints, rollback procedures, and backup/restore verification plans.
`,
    "14_Verification.md": `# Verification & Evidence Log

Separate claims strictly across **Planned**, **Local verified**, **Integration verified**, **Production technical verified**, and **UAT accepted**.

- No verification commands have been executed yet. Store structured outputs in [evidence/README.md](./evidence/README.md).
`,
    "A1_Standards.md": `# Standards & Tailoring

| Standard & Verified Edition | Classification | Selected Scope | Mapped Artifacts | Evidence | Known Gaps |
| --- | --- | --- | --- | --- | --- |
| ISO/IEC/IEEE 29148:2018 | Selected Reference | Atomic requirements & traceability | 03_SRS.md, 11_Traceability.md | Planned | Normative clause audit not performed |
`,
    "A2_Engineering_Standards.md": `# Engineering Standards

- Contracts before behavior changes (\`SRS -> Design/Data/API -> RTM -> Code -> Verification\`).
- Strict Red-Green-Refactor TDD on public module seams.
- Two-axis review (Spec compliance + Codebase standards & security).
- Never claim verification without recorded commands, timestamps, environment, and revision.
`,
    "A3_Diagram_Catalogue.md": `# Diagram Catalogue

| Diagram Type | Status | Diagram ID | Linked FR/NFR | Rationale / Notation Limits |
| --- | --- | --- | --- | --- |
| System Context Diagram | created | DIAG-001 | FR-001 | Defines system boundary and primary actors (Mermaid C4 adaptation). |
| Profile Diagram | not_applicable | None | None | No custom UML stereotypes defined. |
`,
  };

  return {
    groups,
    documents,
    files,
    catalogs: {
      "document-order.json": {
        projectTitle: project,
        version: "0.1.0",
        groups,
        documents,
      },
      "requirements.json": {
        requirements: [
          {
            id: "FR-001",
            type: "FR",
            useCase: "UC-001",
            feature: "Core Records",
            priority: "P0",
            title: "Authorized actor can create a PrimaryRecord within server-resolved scope",
            source: "03_SRS.md",
            acceptance: "Authorized request returns 201 and persists record; unauthorized request returns 403 with zero data leak",
            testCases: ["TC-001", "TC-002"],
            status: "Planned",
            evidence: "",
          },
          {
            id: "NFR-001",
            type: "NFR",
            scope: "system",
            priority: "P1",
            title: "API response latency target defined and benchmarked under realistic workload",
            source: "03_SRS.md",
            acceptance: "p95 latency measured against documented workload before release",
            testCases: [],
            status: "Planned",
            evidence: "",
          },
        ],
      },
      "api-catalog.json": {
        endpoints: [
          {
            id: "API-001",
            method: "POST",
            path: "/api/v1/records",
            auth: "Session + Owner(scope)",
            linkedRequirements: ["FR-001"],
            errors: ["400", "401", "403", "409"],
            idempotency: "Idempotency-Key header required",
            source: "08_API_Integration.md",
          },
        ],
      },
      "data-catalog.json": {
        entities: [
          {
            name: "primary_records",
            storeType: "document",
            source: "07_Data_Model.md",
            fields: [
              {
                name: "id",
                type: "string",
                key: "PK",
                required: true,
                ownershipScope: "owner",
                classification: "Internal",
              },
              {
                name: "title",
                type: "string",
                key: "None",
                required: true,
                ownershipScope: "owner",
                classification: "Internal",
              },
            ],
          },
        ],
      },
      "manifest.json": {
        diagrams: [
          {
            id: "DIAG-001",
            title: `${project} System Context`,
            notation: "C4 Context (Mermaid flowchart adaptation)",
            source: "diagrams/context.mmd",
            renderedSvg: "diagrams/context.svg",
            limitations: "Adapted flowchart syntax; not formal UML conformance.",
          },
        ],
      },
      "diagram-coverage.json": {
        coverage: [
          {
            type: "System Context Diagram",
            status: "created",
            diagramId: "DIAG-001",
            linkedRequirements: ["FR-001"],
            rationale: "Defines system boundaries and external actors.",
          },
          {
            type: "Profile Diagram",
            status: "not_applicable",
            diagramId: null,
            linkedRequirements: [],
            rationale: "No custom UML stereotypes or metamodel extensions defined.",
          },
        ],
      },
    },
  };
}

function buildMinimalProfile(project) {
  const groups = [
    { id: "overview", label: "Overview" },
    { id: "engineering", label: "Engineering" },
  ];

  const documents = [
    { id: "00_README", slug: "index", title: "Documentation Index", file: "00_README.md", group: "overview" },
    { id: "01_Spec", slug: "01-spec", title: "Specification & Glossary", file: "01_Spec.md", group: "engineering" },
    { id: "02_Architecture", slug: "02-architecture", title: "Architecture, Data & API", file: "02_Architecture.md", group: "engineering" },
    { id: "03_Plan_RTM", slug: "03-plan-rtm", title: "Slices, Test Plan & RTM", file: "03_Plan_RTM.md", group: "engineering" },
    { id: "04_Verification", slug: "04-verification", title: "Verification & Evidence", file: "04_Verification.md", group: "engineering" },
  ];

  const files = {
    "00_README.md": `# ${project} — Compact Engineering Docs

- [Specification & Glossary](./01_Spec.md)
- [Architecture, Data & API](./02_Architecture.md)
- [Slices, Test Plan & RTM](./03_Plan_RTM.md)
- [Verification & Evidence](./04_Verification.md)
`,
    "01_Spec.md": `# Specification & Ubiquitous Language

## Glossary
- **PrimaryRecord:** Core domain entity owned by an authorized actor.

## Use Case Catalog

| UC ID | Use Case | Primary Actor | Feature | Priority | Linked FR |
| --- | --- | --- | --- | --- | --- |
| UC-001 | Create PrimaryRecord | Authorized Actor | Core Records | P0 | FR-001 |

### UC-001: Create PrimaryRecord
- **Primary actor:** Authorized Actor | **Trigger:** Submit create request | **Preconditions:** Verified owner session
- **Main flow:** Validate payload and session scope, persist \`PrimaryRecord\`, return \`201\`.
- **Failure flows:** Unauthorized actor receives \`403\` with zero state change; invalid payload receives \`400\`.
- **Postconditions:** Record stored under server-resolved scope on success.

## Functional Requirements

### Feature: Core Records

| ID | Requirement | Use Case / Business Rule | Priority | Acceptance Criteria | Status |
| --- | --- | --- | --- | --- | --- |
| FR-001 | Authorized actor creates PrimaryRecord within server-resolved scope | UC-001 | P0 | Returns 201 for owner; 403 for unauthorized actor | Planned |

## Non-Functional Requirements

### System-Wide

| ID | Characteristic | Metric & Unit | Target | Workload / Conditions | Method | Status |
| --- | --- | --- | --- | --- | --- | --- |
| NFR-001 | Performance | p95 API latency (ms) | TBD | Define concurrency and dataset size | Automated benchmark | Planned |

### Feature-Specific

Add rows only when a feature tightens or adds to a system-wide \`NFR\`, naming the \`NFR\` it overrides.
`,
    "02_Architecture.md": `# Architecture, Data & API Contracts

{{diagram:DIAG-001}}

## Data Model (\`primary_records\`)
- \`id\` (string, PK, Internal)
- \`title\` (string, required, Internal)

## API Contract
- \`API-001\`: \`POST /api/v1/records\` (Auth: Session + Owner, Linked: \`FR-001\`, Errors: \`400, 401, 403, 409\`)
`,
    "03_Plan_RTM.md": `# Vertical Slices, Test Plan & RTM

| FR/NFR | Use Case / Business Rule / Priority | Slice | API / Data | Test Cases | Stage Status |
| --- | --- | --- | --- | --- | --- |
| FR-001 | UC-001 / P0 | SLICE-01 | API-001, primary_records | TC-001, TC-002 | Planned |
| NFR-001 | System-wide / P1 | SLICE-01 | API-001 | TBD | Planned |
`,
    "04_Verification.md": `# Verification & Evidence

Record exact commands, timestamps, environment, git revision, and pass/fail outputs here. Store raw logs in [evidence/README.md](./evidence/README.md).
`,
  };

  return {
    groups,
    documents,
    files,
    catalogs: {
      "document-order.json": {
        projectTitle: project,
        version: "0.1.0",
        groups,
        documents,
      },
      "requirements.json": {
        requirements: [
          {
            id: "FR-001",
            type: "FR",
            useCase: "UC-001",
            feature: "Core Records",
            priority: "P0",
            title: "Authorized actor creates PrimaryRecord within server-resolved scope",
            source: "01_Spec.md",
            acceptance: "Returns 201 for owner; 403 for unauthorized actor",
            testCases: ["TC-001", "TC-002"],
            status: "Planned",
            evidence: "",
          },
          {
            id: "NFR-001",
            type: "NFR",
            scope: "system",
            priority: "P1",
            title: "API response latency target defined and benchmarked under realistic workload",
            source: "01_Spec.md",
            acceptance: "p95 latency measured against documented workload before release",
            testCases: [],
            status: "Planned",
            evidence: "",
          },
        ],
      },
      "api-catalog.json": {
        endpoints: [
          {
            id: "API-001",
            method: "POST",
            path: "/api/v1/records",
            auth: "Session + Owner(scope)",
            linkedRequirements: ["FR-001"],
            errors: ["400", "401", "403", "409"],
            idempotency: "Idempotency-Key header required",
            source: "02_Architecture.md",
          },
        ],
      },
      "data-catalog.json": {
        entities: [
          {
            name: "primary_records",
            storeType: "document",
            source: "02_Architecture.md",
            fields: [
              {
                name: "id",
                type: "string",
                key: "PK",
                required: true,
                ownershipScope: "owner",
                classification: "Internal",
              },
              {
                name: "title",
                type: "string",
                key: "None",
                required: true,
                ownershipScope: "owner",
                classification: "Internal",
              },
            ],
          },
        ],
      },
      "manifest.json": {
        diagrams: [
          {
            id: "DIAG-001",
            title: `${project} System Context`,
            notation: "C4 Context (Mermaid flowchart adaptation)",
            source: "diagrams/context.mmd",
            renderedSvg: "diagrams/context.svg",
            limitations: "Adapted flowchart syntax; not formal UML conformance.",
          },
        ],
      },
      "diagram-coverage.json": {
        coverage: [
          {
            type: "System Context Diagram",
            status: "created",
            diagramId: "DIAG-001",
            linkedRequirements: ["FR-001"],
            rationale: "Defines system boundaries and external actors.",
          },
        ],
      },
    },
  };
}

function buildStarterDiagramFiles(project) {
  const safeTitle = project.replace(/[<>&"]/g, "");
  const mmd = `flowchart LR
  Actor["Authorized Actor"] -->|"HTTPS / Verified Session"| System["${safeTitle}"]
  System -->|"Validated Persistence"| Store[("Primary Data Store")]
`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 220" role="img" aria-labelledby="diag-title diag-desc">
  <title id="diag-title">${safeTitle} System Context</title>
  <desc id="diag-desc">High-level context showing Authorized Actor interacting with ${safeTitle} and Primary Data Store.</desc>
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/>
    </marker>
  </defs>
  <rect x="1" y="1" width="758" height="218" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
  <rect x="36" y="74" width="168" height="72" rx="8" fill="#ffffff" stroke="#334155" stroke-width="2"/>
  <text x="120" y="106" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="14" font-weight="600" fill="#0f172a">Authorized Actor</text>
  <text x="120" y="126" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#475569">External Role</text>

  <rect x="292" y="64" width="196" height="92" rx="10" fill="#0f172a" stroke="#0f172a" stroke-width="2"/>
  <text x="390" y="104" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="15" font-weight="700" fill="#f8fafc">${safeTitle}</text>
  <text x="390" y="126" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#cbd5e1">System Boundary</text>

  <rect x="564" y="74" width="160" height="72" rx="8" fill="#ffffff" stroke="#334155" stroke-width="2"/>
  <text x="644" y="106" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="14" font-weight="600" fill="#0f172a">Primary Store</text>
  <text x="644" y="126" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#475569">Persistence Layer</text>

  <line x1="204" y1="110" x2="284" y2="110" stroke="#475569" stroke-width="2" marker-end="url(#arrow)"/>
  <text x="244" y="98" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="10" fill="#334155">Verified API</text>

  <line x1="488" y1="110" x2="556" y2="110" stroke="#475569" stroke-width="2" marker-end="url(#arrow)"/>
  <text x="522" y="98" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="10" fill="#334155">Read / Write</text>
</svg>
`;

  return { mmd, svg };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const targetDir = path.resolve(args.target);
  const bundle = args.profile === "minimal"
    ? buildMinimalProfile(args.project)
    : buildFullProfile(args.project);
  const { mmd, svg } = buildStarterDiagramFiles(args.project);

  const report = { created: [], skipped: [] };

  for (const [relPath, content] of Object.entries(bundle.files)) {
    await writeSafe(path.join(targetDir, relPath), content, args.force, report);
  }

  for (const [catalogName, payload] of Object.entries(bundle.catalogs)) {
    await writeSafe(
      path.join(targetDir, "catalogs", catalogName),
      `${JSON.stringify(payload, null, 2)}\n`,
      args.force,
      report
    );
  }

  await writeSafe(path.join(targetDir, "diagrams", "context.mmd"), mmd, args.force, report);
  await writeSafe(path.join(targetDir, "diagrams", "context.svg"), svg, args.force, report);
  await writeSafe(
    path.join(targetDir, "evidence", "README.md"),
    `# Verification Evidence\n\nStore timestamped JSON/text outputs from catalog checks, automated test runs, and browser audits here.\n`,
    args.force,
    report
  );

  console.log(`Scaffolded ${args.profile} docs workspace at: ${targetDir}`);
  console.log(`Created: ${report.created.length} files | Skipped (already exist): ${report.skipped.length} files`);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
