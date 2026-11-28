# 32-Diagram Engineering Catalogue

Choose views to answer real engineering questions. When tracking coverage across a full catalog, classify each diagram type as **Created**, **Reused**, **Adapted**, **Deferred**, or **Not Applicable** with rationale and a link. Never force 32 separate diagrams that repeat identical information.

## 1. UML Views (1–14)

| # | Diagram Type | Core Question & When to Use |
| --- | --- | --- |
| 1 | Use Case Diagram | Which actors achieve which goals within the system boundary? Not a screen-by-screen flow. |
| 2 | Activity Diagram | How do activities branch, parallelize, wait, or terminate? Use for workflow/process logic. |
| 3 | Sequence Diagram | Which messages are exchanged in what order? Include validation, `alt`/error, and retry paths. |
| 4 | Class Diagram | Which domain concepts/classes, attributes, operations, and multiplicities exist? Declare conceptual vs implementation level. |
| 5 | State Machine Diagram | Which states, events, guards, and transitions are legal? Separate UI, business, and provider states. |
| 6 | Component Diagram | Which components and interfaces own each responsibility? Show dependencies and boundaries. |
| 7 | Deployment Diagram | Which execution nodes/environments host which artifacts? Separate target design from live deployment. |
| 8 | Package Diagram | How are modules/packages layered and what dependencies are allowed? |
| 9 | Object Diagram | What do concrete instances and values look like at one point in time? Use synthetic data only. |
| 10 | Communication Diagram | Which objects collaborate via numbered messages when structural links matter more than timelines? |
| 11 | Interaction Overview Diagram | How do multiple detailed interactions compose into high-level control flow? Reference existing sequences. |
| 12 | Timing Diagram | How do states change over explicit time constraints/durations? Useful for protocols or real-time budgets. |
| 13 | Composite Structure Diagram | What internal parts, ports, and connectors compose a classifier? Use when internal wiring is critical. |
| 14 | Profile Diagram | Which custom UML stereotypes/metaclass extensions are defined? Mark **Not Applicable** unless genuinely extending UML. |

Notation notes:
- Reference: OMG UML 2.5.1 (note that ISO/IEC 19505 and OMG versions are not automatically identical).
- Mermaid natively supports class, sequence, and state syntax (still not full formal UML conformance). Box-and-arrow flowcharts used for use case, activity, component, deployment, package, object, communication, interaction overview, timing, or composite views must be explicitly labeled as **adaptations** with stated limitations.
- A class diagram does not mandate OOP implementation and is not identical to a physical database schema.

## 2. Business Process & Data Modeling (15–17)

| # | Diagram Type | Core Question & When to Use |
| --- | --- | --- |
| 15 | BPMN Business Process Diagram | How do business tasks, events, gateways, and cross-participant collaborations execute across roles/organizations? |
| 16 | ERD (Entity-Relationship) | What entities, cardinalities, and integrity relationships exist? Declare conceptual, logical, or physical level. |
| 17 | DFD (Context, Level 0/1/2+) | What data crosses external entities, transformation processes, and data stores? Decompose only when detail adds clarity. |

Notation notes:
- **BPMN:** Distinguish sequence flow (inside a participant/pool) from message flow (across participants). Pools are not lanes. Store editable BPMN XML/DI when interoperability matters; validate XML, references, and semantics explicitly (a swimlane flowchart is not formal BPMN).
- **DFD:** Declare your numbering convention (`Context = Level 0`, main processes = `Level 1`, sub-processes = `Level 2`, or separate Context + Level 0) and never mix conventions. Arrows carry data, processes transform data, external actors never read/write stores without a process, and parent/child external flows must balance.
- **ERD for NoSQL/Document/Graph:** Logical ERD is valid, but physical models must show actual collections/documents/keys, embedding vs logical references, and explicit application-enforced invariants (never imply automatic FK/cascade from a line).

## 3. System Architecture Views (18–24)

| # | Diagram Type | Core Question & When to Use |
| --- | --- | --- |
| 18 | System Context Diagram | What are the system boundary, users, and external dependencies? (C4 Level 1) |
| 19 | Container Diagram | What deployable applications/data stores exist and how do they communicate? (C4 Level 2; container != Docker) |
| 20 | Component Architecture Diagram | How is a container decomposed into major modules? May reuse #6 with declared notation. |
| 21 | Deployment Architecture Diagram | How are runtime units mapped to infrastructure nodes/environments? May reuse #7. |
| 22 | System Architecture Diagram | What single high-level overview serves leadership/onboarding? Keep abstraction consistent. |
| 23 | Network Architecture Diagram | What network zones, ingress/egress paths, ports/protocols, and trust boundaries exist? Never expose real secrets/private IPs. |
| 24 | Data Architecture Diagram | What are primary data sources, stores, owners, integration pipelines, and lifecycle boundaries? |

Rule: Never draw unchosen microservices, queues, caches, or separate databases just to make an architecture diagram look "enterprise".

## 4. Database & Data Flow Views (25–28)

| # | Diagram Type | Core Question & When to Use |
| --- | --- | --- |
| 25 | Database Schema Diagram | What are physical tables/collections, field types, keys, indexes, and constraints? Pair with the Data Dictionary. |
| 26 | Data Model Diagram | How do conceptual business objects map to logical/physical structures? Declare abstraction level. |
| 27 | Data Flow Diagram | Same scope as #17; reuse unless a distinct data-subsystem question requires a dedicated view. |
| 28 | Data Lineage Diagram | Where does data originate, how is it transformed/versioned, and where is it projected/consumed? (Design lineage != runtime telemetry.) |

## 5. API & Integration Views (29–32)

| # | Diagram Type | Core Question & When to Use |
| --- | --- | --- |
| 29 | API Sequence Diagram | How do clients, API handlers, domain services, and external providers interact—including failure/retry paths? Specialization of #3. |
| 30 | API Architecture Diagram | What namespaces, gateways, auth layers, transports, rate limits, and versioning schemes govern interfaces? |
| 31 | Integration Diagram | Which external systems/providers connect, in what direction, via what protocol, and who owns the source of truth? |
| 32 | Service Interaction Diagram | How do internal modules or services invoke each other or exchange domain events? Does not imply microservices. |

## Verification Checklist for Every Diagram
- Purpose, scope, audience, notation (or adaptation limits), status, and editable source path are explicit.
- Actor, entity, state, field, and API names match active contracts (`GLOSSARY.md`, SRS, data/API dictionaries).
- Stable diagram ID (`DIAG-xxx`) is referenced by impacted requirements, ADRs, or test cases.
- Arrow directions, cardinalities, guards, and time units have unambiguous meaning.
- Important failure/rejection paths are covered without overcrowding one canvas (split detailed views when needed).
- Source syntax renders cleanly, labels are legible, zero broken anchors, and zero real customer data or secrets appear.
- Validation claims distinguish **syntax/render pass**, **schema/interchange validation**, **semantic review**, and **formal standard conformance**.
