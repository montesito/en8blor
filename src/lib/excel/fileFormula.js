/**
 * Conversion between the formulas shown in the app and the way Excel stores them
 * inside an .xlsx file.
 *
 * In the file format:
 *  - functions newer than Excel 2007 carry a prefix: _xlfn.XLOOKUP, _xlfn._xlws.FILTER
 *  - LET / LAMBDA variable names carry _xlpm.: _xlfn.LET(_xlpm.x, 1, _xlpm.x + 1)
 *  - the argument separator is always "," and function names are always English
 *
 * The conversion works on tokens, so text inside strings is never modified.
 */
import { tokenize } from '@/lib/formula-engine/lexer'
import { parse } from '@/lib/formula-engine/parser'
import { EXCEL_FORMULAS, EXCEL_MODERN_FUNCTIONS, EXCEL_XLWS_FUNCTIONS } from './formulas'

const MODERN = new Set(EXCEL_MODERN_FUNCTIONS)
const XLWS = new Set(EXCEL_XLWS_FUNCTIONS)
const ENGLISH = new Set(EXCEL_FORMULAS.map(f => f.name))
const SPANISH_BOOLEANS = { VERDADERO: 'TRUE', FALSO: 'FALSE' }
const SPANISH_TO_ENGLISH = new Map(EXCEL_FORMULAS.filter(f => f.name_es).map(f => [f.name_es.toUpperCase(), f.name]))

/** Collects variable names declared by LET and LAMBDA anywhere in the AST (upper-cased). */
function collectParamNames(ast, out = new Set()) {
    if (!ast || typeof ast !== 'object') return out
    if (ast.kind === 'Call') {
        const name = ast.name.toUpperCase()
        if (name === 'LAMBDA') {
            ast.args.slice(0, -1).forEach(a => a.kind === 'Name' && out.add(a.value.toUpperCase()))
        } else if (name === 'LET') {
            ast.args.forEach((a, i) => {
                if (i % 2 === 0 && i < ast.args.length - 1 && a.kind === 'Name') out.add(a.value.toUpperCase())
            })
        }
        ast.args.forEach(a => collectParamNames(a, out))
    } else if (ast.kind === 'Invoke') {
        collectParamNames(ast.callee, out)
        ast.args.forEach(a => collectParamNames(a, out))
    } else {
        ['left', 'right', 'expr', 'inner'].forEach(k => ast[k] && collectParamNames(ast[k], out))
    }
    return out
}

/**
 * App formula (with or without "=") -> formula text for the .xlsx file (without "=").
 */
export function toFileFormula(formula) {
    const body = formula.startsWith('=') ? formula.slice(1) : formula
    const tokens = tokenize(body)

    let params = new Set()
    try {
        params = collectParamNames(parse(tokens))
    } catch {
        // Malformed formula: still convert names/separators token by token
    }

    let out = ''
    let cursor = 0
    tokens.forEach((tok, i) => {
        if (tok.kind === 'EOF') return
        out += body.slice(cursor, tok.start) // keep whitespace / line breaks as typed
        cursor = tok.end
        const next = tokens[i + 1]

        if (tok.kind === 'COMMA') {
            out += ','
        } else if (tok.kind === 'NAME' && next?.kind === 'LPAREN') {
            let name = tok.text.toUpperCase().replace(/^_XLFN\./, '').replace(/^_XLWS\./, '')
            if (!ENGLISH.has(name) && SPANISH_TO_ENGLISH.has(name)) name = SPANISH_TO_ENGLISH.get(name)
            if (XLWS.has(name)) out += '_xlfn._xlws.' + name
            else if (MODERN.has(name)) out += '_xlfn.' + name
            else out += name
        } else if (tok.kind === 'NAME' && params.has(tok.text.toUpperCase())) {
            out += '_xlpm.' + tok.text
        } else if (tok.kind === 'NAME' && SPANISH_BOOLEANS[tok.text.toUpperCase()]) {
            out += SPANISH_BOOLEANS[tok.text.toUpperCase()]
        } else {
            out += body.slice(tok.start, tok.end)
        }
    })
    out += body.slice(cursor)
    return out
}

/**
 * Formula text from an .xlsx file -> app formula (with "=").
 * Removes the storage prefixes; never touches text inside strings.
 */
export function fromFileFormula(fileFormula) {
    const parts = String(fileFormula).split('"')
    const cleaned = parts.map((p, i) => (i % 2 === 0
        ? p.replace(/_xlfn\._xlws\./gi, '').replace(/_xlfn\./gi, '').replace(/_xlws\./gi, '').replace(/_xlpm\./gi, '')
        : p))
    return '=' + cleaned.join('"')
}
