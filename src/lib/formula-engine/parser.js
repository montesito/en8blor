/**
 * This is the parser written to organize our tokens into a logical tree (AST).
 * It understands mathematical operator precedence, so it knows to multiply before adding!
 */

// import { FormulaToken, FormulaAst } from "./types";

/**
 * @typedef {Object} OperatorPower
 * @property {number} leftPower
 * @property {number} rightPower
 * @property {boolean} isCmp
 */

/**
 * @param {import("./types").FormulaToken} token 
 * @returns {OperatorPower | null}
 */
function getOperatorPower(token) {
    if (token.kind === "OP") {
        const op = token.text;
        if (op === "^") return { leftPower: 70, rightPower: 69, isCmp: false }; // Right associative
        if (op === "*" || op === "/") return { leftPower: 60, rightPower: 60, isCmp: false };
        if (op === "+" || op === "-") return { leftPower: 50, rightPower: 50, isCmp: false };
        if (op === "&") return { leftPower: 40, rightPower: 40, isCmp: false };
    }
    if (token.kind === "CMP") {
        return { leftPower: 30, rightPower: 30, isCmp: true };
    }
    return null;
}

/**
 * @param {import("./types").FormulaToken[]} tokens 
 * @returns {import("./types").FormulaAst}
 */
export function parse(tokens) {
    let index = 0;

    const peek = () => tokens[index];
    const consume = () => tokens[index++];

    /**
     * @returns {import("./types").FormulaAst}
     */
    function parsePrimary() {
        const token = peek();
        let node;

        // 1. Handle unary minus
        if (token.kind === "OP" && token.text === "-") {
            consume();
            node = { kind: "Unary", op: "-", expr: parseExpression(65) };
        }

        // 2. Handle numbers
        else if (token.kind === "NUMBER") {
            consume();
            node = { kind: "Num", value: Number(token.text) };
        }

        // 3. Handle strings
        else if (token.kind === "STRING") {
            consume();
            const val = token.text.slice(1, -1).replace(/""/g, '"');
            node = { kind: "Str", value: val };
        }

        // 4. Handle references
        else if (token.kind === "REF") {
            consume();
            node = { kind: "Ref", value: token.text };
        }

        // 5. Handle Parentheses
        else if (token.kind === "LPAREN") {
            consume();
            const inner = parseExpression(0);
            if (peek().kind === "RPAREN") consume();
            node = { kind: "Paren", inner };
        }

        // 6. Handle Names / Calls
        else if (token.kind === "NAME") {
            const name = token.text;
            consume();

            // If followed by (, it's a function call
            if (peek().kind === "LPAREN") {
                consume();
                const args = parseArguments();
                node = { kind: "Call", name, args };
            } else {
                node = { kind: "Name", value: name };
            }
        }
        else {
            return { kind: "Error", message: `I wasn't expecting this: ${token.text}` };
        }

        // 7. Handle Trailing Invocations (Currying / IIFE)
        // e.g. =LAMBDA(...)(...)
        while (peek().kind === "LPAREN") {
            consume(); // (
            const args = parseArguments();
            node = { kind: "Invoke", callee: node, args };
        }

        return node;
    }

    /** 
     * Helper to parse arguments list (arg1, arg2, ...) 
     * Assumes leading LPAREN is already consumed 
     */
    function parseArguments() {
        /** @type {import("./types").FormulaAst[]} */
        const args = [];

        while (peek().kind !== "RPAREN" && peek().kind !== "EOF") {
            if (peek().kind === "COMMA") {
                args.push({ kind: "Num", value: 0 });
                consume();
                continue;
            }

            args.push(parseExpression(0));

            if (peek().kind === "COMMA") {
                consume();
                if (peek().kind === "RPAREN") {
                    args.push({ kind: "Num", value: 0 });
                }
            } else {
                break;
            }
        }

        if (peek().kind === "RPAREN") consume();
        return args;
    }

    /**
     * @param {number} minPower 
     * @returns {import("./types").FormulaAst}
     */
    function parseExpression(minPower) {
        let left = parsePrimary();

        while (true) {
            const token = peek();
            const power = getOperatorPower(token);

            if (!power || power.leftPower < minPower) break;

            consume();
            const right = parseExpression(power.rightPower);
            left = { kind: "Binary", op: token.text, left, right };
        }

        return left;
    }

    return parseExpression(0);
}
