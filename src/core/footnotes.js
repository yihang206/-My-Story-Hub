// Parse presentation metadata without changing the stored source text.
export function parseFootnotes(source) {
  const lines = String(source ?? "").split(/\r?\n/);
  const definitions = new Map();
  const body = [];
  const definition = /^\[\^([\w-]+)\]:[ \t]*(.*)$/;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === "【脚注】") {
      const next = lines.slice(i + 1).find((s) => s.trim());
      if (next && definition.test(next)) continue;
    }
    const match = definition.exec(line);
    if (!match || definitions.has(match[1])) {
      body.push(line);
      continue;
    }
    let text = match[2];
    while (i + 1 < lines.length) {
      const next = lines[i + 1];
      if (/^(?: {4}|\t)/.test(next)) {
        text += "\n" + next.replace(/^(?: {4}|\t)/, "");
        i++;
      } else if (!next.trim() && /^(?: {4}|\t)/.test(lines[i + 2] || "")) {
        text += "\n";
        i++;
      } else break;
    }
    definitions.set(match[1], text);
  }
  return { body: body.join("\n"), definitions };
}
