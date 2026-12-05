/**
 * Read a formula passed in the address, so other apps can open EN8BLOR on it:
 *
 *   https://montesito.github.io/en8blor/#formula=<encodeURIComponent(formula)>
 *   https://montesito.github.io/en8blor/?formula=<encodeURIComponent(formula)>
 *
 * The hash form is preferred: it never reaches the server and survives GitHub Pages
 * and Electron's file:// loading. Pure function (no DOM access) so it can be tested.
 */
import { tokenize } from '../formula-engine/lexer.js';
import { parse } from '../formula-engine/parser.js';

export const MAX_URL_FORMULA_LENGTH = 8192;

/** Value of `key` in a query/hash string, decoded with decodeURIComponent ("+" stays "+"). */
function readParam(paramString, key) {
    const source = (paramString || '').replace(/^[?#]/, '');
    for (const part of source.split('&')) {
        const eq = part.indexOf('=');
        if (eq === -1 || part.slice(0, eq) !== key) continue;
        try {
            return decodeURIComponent(part.slice(eq + 1));
        } catch {
            return null; // malformed % escape
        }
    }
    return null;
}

/**
 * @param {{ hash?: string, search?: string }} location  e.g. window.location
 * @returns {string|null}  a parseable formula starting with "=", or null if absent/invalid
 */
export function readFormulaFromLocation(location) {
    if (!location) return null;
    const raw = readParam(location.hash, 'formula') ?? readParam(location.search, 'formula');
    if (raw == null) return null;

    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > MAX_URL_FORMULA_LENGTH) return null;
    const formula = trimmed.startsWith('=') ? trimmed : `=${trimmed}`;
    if (formula === '=') return null;

    try {
        parse(tokenize(formula));
    } catch {
        return null; // invalid input is ignored quietly
    }
    return formula;
}
