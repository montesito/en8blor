import { tokenize } from './lexer.js';
import { parse, FormulaParseError } from './parser.js';
import { EXCEL_FORMULAS } from '../excel/formulas.js';

// Spanish function names (Formula Core = ES) evaluate like their English equivalents
const SPANISH_TO_ENGLISH = new Map(
    EXCEL_FORMULAS.filter(f => f.name_es).map(f => [f.name_es.toUpperCase(), f.name])
);
const ENGLISH_NAMES = new Set(EXCEL_FORMULAS.map(f => f.name));

/**
 * Formula Evaluator for Advanced Excel Grid
 */
const MAX_DEPTH = 10;

// Excel Date Constants
const EXCEL_EPOCH_OFFSET = 25569; // Days from Jan 1, 1900 to Jan 1, 1970
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Converts JS Date to Excel Serial Number
 */
function toExcelSerial(date) {
    return (date.getTime() / MS_PER_DAY) + EXCEL_EPOCH_OFFSET;
}

/**
 * Converts Excel Serial Number to JS Date
 */
function fromExcelSerial(serial) {
    return new Date((serial - EXCEL_EPOCH_OFFSET) * MS_PER_DAY);
}

/**
 * Evaluates a formula for display in a cell: arrays show their top-left value,
 * booleans become 'TRUE' / 'FALSE', errors are returned as their text (#DIV/0!, ...).
 */
export function evaluateFormula(formula, context = { rows: [], cols: [] }, depth = 0) {
    if (!formula || !formula.startsWith('=')) return formula;
    if (depth > MAX_DEPTH) return "#CYCLE!";

    try {
        const tokens = tokenize(formula);
        const ast = parse(tokens);
        // Pass depth to evaluateAst so it can propagate to resolveReference -> getCellValue
        const result = evaluateAst(ast, context, {}, depth);

        if (result === undefined || result === null) return 0;
        if (typeof result === 'boolean') return result ? 'TRUE' : 'FALSE';

        // Safely handle object returns (like Lambda closures) to prevent React crashes
        if (result && typeof result === 'object') {
            if (isCallable(result)) return "#CALC!"; // Excel behavior for uninvoked Lambdas
            // Arrays: show the top-left value (no spill support yet)
            if (Array.isArray(result)) {
                const first = Array.isArray(result[0]) ? result[0][0] : result[0];
                if (first === undefined) return "#CALC!";
                if (first === null) return 0;
                if (typeof first === 'boolean') return first ? 'TRUE' : 'FALSE';
                return first;
            }
            return JSON.stringify(result); // Fallback for other objects
        }

        return result;
    } catch (e) {
        // Incomplete / malformed formulas are expected while typing: no console noise for those
        // `console` may not exist in embedded engines such as JavaScriptCore
        if (!(e instanceof FormulaParseError) && typeof console !== 'undefined') console.error("Evaluation Error:", e);
        return "#ERROR!";
    }
}

/**
 * Evaluates a formula and returns the raw result, for other apps and tests:
 * numbers, strings, booleans, error strings ('#N/A', ...) or 2D arrays (rows of values)
 * for array results such as SORT, UNIQUE, SEQUENCE or VSTACK.
 * Throws FormulaParseError if the formula cannot be parsed.
 */
export function evaluateFormulaValue(formula, context = { rows: [], cols: [] }) {
    const text = String(formula ?? '').trim();
    const source = text.startsWith('=') ? text : `=${text}`;
    const result = evaluateAst(parse(tokenize(source)), context, {}, 0);
    if (result === undefined || result === null) return 0;
    if (isCallable(result)) return "#CALC!";
    if (Array.isArray(result)) return to2D(result);
    return result;
}

// ---------------------------------------------------------------------------
// Value helpers
// ---------------------------------------------------------------------------

const ERROR_VALUES = new Set(['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A',
    '#GETTING_DATA', '#SPILL!', '#CALC!', '#FIELD!', '#BLOCKED!', '#UNKNOWN!', '#BUSY!',
    '#CONNECT!', '#PYTHON!', '#ERROR!', '#CYCLE!']);
const ERROR_TYPE_CODES = { '#NULL!': 1, '#DIV/0!': 2, '#VALUE!': 3, '#REF!': 4, '#NAME?': 5, '#NUM!': 6, '#N/A': 7, '#GETTING_DATA': 8, '#SPILL!': 9, '#CALC!': 14 };

const isError = (v) => typeof v === 'string' && ERROR_VALUES.has(v);
const isBlank = (v) => v === null || v === undefined;
const isCallable = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && (v.kind === 'Lambda' || v.kind === 'Builtin');

const flatten = (arr) => arr.reduce((acc, val) => acc.concat(Array.isArray(val) ? flatten(val) : [val]), []);

/** Any value as a 2D array (rows). A 1D array is read as a column. */
function to2D(v) {
    if (!Array.isArray(v)) return [[v]];
    if (v.length === 0) return [[]];
    if (Array.isArray(v[0])) return v;
    return v.map(x => [x]);
}

const transpose = (m) => (m[0] || []).map((_, c) => m.map(row => row[c]));

/** Excel-style number coercion: numbers, booleans, blanks and numeric text. NaN otherwise. */
function toNumber(v) {
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (isBlank(v) || v === '') return 0;
    if (typeof v === 'string') {
        const t = v.trim();
        if (t === '') return NaN;
        if (/%$/.test(t)) { const n = Number(t.slice(0, -1)); return isNaN(n) ? NaN : n / 100; }
        return Number(t);
    }
    return NaN;
}

/** Excel-style truth value: TRUE/FALSE, numbers (0 = FALSE), "TRUE"/"FALSE" text. '#VALUE!' otherwise. */
function toBool(v) {
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v !== 0;
    if (isBlank(v)) return false;
    if (typeof v === 'string') {
        const u = v.toUpperCase();
        if (u === 'TRUE' || u === 'VERDADERO') return true;
        if (u === 'FALSE' || u === 'FALSO') return false;
    }
    return '#VALUE!';
}

/** Numbers only, as aggregation functions read ranges (text, booleans and blanks are skipped). */
const numericValues = (values) => flatten(values).filter(v => typeof v === 'number');

const toText = (v) => {
    if (isBlank(v)) return '';
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    return String(v);
};

/** Excel comparison: numbers < text < booleans; text is case-insensitive; blanks match 0 / "" / FALSE. */
function compareValues(a, b) {
    if (isBlank(a)) a = typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0;
    if (isBlank(b)) b = typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0;
    const rank = (v) => (typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2);
    const ra = rank(a), rb = rank(b);
    if (ra !== rb) return ra - rb;
    if (ra === 1) {
        const x = a.toLowerCase(), y = b.toLowerCase();
        return x < y ? -1 : x > y ? 1 : 0;
    }
    const x = Number(a), y = Number(b);
    return x < y ? -1 : x > y ? 1 : 0;
}

/** Applies fn element by element when either side is an array (Excel broadcasting rules). */
function elementwise(left, right, fn) {
    if (!Array.isArray(left) && !Array.isArray(right)) return fn(left, right);
    const A = to2D(left), B = to2D(right);
    const rows = Math.max(A.length, B.length);
    const cols = Math.max(A[0]?.length || 0, B[0]?.length || 0);
    const pick = (M, r, c) => {
        const row = M.length === 1 ? M[0] : M[r];
        if (!row) return '#N/A';
        const v = row.length === 1 ? row[0] : row[c];
        return v === undefined ? '#N/A' : v;
    };
    const out = [];
    for (let r = 0; r < rows; r++) {
        const line = [];
        for (let c = 0; c < cols; c++) line.push(fn(pick(A, r, c), pick(B, r, c)));
        out.push(line);
    }
    return out;
}

/** Criteria as used by SUMIFS / COUNTIFS / AVERAGEIFS: ">5", "<>x", "=a*", 10, "apple", "a?c". */
function matchesCriterion(value, criterion) {
    if (typeof criterion === 'number' || typeof criterion === 'boolean') {
        return compareValues(value, criterion) === 0 && typeof value === typeof criterion;
    }
    const crit = toText(criterion);
    const m = /^(>=|<=|<>|>|<|=)?(.*)$/s.exec(crit);
    const op = m[1] || '=';
    const operand = m[2];
    const num = operand.trim() === '' ? NaN : Number(operand);

    if (!isNaN(num)) {
        const n = typeof value === 'number' ? value : (typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN);
        if (isNaN(n)) return op === '<>';
        switch (op) {
            case '=': return n === num;
            case '<>': return n !== num;
            case '>': return n > num;
            case '<': return n < num;
            case '>=': return n >= num;
            case '<=': return n <= num;
        }
    }
    if (op === '=' || op === '<>') {
        if (operand === '') {
            const empty = isBlank(value) || value === '';
            return op === '=' ? empty : !empty;
        }
        // Wildcards: * any run, ? one character, ~ escapes
        const pattern = operand.replace(/~([*?~])|([*?])|([.+^${}()|[\]\\])/g, (all, esc, wild, special) => {
            if (esc) return '\\' + esc;
            if (wild) return wild === '*' ? '.*' : '.';
            return '\\' + special;
        });
        const hit = new RegExp(`^${pattern}$`, 'is').test(toText(value));
        return op === '=' ? hit : !hit;
    }
    if (typeof value !== 'string') return false;
    const cmp = compareValues(value, operand);
    switch (op) {
        case '>': return cmp > 0;
        case '<': return cmp < 0;
        case '>=': return cmp >= 0;
        case '<=': return cmp <= 0;
    }
    return false;
}

/** ROUND-family helper: rounds |n| at `digits` with fn (round/ceil/floor), keeping the sign. */
function roundWith(n, digits, fn) {
    const d = Math.trunc(digits);
    const sign = n < 0 ? -1 : 1;
    const a = Math.abs(n);
    if (d >= 0) {
        const f = 10 ** d;
        return sign * fn(Number((a * f).toPrecision(15))) / f;
    }
    const f = 10 ** -d;
    return sign * fn(Number((a / f).toPrecision(15))) * f;
}
const roundHalfAway = (x) => Math.floor(x + 0.5);

/** Calls a LAMBDA (or a built-in function passed by name, e.g. BYROW(A1:C3, SUM)). */
function applyCallable(fn, argValues, context, depth) {
    if (fn && fn.kind === 'Lambda') {
        const newScope = { ...fn.scope };
        fn.params.forEach((paramName, i) => {
            newScope[paramName] = argValues[i] !== undefined ? argValues[i] : 0;
        });
        return evaluateAst(fn.body, context, newScope, depth);
    }
    if (fn && fn.kind === 'Builtin') return callFunction(fn.name, argValues, context, depth);
    return '#VALUE!';
}

/** A cell-sized result of a LAMBDA: arrays are not allowed inside MAP / BYROW / BYCOL results. */
const cellResult = (v) => (Array.isArray(v) ? (to2D(v).length === 1 && to2D(v)[0].length === 1 ? to2D(v)[0][0] : '#CALC!') : v);

/** Functions whose last argument is a LAMBDA or a function name */
const LAMBDA_HELPERS = new Set(['MAP', 'REDUCE', 'SCAN', 'BYROW', 'BYCOL', 'MAKEARRAY']);

function canonicalName(raw) {
    let name = String(raw).toUpperCase().replace(/^_XLFN\./, '').replace(/^_XLWS\./, '');
    if (!ENGLISH_NAMES.has(name) && SPANISH_TO_ENGLISH.has(name)) name = SPANISH_TO_ENGLISH.get(name);
    return name;
}

function evaluateAst(ast, context, scope = {}, depth = 0) {
    if (!ast) return 0;

    switch (ast.kind) {
        case 'Num': return ast.value;
        case 'Str': return ast.value;
        case 'Bool': return ast.value;
        case 'Err': return ast.value;
        case 'Empty': return undefined;
        case 'Array': return parseArrayConstant(ast.raw);
        case 'Percent': {
            const v = evaluateAst(ast.expr, context, scope, depth);
            return (Number(v) || 0) / 100;
        }
        case 'Name': {
            const name = ast.value.toUpperCase();
            // 1. Check local scope (LET, LAMBDA params)
            if (scope[name] !== undefined) return scope[name];

            // Spanish booleans
            if (name === 'VERDADERO') return true;
            if (name === 'FALSO') return false;

            // 2. Check Global Context (Named Ranges)
            if (context.namedRanges) {
                const range = context.namedRanges.find(r => r.name.toUpperCase() === name);
                if (range) {
                    return resolveReference(range.reference, context, depth);
                }
            }

            return "#NAME?";
        }
        case 'Ref': return resolveReference(ast.value, context, depth);
        case 'Binary': return evaluateBinary(ast, context, scope, depth);
        case 'Unary': return evaluateUnary(ast, context, scope, depth);
        case 'Paren': return evaluateAst(ast.inner, context, scope, depth);
        case 'Call': return evaluateCall(ast, context, scope, depth);
        case 'Invoke': return evaluateInvoke(ast, context, scope, depth);
        default: return "#VALUE!";
    }
}

/**
 * Parses an array constant like {1,2;3,4} into a 2D array.
 */
function parseArrayConstant(raw) {
    const body = raw.replace(/^\{|\}$/g, '');
    return body.split(';').map(row => row.split(',').map(cell => {
        const t = cell.trim();
        if (/^".*"$/.test(t)) return t.slice(1, -1).replace(/""/g, '"');
        if (/^(TRUE|FALSE)$/i.test(t)) return t.toUpperCase() === 'TRUE';
        const n = Number(t);
        return isNaN(n) ? t : n;
    }));
}

function resolveReference(ref, context, depth) {
    // Sheet-qualified reference: Sheet2!A1 or 'My Sheet'!A1:B2
    const bang = ref.lastIndexOf('!');
    if (bang !== -1) {
        let sheetName = ref.slice(0, bang);
        if (sheetName.startsWith("'")) sheetName = sheetName.slice(1, -1).replace(/''/g, "'");
        const sheet = (context.sheets || []).find(s => s.name.toLowerCase() === sheetName.toLowerCase());
        if (!sheet) return "#REF!";
        return resolveReference(ref.slice(bang + 1), { ...context, rows: sheet.rows || [] }, depth);
    }
    // Structured table references are not supported by the simulator yet
    if (ref.includes('[')) return "#REF!";
    if (ref.endsWith('#')) ref = ref.slice(0, -1);

    if (ref.includes(':')) {
        // Range: A1:B2
        const [start, end] = ref.split(':');
        return getRangeValues(start, end, context, depth);
    }
    // Single Cell: A1
    return getCellValue(ref, context, depth);
}

function getCellValue(ref, context, depth) {
    const coords = parseCellRef(ref, context.cols);
    if (!coords) return 0;
    const val = context.rows[coords.r]?.[coords.c];

    // If it's a formula, recursively evaluate
    if (typeof val === 'string' && val.startsWith('=')) {
        return evaluateFormula(val, context, depth + 1);
    }
    if (val === undefined || val === null || val === '') return null; // blank cell
    if (typeof val === 'number' || typeof val === 'boolean') return val;
    if (val === 'TRUE' || val === 'FALSE') return val === 'TRUE';
    const num = parseFloat(val);
    return isNaN(num) ? val : num;
}

function getRangeValues(start, end, context, depth) {
    const c1 = parseCellRef(start, context.cols);
    const c2 = parseCellRef(end, context.cols);
    if (!c1 || !c2) return [];

    const minR = Math.min(c1.r, c2.r);
    const maxR = Math.max(c1.r, c2.r);
    const minC = Math.min(c1.c, c2.c);
    const maxC = Math.max(c1.c, c2.c);

    const rangeData = [];
    for (let r = minR; r <= maxR; r++) {
        const rowData = [];
        for (let c = minC; c <= maxC; c++) {
            const val = context.rows[r]?.[c];
            // Recursively evaluate if it's a formula
            let evaluated = val;
            if (typeof val === 'string' && val.startsWith('=')) {
                evaluated = evaluateFormula(val, context, depth + 1);
            }
            if (evaluated === undefined || evaluated === null || evaluated === '') {
                rowData.push(null); // blank cell: skipped by COUNTA, AVERAGE, TEXTJOIN...
                continue;
            }
            if (typeof evaluated === 'boolean') { rowData.push(evaluated); continue; }
            if (evaluated === 'TRUE' || evaluated === 'FALSE') { rowData.push(evaluated === 'TRUE'); continue; }
            const num = typeof evaluated === 'number' ? evaluated : (/^\s*[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?\s*$/.test(evaluated) ? Number(evaluated) : NaN);
            rowData.push(isNaN(num) ? evaluated : num);
        }
        rangeData.push(rowData);
    }
    return rangeData;
}

function parseCellRef(ref, cols) {
    const match = ref.match(/([A-Z]+)([0-9]+)/);
    if (!match) return null;
    const colStr = match[1];
    const rowIdx = parseInt(match[2]) - 1;
    const colIdx = cols.indexOf(colStr);
    return { r: rowIdx, c: colIdx };
}

function evaluateBinary(ast, context, scope, depth) {
    const left = evaluateAst(ast.left, context, scope, depth);
    const right = evaluateAst(ast.right, context, scope, depth);
    return elementwise(left, right, (a, b) => binaryOp(ast.op, a, b));
}

function binaryOp(op, a, b) {
    if (isError(a)) return a;
    if (isError(b)) return b;
    if (op === '&') return toText(a) + toText(b);
    if (['=', '<>', '>', '<', '>=', '<='].includes(op)) {
        const cmp = compareValues(a, b);
        switch (op) {
            case '=': return cmp === 0;
            case '<>': return cmp !== 0;
            case '>': return cmp > 0;
            case '<': return cmp < 0;
            case '>=': return cmp >= 0;
            case '<=': return cmp <= 0;
        }
    }
    const x = toNumber(a), y = toNumber(b);
    if (isNaN(x) || isNaN(y)) return '#VALUE!';
    switch (op) {
        case '+': return x + y;
        case '-': return x - y;
        case '*': return x * y;
        case '/': return y === 0 ? '#DIV/0!' : x / y;
        case '^': {
            if (x === 0 && y === 0) return '#NUM!';
            const p = Math.pow(x, y);
            return isFinite(p) && !isNaN(p) ? p : (x === 0 ? '#DIV/0!' : '#NUM!');
        }
        default: return '#NAME?';
    }
}

function evaluateUnary(ast, context, scope, depth) {
    const val = evaluateAst(ast.expr, context, scope, depth);
    if (ast.op === '+') return val;
    const negate = (v) => {
        if (isError(v)) return v;
        const n = toNumber(v);
        return isNaN(n) ? '#VALUE!' : -n;
    };
    if (ast.op === '-') return Array.isArray(val) ? to2D(val).map(row => row.map(negate)) : negate(val);
    return val;
}

function evaluateInvoke(ast, context, scope, depth) {
    const func = evaluateAst(ast.callee, context, scope, depth);
    const args = ast.args.map(arg => evaluateAst(arg, context, scope, depth));
    return isCallable(func) ? applyCallable(func, args, context, depth) : "#VALUE!";
}

/** Argument that may be a LAMBDA or a bare function name (BYROW(A1:C3, SUM)) */
function evaluateCallableArg(node, context, scope, depth) {
    if (node && node.kind === 'Name') {
        const upper = node.value.toUpperCase();
        if (scope[upper] === undefined) {
            const fname = canonicalName(upper);
            if (ENGLISH_NAMES.has(fname)) return { kind: 'Builtin', name: fname };
        }
    }
    return evaluateAst(node, context, scope, depth);
}

function evaluateCall(ast, context, scope, depth) {
    const name = canonicalName(ast.name);

    // Special handling for LAMBDA
    if (name === 'LAMBDA') {
        // Last arg is body, rest are params
        if (ast.args.length < 1) return "#VALUE!";
        const body = ast.args[ast.args.length - 1];
        const params = ast.args.slice(0, -1);

        // Extract parameter names, handling potential "weird" types from the parse.
        // Expecting "Name" nodes here.
        const paramNames = params.map(p => {
            if (p.kind === 'Name') return p.value.toUpperCase();
            return null;
        }).filter(n => n !== null);

        return {
            kind: 'Lambda',
            params: paramNames,
            body: body,
            scope: { ...scope } // Capture closure
        };
    }

    // Special handling for LET (short-circuiting logic)
    if (name === 'LET') {
        const newScope = { ...scope };
        // LET takes 3, 5, 7... arguments
        // Pairs of name/value, then a final result calculation
        const numPairs = Math.floor((ast.args.length - 1) / 2);
        for (let i = 0; i < numPairs; i++) {
            const nameNode = ast.args[i * 2];
            const valNode = ast.args[i * 2 + 1];
            // In Excel names are literal or strings, but here they come as Name kind from parser
            if (nameNode.kind === 'Name') {
                newScope[nameNode.value.toUpperCase()] = evaluateAst(valNode, context, newScope, depth);
            }
        }
        const calculation = ast.args[ast.args.length - 1];
        return evaluateAst(calculation, context, newScope, depth);
    }

    const args = ast.args.map((arg, i) =>
        LAMBDA_HELPERS.has(name) && i === ast.args.length - 1
            ? evaluateCallableArg(arg, context, scope, depth)
            : evaluateAst(arg, context, scope, depth));

    return callFunction(name, args, context, depth);
}

/** Runs a worksheet function on already-evaluated arguments. */
function callFunction(name, args, context, depth) {
    switch (name) {
        case 'SUM': {
            const values = flatten(args);
            const err = values.find(isError);
            if (err) return err;
            return values.reduce((a, b) => a + (typeof b === 'number' ? b : (typeof b === 'boolean' || isBlank(b) ? 0 : (Number(b) || 0))), 0);
        }
        case 'AVERAGE': {
            const nums = numericValues(args);
            return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : "#DIV/0!";
        }
        case 'COUNT':
            return flatten(args).filter(v => typeof v === 'number').length;
        case 'MAX': {
            const nums = numericValues(args);
            return nums.length ? Math.max(...nums) : 0;
        }
        case 'MIN': {
            const nums = numericValues(args);
            return nums.length ? Math.min(...nums) : 0;
        }
        case 'IF': {
            if (isError(args[0])) return args[0];
            const cond = toBool(args[0]);
            if (isError(cond)) return cond;
            if (cond) return args[1] === undefined ? 0 : args[1];
            return args.length < 3 ? false : (args[2] === undefined ? 0 : args[2]);
        }
        case 'CONCATENATE':
        case 'CONCAT':
            return flatten(args).join('');
        case 'LEN':
            return String(args[0] || '').length;
        case 'UPPER':
            return String(args[0] || '').toUpperCase();
        case 'LOWER':
            return String(args[0] || '').toLowerCase();
        case 'ABS':
            return Math.abs(Number(args[0]) || 0);

        case 'MEDIAN': {
            const nums = numericValues(args).sort((a, b) => a - b);
            if (nums.length === 0) return 0;
            const mid = Math.floor(nums.length / 2);
            return nums.length % 2 !== 0 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
        }
        case 'SMALL': {
            const range = Array.isArray(args[0]) ? args[0] : [args[0]];
            const nums = range.map(v => Number(v)).filter(v => !isNaN(v)).sort((a, b) => a - b);
            const k = Math.floor(Number(args[1]));
            if (isNaN(k) || k < 1 || k > nums.length) return "#NUM!";
            return nums[k - 1];
        }
        case 'LARGE': {
            const range = Array.isArray(args[0]) ? args[0] : [args[0]];
            const nums = range.map(v => Number(v)).filter(v => !isNaN(v)).sort((a, b) => b - a);
            const k = Math.floor(Number(args[1]));
            if (isNaN(k) || k < 1 || k > nums.length) return "#NUM!";
            return nums[k - 1];
        }
        case 'SUMIFS': {
            const sumRange = Array.isArray(args[0]) ? args[0] : [args[0]];
            const criteriaSets = [];
            for (let i = 1; i < args.length; i += 2) {
                criteriaSets.push({
                    range: Array.isArray(args[i]) ? args[i] : [args[i]],
                    criterion: args[i + 1]
                });
            }
            let total = 0;
            for (let i = 0; i < sumRange.length; i++) {
                let match = true;
                for (const set of criteriaSets) {
                    const cellVal = set.range[i];
                    const crit = set.criterion;
                    if (typeof crit === 'string' && (crit.startsWith('>') || crit.startsWith('<'))) {
                        const op = crit.startsWith('>=') ? '>=' : crit.startsWith('<=') ? '<=' : crit[0];
                        const val = Number(crit.slice(op.length));
                        if (op === '>') { if (!(cellVal > val)) match = false; }
                        else if (op === '<') { if (!(cellVal < val)) match = false; }
                        else if (op === '>=') { if (!(cellVal >= val)) match = false; }
                        else if (op === '<=') { if (!(cellVal <= val)) match = false; }
                    } else if (cellVal != crit) {
                        match = false;
                    }
                    if (!match) break;
                }
                if (match) total += (Number(sumRange[i]) || 0);
            }
            return total;
        }
        case 'COUNTIFS': {
            const criteriaSets = [];
            for (let i = 0; i < args.length; i += 2) {
                criteriaSets.push({
                    range: Array.isArray(args[i]) ? args[i] : [args[i]],
                    criterion: args[i + 1]
                });
            }
            let count = 0;
            const firstRange = criteriaSets[0].range;
            for (let i = 0; i < firstRange.length; i++) {
                let match = true;
                for (const set of criteriaSets) {
                    const cellVal = set.range[i];
                    const crit = set.criterion;
                    if (typeof crit === 'string' && (crit.startsWith('>') || crit.startsWith('<'))) {
                        const op = crit.startsWith('>=') ? '>=' : crit.startsWith('<=') ? '<=' : crit[0];
                        const val = Number(crit.slice(op.length));
                        if (op === '>') { if (!(cellVal > val)) match = false; }
                        else if (op === '<') { if (!(cellVal < val)) match = false; }
                        else if (op === '>=') { if (!(cellVal >= val)) match = false; }
                        else if (op === '<=') { if (!(cellVal <= val)) match = false; }
                    } else if (cellVal != crit) {
                        match = false;
                    }
                    if (!match) break;
                }
                if (match) count++;
            }
            return count;
        }
        case 'STDEV':
        case 'STDEV.S':
        case 'STDEV.P': {
            const nums = numericValues(args);
            if (nums.length < 2 && name !== 'STDEV.P') return "#DIV/0!";
            const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
            const sqDiffs = nums.map(v => Math.pow(v - avg, 2));
            const variance = sqDiffs.reduce((a, b) => a + b, 0) / (name === 'STDEV.P' ? nums.length : nums.length - 1);
            return Math.sqrt(variance);
        }
        case 'INDEX': {
            const range = args[0];
            const row = (Number(args[1]) || 1) - 1;
            const col = (Number(args[2]) || 1) - 1;
            if (Array.isArray(range)) {
                if (Array.isArray(range[row])) {
                    return range[row][col] !== undefined ? range[row][col] : "#REF!";
                }
                return range[row] !== undefined ? range[row] : "#REF!";
            }
            return range;
        }
        case 'MATCH': {
            const lookVal = args[0];
            const range = flatten(args[1]);
            const type = args[2] === undefined ? 1 : Number(args[2]);
            if (type === 0) {
                const idx = range.findIndex(v => v == lookVal);
                return idx === -1 ? "#N/A" : idx + 1;
            }
            // Handles approximate match for MATCH function.
            const idx = range.findIndex(v => v == lookVal);
            return idx === -1 ? "#N/A" : idx + 1;
        }
        case 'VLOOKUP': {
            const lookVal = args[0];
            const table = args[1]; // 2D array
            const colIdx = (Number(args[2]) || 1) - 1;
            if (!Array.isArray(table)) return "#VALUE!";
            const row = table.find(r => r[0] == lookVal);
            return row ? (row[colIdx] !== undefined ? row[colIdx] : "#REF!") : "#N/A";
        }
        case 'HLOOKUP': {
            const lookVal = args[0];
            const table = args[1]; // 2D array
            const rowIdx = (Number(args[2]) || 1) - 1;
            if (!Array.isArray(table) || !table[0]) return "#VALUE!";
            const colIndex = table[0].findIndex(v => v == lookVal);
            if (colIndex === -1) return "#N/A";
            return table[rowIdx] ? (table[rowIdx][colIndex] !== undefined ? table[rowIdx][colIndex] : "#REF!") : "#REF!";
        }
        case 'XLOOKUP': {
            const lookVal = args[0];
            const lookRange = flatten(args[1]);
            const retRange = flatten(args[2]);
            const notFound = args[3] !== undefined ? args[3] : "#N/A";
            const idx = lookRange.findIndex(v => v == lookVal);
            return idx !== -1 ? retRange[idx] : notFound;
        }
        case 'MAXIFS':
        case 'MINIFS': {
            const targetRange = flatten(args[0]);
            const criteriaSets = [];
            for (let i = 1; i < args.length; i += 2) {
                criteriaSets.push({
                    range: flatten(args[i]),
                    criterion: args[i + 1]
                });
            }
            let res = name === 'MAXIFS' ? -Infinity : Infinity;
            let hasMatch = false;
            for (let i = 0; i < targetRange.length; i++) {
                let match = true;
                for (const set of criteriaSets) {
                    const cellVal = set.range[i];
                    const crit = set.criterion;
                    if (typeof crit === 'string' && (crit.startsWith('>') || crit.startsWith('<'))) {
                        const op = crit.startsWith('>=') ? '>=' : crit.startsWith('<=') ? '<=' : crit[0];
                        const val = Number(crit.slice(op.length));
                        if (op === '>') { if (!(cellVal > val)) match = false; }
                        else if (op === '<') { if (!(cellVal < val)) match = false; }
                        else if (op === '>=') { if (!(cellVal >= val)) match = false; }
                        else if (op === '<=') { if (!(cellVal <= val)) match = false; }
                    } else if (cellVal != crit) {
                        match = false;
                    }
                    if (!match) break;
                }
                if (match) {
                    const val = Number(targetRange[i]);
                    if (!isNaN(val)) {
                        if (name === 'MAXIFS') { if (val > res) res = val; }
                        else { if (val < res) res = val; }
                        hasMatch = true;
                    }
                }
            }
            return hasMatch ? res : 0;
        }
        case 'FILTER': {
            const range = args[0]; // 2D array or 1D
            const mask = flatten(args[1]);
            if (!Array.isArray(range)) return "#VALUE!";
            const filtered = range.filter((r, i) => !!mask[i]);
            return filtered.length > 0 ? filtered : (args[2] !== undefined ? args[2] : "#CALC!");
        }
        case 'MODE':
        case 'MODE.SNGL': {
            const nums = flatten(args).map(v => Number(v)).filter(v => !isNaN(v));
            if (nums.length === 0) return "#N/A";
            const counts = {};
            let maxCount = 0;
            let mode = nums[0];
            for (const n of nums) {
                counts[n] = (counts[n] || 0) + 1;
                if (counts[n] > maxCount) {
                    maxCount = counts[n];
                    mode = n;
                }
            }
            return maxCount > 1 ? mode : "#N/A";
        }
        case 'INDIRECT': {
            const refText = String(args[0]);
            return resolveReference(refText, context, depth);
        }

        // --- MODERN ARRAY FUNCTIONS ---
        case 'TAKE': {
            const array = Array.isArray(args[0]) ? args[0] : [[args[0]]];
            const rows = Number(args[1]) || 0;
            const cols = Number(args[2]); // Optional

            let result = array;
            if (rows !== 0) {
                if (rows > 0) result = result.slice(0, rows);
                else result = result.slice(rows);
            }
            if (!isNaN(cols) && cols !== 0) {
                result = result.map(row => {
                    const r = Array.isArray(row) ? row : [row];
                    return cols > 0 ? r.slice(0, cols) : r.slice(cols);
                });
            }
            return result;
        }
        case 'DROP': {
            const array = Array.isArray(args[0]) ? args[0] : [[args[0]]];
            const rows = Number(args[1]) || 0;
            const cols = Number(args[2]);

            let result = array;
            if (rows !== 0) {
                if (rows > 0) result = result.slice(rows);
                else result = result.slice(0, rows);
            }
            if (!isNaN(cols) && cols !== 0) {
                result = result.map(row => {
                    const r = Array.isArray(row) ? row : [row];
                    return cols > 0 ? r.slice(cols) : r.slice(0, cols);
                });
            }
            return result;
        }
        case 'CHOOSECOLS': {
            const array = Array.isArray(args[0]) ? args[0] : [[args[0]]];
            const indices = args.slice(1).map(n => Number(n)).filter(n => !isNaN(n));

            return array.map(row => {
                const r = Array.isArray(row) ? row : [row];
                return indices.map(idx => {
                    // Excel columns are 1-based. Negative indices count from end.
                    const actualIdx = idx > 0 ? idx - 1 : r.length + idx;
                    return r[actualIdx] !== undefined ? r[actualIdx] : "#VALUE!";
                });
            });
        }
        case 'CHOOSEROWS': {
            const array = Array.isArray(args[0]) ? args[0] : [[args[0]]];
            const indices = args.slice(1).map(n => Number(n)).filter(n => !isNaN(n));

            return indices.map(idx => {
                const actualIdx = idx > 0 ? idx - 1 : array.length + idx;
                return array[actualIdx] !== undefined ? array[actualIdx] : new Array(array[0].length).fill("#VALUE!");
            });
        }
        case 'TOCOL': {
            const array = args[0];
            const ignore = Number(args[1]) || 0; // 0=Keep all, 1=Ignore blanks, 2=Ignore Errors, 3=Both
            const scanByCol = !!args[2];

            let flat = [];
            // Strategy: flatten simply, then filter
            if (scanByCol) {
                // Transpose read
                const numCols = Array.isArray(array[0]) ? array[0].length : 1;
                for (let c = 0; c < numCols; c++) {
                    for (let r = 0; r < array.length; r++) {
                        flat.push(Array.isArray(array[r]) ? array[r][c] : array[r]);
                    }
                }
            } else {
                flat = flatten([array]);
            }

            return flat.filter(v => {
                if (ignore === 1 && (v === "" || v === null)) return false;
                // Basic error check for demonstration
                if (ignore === 2 && String(v).startsWith("#")) return false;
                if (ignore === 3 && ((v === "" || v === null) || String(v).startsWith("#"))) return false;
                return true;
            });
        }
        case 'TOROW': {
            // Logic is identical to TOCOL logic but result is a single row 2D array [[...]]
            // Re-using TOCOL logic block would be cleaner refactor, but inline here for safety:
            const array = args[0];
            const ignore = Number(args[1]) || 0;
            const scanByCol = !!args[2];

            let flat = [];
            if (scanByCol) {
                const numCols = Array.isArray(array[0]) ? array[0].length : 1;
                for (let c = 0; c < numCols; c++) {
                    for (let r = 0; r < array.length; r++) {
                        flat.push(Array.isArray(array[r]) ? array[r][c] : array[r]);
                    }
                }
            } else {
                flat = flatten([array]);
            }

            const filtered = flat.filter(v => {
                if (ignore === 1 && (v === "" || v === null)) return false;
                if (ignore === 2 && String(v).startsWith("#")) return false;
                if (ignore === 3 && ((v === "" || v === null) || String(v).startsWith("#"))) return false;
                return true;
            });
            return [filtered]; // Return as single row
        }

        // --- ROUNDING ---
        case 'ROUND':
        case 'ROUNDUP':
        case 'ROUNDDOWN': {
            if (isError(args[0])) return args[0];
            if (isError(args[1])) return args[1];
            const n = toNumber(args[0]);
            const d = args[1] === undefined ? 0 : toNumber(args[1]);
            if (isNaN(n) || isNaN(d)) return '#VALUE!';
            const fn = name === 'ROUND' ? roundHalfAway : name === 'ROUNDUP' ? Math.ceil : Math.floor;
            return roundWith(n, d, fn);
        }

        // --- LOGICAL ---
        case 'IFERROR':
            return isError(args[0]) ? (args[1] === undefined ? 0 : args[1]) : (args[0] === undefined ? 0 : args[0]);
        case 'IFS': {
            for (let i = 0; i + 1 < args.length; i += 2) {
                if (isError(args[i])) return args[i];
                const cond = toBool(args[i]);
                if (isError(cond)) return cond;
                if (cond) return args[i + 1] === undefined ? 0 : args[i + 1];
            }
            return '#N/A';
        }
        case 'SWITCH': {
            const expr = args[0];
            if (isError(expr)) return expr;
            const rest = args.slice(1);
            const pairs = Math.floor(rest.length / 2);
            for (let i = 0; i < pairs; i++) {
                const candidate = rest[i * 2];
                if (isError(candidate)) return candidate;
                if (typeof candidate === typeof expr && compareValues(expr, candidate) === 0) {
                    return rest[i * 2 + 1] === undefined ? 0 : rest[i * 2 + 1];
                }
            }
            return rest.length % 2 === 1 ? rest[rest.length - 1] : '#N/A';
        }
        case 'AND':
        case 'OR': {
            const values = [];
            for (const arg of args) {
                if (Array.isArray(arg)) {
                    // In ranges and arrays, text and blanks are ignored
                    for (const v of flatten(arg)) {
                        if (isError(v)) return v;
                        if (typeof v === 'boolean' || typeof v === 'number') values.push(v !== 0 && v !== false);
                    }
                } else if (arg !== undefined) {
                    if (isError(arg)) return arg;
                    const b = toBool(arg);
                    if (isError(b)) return b;
                    values.push(b);
                }
            }
            if (values.length === 0) return '#VALUE!';
            return name === 'AND' ? values.every(Boolean) : values.some(Boolean);
        }
        case 'ERROR.TYPE':
            return isError(args[0]) && ERROR_TYPE_CODES[args[0]] ? ERROR_TYPE_CODES[args[0]] : '#N/A';
        case 'NOT': {
            if (isError(args[0])) return args[0];
            const b = toBool(args[0]);
            return isError(b) ? b : !b;
        }

        // --- AGGREGATION ---
        case 'SUMPRODUCT': {
            const arrays = args.map(to2D);
            const rows = arrays[0].length, cols = arrays[0][0]?.length || 0;
            if (arrays.some(a => a.length !== rows || (a[0]?.length || 0) !== cols)) return '#VALUE!';
            let total = 0;
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    let product = 1;
                    for (const a of arrays) {
                        const v = a[r][c];
                        if (isError(v)) return v;
                        product *= typeof v === 'number' ? v : 0; // text, logicals and blanks count as 0
                    }
                    total += product;
                }
            }
            return total;
        }
        case 'COUNTA':
            return args.reduce((n, arg) => n + (Array.isArray(arg)
                ? flatten(arg).filter(v => !isBlank(v)).length
                : (arg === undefined ? 0 : 1)), 0);
        case 'AVERAGEIFS': {
            const target = flatten(to2D(args[0]));
            const sets = [];
            for (let i = 1; i + 1 < args.length; i += 2) {
                const range = flatten(to2D(args[i]));
                if (range.length !== target.length) return '#VALUE!';
                sets.push({ range, criterion: args[i + 1] });
            }
            let sum = 0, count = 0;
            target.forEach((v, idx) => {
                if (typeof v !== 'number') return;
                if (sets.every(s => matchesCriterion(s.range[idx], s.criterion))) { sum += v; count++; }
            });
            return count ? sum / count : '#DIV/0!';
        }

        // --- DYNAMIC ARRAYS ---
        case 'UNIQUE': {
            if (isError(args[0])) return args[0];
            let matrix = to2D(args[0]);
            const byCol = toBool(args[1] ?? false) === true;
            const exactlyOnce = toBool(args[2] ?? false) === true;
            if (byCol) matrix = transpose(matrix);
            const keyOf = (row) => JSON.stringify(row.map(v => (typeof v === 'string' ? `s:${v.toLowerCase()}` : v)));
            const counts = new Map();
            for (const row of matrix) counts.set(keyOf(row), (counts.get(keyOf(row)) || 0) + 1);
            const seen = new Set();
            let result = matrix.filter(row => {
                const k = keyOf(row);
                if (seen.has(k)) return false;
                seen.add(k);
                return exactlyOnce ? counts.get(k) === 1 : true;
            });
            if (result.length === 0) return '#CALC!';
            if (byCol) result = transpose(result);
            return result;
        }
        case 'SORT': {
            if (isError(args[0])) return args[0];
            let matrix = to2D(args[0]);
            const index = args[1] === undefined ? 1 : toNumber(args[1]);
            const order = args[2] === undefined ? 1 : toNumber(args[2]);
            const byCol = toBool(args[3] ?? false) === true;
            if (byCol) matrix = transpose(matrix);
            const width = matrix[0]?.length || 0;
            if (isNaN(index) || index < 1 || index > width || (order !== 1 && order !== -1)) return '#VALUE!';
            const sorted = matrix
                .map((row, i) => ({ row, i }))
                .sort((a, b) => order * compareValues(a.row[index - 1], b.row[index - 1]) || a.i - b.i)
                .map(x => x.row);
            return byCol ? transpose(sorted) : sorted;
        }
        case 'SEQUENCE': {
            const rows = args[0] === undefined ? 1 : Math.trunc(toNumber(args[0]));
            const cols = args[1] === undefined ? 1 : Math.trunc(toNumber(args[1]));
            const start = args[2] === undefined ? 1 : toNumber(args[2]);
            const step = args[3] === undefined ? 1 : toNumber(args[3]);
            if ([rows, cols, start, step].some(isNaN)) return '#VALUE!';
            if (rows < 1 || cols < 1) return '#CALC!';
            if (rows * cols > 1048576) return '#NUM!';
            return Array.from({ length: rows }, (_, r) =>
                Array.from({ length: cols }, (_, c) => start + (r * cols + c) * step));
        }
        case 'VSTACK': {
            const parts = args.filter(a => a !== undefined).map(to2D);
            const width = Math.max(...parts.map(p => p[0]?.length || 0));
            return parts.flatMap(p => p.map(row => [...row, ...Array(width - row.length).fill('#N/A')]));
        }
        case 'HSTACK': {
            const parts = args.filter(a => a !== undefined).map(to2D);
            const height = Math.max(...parts.map(p => p.length));
            return Array.from({ length: height }, (_, r) =>
                parts.flatMap(p => p[r] ?? Array(p[0]?.length || 0).fill('#N/A')));
        }

        // --- LAMBDA HELPERS ---
        case 'MAP': {
            const fn = args[args.length - 1];
            if (!isCallable(fn)) return '#VALUE!';
            const arrays = args.slice(0, -1).map(to2D);
            if (arrays.length === 0) return '#VALUE!';
            const rows = Math.max(...arrays.map(a => a.length));
            const cols = Math.max(...arrays.map(a => a[0]?.length || 0));
            return Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => {
                const values = arrays.map(a => (a[r]?.[c] === undefined ? '#N/A' : a[r][c]));
                return cellResult(applyCallable(fn, values, context, depth));
            }));
        }
        case 'REDUCE':
        case 'SCAN': {
            const fn = args[2];
            if (!isCallable(fn)) return '#VALUE!';
            let acc = args[0] === undefined ? 0 : args[0];
            const matrix = to2D(args[1]);
            const steps = [];
            for (const row of matrix) {
                const line = [];
                for (const v of row) {
                    acc = applyCallable(fn, [acc, v], context, depth);
                    line.push(cellResult(acc));
                }
                steps.push(line);
            }
            return name === 'REDUCE' ? acc : steps;
        }
        case 'BYROW':
        case 'BYCOL': {
            const fn = args[1];
            if (!isCallable(fn)) return '#VALUE!';
            const matrix = to2D(args[0]);
            if (name === 'BYROW') return matrix.map(row => [cellResult(applyCallable(fn, [[row]], context, depth))]);
            return [transpose(matrix).map(col => cellResult(applyCallable(fn, [col.map(v => [v])], context, depth)))];
        }
        case 'MAKEARRAY': {
            const rows = Math.trunc(toNumber(args[0]));
            const cols = Math.trunc(toNumber(args[1]));
            const fn = args[2];
            if (isNaN(rows) || isNaN(cols) || !isCallable(fn)) return '#VALUE!';
            if (rows < 1 || cols < 1) return '#VALUE!';
            return Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) =>
                cellResult(applyCallable(fn, [r + 1, c + 1], context, depth))));
        }

        // --- TEXT ---
        case 'TEXTJOIN': {
            if (isError(args[0])) return args[0];
            const delimiters = flatten([args[0] === undefined ? '' : args[0]]).map(toText);
            const ignoreEmpty = toBool(args[1] ?? true) === true;
            const parts = [];
            for (const v of flatten(args.slice(2).map(a => (a === undefined ? '' : a)))) {
                if (isError(v)) return v;
                const t = toText(v);
                if (ignoreEmpty && t === '') continue;
                parts.push(t);
            }
            const joined = parts.reduce((acc, part, i) => (i === 0 ? part : acc + delimiters[(i - 1) % delimiters.length] + part), '');
            return joined.length > 32767 ? '#CALC!' : joined;
        }

        // --- DATE & TIME FUNCTIONS ---
        case 'TODAY':
            return Math.floor(toExcelSerial(new Date()));
        case 'NOW':
            return toExcelSerial(new Date());
        case 'YEAR': {
            const date = fromExcelSerial(Number(args[0]));
            return isNaN(date.getTime()) ? "#VALUE!" : date.getFullYear();
        }
        case 'MONTH': {
            const date = fromExcelSerial(Number(args[0]));
            return isNaN(date.getTime()) ? "#VALUE!" : date.getMonth() + 1;
        }
        case 'DAY': {
            const date = fromExcelSerial(Number(args[0]));
            return isNaN(date.getTime()) ? "#VALUE!" : date.getDate();
        }
        case 'HOUR': {
            const date = fromExcelSerial(Number(args[0]));
            return isNaN(date.getTime()) ? "#VALUE!" : date.getHours();
        }
        case 'MINUTE': {
            const date = fromExcelSerial(Number(args[0]));
            return isNaN(date.getTime()) ? "#VALUE!" : date.getMinutes();
        }
        case 'SECOND': {
            const date = fromExcelSerial(Number(args[0]));
            return isNaN(date.getTime()) ? "#VALUE!" : date.getSeconds();
        }
        case 'TEXT': {
            const val = Number(args[0]);
            const fmt = String(args[1] || '').toLowerCase();
            if (isNaN(val)) return String(args[0]);

            const date = fromExcelSerial(val);
            if (isNaN(date.getTime())) return String(args[0]);

            // Minimalist formatter for common date/time patterns
            if (fmt.includes('yyyy') || fmt.includes('dd') || fmt.includes('mm') || fmt.includes('hh')) {
                let s = fmt;
                s = s.replace('yyyy', date.getFullYear());
                s = s.replace('mm', String(date.getMonth() + 1).padStart(2, '0'));
                s = s.replace('dd', String(date.getDate()).padStart(2, '0'));

                // Time
                let hours = date.getHours();
                const ampm = hours >= 12 ? 'PM' : 'AM';
                if (fmt.includes('am/pm')) {
                    hours = hours % 12 || 12;
                    s = s.replace('am/pm', ampm);
                }
                s = s.replace('hh', String(hours).padStart(2, '0'));
                s = s.replace('mm', String(date.getMinutes()).padStart(2, '0')); // Re-check minutes if both mm in date/time? 
                // Excel 'mm' is ambiguous, developers usually use 'mm' for month and 'mm' for minutes.
                // Simple hack: if it follows 'hh', it's minutes.
                return s;
            }
            return String(val);
        }
        default:
            return "#NAME?";
    }
}
