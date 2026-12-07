// Scope analysis of one classic script (ESTree from rolldown's oxc parser): its top-level declarations, and every
// reference to a name no enclosing scope declares (a "free" name: another file's top level, or a host global), with
// whether it is written, read under `typeof`, and where (character offsets, for the codemod).
import { parseAst } from 'rolldown/parseAst';

const FN = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);

export function analyze(src, filename = 'x.js') {
  const ast = parseAst(src, { sourceType: 'script', lang: 'js' }, filename);
  const top = new Map();          // name -> { kind, node }
  const free = [];                // { name, start, end, write, typeof, topLevelEval }
  const scopes = [];              // stack of Set<string>

  const declarePattern = (p, set) => {
    if (!p) return;
    switch (p.type) {
      case 'Identifier': set.add(p.name); break;
      case 'ObjectPattern': for (const q of p.properties) declarePattern(q.type === 'RestElement' ? q.argument : q.value, set); break;
      case 'ArrayPattern': for (const q of p.elements) declarePattern(q && (q.type === 'RestElement' ? q.argument : q), set); break;
      case 'AssignmentPattern': declarePattern(p.left, set); break;
      case 'RestElement': declarePattern(p.argument, set); break;
    }
  };
  // hoisting: `var` anywhere in a function body belongs to the function scope
  const hoist = (body, set) => {
    const walk = n => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) { n.forEach(walk); return; }
      if (n.type === 'VariableDeclaration' && n.kind === 'var') n.declarations.forEach(d => declarePattern(d.id, set));
      if (n.type === 'FunctionDeclaration') return;   // strict code: a function declaration belongs to its block (blockDecls)
      if (FN.has(n.type) || n.type === 'ClassExpression' || n.type === 'ClassDeclaration') { if (n.type === 'ClassDeclaration' && n.id) {/* block-scoped */} return; }
      for (const k in n) if (k !== 'type' && k !== 'start' && k !== 'end') walk(n[k]);
    };
    walk(body);
  };
  const blockDecls = (stmts, set) => {
    for (const s of stmts) {
      if (s.type === 'VariableDeclaration' && s.kind !== 'var') s.declarations.forEach(d => declarePattern(d.id, set));
      else if (s.type === 'ClassDeclaration' && s.id) set.add(s.id.name);
      else if (s.type === 'FunctionDeclaration' && s.id) set.add(s.id.name);
    }
  };
  const declared = name => { for (let i = scopes.length - 1; i >= 0; i--) if (scopes[i].has(name)) return true; return false; };
  let depth = 0;   // function nesting depth: 0 = evaluated when the file loads

  const ref = (id, write, isTypeof) => {
    if (!declared(id.name)) free.push({ name: id.name, start: id.start, end: id.end, write, typeof: isTypeof, topLevelEval: depth === 0 });
  };

  const visit = (n, parent, key) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { for (const c of n) visit(c, parent, key); return; }
    switch (n.type) {
      case 'Program': {
        const s = new Set(); hoist(n.body, s); blockDecls(n.body, s);
        for (const st of n.body) {
          if (st.type === 'VariableDeclaration') st.declarations.forEach(d => { const t = new Set(); declarePattern(d.id, t); for (const nm of t) if (!top.has(nm)) top.set(nm, { kind: st.kind, node: st }); });
          else if ((st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') && st.id) top.set(st.id.name, { kind: st.type === 'ClassDeclaration' ? 'class' : 'function', node: st });
        }
        for (const nm of s) if (!top.has(nm)) top.set(nm, { kind: 'var', node: null });   // nested `var` hoisted to the top
        scopes.push(s); visit(n.body, n, 'body'); scopes.pop(); return;
      }
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': {
        const s = new Set();
        if (n.type === 'FunctionExpression' && n.id) s.add(n.id.name);
        n.params.forEach(p => declarePattern(p, s));
        if (n.type !== 'ArrowFunctionExpression') s.add('arguments');
        if (n.body.type === 'BlockStatement') { hoist(n.body.body, s); blockDecls(n.body.body, s); }
        scopes.push(s); depth++;
        visitPatternDefaults(n.params);
        if (n.body.type === 'BlockStatement') visit(n.body.body, n.body, 'body'); else visit(n.body, n, 'body');
        depth--; scopes.pop(); return;
      }
      case 'ClassDeclaration': case 'ClassExpression': {
        const s = new Set(); if (n.id) s.add(n.id.name);
        scopes.push(s); visit(n.superClass, n, 'superClass');
        depth++; visit(n.body, n, 'body'); depth--; scopes.pop(); return;
      }
      case 'BlockStatement': case 'StaticBlock': { const s = new Set(); blockDecls(n.body, s); scopes.push(s); visit(n.body, n, 'body'); scopes.pop(); return; }
      case 'SwitchStatement': { visit(n.discriminant, n); const s = new Set(); for (const c of n.cases) blockDecls(c.consequent, s); scopes.push(s); visit(n.cases, n, 'cases'); scopes.pop(); return; }
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': {
        const s = new Set(); const init = n.init || n.left;
        if (init && init.type === 'VariableDeclaration' && init.kind !== 'var') init.declarations.forEach(d => declarePattern(d.id, s));
        scopes.push(s);
        for (const k of ['init', 'left', 'test', 'update', 'right', 'body']) if (n[k]) visit(n[k], n, k);
        scopes.pop(); return;
      }
      case 'CatchClause': { const s = new Set(); declarePattern(n.param, s); scopes.push(s); visit(n.body, n, 'body'); scopes.pop(); return; }
      case 'VariableDeclarator': visitPattern(n.id); visit(n.init, n, 'init'); return;
      case 'MemberExpression': visit(n.object, n, 'object'); if (n.computed) visit(n.property, n, 'property'); return;
      case 'Property': if (n.computed) visit(n.key, n, 'key'); visit(n.value, n, 'value'); return;   // shorthand: value is the Identifier
      case 'PropertyDefinition': case 'MethodDefinition': case 'AccessorProperty': if (n.computed) visit(n.key, n, 'key'); visit(n.value, n, 'value'); return;
      case 'LabeledStatement': visit(n.body, n, 'body'); return;
      case 'BreakStatement': case 'ContinueStatement': return;
      case 'MetaProperty': return;
      case 'UnaryExpression': if (n.operator === 'typeof' && n.argument.type === 'Identifier') { ref(n.argument, false, true); return; } visit(n.argument, n); return;
      case 'AssignmentExpression': assignTarget(n.left); visit(n.right, n, 'right'); return;
      case 'UpdateExpression': assignTarget(n.argument); return;
      case 'Identifier': ref(n, false, false); return;
      case 'ExportNamedDeclaration': case 'ImportDeclaration': throw new Error('not a classic script');
    }
    for (const k in n) if (k !== 'type' && k !== 'start' && k !== 'end' && n[k] && typeof n[k] === 'object') visit(n[k], n, k);
  };
  // patterns in declarations: only defaults and computed keys hold references
  const visitPattern = p => {
    if (!p) return;
    switch (p.type) {
      case 'ObjectPattern': for (const q of p.properties) { if (q.type === 'RestElement') visitPattern(q.argument); else { if (q.computed) visit(q.key); visitPattern(q.value); } } return;
      case 'ArrayPattern': for (const q of p.elements) visitPattern(q); return;
      case 'AssignmentPattern': visitPattern(p.left); visit(p.right); return;
      case 'RestElement': visitPattern(p.argument); return;
    }
  };
  const visitPatternDefaults = ps => ps.forEach(visitPattern);
  const assignTarget = t => {
    switch (t.type) {
      case 'Identifier': ref(t, true, false); return;
      case 'ObjectPattern': for (const q of t.properties) { if (q.type === 'RestElement') assignTarget(q.argument); else { if (q.computed) visit(q.key); assignTarget(q.value); } } return;
      case 'ArrayPattern': for (const q of t.elements) if (q) assignTarget(q); return;
      case 'AssignmentPattern': assignTarget(t.left); visit(t.right); return;
      case 'RestElement': assignTarget(t.argument); return;
      default: visit(t);
    }
  };
  visit(ast);
  return { ast, top, free };
}
