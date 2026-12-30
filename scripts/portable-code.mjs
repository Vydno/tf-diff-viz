/**
 * What the browser bundle may not use: Node's globals, anything that reaches
 * the network, and code made from text. esbuild refuses imports, but a bare
 * `Buffer` or `fetch` in shared code is no import, and would build.
 *
 * The bundle embeds the report's own client script as a string, and that one
 * does name `window` and `document`. So this reads the parsed code, where a
 * string or template is one literal, and looks at identifiers only.
 */
import ts from "typescript";

const FORBIDDEN = new Set([
  // Node. Not `module` and `exports`: harmless, and a Terraform tool has variables called module.
  "Buffer", "process", "require", "__dirname", "__filename", "global", "setImmediate",
  // The network
  "fetch", "XMLHttpRequest", "WebSocket", "WebTransport", "EventSource", "RTCPeerConnection", "navigator", "importScripts", "Worker", "SharedWorker",
  // Code from text
  "eval", "Function", "WebAssembly",
  // The ways to any of these by another name, and a DOM, which a worker lacks
  "globalThis", "self", "window", "document", "localStorage",
]);

/** An identifier that only names a member (`x.process`, `{ process: 1 }`, `{ process() {} }`), not a variable. */
function isMemberName(node) {
  const { parent } = node;
  if (ts.isPropertyAccessExpression(parent)) return parent.name === node;
  if (ts.isBindingElement(parent)) return parent.propertyName === node;
  return (ts.isPropertyAssignment(parent) || ts.isMethodDeclaration(parent) || ts.isPropertyDeclaration(parent) || ts.isAccessor(parent)) && parent.name === node;
}

/**
 * Every forbidden name `code` uses, as `name (line:column)`. A local variable
 * of such a name counts too: rename it, rather than have this guess at scopes.
 */
export function forbiddenReferences(code) {
  const file = ts.createSourceFile("bundle.mjs", code, ts.ScriptTarget.ES2022, true, ts.ScriptKind.JS);
  const found = [];
  const report = (name, node) => {
    const { line, character } = file.getLineAndCharacterOfPosition(node.getStart(file));
    found.push(`${name} (${line + 1}:${character + 1})`);
  };
  const visit = (node) => {
    if (ts.isIdentifier(node) && FORBIDDEN.has(node.text) && !isMemberName(node)) report(node.text, node);
    // The way to Function without its name.
    if (ts.isPropertyAccessExpression(node) && node.name.text === "constructor") report(".constructor", node.name);
    // The first is a statement, the second the keyword of `import(…)`.
    if (ts.isImportDeclaration(node) || node.kind === ts.SyntaxKind.ImportKeyword) report("import", node);
    if (ts.isExportDeclaration(node) && node.moduleSpecifier) report("export from", node);
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}
