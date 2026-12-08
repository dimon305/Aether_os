import { tokenize, AetherSyntaxError } from './lexer.js';

export function parse(source) {
  const tokens = tokenize(source);
  let pos = 0;

  const peek = () => tokens[pos];
  const next = () => tokens[pos++];
  const atOp = (op) => peek().type === 'OP' && peek().value === op;
  const at = (type) => peek().type === type;
  const node = (kind, props) => ({ ...props, kind, line: peek().line });
  const fail = (message) => {
    const token = peek();
    throw new AetherSyntaxError(message, token.line, token.column);
  };
  const eatOp = (op) => { if (!atOp(op)) fail(`Ожидался символ "${op}"`); pos++; };
  const eatIdent = () => {
    if (!at('IDENT')) fail('Ожидался идентификатор');
    return next().value;
  };

  function parseProgram() {
    const body = [];
    while (!at('EOF')) body.push(parseStatement());
    return { kind: 'Program', body, line: 1 };
  }

  function parseBlock() {
    const line = peek().line;
    eatOp('{');
    const body = [];
    while (!atOp('}') && !at('EOF')) body.push(parseStatement());
    if (!atOp('}')) fail('Ожидался символ "}"');
    pos++;
    return { kind: 'Block', body, line };
  }

  function parseStatement() {
    if (at('LET') || at('CONST')) {
      const constant = next().type === 'CONST';
      const name = eatIdent();
      eatOp('=');
      return node('LetDecl', { name, constant, init: parseExpression() });
    }
    if (at('FN')) {
      next();
      const name = eatIdent();
      eatOp('(');
      const params = [];
      if (!atOp(')')) {
        params.push(eatIdent());
        while (atOp(',')) { pos++; params.push(eatIdent()); }
      }
      eatOp(')');
      return node('FnDecl', { name, params, body: parseBlock() });
    }
    if (at('IF')) {
      next();
      let cond;
      if (atOp('(')) {
        pos++;
        cond = parseExpression();
        eatOp(')');
      } else {
        cond = parseExpression();
      }
      const thenBranch = parseBlock();
      let elseBranch = null;
      if (at('ELSE')) {
        next();
        elseBranch = at('IF') ? { kind: 'Block', body: [parseStatement()], line: peek().line } : parseBlock();
      }
      return node('IfStmt', { cond, then: thenBranch, else: elseBranch });
    }
    if (at('WHILE')) {
      next();
      let cond;
      if (atOp('(')) {
        pos++;
        cond = parseExpression();
        eatOp(')');
      } else {
        cond = parseExpression();
      }
      return node('WhileStmt', { cond, body: parseBlock() });
    }
    if (at('REPEAT')) {
      next();
      const count = parseExpression();
      return node('RepeatStmt', { count, body: parseBlock() });
    }
    if (at('FOR')) {
      next();
      const name = eatIdent();
      if (!at('IN')) fail('Ожидалось ключевое слово "in"');
      next();
      return node('ForStmt', { name, iterable: parseExpression(), body: parseBlock() });
    }
    if (at('RETURN')) {
      next();
      return node('ReturnStmt', { value: atOp('}') || at('EOF') ? null : parseExpression() });
    }
    if (at('BREAK')) { next(); return node('BreakStmt', {}); }
    if (at('CONTINUE')) { next(); return node('ContinueStmt', {}); }
    return node('ExprStmt', { expr: parseExpression() });
  }

  function parseExpression() { return parseAssignment(); }

  function parseAssignment() {
    const left = parseOr();
    if (atOp('=')) {
      pos++;
      const value = parseAssignment();
      if (left.kind === 'Ident') return node('Assign', { name: left.name, value });
      if (left.kind === 'Index') return node('IndexAssign', { object: left.object, index: left.index, value });
      fail('Недопустимая цель присваивания');
    }
    return left;
  }

  function parseOr() {
    let left = parseAnd();
    while (atOp('||')) { pos++; left = node('Binary', { op: '||', left, right: parseAnd() }); }
    return left;
  }

  function parseAnd() {
    let left = parseEquality();
    while (atOp('&&')) { pos++; left = node('Binary', { op: '&&', left, right: parseEquality() }); }
    return left;
  }

  function parseEquality() {
    let left = parseComparison();
    while (atOp('==') || atOp('!=')) {
      const op = next().value;
      left = node('Binary', { op, left, right: parseComparison() });
    }
    return left;
  }

  function parseComparison() {
    let left = parseAdditive();
    while (atOp('<') || atOp('>') || atOp('<=') || atOp('>=')) {
      const op = next().value;
      left = node('Binary', { op, left, right: parseAdditive() });
    }
    return left;
  }

  function parseAdditive() {
    let left = parseMultiplicative();
    while (atOp('+') || atOp('-')) {
      const op = next().value;
      left = node('Binary', { op, left, right: parseMultiplicative() });
    }
    return left;
  }

  function parseMultiplicative() {
    let left = parseUnary();
    while (atOp('*') || atOp('/') || atOp('%')) {
      const op = next().value;
      left = node('Binary', { op, left, right: parseUnary() });
    }
    return left;
  }

  function parseUnary() {
    if (atOp('-')) { pos++; return node('Unary', { op: '-', operand: parseUnary() }); }
    if (atOp('!')) { pos++; return node('Unary', { op: '!', operand: parseUnary() }); }
    return parsePostfix();
  }

  function parsePostfix() {
    let item = parsePrimary();
    while (true) {
      if (atOp('.')) {
        pos++;
        item = node('Member', { object: item, property: eatIdent() });
      } else if (atOp('[')) {
        pos++;
        const index = parseExpression();
        eatOp(']');
        item = node('Index', { object: item, index });
      } else if (atOp('(')) {
        pos++;
        const args = [];
        if (!atOp(')')) {
          args.push(parseExpression());
          while (atOp(',')) { pos++; args.push(parseExpression()); }
        }
        eatOp(')');
        item = node('Call', { callee: item, args });
      } else break;
    }
    return item;
  }

  function parsePrimary() {
    const token = peek();
    if (token.type === 'NUMBER') { pos++; return node('Literal', { value: token.value }); }
    if (token.type === 'STRING') { pos++; return node('Literal', { value: token.value }); }
    if (token.type === 'TRUE') { pos++; return node('Literal', { value: true }); }
    if (token.type === 'FALSE') { pos++; return node('Literal', { value: false }); }
    if (token.type === 'NULL') { pos++; return node('Literal', { value: null }); }
    if (token.type === 'IDENT') { pos++; return node('Ident', { name: token.value }); }
    if (token.type === 'FN') {
      next();
      eatOp('(');
      const params = [];
      if (!atOp(')')) {
        params.push(eatIdent());
        while (atOp(',')) { pos++; params.push(eatIdent()); }
      }
      eatOp(')');
      return node('FnExpr', { params, body: parseBlock() });
    }
    if (atOp('(')) {
      pos++;
      const expr = parseExpression();
      eatOp(')');
      return expr;
    }
    if (atOp('[')) {
      pos++;
      const items = [];
      if (!atOp(']')) {
        items.push(parseExpression());
        while (atOp(',')) { pos++; items.push(parseExpression()); }
      }
      eatOp(']');
      return node('ArrayLit', { items });
    }
    if (atOp('{')) {
      pos++;
      const entries = [];
      while (!atOp('}')) {
        const key = eatIdent();
        eatOp(':');
        entries.push({ key, value: parseExpression() });
        if (atOp(',')) pos++;
        else if (!atOp('}')) fail('Ожидался символ "," или "}"');
      }
      pos++;
      return node('MapLit', { entries });
    }
    fail(`Неожиданный элемент "${String(token.value ?? token.type)}"`);
  }

  const program = parseProgram();
  if (!at('EOF')) fail('Лишние символы после конца программы');
  return program;
}
