/**
 * Breaks down a raw formula string into meaningful chunks called tokens.
 *
 * Handles:
 *  - strings with escaped quotes ("He said ""hi""")
 *  - cell refs, ranges, whole-column (A:C) and whole-row (1:3) refs, with optional $
 *  - sheet-qualified refs (Sheet2!A1, 'My Sheet'!A1:B2)
 *  - structured table refs (Sales[Amount], Sales[[#All],[Amount]], [@Col])
 *  - spill refs (A1#)
 *  - array constants ({1,2;3,4}) as a single raw token
 *  - booleans (TRUE/FALSE) and error literals (#N/A, #DIV/0!, ...)
 *  - numbers with decimals and exponents (1.5E-3)
 *  - function / variable names, including accented ones (Spanish: AÑO, DÍAS)
 *
 * A token that *looks* like a cell (LOG10, ATAN2, BIN2DEC) but is immediately
 * followed by "(" is a function name, never a reference.
 */

const MAX_COL = 16384 // XFD
const MAX_ROW = 1048576

const CELL_RE = /^\$?([A-Z]{1,3})\$?(\d{1,7})$/
const COL_RE = /^\$?([A-Z]{1,3})$/
const ROW_RE = /^\$?(\d{1,7})$/

const ERROR_LITERALS = ['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A', '#GETTING_DATA', '#SPILL!', '#CALC!', '#FIELD!', '#BLOCKED!', '#CONNECT!', '#BUSY!', '#UNKNOWN!']

const NAME_START = /[\p{L}_\\]/u
const NAME_CHAR = /[\p{L}\p{N}_.]/u

function colToNumber(letters) {
    let n = 0
    for (let i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64)
    return n
}

function isValidCell(text) {
    const m = text.toUpperCase().match(CELL_RE)
    if (!m) return false
    const row = Number(m[2])
    return colToNumber(m[1]) <= MAX_COL && row >= 1 && row <= MAX_ROW
}

function isValidCol(text) {
    const m = text.toUpperCase().match(COL_RE)
    return !!m && colToNumber(m[1]) <= MAX_COL
}

function isValidRow(text) {
    const m = text.match(ROW_RE)
    return !!m && Number(m[1]) >= 1 && Number(m[1]) <= MAX_ROW
}

/** Reads a run of "word" characters ($, letters, digits, _, .) */
function readWord(source, pos) {
    let end = pos
    while (end < source.length && (source[end] === '$' || NAME_CHAR.test(source[end]))) end++
    return source.slice(pos, end)
}

/** Reads balanced [...] starting at pos (source[pos] === '['). Returns end index (exclusive). */
function readBrackets(source, pos) {
    let depth = 0
    let i = pos
    while (i < source.length) {
        const ch = source[i]
        if (ch === "'" && source[i + 1]) { i += 2; continue } // escape char inside table refs
        if (ch === '[') depth++
        else if (ch === ']') {
            depth--
            if (depth === 0) return i + 1
        }
        i++
    }
    return source.length
}

/**
 * Tries to read a reference (optionally sheet-qualified) at pos.
 * Returns { text, end } or null.
 */
function tryReadReference(source, pos) {
    let cursor = pos
    let prefix = ''

    // 1. Optional sheet prefix: 'Quoted Sheet'! or Sheet1! (also Sheet1:Sheet3! 3D refs)
    if (source[cursor] === "'") {
        let i = cursor + 1
        while (i < source.length) {
            if (source[i] === "'") {
                if (source[i + 1] === "'") { i += 2; continue }
                break
            }
            i++
        }
        if (source[i] === "'" && source[i + 1] === '!') {
            prefix = source.slice(cursor, i + 2)
            cursor = i + 2
        } else {
            return null
        }
    } else {
        const m = source.slice(cursor).match(/^[\p{L}\p{N}_.]+(?::[\p{L}\p{N}_.]+)?!/u)
        if (m) {
            prefix = m[0]
            cursor += m[0].length
        }
    }

    // 2. The reference body
    const first = readWord(source, cursor)
    if (!first) return prefix ? { text: prefix, end: cursor, nameAfterSheet: true } : null
    let end = cursor + first.length

    // A word directly followed by "(" is a function call, not a reference
    if (source[end] === '(' && !prefix) return null

    // Range forms: A1:B2, A:C, 1:3
    if (source[end] === ':') {
        const second = readWord(source, end + 1)
        const afterSecond = end + 1 + second.length
        if (second && source[afterSecond] !== '(') {
            if ((isValidCell(first) && isValidCell(second)) ||
                (isValidCol(first) && isValidCol(second)) ||
                (isValidRow(first) && isValidRow(second))) {
                let text = prefix + first.toUpperCase() + ':' + second.toUpperCase()
                if (source[afterSecond] === '#') return { text: text + '#', end: afterSecond + 1 }
                return { text, end: afterSecond }
            }
        }
    }

    if (isValidCell(first)) {
        let text = prefix + first.toUpperCase()
        if (source[end] === '#') return { text: text + '#', end: end + 1 }
        return { text, end }
    }

    // Sheet prefix followed by a defined name (Sheet1!MyRange)
    if (prefix && /^[\p{L}_\\]/u.test(first)) {
        return { text: prefix + first, end }
    }

    return null
}

/**
 * @param {string} input
 * @returns {import('./types').FormulaToken[]}
 */
export function tokenize(input) {
    // Strip the leading '=' if present, as parsing logic applies to the expression body.
    const source = input.startsWith('=') ? input.slice(1) : input
    const tokens = []
    let pos = 0

    const push = (kind, text, start, end) => tokens.push({ kind, text, start, end })

    while (pos < source.length) {
        const char = source[pos]

        // Skip whitespace (including the newlines added by the pretty-printer)
        if (/\s/.test(char)) { pos++; continue }

        // String literals: "Hello" or "Hello ""World"""
        if (char === '"') {
            let end = pos + 1
            let closed = false
            while (end < source.length) {
                if (source[end] === '"') {
                    if (source[end + 1] === '"') { end += 2; continue }
                    end++
                    closed = true
                    break
                }
                end++
            }
            push(closed ? 'STRING' : 'BAD_STRING', source.slice(pos, end), pos, end)
            pos = end
            continue
        }

        // Array constants: {1,2;3,4} -> one raw token
        if (char === '{') {
            let end = pos + 1
            let inStr = false
            while (end < source.length) {
                if (source[end] === '"') inStr = !inStr
                else if (!inStr && source[end] === '}') { end++; break }
                end++
            }
            push('ARRAY', source.slice(pos, end), pos, end)
            pos = end
            continue
        }

        // Error literals: #N/A, #DIV/0! ...
        if (char === '#') {
            const rest = source.slice(pos).toUpperCase()
            const err = ERROR_LITERALS.find(e => rest.startsWith(e))
            if (err) {
                push('ERROR', err, pos, pos + err.length)
                pos += err.length
                continue
            }
        }

        // Brackets and separators
        if (char === '(') { push('LPAREN', char, pos, ++pos); continue }
        if (char === ')') { push('RPAREN', char, pos, ++pos); continue }
        if (char === ',' || char === ';') { push('COMMA', char, pos, ++pos); continue }

        // Comparison operators (two chars first)
        const nextTwo = source.slice(pos, pos + 2)
        if (nextTwo === '<=' || nextTwo === '>=' || nextTwo === '<>') {
            push('CMP', nextTwo, pos, pos + 2)
            pos += 2
            continue
        }
        if (char === '<' || char === '>' || char === '=') { push('CMP', char, pos, ++pos); continue }

        // Arithmetic / text operators. "%" is postfix percent.
        if ('+-*/^&%'.includes(char)) { push('OP', char, pos, ++pos); continue }

        // Structured reference without table name: [@Col] / [Col]
        if (char === '[') {
            const end = readBrackets(source, pos)
            push('REF', source.slice(pos, end), pos, end)
            pos = end
            continue
        }

        // References (A1, A1:B2, A:C, 1:3, Sheet2!A1, 'My Sheet'!A1)
        // Checked before numbers so that row ranges like 1:3 are recognised.
        const ref = tryReadReference(source, pos)
        if (ref && !ref.nameAfterSheet) {
            push('REF', ref.text, pos, ref.end)
            pos = ref.end
            continue
        }

        // Numbers: 12, 1.5, .5, 1E5, 2.5e-3
        const num = source.slice(pos).match(/^(\d+\.?\d*|\.\d+)(E[+-]?\d+)?/i)
        if (num) {
            push('NUMBER', num[0], pos, pos + num[0].length)
            pos += num[0].length
            continue
        }

        // Names (functions, variables, named ranges, TRUE/FALSE, tables)
        if (NAME_START.test(char)) {
            let end = pos + 1
            while (end < source.length && NAME_CHAR.test(source[end])) end++
            const raw = source.slice(pos, end)

            // Structured table reference: Table1[Col] / Table1[[#All],[Col]]
            if (source[end] === '[') {
                const bEnd = readBrackets(source, end)
                push('REF', source.slice(pos, bEnd), pos, bEnd)
                pos = bEnd
                continue
            }

            const upper = raw.toUpperCase()
            if ((upper === 'TRUE' || upper === 'FALSE') && source[end] !== '(') {
                push('BOOL', upper, pos, end)
            } else {
                // Keep the original casing; the parser decides whether to normalise
                push('NAME', raw, pos, end)
            }
            pos = end
            continue
        }

        // Fallback for unexpected characters (e.g. '@'): emit as unknown so the parser can report it
        push('UNKNOWN', char, pos, ++pos)
    }

    tokens.push({ kind: 'EOF', text: '', start: source.length, end: source.length })
    return tokens
}
