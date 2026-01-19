/**
 * I use this to format Excel formulas for better readability.
 * It adds line breaks and indentation for nested functions.
 */
export function formatFormula(formula) {
    if (!formula || typeof formula !== 'string') return formula

    let clean = formula.replace(/\s+/g, ' ').trim()
    let result = ''
    let indentLevel = 0
    let inString = false
    const TAB = '    ' // Standard 4-space indent

    let contextStack = [] // { name: string, argIndex: number }

    for (let i = 0; i < clean.length; i++) {
        const char = clean[i]

        if (char === '"') { inString = !inString; result += char; continue; }
        if (inString) { result += char; continue; }

        if (char === '(') {
            indentLevel++
            const prevWord = getPreviousWord(clean, i)
            contextStack.push({ name: prevWord, argIndex: 0 })

            result += char

            // For block functions, newline immediately
            if (['LAMBDA', 'LET'].includes(prevWord)) {
                result += '\n' + TAB.repeat(indentLevel)
            }
        }
        else if (char === ')') {
            if (contextStack.length > 0) contextStack.pop();
            indentLevel = Math.max(0, indentLevel - 1)

            // Closing parenthesis:
            // I'll put it on a new line aligned with the start if I'm closing a block.
            if (result[result.length - 1] !== '(') {
                result += '\n' + TAB.repeat(indentLevel) + char
            } else {
                result += char
            }
        }
        else if (char === ',' || char === ';') {
            result += char // Write the separator

            let doNewline = true

            if (contextStack.length > 0) {
                const ctx = contextStack[contextStack.length - 1]
                ctx.argIndex++

                // Special handling for LET pairing
                if (ctx.name === 'LET') {
                    // argIndex is now the index of the argument FOLLOWING this comma.
                    // 0 (name) -> comma -> 1 (value). I want SPACE.
                    // 1 (value) -> comma -> 2 (name). I want NEWLINE.

                    // So if I am transitioning TO an ODD index (1, 3, 5), it means I just finished an EVEN (name).
                    // ctx.argIndex is the NEXT argument index.

                    // If NEXT is ODD (1, 3...), I want a space.
                    // If NEXT is EVEN (2, 4...), I want a newline.

                    if (ctx.argIndex % 2 !== 0) {
                        doNewline = false
                    }
                }
            }

            if (doNewline) {
                result += '\n' + TAB.repeat(indentLevel)
            } else {
                result += ' '
            }

            if (clean[i + 1] === ' ') i++
        }
        else {
            result += char
        }
    }
    return result.trim()
}

function getPreviousWord(str, index) {
    let i = index - 1
    while (i >= 0 && /\s/.test(str[i])) i--
    const end = i + 1
    while (i >= 0 && /[A-Z0-9_]/.test(str[i])) i--
    return str.slice(i + 1, end).toUpperCase()
}

/**
 * This is my simplified formula formatter - it just adds spaces for basic readability.
 */
export function formatFormulaSimple(formula) {
    if (!formula || typeof formula !== 'string') return formula

    // Add spaces after commas and semicolons
    let formatted = formula.replace(/([,;])/g, '$1 ')

    // Remove double spaces
    formatted = formatted.replace(/\s+/g, ' ')

    return formatted.trim()
}

/**
 * I've implemented this check to see if inserting a formula at a given cell would create a circular reference.
 */
export function checkCircularReference(formula, targetRow, targetCol, gridData) {
    if (!formula || !gridData) {
        return { hasCircular: false, message: '' }
    }

    // Extract cell references from the formula
    const cellRefPattern = /\$?[A-Z]+\$?\d+/g
    const rangePattern = /\$?[A-Z]+\$?\d+:\$?[A-Z]+\$?\d+/g

    const targetCellRef = columnToLetter(targetCol) + (targetRow + 1)

    // Get all cell references in the formula
    const references = []

    // Extract range references
    const ranges = formula.match(rangePattern) || []
    ranges.forEach(range => {
        const [start, end] = range.split(':')
        const cells = expandRange(start, end)
        references.push(...cells)
    })

    // Extract individual cell references (excluding those already in ranges)
    const individualRefs = formula.match(cellRefPattern) || []
    individualRefs.forEach(ref => {
        // Remove $ signs for comparison
        const cleanRef = ref.replace(/\$/g, '')
        if (!references.includes(cleanRef)) {
            references.push(cleanRef)
        }
    })

    // Check if the target cell is referenced in the formula
    if (references.some(ref => ref === targetCellRef)) {
        return {
            hasCircular: true,
            message: `Circular reference detected: Formula references cell ${targetCellRef} where it will be placed`
        }
    }

    // Deep check: Check if any referenced cells contain formulas that reference the target cell
    // This is a simplified check - a full implementation would need recursive dependency tracking
    for (const ref of references) {
        const { row, col } = cellRefToPosition(ref)
        if (row >= 0 && col >= 0 && gridData[row] && gridData[row][col]) {
            const cellValue = gridData[row][col]
            if (typeof cellValue === 'string' && cellValue.startsWith('=')) {
                // This cell has a formula - check if it references our target
                if (cellValue.includes(targetCellRef)) {
                    return {
                        hasCircular: true,
                        message: `Potential circular reference: Cell ${ref} references ${targetCellRef}`
                    }
                }
            }
        }
    }

    return { hasCircular: false, message: '' }
}

/**
 * Convert column number to letter (0 -> A, 1 -> B, etc.)
 */
function columnToLetter(col) {
    let letter = ''
    let num = col

    while (num >= 0) {
        letter = String.fromCharCode(65 + (num % 26)) + letter
        num = Math.floor(num / 26) - 1
    }

    return letter
}

/**
 * Convert cell reference to position
 * @param {string} ref - Cell reference like "A1" or "$A$1"
 * @returns {Object} { row, col }
 */
function cellRefToPosition(ref) {
    const cleanRef = ref.replace(/\$/g, '')
    const match = cleanRef.match(/^([A-Z]+)(\d+)$/)

    if (!match) return { row: -1, col: -1 }

    const colStr = match[1]
    const rowStr = match[2]

    // Convert column letters to number
    let col = 0
    for (let i = 0; i < colStr.length; i++) {
        col = col * 26 + (colStr.charCodeAt(i) - 64)
    }
    col -= 1 // Convert to 0-based

    const row = parseInt(rowStr) - 1 // Convert to 0-based

    return { row, col }
}

/**
 * Expand a range reference to individual cells
 * @param {string} start - Start cell like "A1"
 * @param {string} end - End cell like "B5"
 * @returns {string[]} Array of cell references
 */
function expandRange(start, end) {
    const startPos = cellRefToPosition(start)
    const endPos = cellRefToPosition(end)

    const cells = []

    for (let row = startPos.row; row <= endPos.row; row++) {
        for (let col = startPos.col; col <= endPos.col; col++) {
            cells.push(columnToLetter(col) + (row + 1))
        }
    }

    return cells
}
