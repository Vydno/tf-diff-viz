/**
 * Drop what only a reader of the source needs from the embedded client
 * script and stylesheet, before they are hashed for the CSP: blank lines,
 * leading indentation, lines that are entirely a `//` comment (scripts only)
 * and `/* … *\/` blocks that start a line and close at the end of one.
 *
 * Deliberately line-based and conservative: nothing after code on a line is
 * touched, and a block whose closing line carries anything after `*\/` is
 * kept whole. That is safe because neither source has a string, template or
 * regex that spans lines, so a line can only begin inside a comment that is
 * being skipped. Removing a comment line never joins two lines of code.
 */
export function stripComments(source: string, lineComments: boolean): string {
  const lines = source.split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = (lines[i] ?? "").trimStart();
    if (line.trim() === "") continue;
    if (lineComments && line.startsWith("//")) continue;
    if (line.startsWith("/*")) {
      let last = i;
      let close = line.indexOf("*/", 2);
      while (close === -1 && last + 1 < lines.length) {
        last++;
        close = (lines[last] ?? "").indexOf("*/");
      }
      const closing = last === i ? line : (lines[last] ?? "");
      if (close !== -1 && closing.slice(close + 2).trim() === "") {
        i = last;
        continue;
      }
      // Code after the comment, or no end at all: keep the block as written.
      for (let k = i; k <= last; k++) out.push((lines[k] ?? "").trimStart());
      i = last;
      continue;
    }
    out.push(line);
    // A comment opened after code and left open runs into the next lines,
    // where a line-start "/*" or "//" is not what it seems: stop stripping.
    const open = line.lastIndexOf("/*");
    if (open !== -1 && line.indexOf("*/", open + 2) === -1) {
      out.push(...lines.slice(i + 1));
      break;
    }
  }
  return out.join("\n") + "\n";
}
