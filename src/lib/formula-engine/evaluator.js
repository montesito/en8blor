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
            if (result.kind === 'Lambda') return "#CALC!"; // Excel behavior for uninvoked Lambdas
            // Arrays: show the top-left value (no spill support yet)
            if (Array.isArray(result)) {
                const first = Array.isArray(result[0]) ? result[0][0] : result[0];
                return first === undefined ? "#CALC!" : first;
            }
            return JSON.stringify(result); // Fallback for other objects
        }

        return result;
    } catch (e) {
        // Incomplete / malformed formulas are expected while typing: no console noise for those
        if (!(e instanceof FormulaParseError)) console.error("Evaluation Error:", e);
        return "#ERROR!";
    }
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
    const num = parseFloat(val);
    return isNaN(num) ? (val === undefined || val === null ? 0 : val) : num;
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
            const num = parseFloat(evaluated);
            rowData.push(isNaN(num) ? (evaluated || 0) : num);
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

    switch (ast.op) {
        case '+': return (Number(left) || 0) + (Number(right) || 0);
        case '-': return (Number(left) || 0) - (Number(right) || 0);
        case '*': return (Number(left) || 0) * (Number(right) || 0);
        case '/': return (Number(right) || 0) === 0 ? "#DIV/0!" : (Number(left) || 0) / (Number(right) || 0);
        case '^': return Math.pow(Number(left) || 0, Number(right) || 0);
        case '&': return String(left) + String(right);
        case '=': return left === right;
        case '>': return left > right;
        case '<': return left < right;
        case '>=': return left >= right;
        case '<=': return left <= right;
        case '<>': return left !== right;
        default: return "#NAME?";
    }
}

function evaluateUnary(ast, context, scope, depth) {
    const val = evaluateAst(ast.expr, context, scope, depth);
    if (ast.op === '-') return -(Number(val) || 0);
    if (ast.op === '+') return val;
    return val;
}

function evaluateInvoke(ast, context, scope, depth) {
    const func = evaluateAst(ast.callee, context, scope, depth);
    const args = ast.args.map(arg => evaluateAst(arg, context, scope, depth));

    if (func && func.kind === 'Lambda') {
        const newScope = { ...func.scope };
        func.params.forEach((paramName, i) => {
            newScope[paramName] = args[i] !== undefined ? args[i] : 0;
        });
        return evaluateAst(func.body, context, newScope, depth);
    }

    return "#VALUE!";
}

function evaluateCall(ast, context, scope, depth) {
    let name = ast.name.toUpperCase().replace(/^_XLFN\./, '');
    if (!ENGLISH_NAMES.has(name) && SPANISH_TO_ENGLISH.has(name)) name = SPANISH_TO_ENGLISH.get(name);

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

    const args = ast.args.map(arg => evaluateAst(arg, context, scope, depth));

    // Flatten range arguments for aggregation functions
    const flatten = (arr) => arr.reduce((acc, val) => acc.concat(Array.isArray(val) ? flatten(val) : val), []);

    switch (name) {
        case 'SUM':
            return flatten(args).reduce((a, b) => a + (Number(b) || 0), 0);
        case 'AVERAGE': {
            const nums = flatten(args).map(v => Number(v)).filter(v => !isNaN(v));
            return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
        }
        case 'COUNT':
            return flatten(args).filter(v => typeof v === 'number').length;
        case 'MAX':
            return Math.max(...flatten(args).map(v => Number(v) || 0));
        case 'MIN':
            return Math.min(...flatten(args).map(v => Number(v) || 0));
        case 'IF':
            return args[0] ? args[1] : args[2];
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
            const nums = flatten(args).map(v => Number(v)).filter(v => !isNaN(v)).sort((a, b) => a - b);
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
            const nums = flatten(args).map(v => Number(v)).filter(v => !isNaN(v));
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
