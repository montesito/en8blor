/**
 * Breaks down a raw formula string into meaningful chunks called tokens.
 * Handles complex scenarios like escaped quotes and cell range references.
 */

const CELL_REF_REGEX = /^\$?[A-Z]{1,3}\$?\d{1,7}$/;
const RANGE_REF_REGEX = /^\$?[A-Z]{1,3}\$?\d{1,7}:\$?[A-Z]{1,3}\$?\d{1,7}$/;
const COLUMN_REF_REGEX = /^\$?[A-Z]{1,3}:\$?[A-Z]{1,3}$/;
const ROW_REF_REGEX = /^\$?\d{1,7}:\$?\d{1,7}$/;

/**
 * @param {string} input 
 * @returns {FormulaToken[]}
 */
export function tokenize(input) {
    // Strip the leading '=' if present, as parsing logic applies to the expression body.
    const source = input.startsWith("=") ? input.slice(1) : input;
    const tokens = [];
    let pos = 0;

    while (pos < source.length) {
        const char = source[pos];

        // Skip whitespace
        if (/\s/.test(char)) {
            pos++;
            continue;
        }

        // String literals: "Hello" or "Hello ""World"""
        if (char === '"') {
            let end = pos + 1;
            while (end < source.length) {
                if (source[end] === '"') {
                    if (source[end + 1] === '"') {
                        end += 2; // Handled escaped double quotes
                        continue;
                    }
                    end++;
                    break;
                }
                end++;
            }
            tokens.push({ kind: "STRING", text: source.slice(pos, end), start: pos, end });
            pos = end;
            continue;
        }

        // Brackets and commas
        if (char === "(") { tokens.push({ kind: "LPAREN", text: char, start: pos, end: ++pos }); continue; }
        if (char === ")") { tokens.push({ kind: "RPAREN", text: char, start: pos, end: ++pos }); continue; }
        if (char === "," || char === ";") { tokens.push({ kind: "COMMA", text: char, start: pos, end: ++pos }); continue; }

        // Comparison operators (two chars first)
        const nextTwo = source.slice(pos, pos + 2);
        if (nextTwo === "<=" || nextTwo === ">=" || nextTwo === "<>") {
            tokens.push({ kind: "CMP", text: nextTwo, start: pos, end: pos + 2 });
            pos += 2;
            continue;
        }
        if (char === "<" || char === ">" || char === "=") {
            tokens.push({ kind: "CMP", text: char, start: pos, end: ++pos });
            continue;
        }

        // Basic operators
        if ("+-*/^&".includes(char)) {
            tokens.push({ kind: "OP", text: char, start: pos, end: ++pos });
            continue;
        }

        // Cell references or Ranges (most specific first)
        const potentialRef = tryReadReference(source, pos);
        if (potentialRef) {
            tokens.push(potentialRef);
            pos = potentialRef.end;
            continue;
        }

        // Numbers
        if (/\d/.test(char) || (char === "." && /\d/.test(source[pos + 1] || ""))) {
            let end = pos;
            while (end < source.length && /[\d.]/.test(source[end])) end++;
            tokens.push({ kind: "NUMBER", text: source.slice(pos, end), start: pos, end });
            pos = end;
            continue;
        }

        // Names (Functions or Variables)
        if (/[A-Za-z_]/.test(char)) {
            let end = pos + 1;
            while (end < source.length && /[A-Za-z0-9_.]/.test(source[end])) end++;
            const name = source.slice(pos, end).toUpperCase();
            tokens.push({ kind: "NAME", text: name, start: pos, end });
            pos = end;
            continue;
        }

        // Fallback for unexpected characters
        tokens.push({ kind: "OP", text: char, start: pos, end: ++pos });
    }

    tokens.push({ kind: "EOF", text: "", start: source.length, end: source.length });
    return tokens;
}

/**
 * @param {string} source 
 * @param {number} start 
 * @returns {import("./types").FormulaToken | null}
 */
function tryReadReference(source, start) {
    // Search for the longest possible chunk that resembles a cell reference
    let end = start;
    while (end < source.length && /[A-Za-z0-9:$]/.test(source[end])) {
        end++;
    }

    const chunk = source.slice(start, end).toUpperCase();

    // Iterate backwards to find the longest valid reference match
    for (let len = chunk.length; len >= 1; len--) {
        const sub = chunk.slice(0, len);
        if (RANGE_REF_REGEX.test(sub) || COLUMN_REF_REGEX.test(sub) || ROW_REF_REGEX.test(sub) || CELL_REF_REGEX.test(sub)) {
            return { kind: "REF", text: sub, start, end: start + len };
        }
    }

    return null;
}
