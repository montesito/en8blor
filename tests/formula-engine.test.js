import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import * as Blockly from 'blockly'
import { javascriptGenerator } from 'blockly/javascript'
import { tokenize } from '@/lib/formula-engine/lexer'
import { parse, FormulaParseError } from '@/lib/formula-engine/parser'
import { evaluateFormula } from '@/lib/formula-engine/evaluator'
import { syncFormulaToBlocks } from '@/lib/formula-engine/Gateway'
import { registerBlocks } from '@/blocks/registry'
import { toFileFormula, fromFileFormula } from '@/lib/excel/fileFormula'
import { useAppStore } from '@/store/useAppStore'

const ast = (f) => parse(tokenize(f))

describe('lexer / parser', () => {
    it('treats names ending in digits as functions, not cells', () => {
        expect(ast('=LOG10(100)')).toMatchObject({ kind: 'Call', name: 'LOG10' })
        expect(ast('=BIN2DEC("101")')).toMatchObject({ kind: 'Call', name: 'BIN2DEC', args: [{ kind: 'Str', value: '101' }] })
        expect(ast('=ATAN2(1,2)')).toMatchObject({ kind: 'Call', name: 'ATAN2' })
    })

    it('reads cell, range, column and row references', () => {
        expect(ast('=$A$1')).toEqual({ kind: 'Ref', value: '$A$1' })
        expect(ast('=a1:b2')).toEqual({ kind: 'Ref', value: 'A1:B2' })
        expect(ast('=A:C')).toEqual({ kind: 'Ref', value: 'A:C' })
        expect(ast('=1:3')).toEqual({ kind: 'Ref', value: '1:3' })
        expect(ast('=A1#')).toEqual({ kind: 'Ref', value: 'A1#' })
    })

    it('reads sheet-qualified and structured references', () => {
        expect(ast('=Sheet2!A1+1')).toMatchObject({ kind: 'Binary', left: { kind: 'Ref', value: 'Sheet2!A1' } })
        expect(ast("='My Sheet'!A1:B2")).toEqual({ kind: 'Ref', value: "'My Sheet'!A1:B2" })
        expect(ast('=SUM(Sales[Amount])')).toMatchObject({ args: [{ kind: 'Ref', value: 'Sales[Amount]' }] })
    })

    it('parses percent, booleans, errors, arrays and exponents', () => {
        expect(ast('=A1%')).toEqual({ kind: 'Percent', expr: { kind: 'Ref', value: 'A1' } })
        expect(ast('=IF(A1,TRUE,FALSE)').args.slice(1)).toEqual([{ kind: 'Bool', value: true }, { kind: 'Bool', value: false }])
        expect(ast('=IFERROR(A1,#N/A)').args[1]).toEqual({ kind: 'Err', value: '#N/A' })
        expect(ast('={1,2;3,4}')).toEqual({ kind: 'Array', raw: '{1,2;3,4}' })
        expect(ast('=1.5E-3')).toMatchObject({ kind: 'Num', value: 0.0015 })
    })

    it('follows Excel precedence', () => {
        expect(evaluateFormula('=-2^2')).toBe(4)
        expect(evaluateFormula('=2^3^2')).toBe(64)
        expect(evaluateFormula('=1+2*3')).toBe(7)
        expect(evaluateFormula('=50%')).toBe(0.5)
    })

    it('keeps omitted arguments', () => {
        expect(ast('=SUM(A1,,B1)').args.map(a => a.kind)).toEqual(['Ref', 'Empty', 'Ref'])
    })

    it('throws on malformed formulas instead of truncating', () => {
        expect(() => ast('=SUM(A1')).toThrow(FormulaParseError)
        expect(() => ast('=A1)')).toThrow(FormulaParseError)
        expect(() => ast('=A1 @ B1')).toThrow(FormulaParseError)
        expect(() => ast('="abc')).toThrow(FormulaParseError)
        expect(evaluateFormula('=SUM(A1')).toBe('#ERROR!')
    })

    it('accepts Spanish names with accents', () => {
        expect(ast('=AÑO(A1)')).toMatchObject({ kind: 'Call', name: 'AÑO' })
    })
})

describe('evaluator', () => {
    const cols = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i))
    it('resolves references on other sheets', () => {
        const ctx = { rows: [['1']], cols, sheets: [{ name: 'Sheet1', rows: [['1']] }, { name: 'Data', rows: [['41']] }] }
        expect(evaluateFormula('=Data!A1+A1', ctx)).toBe(42)
        expect(evaluateFormula('=Missing!A1', ctx)).toBe('#REF!')
    })
    it('evaluates booleans and Spanish function names', () => {
        expect(evaluateFormula('=IF(1>0,TRUE,FALSE)')).toBe('TRUE')
        expect(evaluateFormula('=SI(1>2;"a";"b")')).toBe('b')
    })
})

describe('blocks round trip (formula -> blocks -> formula)', () => {
    let ws
    beforeAll(() => registerBlocks())
    beforeEach(() => {
        useAppStore.setState({ separator: ',', language: 'EN' })
        ws = new Blockly.Workspace()
    })

    const roundTrip = (f) => {
        const root = syncFormulaToBlocks(ws, f)
        javascriptGenerator.init(ws)
        let code = javascriptGenerator.blockToCode(root)
        if (Array.isArray(code)) code = code[0]
        return '=' + code
    }
    const norm = (f) => f.replace(/\s+/g, '')

    it.each([
        '=SUM(A1:A10)',
        '=IF(A1>10,"Above","Within")',
        '=LOG10(100)+BIN2DEC("101")',
        '=(A1+B1)*C1',
        '=-A1',
        '=--A1',
        '=A1-(B1-C1)',
        '=SUM(A1,,B1)',
        '=LAMBDA(x,x+1)(5)',
        '=Sheet2!A1+Sales[Amount]',
        '=A1%',
        '=IF(A1,TRUE,#N/A)',
        '=SUM({1,2;3,4})',
        '="He said ""hi"""',
        '=SI(A1>1,"a","b")',
    ])('%s', (f) => {
        const expected = f === '=SI(A1>1,"a","b")' ? '=IF(A1>1,"a","b")' : f
        expect(norm(roundTrip(f))).toBe(norm(expected))
    })

    it('uses the configured separator without touching commas inside text', () => {
        useAppStore.setState({ separator: ';' })
        expect(norm(roundTrip('=IF(A1,"a,b","c")'))).toBe('=IF(A1;"a,b";"c")')
    })

    it('writes Spanish names when the formula core is ES', () => {
        useAppStore.setState({ separator: ';', language: 'ES' })
        expect(norm(roundTrip('=IF(A1,1,2)'))).toBe('=SI(A1;1;2)')
    })

    it('adds parentheses when operator blocks are nested', () => {
        // Build (A1 + B1) * C1 visually, without a Brackets block
        const mul = ws.newBlock('excel_op'); mul.setFieldValue('*', 'OP')
        const add = ws.newBlock('excel_op'); add.setFieldValue('+', 'OP')
        const a = ws.newBlock('excel_reference'); a.setFieldValue('A1', 'RANGE')
        const b = ws.newBlock('excel_reference'); b.setFieldValue('B1', 'RANGE')
        const c = ws.newBlock('excel_reference'); c.setFieldValue('C1', 'RANGE')
        add.getInput('A').connection.connect(a.outputConnection)
        add.getInput('B').connection.connect(b.outputConnection)
        mul.getInput('A').connection.connect(add.outputConnection)
        mul.getInput('B').connection.connect(c.outputConnection)
        javascriptGenerator.init(ws)
        expect(norm(javascriptGenerator.blockToCode(mul)[0])).toBe('(A1+B1)*C1')
    })
})

describe('xlsx file formulas', () => {
    it('adds _xlfn./_xlpm. prefixes and normalises separators', () => {
        expect(toFileFormula('=LET(x;1;x+XLOOKUP(A1;B:B;C:C))'))
            .toBe('_xlfn.LET(_xlpm.x,1,_xlpm.x+_xlfn.XLOOKUP(A1,B:B,C:C))')
        expect(toFileFormula('=LAMBDA(a,b,a*b)(2,3)')).toBe('_xlfn.LAMBDA(_xlpm.a,_xlpm.b,_xlpm.a*_xlpm.b)(2,3)')
        expect(toFileFormula('=FILTER(A1:A9,A1:A9>0)')).toBe('_xlfn._xlws.FILTER(A1:A9,A1:A9>0)')
        expect(toFileFormula('=SUM(A1:A3)')).toBe('SUM(A1:A3)')
    })
    it('translates Spanish names and leaves strings alone', () => {
        expect(toFileFormula('=SI(A1>1;"a;b";BUSCARV(A1;B:C;2;FALSO))')).toBe('IF(A1>1,"a;b",VLOOKUP(A1,B:C,2,FALSE))')
    })
    it('round-trips through the file format', () => {
        const f = '=LET(x,1,x+_xlfnfake)'
        expect(fromFileFormula(toFileFormula(f))).toBe(f)
        expect(fromFileFormula('_xlfn.XLOOKUP(A1,"_xlfn.",B1)')).toBe('=XLOOKUP(A1,"_xlfn.",B1)')
    })
})

describe('xlsx export / import through ExcelJS', () => {
    it('writes prefixed formulas and reads them back clean', async () => {
        const { generateExcelFile, parseExcelFile } = await import('@/lib/excelService')
        const ExcelJS = (await import('exceljs')).default

        const blob = await generateExcelFile([
            { name: 'Calc', rows: [['=LET(x;2;x*XLOOKUP(1;{1};{3}))', 'mail@example.com', '=CONCAT("a@b";"c")']] },
        ])
        const buffer = await blob.arrayBuffer()

        // What Excel will see inside the file
        const wb = new ExcelJS.Workbook()
        await wb.xlsx.load(buffer)
        const cell = wb.getWorksheet('Calc').getCell('A1')
        expect(cell.formula).toBe('_xlfn.LET(_xlpm.x,2,_xlpm.x*_xlfn.XLOOKUP(1,{1},{3}))')

        // Add a date and rich text, then import as the app would
        const ws = wb.getWorksheet('Calc')
        ws.getCell('D1').value = new Date(Date.UTC(2024, 0, 1))
        ws.getCell('E1').value = { richText: [{ text: 'Hello ' }, { text: 'World' }] }
        const reBuffer = await wb.xlsx.writeBuffer()

        const { sheets } = await parseExcelFile({ arrayBuffer: async () => reBuffer })
        const row = sheets[0].rows[0]
        expect(row[0]).toBe('=LET(x,2,x*XLOOKUP(1,{1},{3}))')
        expect(row[1]).toBe('mail@example.com')
        expect(row[2]).toBe('=CONCAT("a@b","c")')
        expect(row[3]).toBe('45292') // Excel serial for 2024-01-01
        expect(row[4]).toBe('Hello World')
    })
})

// ---------------------------------------------------------------------------
// Evaluator: functions other apps rely on (raw values via evaluateFormulaValue)
// ---------------------------------------------------------------------------
import { evaluateFormulaValue } from '@/lib/formula-engine/evaluator'
import { EXCEL_FORMULAS, EXCEL_MODERN_FUNCTIONS } from '@/lib/excel/formulas'
import { readFormulaFromLocation } from '@/lib/utils/formulaUrl'
import { formatFormula } from '@/lib/utils/formulaUtils'
import { readFileSync } from 'node:fs'

const COLS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i))
// A1:C4 sample sheet: name, region, sales
const SHEET = {
    cols: COLS,
    rows: [
        ['Ana', 'North', '10'],
        ['Ben', 'South', '20'],
        ['ana', 'North', '30'],
        ['Cy', '', '40'],
    ],
}
const v = (f, ctx = SHEET) => evaluateFormulaValue(f, ctx)

describe('evaluator: rounding', () => {
    it('ROUND rounds half away from zero, with negative digits', () => {
        expect(v('=ROUND(2.5, 0)')).toBe(3)
        expect(v('=ROUND(-2.5, 0)')).toBe(-3)
        expect(v('=ROUND(1.005, 2)')).toBe(1.01)
        expect(v('=ROUND(1234.567, -2)')).toBe(1200)
    })
    it('ROUNDUP goes away from zero and ROUNDDOWN toward zero', () => {
        expect(v('=ROUNDUP(3.141, 2)')).toBe(3.15)
        expect(v('=ROUNDUP(-3.141, 1)')).toBe(-3.2)
        expect(v('=ROUNDDOWN(3.149, 2)')).toBe(3.14)
        expect(v('=ROUNDDOWN(-3.149, 1)')).toBe(-3.1)
        expect(v('=ROUNDUP(2.3*100, 0)')).toBe(230)
    })
})

describe('evaluator: logical', () => {
    it('IFERROR catches errors, also inside larger expressions', () => {
        expect(v('=IFERROR(1/0, "oops")')).toBe('oops')
        expect(v('=IFERROR(A1/0+1, -1)')).toBe(-1)
        expect(v('=IFERROR(5, 0)')).toBe(5)
    })
    it('IFS returns the first true branch, #N/A when none', () => {
        expect(v('=IFS(C1>15, "high", C1>5, "mid", TRUE, "low")')).toBe('mid')
        expect(v('=IFS(FALSE, 1)')).toBe('#N/A')
    })
    it('SWITCH matches values, text case-insensitively, with default', () => {
        expect(v('=SWITCH(2, 1, "one", 2, "two", "other")')).toBe('two')
        expect(v('=SWITCH("B", "a", 1, "b", 2)')).toBe(2)
        expect(v('=SWITCH(9, 1, "one", "other")')).toBe('other')
        expect(v('=SWITCH(9, 1, "one")')).toBe('#N/A')
    })
    it('AND / OR / NOT, ignoring text in ranges', () => {
        expect(v('=AND(TRUE, 1, C1>5)')).toBe(true)
        expect(v('=AND(TRUE, C1>50)')).toBe(false)
        expect(v('=OR(FALSE, C2=20)')).toBe(true)
        expect(v('=OR(A1:B2)')).toBe('#VALUE!')
        expect(v('=AND(C1:C4)')).toBe(true)
        expect(v('=NOT(C1>5)')).toBe(false)
        expect(v('=NOT(0)')).toBe(true)
    })
})

describe('evaluator: aggregation', () => {
    it('SUMPRODUCT multiplies arrays, including boolean masks', () => {
        expect(v('=SUMPRODUCT({1,2,3}, {4,5,6})')).toBe(32)
        expect(v('=SUMPRODUCT((B1:B4="North")*C1:C4)')).toBe(40)
        expect(v('=SUMPRODUCT(C1:C2, C1:C3)')).toBe('#VALUE!')
    })
    it('COUNTA counts non-blank cells and values', () => {
        expect(v('=COUNTA(A1:C4)')).toBe(11)
        expect(v('=COUNTA(1, "x", FALSE)')).toBe(3)
    })
    it('AVERAGEIFS averages with several criteria, wildcards and operators', () => {
        expect(v('=AVERAGEIFS(C1:C4, B1:B4, "North")')).toBe(20)
        expect(v('=AVERAGEIFS(C1:C4, A1:A4, "a*", C1:C4, ">15")')).toBe(30)
        expect(v('=AVERAGEIFS(C1:C4, B1:B4, "<>North")')).toBe(30)
        expect(v('=AVERAGEIFS(C1:C4, B1:B4, "West")')).toBe('#DIV/0!')
    })
})

describe('evaluator: dynamic arrays', () => {
    it('UNIQUE removes duplicates (case-insensitive), by column and exactly once', () => {
        expect(v('=UNIQUE(B1:B3)')).toEqual([['North'], ['South']])
        expect(v('=UNIQUE(A1:A3)')).toEqual([['Ana'], ['Ben']])
        expect(v('=UNIQUE({1,2,1})')).toEqual([[1, 2, 1]])
        expect(v('=UNIQUE({1,2,1}, TRUE)')).toEqual([[1, 2]])
        expect(v('=UNIQUE({1;2;1;3}, FALSE, TRUE)')).toEqual([[2], [3]])
    })
    it('SORT sorts by a column, ascending or descending, stable', () => {
        expect(v('=SORT({3;1;2})')).toEqual([[1], [2], [3]])
        expect(v('=SORT(A1:C4, 3, -1)')).toEqual([['Cy', null, 40], ['ana', 'North', 30], ['Ben', 'South', 20], ['Ana', 'North', 10]])
        expect(v('=SORT({"b",2;"a",1;"c",3})')).toEqual([['a', 1], ['b', 2], ['c', 3]])
        expect(v('=SORT({3,1,2}, 1, 1, TRUE)')).toEqual([[1, 2, 3]])
        expect(v('=SORT({1;2}, 5)')).toBe('#VALUE!')
    })
    it('SEQUENCE builds rows x columns with start and step', () => {
        expect(v('=SEQUENCE(3)')).toEqual([[1], [2], [3]])
        expect(v('=SEQUENCE(2, 3, 10, 5)')).toEqual([[10, 15, 20], [25, 30, 35]])
        expect(v('=SUM(SEQUENCE(100))')).toBe(5050)
    })
    it('VSTACK and HSTACK append arrays, padding with #N/A', () => {
        expect(v('=VSTACK({1,2}, {3,4;5,6})')).toEqual([[1, 2], [3, 4], [5, 6]])
        expect(v('=VSTACK({1}, {2,3})')).toEqual([[1, '#N/A'], [2, 3]])
        expect(v('=HSTACK({1;2}, {3;4})')).toEqual([[1, 3], [2, 4]])
        expect(v('=HSTACK({1;2}, 9)')).toEqual([[1, 9], [2, '#N/A']])
    })
    it('array arithmetic broadcasts like Excel', () => {
        expect(v('={1,2,3}*2')).toEqual([[2, 4, 6]])
        expect(v('={1;2}+{10,20}')).toEqual([[11, 21], [12, 22]])
    })
})

describe('evaluator: LAMBDA helpers', () => {
    it('MAP applies a LAMBDA to each value (and to several arrays)', () => {
        expect(v('=MAP({1,2,3}, LAMBDA(x, x*10))')).toEqual([[10, 20, 30]])
        expect(v('=MAP({1,2}, {3,4}, LAMBDA(a, b, a+b))')).toEqual([[4, 6]])
        expect(v('=MAP(C1:C2, LAMBDA(x, IF(x>15, "big", "small")))')).toEqual([['small'], ['big']])
    })
    it('REDUCE accumulates, with or without an initial value', () => {
        expect(v('=REDUCE(0, C1:C4, LAMBDA(acc, x, acc + x))')).toBe(100)
        expect(v('=REDUCE(1, {1,2,3,4}, LAMBDA(acc, x, acc * x))')).toBe(24)
        expect(v('=REDUCE(, {1,2,3}, LAMBDA(a, x, a + x))')).toBe(6)
    })
    it('BYROW applies a LAMBDA or a function name to each row', () => {
        expect(v('=BYROW({1,2;3,4}, LAMBDA(r, SUM(r)))')).toEqual([[3], [7]])
        expect(v('=BYROW({1,2;3,4}, MAX)')).toEqual([[2], [4]])
    })
    it('LAMBDA helpers accept Spanish names', () => {
        expect(v('=SUMA(MAP({1,2}, LAMBDA(x, x*2)))')).toBe(6)
        expect(v('=REDONDEAR(2.5, 0)')).toBe(3)
        expect(v('=SI.ERROR(1/0, 7)')).toBe(7)
    })
})

describe('evaluator: text', () => {
    it('TEXTJOIN joins values, optionally skipping empty ones', () => {
        expect(v('=TEXTJOIN(", ", TRUE, A1:A4)')).toBe('Ana, Ben, ana, Cy')
        expect(v('=TEXTJOIN("-", TRUE, B1:B4)')).toBe('North-South-North')
        expect(v('=TEXTJOIN("-", FALSE, B1:B4)')).toBe('North-South-North-')
        expect(v('=TEXTJOIN("", TRUE, 1, TRUE, "x")')).toBe('1TRUEx')
    })
    it('evaluateFormula (grid display) still shows the top-left value and TRUE/FALSE', () => {
        expect(evaluateFormula('=SORT({3;1;2})', SHEET)).toBe(1)
        expect(evaluateFormula('=AND(TRUE, TRUE)', SHEET)).toBe('TRUE')
        expect(evaluateFormula('=A1=0', { cols: COLS, rows: [] })).toBe('TRUE')
    })
})

describe('catalog (EXCEL_FORMULAS)', () => {
    const NEW = 'MAP REDUCE SCAN BYROW BYCOL MAKEARRAY ISOMITTED VSTACK HSTACK WRAPROWS WRAPCOLS EXPAND GROUPBY PIVOTBY PERCENTOF TRIMRANGE REGEXTEST REGEXEXTRACT REGEXREPLACE IMAGE SEQUENCE RANDARRAY TRANSLATE DETECTLANGUAGE STOCKHISTORY FIELDVALUE SWITCH FORECAST.ETS CEILING.MATH FLOOR.MATH SUMPRODUCT ISEVEN ISODD ERROR.TYPE PERCENTRANK.INC COVARIANCE.S SLN COMBIN BASE DECIMAL ROMAN ARABIC FORECAST.ETS.CONFINT FORECAST.ETS.SEASONALITY FORECAST.ETS.STAT PERCENTRANK.EXC COVARIANCE.P SYD COMBINA'.split(' ')
    const byName = new Map(EXCEL_FORMULAS.map(f => [f.name, f]))

    it('has every new function, with all fields, and no duplicates', () => {
        expect(EXCEL_FORMULAS.length).toBe(421)
        expect(byName.size).toBe(EXCEL_FORMULAS.length)
        for (const name of NEW) {
            const f = byName.get(name)
            expect(f, name).toBeDefined()
            for (const key of ['name', 'name_es', 'category', 'minArgs', 'description', 'syntax', 'returns', 'argTypes', 'example']) {
                expect(f[key], `${name}.${key}`).toBeDefined()
            }
            expect(f.syntax.startsWith(`${name}(`), name).toBe(true)
            expect(() => ast(f.example), `${name} example parses`).not.toThrow()
        }
    })
    it('uses the official Spanish names from Excel', () => {
        const es = (n) => byName.get(n).name_es
        expect(es('MAKEARRAY')).toBe('ARCHIVOMAKEARRAY')
        expect(es('VSTACK')).toBe('APILARV')
        expect(es('SWITCH')).toBe('CAMBIAR')
        expect(es('SUMPRODUCT')).toBe('SUMAPRODUCTO')
        expect(es('DECIMAL')).toBe('CONV.DECIMAL')
        expect(es('MAP')).toBe('MAP')
        expect(es('PERCENTRANK.EXC')).toBe('RANGO.PERCENTIL.EXC')
        expect(es('COVARIANCE.P')).toBe('COVARIANCE.P')
        expect(es('SUMIFS')).toBe('SUMAR.SI.CONJUNTO')
        expect(es('XLOOKUP')).toBe('BUSCARX')
        expect(es('FILTER')).toBe('FILTRAR')
        expect(es('SEQUENCE')).toBe('SECUENCIA')
        expect(es('TEXTSPLIT')).toBe('DIVIDIRTEXTO')
        // corrected existing entries
        expect(es('TIME')).toBe('NSHORA')
        expect(es('HOUR')).toBe('HORA')
        expect(es('TEXTAFTER')).toBe('TEXTODESPUES')
        expect(es('RSQ')).toBe('COEFICIENTE.R2')
        const spanish = EXCEL_FORMULAS.map(f => f.name_es)
        expect(new Set(spanish).size).toBe(spanish.length)
    })
    it('marks the newer functions as _xlfn. future functions for xlsx files', () => {
        for (const name of ['MAP', 'TRANSLATE', 'DETECTLANGUAGE', 'STOCKHISTORY', 'SWITCH']) {
            expect(EXCEL_MODERN_FUNCTIONS).toContain(name)
        }
        expect(toFileFormula('=TRANSLATE(A1, "en", "es")')).toBe('_xlfn.TRANSLATE(A1, "en", "es")')
    })
})

describe('open with a formula in the address', () => {
    const enc = encodeURIComponent
    it('reads #formula= and ?formula=, hash first', () => {
        expect(readFormulaFromLocation({ hash: `#formula=${enc('=SUM(A1:A3)+1')}` })).toBe('=SUM(A1:A3)+1')
        expect(readFormulaFromLocation({ search: `?formula=${enc('=IF(A1>1,"a+b","c")')}` })).toBe('=IF(A1>1,"a+b","c")')
        expect(readFormulaFromLocation({ hash: `#x=1&formula=${enc('=A1')}`, search: `?formula=${enc('=B1')}` })).toBe('=A1')
    })
    it('adds the leading "=" when missing', () => {
        expect(readFormulaFromLocation({ hash: `#formula=${enc('MAX(1,2)')}` })).toBe('=MAX(1,2)')
    })
    it('ignores invalid input quietly', () => {
        expect(readFormulaFromLocation({ hash: '#formula=%E0%A4%A' })).toBeNull()
        expect(readFormulaFromLocation({ hash: `#formula=${enc('=SUM(1,')}` })).toBeNull()
        expect(readFormulaFromLocation({ hash: '#formula=' })).toBeNull()
        expect(readFormulaFromLocation({ hash: '#other=1', search: '' })).toBeNull()
        expect(readFormulaFromLocation({ hash: `#formula=${'1'.repeat(9000)}` })).toBeNull()
        expect(readFormulaFromLocation(undefined)).toBeNull()
    })
})

describe('engine files run without a browser (used by WAI in JavaScriptCore)', () => {
    const files = [
        'src/lib/formula-engine/lexer.js',
        'src/lib/formula-engine/parser.js',
        'src/lib/formula-engine/evaluator.js',
        'src/lib/excel/formulas.js',
        'src/lib/utils/formulaUtils.js',
    ]
    it('have no Blockly, React, DOM or window dependencies', () => {
        for (const file of files) {
            const src = readFileSync(file, 'utf8')
            for (const line of src.split('\n').filter(l => /^\s*import\b|require\(/.test(l))) {
                expect(line, `${file}: ${line}`).toMatch(/from '\.{1,2}\/[\w/-]+\.js'/)
            }
            expect(src, file).not.toMatch(/\b(window|document|navigator|localStorage)\./)
        }
    })
    it('keep the exported names WAI uses', () => {
        expect(typeof tokenize).toBe('function')
        expect(typeof parse).toBe('function')
        expect(typeof evaluateFormula).toBe('function')
        expect(Array.isArray(EXCEL_FORMULAS)).toBe(true)
        expect(typeof formatFormula).toBe('function')
    })
})
