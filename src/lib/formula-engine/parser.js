/**
 * Pratt parser that turns tokens into an AST, following Excel's operator precedence:
 *
 *   (highest)  unary -/+   →   %   →   ^   →   * /   →   + -   →   &   →   = < > <= >= <>  (lowest)
 *
 * Notes on Excel semantics:
 *  - Negation binds tighter than ^, so -2^2 = 4.
 *  - ^ is left-associative in Excel, so 2^3^2 = 64.
 *  - Omitted arguments (SUM(A1,,B1)) are kept as "Empty" nodes so round-tripping preserves them.
 *
 * Malformed input throws a FormulaParseError instead of silently dropping the rest of the formula.
 */

export class FormulaParseError extends Error {
    constructor(message, position) {
        super(message)
        this.name = 'FormulaParseError'
        this.position = position
    }
}

/**
 * @param {import("./types").FormulaToken} token
 */
function getOperatorPower(token) {
    if (token.kind === 'OP') {
        switch (token.text) {
            case '^': return { left: 70, right: 71 } // left-associative like Excel
            case '*': case '/': return { left: 60, right: 61 }
            case '+': case '-': return { left: 50, right: 51 }
            case '&': return { left: 40, right: 41 }
        }
    }
    if (token.kind === 'CMP') return { left: 30, right: 31 }
    return null
}

/**
 * @param {import("./types").FormulaToken[]} tokens
 * @returns {import("./types").FormulaAst}
 */
export function parse(tokens) {
    let index = 0
    const peek = () => tokens[index]
    const consume = () => tokens[index++]

    const fail = (message, token = peek()) => {
        throw new FormulaParseError(message, token?.start ?? 0)
    }

    function parsePrefix() {
        const token = peek()

        // Unary minus / plus (binds tighter than ^ in Excel)
        if (token.kind === 'OP' && (token.text === '-' || token.text === '+')) {
            consume()
            return { kind: 'Unary', op: token.text, expr: parsePrefix() }
        }

        let node = parsePrimary()

        // Postfix percent: 50% -> 0.5
        while (peek().kind === 'OP' && peek().text === '%') {
            consume()
            node = { kind: 'Percent', expr: node }
        }
        return node
    }

    function parsePrimary() {
        const token = peek()
        let node

        switch (token.kind) {
            case 'NUMBER':
                consume()
                node = { kind: 'Num', value: Number(token.text), raw: token.text }
                break
            case 'STRING':
                consume()
                node = { kind: 'Str', value: token.text.slice(1, -1).replace(/""/g, '"') }
                break
            case 'BAD_STRING':
                fail('Unterminated text string (missing closing ")', token)
                break
            case 'BOOL':
                consume()
                node = { kind: 'Bool', value: token.text === 'TRUE' }
                break
            case 'ERROR':
                consume()
                node = { kind: 'Err', value: token.text }
                break
            case 'ARRAY':
                consume()
                node = { kind: 'Array', raw: token.text }
                break
            case 'REF':
                consume()
                node = { kind: 'Ref', value: token.text }
                break
            case 'LPAREN': {
                consume()
                const inner = parseExpression(0)
                if (peek().kind !== 'RPAREN') fail('Missing closing parenthesis ")"')
                consume()
                node = { kind: 'Paren', inner }
                break
            }
            case 'NAME': {
                consume()
                if (peek().kind === 'LPAREN') {
                    consume()
                    node = { kind: 'Call', name: token.text.toUpperCase(), args: parseArguments() }
                } else {
                    node = { kind: 'Name', value: token.text }
                }
                break
            }
            case 'EOF':
                fail('Formula ends unexpectedly')
                break
            default:
                fail(`Unexpected "${token.text}"`)
        }

        // Trailing invocations (currying / IIFE): LAMBDA(x, x+1)(5)
        while (peek().kind === 'LPAREN') {
            consume()
            node = { kind: 'Invoke', callee: node, args: parseArguments() }
        }

        return node
    }

    /** Parses "arg1, arg2, ...)" — the opening "(" is already consumed. */
    function parseArguments() {
        const args = []
        if (peek().kind === 'RPAREN') { consume(); return args }

        while (true) {
            if (peek().kind === 'COMMA' || peek().kind === 'RPAREN') {
                args.push({ kind: 'Empty' })
            } else {
                args.push(parseExpression(0))
            }

            const t = peek()
            if (t.kind === 'COMMA') { consume(); continue }
            if (t.kind === 'RPAREN') { consume(); return args }
            if (t.kind === 'EOF') fail('Missing closing parenthesis ")"')
            fail(`Unexpected "${t.text}" in argument list`)
        }
    }

    function parseExpression(minPower) {
        let left = parsePrefix()

        while (true) {
            const token = peek()
            const power = getOperatorPower(token)
            if (!power || power.left < minPower) break
            consume()
            const right = parseExpression(power.right)
            left = { kind: 'Binary', op: token.text, left, right }
        }

        return left
    }

    if (peek().kind === 'EOF') return { kind: 'Empty' }

    const ast = parseExpression(0)
    if (peek().kind !== 'EOF') {
        const t = peek()
        fail(t.kind === 'RPAREN' ? 'Unexpected ")" (too many closing parentheses)' : `Unexpected "${t.text}"`)
    }
    return ast
}
