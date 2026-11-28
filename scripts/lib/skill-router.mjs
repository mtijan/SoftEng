const ROUTER_ROW = /^\| ([^|]+) \| `([a-z0-9-]+)` \| ([^|]+) \|$/;
const SKILL_REFERENCE = /`([a-z][a-z0-9-]*)`/g;

export function parseRouterRow(line) {
  const match = ROUTER_ROW.exec(line);
  if (!match) return null;
  const [, signal, primary, companions] = match;
  return { signal, primary, companions };
}

export function routerReferences(text) {
  return [...text.matchAll(SKILL_REFERENCE)].map((match) => match[1]);
}

export function renderRouter(template, available, installed) {
  const unavailable = new Set(available.filter((name) => !installed.has(name)));
  return template.split(/\r?\n/).flatMap((line) => {
    const row = parseRouterRow(line);
    if (!row) return routerReferences(line).some((name) => unavailable.has(name)) ? [] : [line];
    if (!installed.has(row.primary)) return [];
    const companions = row.companions.split(/\s+(?:or|\+)\s+/);
    const remaining = companions.filter((part) =>
      routerReferences(part).every((name) => !unavailable.has(name))
    );
    const joiner = row.companions.includes(" + ") ? " + " : " or ";
    return [`| ${row.signal} | \`${row.primary}\` | ${remaining.join(joiner) || "None"} |`];
  }).join("\n");
}
