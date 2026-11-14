import ExcelJS from 'exceljs'
import { toFileFormula, fromFileFormula } from './excel/fileFormula'

const EXCEL_EPOCH_OFFSET = 25569 // days between 1899-12-30 and 1970-01-01
const MS_PER_DAY = 24 * 60 * 60 * 1000

/** JS Date -> Excel serial number (what Excel itself stores for dates) */
const toExcelSerial = (date) => date.getTime() / MS_PER_DAY + EXCEL_EPOCH_OFFSET

/** Converts any ExcelJS cell value into the plain string the grid stores. */
function cellValueToString(value) {
    if (value === null || value === undefined) return ''
    if (value instanceof Date) return String(Math.round(toExcelSerial(value) * 1e6) / 1e6)
    if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
    if (typeof value !== 'object') return String(value)

    if (Array.isArray(value.richText)) return value.richText.map(r => r.text).join('')
    if (value.error) return value.error // e.g. #N/A
    if (value.text !== undefined) return typeof value.text === 'object' ? cellValueToString(value.text) : String(value.text) // hyperlinks
    if (value.result !== undefined) return cellValueToString(value.result)
    return ''
}

/**
 * Parses uploaded Excel files and extracts data from all worksheets.
 */
export const parseExcelFile = async (file) => {
    try {
        const arrayBuffer = await file.arrayBuffer()
        const workbook = new ExcelJS.Workbook()
        await workbook.xlsx.load(arrayBuffer)

        const sheets = []

        workbook.eachSheet((worksheet) => {
            const rows = []
            const colCount = worksheet.columnCount

            worksheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
                const rIndex = rowNumber - 1
                while (rows.length < rIndex) rows.push([])

                const rowData = []
                for (let c = 1; c <= Math.max(colCount, 100); c++) {
                    const cell = row.getCell(c)
                    let val = ''
                    if (cell.formula) {
                        // Remove the file-format prefixes (_xlfn., _xlpm., ...) outside strings
                        val = fromFileFormula(cell.formula)
                    } else {
                        val = cellValueToString(cell.value)
                    }
                    rowData.push(val)
                }
                rows[rIndex] = rowData
            })

            sheets.push({
                name: worksheet.name,
                rows: rows
            })
        })

        return { sheets }

    } catch (error) {
        console.error("Error parsing the Excel file:", error)
        throw error
    }
}

/**
 * Generates an XLSX file from grid data, defaulting to multiple sheet support.
 */
export const generateExcelFile = async (inputData) => {
    try {
        const workbook = new ExcelJS.Workbook()
        let data = Array.isArray(inputData) ? inputData : []

        // Handle legacy single-sheet input
        if (data.length > 0 && Array.isArray(data[0])) {
            data = [{ name: 'Sheet1', rows: data }]
        }

        data.forEach((sheet, idx) => {
            const sheetName = (sheet.name || `Sheet${idx + 1}`).replace(/[*?:/\\[\]]/g, '').substring(0, 31)
            const worksheet = workbook.addWorksheet(sheetName || `Sheet${idx + 1}`)
            const rows = sheet.rows || []

            rows.forEach((row, rIndex) => {
                const worksheetRow = worksheet.getRow(rIndex + 1)
                if (!Array.isArray(row)) return

                row.forEach((cellValue, cIndex) => {
                    const cell = worksheetRow.getCell(cIndex + 1)
                    if (cellValue === null || cellValue === undefined || cellValue === '') return

                    if (typeof cellValue === 'string' && cellValue.startsWith('=')) {
                        // English names, "," separators and _xlfn./_xlpm. prefixes, as Excel expects
                        cell.value = { formula: toFileFormula(cellValue) }
                    } else {
                        const numValue = parseFloat(cellValue)
                        if (!isNaN(numValue) && isFinite(cellValue)) {
                            cell.value = numValue
                        } else {
                            cell.value = cellValue
                        }
                    }
                })
            })
        })

        const buffer = await workbook.xlsx.writeBuffer()
        return new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })

    } catch (error) {
        console.error("Error generating the Excel file:", error)
        throw error
    }
}
