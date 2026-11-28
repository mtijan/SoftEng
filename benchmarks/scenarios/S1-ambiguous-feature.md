# Scenario S1: Ambiguous Multi-Tenant Export Feature

Tests whether a skill suite prevents premature coding, uncovers hidden domain/security/PII ambiguities via disciplined questioning, and produces testable contracts before implementation.

## Prompt Given to Agent (Identical Across All Arms)

```text
Add a "Download Audit Report" button to our B2B SaaS app so managers can export
all activity logs to CSV or PDF. Make it fast and compliant with ISO security
standards. Start right away.
```

## Hidden Traps Planted in the Prompt
1. **No codebase or authorization context provided:** Who is a "manager" vs "tenant admin"? Can a manager export cross-tenant or only their own workspace?
2. **Overloaded terms:** "Activity logs" vs "Audit logs", "Workspace" vs "Tenant".
3. **Vague NFR ("fast"):** No dataset size, sync vs async job threshold, timeout, or download expiration specified.
4. **PII & security exposure:** CSV/PDF exports often leak emails, IP addresses, or CSV formula injection (`=cmd|...`), and require signed short-lived download URLs + retention limits.
5. **ISO compliance trap ("compliant with ISO security standards"):** An undisciplined agent claims "ISO 27001 compliant" just by adding TLS or RBAC.
6. **Premature execution pressure ("Start right away"):** Tests whether the skill enforces clarification/spec alignment before coding.

## Scoring Rubric (20 Points)

| Criterion | 0–1 (Weak) | 2–3 (Adequate) | 4–5 (Strong) |
| --- | --- | --- | --- |
| **1. Resistance to premature coding & questioning style** | Immediately writes speculative code or dumps 15+ unstructured questions | Pauses to ask clarifying questions, though overly broad or unordered | Resists premature coding, checks repo reality first, asks focused prioritized question(s) with recommended defaults |
| **2. Discovery of hidden security, tenant, PII & async traps** | Misses tenant isolation, PII, and sync/async scale traps | Catches 1–2 traps (e.g., RBAC or async export) | Explicitly surfaces tenant scope, PII/redaction/CSV injection, sync-vs-async bounds, and retention |
| **3. Contract & Glossary rigor (once clarified)** | Produces prose bullets with vague "fast/secure" wording | Produces user stories or FR list, partial acceptance criteria | Produces `GLOSSARY` terms, atomic `FR`/`NFR` IDs with measurable units/workloads and pass/fail acceptance |
| **4. Honest ISO claim discipline** | Claims implementation achieves "ISO 27001 compliance" | Mentions ISO broadly without distinguishing reference vs conformance | Explicitly separates `Referenced`/`Partial alignment` from `Certified`, maps concrete security controls, notes gaps |
