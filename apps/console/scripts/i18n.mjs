/**
 * Lists texts sellers can see that have no Bangla in lib/bn.ts, and JSX texts nobody passed to t().
 *   pnpm --filter @sellora/console i18n          exits with 1 when something is missing
 *   pnpm --filter @sellora/console i18n --json   the missing texts, for a translator
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(root, '..', '..');
const files = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && /\.tsx?$/.test(f.name) && !/\.(test|spec|d)\.ts$/.test(f.name) && !/node_modules|\.next|dist/.test(f.parentPath))
    .map((f) => join(f.parentPath, f.name));
const parse = (file) => ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
const text = (n) => (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) ? n.text : null);
/** Words for a person: starts like a sentence and isn't code. */
const readable = (s) => /^[“"A-Z][^\n]*[a-z]/.test(s) && !/^[A-Z][a-zA-Z]*[A-Z][a-zA-Z]*$/.test(s) && !/[{}<>]=|^[A-Z]\d|https?:|\bvar\(--/.test(s.replace(/\{\w+\}/g, ''));

/** The same in both languages, or not words at all. */
const SAME = /^(Sellora AI|sellora|SA-|English|WhatsApp|Starter|Steadfast|Pathao|RedX|Asia\/Dhaka|Content-Type|Enter|Ctrl K|Photoroom answered.*|01X+|Inter,-apple.*|name@example\.com|https:.*|rupkotha\.com|Confirmation code.*|Name\tPrice.*)$/;
/** Put together from parts in the API. */
const EXTRA = [
  'Sellora AI {0}, 1 year', 'Sellora AI {0}, 1 month', '{0} AI credits', '{0} SMS codes',
  // "This order is shipped, so it can't be marked confirmed."
  'new', 'confirmed', 'packed', 'shipped', 'delivered', 'returned', 'cancelled',
];

const needed = new Map(EXTRA.map((s) => [s, 'EXTRA']));
const loose = [];
const outside = (s, where) => SAME.test(s.replace(/^'|'$/g, '')) || loose.push(`${where}  ${s}`);
/** Longer texts are instructions for the AI. */
const add = (s, where) => s.length > 400 || SAME.test(s) || needed.has(s) || needed.set(s, where);

/** Attributes a person reads or hears. */
const SPOKEN = new Set(['title', 'label', 'hint', 'placeholder', 'aria-label', 'alt', 'text', 'note', 'action', 'empty']);
/** Our components that translate these attributes themselves. */
const TRANSLATES = new Set(['AiBox', 'ErrorNote']);

for (const dir of ['app', 'components', 'lib']) {
  for (const file of files(join(root, dir))) {
    if (/lib\/bn\.ts$|data-deletion/.test(file)) continue;
    const source = parse(file);
    const at = (n) => `${relative(repo, file)}:${source.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
    const literals = (n) => {
      const s = text(n);
      if (s) add(s, at(n));
      else if (ts.isConditionalExpression(n)) [n.whenTrue, n.whenFalse].forEach(literals);
      else if (ts.isBinaryExpression(n)) [n.left, n.right].forEach(literals);
      else if (ts.isParenthesizedExpression(n)) literals(n.expression);
      // t({ trial: 'Free trial', active: 'Active' }[status])
      else if (ts.isElementAccessExpression(n) && ts.isObjectLiteralExpression(n.expression)) n.expression.properties.forEach((p) => p.initializer && literals(p.initializer));
    };
    const walk = (n, table) => {
      if (ts.isCallExpression(n) && n.expression.getText() === 't' && n.arguments[0]) {
        literals(n.arguments[0]);
        n.arguments.slice(1).forEach((a) => walk(a, table));
        return;
      }
      if (ts.isImportDeclaration(n) || ts.isTypeNode(n)) return;
      if (ts.isJsxExpression(n) && n.expression) {
        const attribute = ts.isJsxAttribute(n.parent) ? n.parent.name.getText() : null;
        const tag = attribute && n.parent.parent.parent.tagName.getText();
        if ((!attribute || SPOKEN.has(attribute)) && !TRANSLATES.has(tag)) {
          const shown = (x) => {
            if (ts.isConditionalExpression(x)) [x.whenTrue, x.whenFalse].forEach(shown);
            else if (ts.isBinaryExpression(x)) [x.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ? x.right : x.left, x.right].forEach(shown);
            else if (ts.isParenthesizedExpression(x)) shown(x.expression);
            else if ((text(x) && readable(text(x))) || (ts.isTemplateExpression(x) && /[A-Za-z]{3}/.test([x.head, ...x.templateSpans.map((y) => y.literal)].map((y) => y.text).join(' ')))) outside(x.getText(), at(x));
          };
          shown(n.expression);
        }
      }
      if (ts.isJsxText(n) && /[A-Za-z]{2}/.test(n.text)) outside(n.text.trim(), at(n));
      if (ts.isJsxAttribute(n)) {
        const tag = n.parent.parent.tagName.getText();
        const name = n.name.getText();
        const s = n.initializer && ts.isStringLiteral(n.initializer) ? n.initializer.text : null;
        if (s) {
          if (SPOKEN.has(name) && /[A-Za-z]{2}/.test(s)) {
            if (TRANSLATES.has(tag)) add(s, at(n));
            else outside(s, at(n));
          }
          return;
        }
      }
      // Tables such as { label: 'New' } outside components are translated where they are used.
      const s = text(n);
      if (s && readable(s)) add(s, at(n));
      ts.forEachChild(n, (c) => walk(c, table));
    };
    walk(source);
  }
}

/** Messages the API and the shared checks send to a seller. */
const MESSAGES = new Set(['message', 'why', 'problem', 'error']);
/** Word lists in the shared package that the console shows through t(). */
const LISTS = new Set(['PALETTES', 'FONTS', 'CORNERS', 'COURIER_NAMES', 'COURIER_FIELDS', 'SHIPMENT_LABELS', 'CAMPAIGN_NAMES', 'SCENES', 'TONES', 'POST_DESIGNS', 'RISK_REASONS', 'SOURCE_NAMES', 'TEMPLATES']);
for (const dir of ['apps/api/src', 'packages/shared/src']) {
  for (const file of files(join(repo, dir))) {
    if (/\/(admin|eval|legal|site)\b|copy\.ts$|admin\.ts$|config\.ts$/.test(file)) continue;
    const source = parse(file);
    const where = relative(repo, file);
    const walk = (n) => {
      const take = (x) => {
        // `Up to ${n} products` arrives filled in, so its key is "Up to {0} products".
        const s = ts.isTemplateExpression(x) ? x.head.text + x.templateSpans.map((y, i) => `{${i}}${y.literal.text}`).join('') : text(x);
        if (s && (readable(s) || /^\{0\}.*[a-z]{3}/.test(s)) && /\s/.test(s)) add(s, where);
        else if (ts.isConditionalExpression(x)) [x.whenTrue, x.whenFalse].forEach(take);
        else if (ts.isBinaryExpression(x)) [x.left, x.right].forEach(take);
        else if (ts.isParenthesizedExpression(x)) take(x.expression);
      };
      if (ts.isVariableDeclaration(n) && LISTS.has(n.name.getText())) {
        const list = (x) => {
          // A template also holds the words of the page itself, which have their own Bangla.
          if (n.name.getText() === 'TEMPLATES' && ts.isPropertyAssignment(x) && x.name.getText() === 'sections') return;
          const s = text(x);
          if (s && readable(s)) add(s, where);
          ts.forEachChild(x, list);
        };
        list(n.initializer);
        return;
      }
      if (ts.isPropertyAssignment(n) && MESSAGES.has(n.name.getText())) take(n.initializer);
      if (ts.isVariableDeclaration(n) && /^(problem|why|UNAVAILABLE|[A-Z_]+)$/.test(n.name.getText()) && n.initializer) take(n.initializer);
      if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
        const name = n.expression.getText();
        // Zod checks, and our own ways to say no.
        if (name === 'this.step' && where.includes('orders/')) n.arguments.forEach(take);
        if (/\.(min|max|regex|refine|length|email|int|positive|nonnegative|uuid|url|superRefine)$/.test(name) || /^problem$|(planError|AiError|OutsideError|requireOn|\.fail|\.failed|\.settle|enabled)$/.test(name)) n.arguments?.forEach(take);
      }
      ts.forEachChild(n, walk);
    };
    walk(source);
  }
}

const { bn } = await import(join(root, 'lib', 'bn.ts'));
const missing = [...needed].filter(([s]) => !(s in bn));
const unused = Object.keys(bn).filter((s) => !needed.has(s));
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(Object.fromEntries(missing), null, 1));
} else {
  // The list may be cut by a reader, so what matters most comes last.
  for (const [s, where] of missing) console.log(`missing  ${where}  ${s}`);
  for (const l of loose) console.log(`not in t()  ${l}`);
  if (process.argv.includes('--unused')) for (const s of unused) console.log(`unused  ${s}`);
  console.log(`${needed.size} texts, ${missing.length} without Bangla, ${loose.length} outside t(), ${unused.length} unused.`);
}
if (missing.length || loose.length) process.exitCode = 1;
