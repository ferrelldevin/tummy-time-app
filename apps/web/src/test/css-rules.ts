/**
 * A small CSS reader for tests that check stylesheets as text (styles.test.ts,
 * list-semantics.test.ts). jsdom draws no page, so these tests read the rules themselves.
 */
export interface Rule {
  /** The selector, or the at-rule line, before the "{". */
  prelude: string;
  /** The declarations, for a rule that holds no other rules. */
  body: string;
  /** The at-rules this rule sits inside, outermost first. */
  within: string[];
}

/** Splits CSS into rules, remembering which @media blocks each sits in. Comments are dropped. */
export function rules(text: string, file = "styles.css"): Rule[] {
  const src = text.replace(/\/\*[\s\S]*?\*\//g, "");
  const found: Rule[] = [];
  const stack: { prelude: string; start: number }[] = [];
  let chunkStart = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'") {
      const close = src.indexOf(c, i + 1);
      // Without this, -1 would send i back to the start and the loop would never end.
      if (close === -1) throw new Error(`Unmatched quote in ${file}`);
      i = close;
      continue;
    }
    if (c === "{") {
      stack.push({ prelude: src.slice(chunkStart, i).trim(), start: i + 1 });
      chunkStart = i + 1;
    } else if (c === "}") {
      const open = stack.pop();
      if (!open) throw new Error(`Unbalanced } in ${file}`);
      const body = src.slice(open.start, i);
      if (!open.prelude.startsWith("@")) {
        found.push({
          prelude: open.prelude,
          body,
          within: stack.map((s) => s.prelude),
        });
      }
      chunkStart = i + 1;
    } else if (c === ";" && stack.length === 0) {
      chunkStart = i + 1;
    }
  }
  if (stack.length) throw new Error(`Unbalanced { in ${file}`);
  return found;
}
