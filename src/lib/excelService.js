import ExcelJS from 'exceljs'
import { EXCEL_MODERN_FUNCTIONS } from './excel/formulas'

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
                        // Clean up Excel's internal namespaces and implicit intersection operators (@).
                        const cleanFormula = cell.formula.replace(/_xlfn\./g, '').replace(/_xlpm\./g, '').replace(/@/g, '')
                        val = '=' + cleanFormula
                    } else if (cell.value !== null && cell.value !== undefined) {
                        if (typeof cell.value === 'object') {
                            if (cell.value.text) val = cell.value.text
                            else if (cell.value.result) val = String(cell.value.result)
                            else val = JSON.stringify(cell.value)
                        } else {
                            val = String(cell.value)
                        }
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
                        let formula = cellValue.substring(1)

                        // Semicolon normalization
                        const parts = formula.split('"')
                        formula = parts.map((p, i) => i % 2 === 0 ? p.replace(/;/g, ',') : p).join('"')

                        // Avoid prefixing for now to ensure stability.
                        cell.value = { formula }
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
