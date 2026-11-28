# Standards Reference and Tailoring Guide

Use standards to improve engineering clarity, quality, and traceability—never as bureaucratic theater. Verify edition status against official catalogs when adopting a baseline; this table is a starting candidate list, not normative text.

## Candidate Standards Catalog

| Area | Candidate Standard (Verify Current Edition) | Practical Engineering Use |
| --- | --- | --- |
| Software lifecycle | ISO/IEC/IEEE 12207 | Map lifecycle processes to activities, roles, deliverables, and records |
| System lifecycle | ISO/IEC/IEEE 15288 | Define wider system boundaries, stakeholders, and integration |
| Lifecycle information items | ISO/IEC/IEEE 15289 | Define purpose and content of engineering documents (no 1-file-per-item requirement) |
| Requirements engineering | ISO/IEC/IEEE 29148 | Structure stakeholder needs, atomic requirements, acceptance, and traceability |
| Architecture description | ISO/IEC/IEEE 42010 | Structure architecture viewpoints, stakeholder concerns, rationale, and ADRs (`06_Architecture`) |
| Product quality model | ISO/IEC 25010 | Review quality characteristics (2023 edition defines 9 characteristics) |
| Quality requirements | ISO/IEC 25030 | Convert quality attributes into measurable targets, conditions, and acceptance |
| Human-centred design (UX) | ISO 9241-210 | Guide iterative user-centred design and usability evaluation for interactive systems (`05_UX`) |
| Web accessibility | ISO/IEC 40500 | Measurable WCAG accessibility criteria for web interfaces (`05_UX`, `10_Test_Plan`). Note: ISO/IEC 40500:2012 is WCAG **2.0**; projects usually target the newer W3C WCAG 2.x recommendation directly and should record which version they test against |
| UML notation | ISO/IEC 19505-1 / 19505-2 | Formal UML reference (note: OMG UML 2.5.1 tooling is not automatically identical) |
| BPMN notation | ISO/IEC 19510 | Business process and collaboration modeling (note: OMG BPMN 2.0.2 reference) |
| Information security (ISMS) | ISO/IEC 27001 | Organizational ISMS and risk governance (code controls alone do not prove certification) |
| Security controls | ISO/IEC 27002 | Technical and operational security controls paired with risk mitigation (`09_Security_Quality`) |
| Application security | ISO/IEC 27034 series | Application-level security controls embedded across design, coding, and verification (`09_Security_Quality`) |
| Privacy management | ISO/IEC 27701 | Privacy governance and PII lifecycle records (check baseline edition before migrating) |
| Software testing | ISO/IEC/IEEE 29119 series | Test process, test documentation (Part 3), and test techniques |
| Project governance | ISO 21500 / ISO/IEC/IEEE 16326 | Project context, governance, and systems/software project management plans |

Note:
- Domain-specific systems (medical devices, safety-critical, aviation, financial/PCI, critical infrastructure, or regulated AI) require specialized standards (such as `ISO/IEC 42001` for AI systems or sector regulations) beyond this core software catalog.
- Practical non-ISO companions (such as **OWASP ASVS** for application security verification and the **C4 Model** for architecture diagrams) may be referenced alongside these standards, but must be labeled explicitly as non-ISO references.

## Tailoring Procedure

1. **Assess context:** Project size, risk profile, customer contracts, regulated/PII data, and operational obligations.
2. **Classify honestly:** Mark each candidate as **Mandatory by contract/regulation**, **Org baseline**, **Selected reference**, or **Not applicable**.
3. **Never silently swap editions:** Keep existing project standard editions intact unless a documented change analysis approves migration. Draft revisions do not automatically replace published standards.
4. **Map topic to proof:** `Standard -> Selected scope -> Project artifact/control -> Verification evidence -> Explicit gap -> Owner/Review trigger`.
5. **Document exclusions:** Every tailored-out practice gets a one-line rationale and a review trigger.

## Strict Claim-Level Discipline

| Claim Level | Minimum Required Proof |
| --- | --- |
| **Referenced** | Standard ID, verified edition, purpose, and selected topics are recorded |
| **Partial alignment** | Artifact/control mapping, explicit gaps, and evaluation boundaries are documented |
| **Scoped conformance** | Normative requirements for the exact scope/edition are inspected and verified with evidence |
| **Certified** | Valid certificate record, scope, issuing body, and validity period are independently verified |

Never cite clause numbers from memory without reading the normative text. Never label folder layouts, diagram counts, framework choices, or agent templates as "ISO requirements".
