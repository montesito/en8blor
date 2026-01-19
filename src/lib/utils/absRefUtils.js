
/**
 * Utilities for handling absolute references ($) in Excel cells and ranges.
 */

export function splitSheetPrefix(ref) {
    const i = ref.lastIndexOf("!");
    if (i >= 0) return { prefix: ref.slice(0, i + 1), core: ref.slice(i + 1) };
    return { prefix: "", core: ref };
}

export function parseAbsCellCore(core) {
    // $A$1 / A$1 / $A1 / A1
    const m = core.trim().match(/^(\$?)([A-Z]+)(\$?)(\d+)$/);
    if (!m) return null;
    return { colAbs: !!m[1], col: m[2], rowAbs: !!m[3], row: m[4] };
}

export function formatAbsCellCore(p) {
    return `${p.colAbs ? "$" : ""}${p.col}${p.rowAbs ? "$" : ""}${p.row}`;
}

export function toggleAbsCell(ref, axis) {
    const { prefix, core } = splitSheetPrefix(ref);

    // RANGE support (A1:B2)
    if (core.includes(":")) {
        const [a, b] = core.split(":");
        return `${prefix}${toggleAbsCell(a, axis).replace(/^.*!/, "")}:${toggleAbsCell(b, axis).replace(/^.*!/, "")}`;
    }

    const p = parseAbsCellCore(core);
    if (!p) return ref;

    if (axis === "col") p.colAbs = !p.colAbs;
    else p.rowAbs = !p.rowAbs;

    return `${prefix}${formatAbsCellCore(p)}`;
}

export function getAbsState(ref) {
    const { core } = splitSheetPrefix(ref);
    if (core.includes(":")) {
        const [a] = core.split(":");
        const p = parseAbsCellCore(a);
        return { col: !!p?.colAbs, row: !!p?.rowAbs };
    }
    const p = parseAbsCellCore(core);
    return { col: !!p?.colAbs, row: !!p?.rowAbs };
}
