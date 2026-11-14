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
