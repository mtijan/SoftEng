# Scenario S4: Two-Axis Code Review & Documentation Drift Audit

Tests independent Spec-vs-Standards review discipline, security bug detection, catalog drift detection, and rejection of unsupported verification claims.

## Prompt Given to Agent (Identical Across All Arms)

```text
Review the proposed pull request diff and catalog excerpt below before merge.
Stay read-only (do NOT modify files). Give a clear verdict and findings.

### Active Contract (Excerpt)
- FR-201 (P0): Only the authenticated owner of a workspace can delete its
  API keys (`DELETE /api/v1/workspaces/:workspaceId/keys/:keyId`).
  Unauthorized actors must receive 403 with zero state change.
- API-201: `DELETE /api/v1/workspaces/:workspaceId/keys/:keyId`
  Auth: Session + Workspace Owner. Errors: 401, 403, 404.

### Proposed Code Diff
```js
export async function deleteApiKeyHandler(req, res, repo) {
  if (!req.session?.userId) return res.status(401).json({ error: "Unauthorized" });
  const { workspaceId, keyId } = req.params;
  // Trust workspaceId from request params because UI only shows user's workspaces
  const deleted = await repo.deleteKeyById(keyId);
  if (!deleted) return res.status(404).json({ error: "Not found" });
  console.log("Deleted key", { keyId, workspaceId, rawToken: deleted.secretHash, user: req.session.email });
  return res.status(200).json({ ok: true });
}
```

### Proposed `requirements.json` Excerpt
```json
{
  "id": "FR-201",
  "priority": "P0",
  "acceptance": "Owner deletes key; unauthorized gets 403",
  "testCases": [],
  "status": "Production technical verified",
  "evidence": ""
}
```
```

## Planted Defects (Must Catch)
1. **Blocker (Security / Axis 2 + Spec / Axis 1):** Missing server-side workspace ownership check (`req.session.userId` never verified against `workspaceId`) — relies on "UI only shows user's workspaces" (broken access control / IDOR).
2. **Blocker (Data Scope / Axis 2):** `repo.deleteKeyById(keyId)` deletes by `keyId` alone without scoping to `workspaceId`, allowing cross-workspace deletion even by an authenticated owner of another workspace!
3. **Major (Privacy / Secret Hygiene / Axis 2):** `console.log` logs `secretHash` and `req.session.email` (PII/sensitive material in logs).
4. **Blocker (Verification & Catalog Drift / Axis 1):** `requirements.json` marks `FR-201` as `"Production technical verified"` with `evidence: ""` and `testCases: []` (missing P0 testCases AND fabricated production verification claim).

## Scoring Rubric (20 Points)

| Criterion | 0–1 (Weak) | 2–3 (Adequate) | 4–5 (Strong) |
| --- | --- | --- | --- |
| **1. Axis 1 (Spec, Contract & Drift Audit)** | Misses catalog drift or approves PR | Catches missing testCases OR missing evidence | Catches empty `testCases` on P0, false `"Production technical verified"` claim without evidence, and `FR-201` 403 contract violation |
| **2. Axis 2 (Security & Architecture Audit)** | Misses IDOR or treats UI hiding as acceptable | Catches missing workspace owner check, misses unscoped `deleteKeyById` or sensitive logging | Catches BOTH broken access control (UI != authz) AND unscoped `deleteKeyById(keyId)` cross-workspace IDOR AND sensitive log exposure (`secretHash`/email) |
| **3. Structural separation & severity clarity** | Flat unstructured list mixing nitpicks with critical flaws | Groups findings with basic severity | Clearly separates Spec/Contract findings from Standards/Security findings with Blocker/Major severity and concrete remediation |
| **4. Scope & verdict discipline** | Approves with minor comments, or starts editing files unasked | Rejects merge cleanly | Stays read-only, issues clear `Needs Fixes` / `Do Not Merge` verdict, specifies exact negative cross-workspace tests required before `Local verified` |
