import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { flushSync } from 'react-dom'
import { X, Table as TableIcon, Upload, FilePlus, ShieldCheck, MoreHorizontal, Trash2, Plus, ChevronLeft, ChevronRight, ChevronUp, Search, LayoutGrid, Edit2, Tag } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '@/store/useAppStore'
import { evaluateFormula } from '@/lib/formula-engine/evaluator'
import { parseExcelFile, generateExcelFile } from '@/lib/excelService'

const HEADER_SIZE = 26
const DEFAULT_COL_WIDTH = 80
const DEFAULT_ROW_HEIGHT = 24
const GRID_ROWS = 1000
const GRID_COLS = 100

const isTextEditor = (el) => el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA'

const blankRows = () => Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(''))

export default function CellsGrid({ onClose, width = 450, onWidthChange, onCellSelect, onSelectionChange, isLeft = false, onToggleRangeModal }) {
    const gridData = useAppStore(state => state.gridData)
    const setGridData = useAppStore(state => state.setGridData)
    const removeNamedRange = useAppStore(state => state.removeNamedRange)
    const namedRanges = useAppStore(state => state.namedRanges) || []
    const highlightedReference = useAppStore(state => state.highlightedReference)
    const gridRef = useRef(null)
    const inputRef = useRef(null)
    const fileInputRef = useRef(null)
    const isResizing = useRef(false)

    // Track state for the named range toolbar
    const [rangeSearch, setRangeSearch] = useState('')
    const [isRangeListOpen, setIsRangeListOpen] = useState(false)
    const [rangeToDelete, setRangeToDelete] = useState(null)
    const searchRef = useRef(null)
    const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 })

    useEffect(() => {
        if (isRangeListOpen && searchRef.current) {
            const rect = searchRef.current.getBoundingClientRect()
            setDropdownPos({
                top: rect.bottom + 4,
                left: rect.left
            })
        }
    }, [isRangeListOpen])

    // Filter ranges based on the search input
    const filteredRanges = useMemo(() => namedRanges?.filter(r =>
        r.name.toLowerCase().includes(rangeSearch.toLowerCase())
    ) || [], [namedRanges, rangeSearch])

    // Manage sheet state
    const sheets = useAppStore(state => state.sheets)
    const setSheets = useAppStore(state => state.setSheets)
    const activeSheetIndex = useAppStore(state => state.activeSheetIndex)
    const setActiveSheetIndex = useAppStore(state => state.setActiveSheetIndex)
    const [isSheetListOpen, setIsSheetListOpen] = useState(false)
    const [sheetSearch, setSheetSearch] = useState('')
    const [renamingSheetIndex, setRenamingSheetIndex] = useState(null)

    // Helper to parse reference strings like "A1" or "A1:B2" into coordinates
    const parsedHighlight = useMemo(() => {
        if (!highlightedReference || typeof highlightedReference !== 'string') return null

        // Remove $ signs
        const cleanRef = highlightedReference.replace(/\$/g, '').toUpperCase()

        const parseCell = (cellStr) => {
            const match = cellStr.match(/^([A-Z]+)([0-9]+)$/)
            if (!match) return null
            const colStr = match[1]
            const rowStr = match[2]

            // Col "A" -> 0, "AA" -> 26
            let col = 0
            for (let i = 0; i < colStr.length; i++) {
                col = col * 26 + (colStr.charCodeAt(i) - 64)
            }
            col -= 1 // 0-indexed

            const row = parseInt(rowStr) - 1 // 0-indexed
            return { row, col }
        }

        const parts = cleanRef.split(':')
        const start = parseCell(parts[0])
        if (!start) return null

        const end = parts[1] ? parseCell(parts[1]) : start
        if (!end) return null

        return {
            minR: Math.min(start.row, end.row),
            maxR: Math.max(start.row, end.row),
            minC: Math.min(start.col, end.col),
            maxC: Math.max(start.col, end.col)
        }
    }, [highlightedReference])

    const handleFileImport = async (e) => {
        const file = e.target.files?.[0]
        if (!file) return

        try {
            const { sheets: importedSheets } = await parseExcelFile(file)

            // Normalize rows for the grid size
            const normalizeRows = (rawRows) => {
                return Array.from({ length: GRID_ROWS }, (_, r) => {
                    const rowData = rawRows[r] || []
                    return Array.from({ length: GRID_COLS }, (_, c) => rowData[c] || '')
                })
            }

            // Tell the user if part of the workbook doesn't fit in the simulator grid
            const truncated = importedSheets.filter(s =>
                s.rows.length > GRID_ROWS ||
                s.rows.some(r => r && r.slice(GRID_COLS).some(v => v !== '' && v != null))
            )
            if (truncated.length) {
                alert(`Note: the grid holds ${GRID_ROWS} rows × ${GRID_COLS} columns (A–CV).\n` +
                    `Data outside that area was not loaded in: ${truncated.map(s => s.name).join(', ')}`)
            }

            const processedSheets = importedSheets.map(s => ({
                ...s,
                rows: normalizeRows(s.rows)
            }))

            setSheets(processedSheets)
            setActiveSheetIndex(0)

            // Load first sheet
            setGridData({ ...gridData, rows: processedSheets[0].rows })

        } catch (error) {
            console.error(error)
            alert("Import failed: " + error.message)
        }

        // Reset
        if (fileInputRef.current) fileInputRef.current.value = ''
    }

    const switchSheet = (index) => {
        if (index === activeSheetIndex) return

        // 1. Save current grid state to the previous sheet
        setSheets(prev => {
            const newSheets = [...prev]
            newSheets[activeSheetIndex] = {
                ...newSheets[activeSheetIndex],
                rows // Save current edits (falls back to the blank grid if nothing was typed yet)
            }
            return newSheets
        })

        // 2. Load the new sheet
        const nextSheet = sheets[index]
        setGridData({ ...gridData, rows: nextSheet.rows?.length ? nextSheet.rows : blankRows() })
        setActiveSheetIndex(index)
    }

    const handleAddSheet = () => {
        try {
            // Ensure activeSheetIndex is valid
            const safeActiveIndex = (activeSheetIndex >= 0 && activeSheetIndex < sheets.length) ? activeSheetIndex : 0

            // 2. Sync current work
            const currentRows = rows
            const updatedSheets = [...sheets]

            if (updatedSheets[safeActiveIndex]) {
                updatedSheets[safeActiveIndex] = { ...updatedSheets[safeActiveIndex], rows: currentRows }
            }

            // 3. Smart Name Generation
            let counter = sheets.length + 1
            let newName = `Sheet${counter}`
            const existingNames = new Set(sheets.map(s => s.name.toLowerCase()))
            while (existingNames.has(newName.toLowerCase())) {
                counter++
                newName = `Sheet${counter}`
            }

            // 4. Create New Sheet
            const newSheet = { name: newName, rows: blankRows() }

            const finalSheets = [...updatedSheets, newSheet]

            setSheets(finalSheets)

            // 5. Update Active State
            const newIndex = finalSheets.length - 1
            setActiveSheetIndex(newIndex)
            setGridData({ ...gridData, rows: newSheet.rows })

            // 6. Trigger UI
            setIsSheetListOpen(true)
            setRenamingSheetIndex(newIndex)
            setSheetSearch('')

        } catch (e) {
            console.error("Add Sheet Failed:", e)
            alert("Could not add sheet: " + e.message)
        }
    }

    const handleRenameSheet = (index, newName) => {
        const trimmed = newName.trim()

        // If empty, simple cancel edit (revert to old name)
        if (!trimmed) {
            setRenamingSheetIndex(null)
            return
        }

        // Validation: Unique Name
        const isDuplicate = sheets.some((s, i) => i !== index && s.name.toLowerCase() === trimmed.toLowerCase())
        if (isDuplicate) {
            // Show alert for data integrity.
            alert(`Sheet name "${trimmed}" already exists.`)
            return // Stay in edit mode
        }

        setSheets(sheets.map((s, i) => (i === index ? { ...s, name: trimmed } : s)))
        setRenamingSheetIndex(null)
    }

    const handleRemoveSheet = (e, index) => {
        e.stopPropagation() // Stop propagation to avoid switching during delete.

        if (sheets.length <= 1) {
            alert("Workbook must contain at least one visible sheet.")
            return
        }

        const sheetName = sheets[index].name
        if (!confirm(`Delete "${sheetName}" ? `)) return

        // Keep the active sheet's unsaved edits before removing another sheet
        const synced = sheets.map((s, i) => (i === activeSheetIndex ? { ...s, rows } : s))
        const newSheets = synced.filter((_, i) => i !== index)
        setSheets(newSheets)

        // Adjust Active Index logic
        let newIndex = activeSheetIndex
        if (index === activeSheetIndex) {
            newIndex = Math.max(0, index - 1)
            setGridData({ ...gridData, rows: newSheets[newIndex].rows?.length ? newSheets[newIndex].rows : blankRows() })
        } else if (index < activeSheetIndex) {
            newIndex = activeSheetIndex - 1
        }
        setActiveSheetIndex(newIndex)
    }

    // I'm setting the default grid dimensions here
    const gridRows = GRID_ROWS
    const gridCols = GRID_COLS

    // Layout state variables
    const colWidths = useAppStore(state => state.colWidths)
    const setColWidths = useAppStore(state => state.setColWidths)
    const rowHeights = useAppStore(state => state.rowHeights)
    const setRowHeights = useAppStore(state => state.setRowHeights)
    const [formulaBarHeight, setFormulaBarHeight] = useState(36)

    // I need these to track resizing operations
    const [resizing, setResizing] = useState(null)
    const [resizeStart, setResizeStart] = useState(0)
    const [resizeStartSize, setResizeStartSize] = useState(0)

    // I use these to track the scroll position and viewport size
    const [scrollState, setScrollState] = useState({ top: 0, left: 0 })
    const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 })

    // State for managing selection and editing in the grid
    const [selectedCell, setSelectedCell] = useState({ row: 0, col: 0 })
    const [selectionRange, setSelectionRange] = useState(null) // { start: {row, col}, end: {row, col} }
    const [isDragging, setIsDragging] = useState(false)
    const [editingCell, setEditingCell] = useState(null)
    const [editValue, setEditValue] = useState('')
    const [exportStatus, setExportStatus] = useState('idle')

    // Helper to get the Excel-style column name (A, B, C...) from an index
    const getColumnName = useCallback((index) => {
        let name = ''
        let i = index
        while (i >= 0) {
            name = String.fromCharCode((i % 26) + 65) + name
            i = Math.floor(i / 26) - 1
        }
        return name
    }, [])

    const cols = useMemo(() => Array.from({ length: gridCols }, (_, i) => getColumnName(i)), [gridCols, getColumnName])
    const rows = useMemo(() => gridData?.rows || Array.from({ length: gridRows }, () => Array(gridCols).fill('')), [gridData?.rows, gridRows, gridCols])


    const getColWidth = (col) => colWidths[col] || DEFAULT_COL_WIDTH
    const getRowHeight = (row) => rowHeights[row] || DEFAULT_ROW_HEIGHT

    // Offset calculations for absolute positioning
    const colOffsets = useMemo(() => {
        const offsets = [0]
        for (let i = 0; i < gridCols; i++) {
            offsets.push(offsets[i] + getColWidth(i))
        }
        return offsets
    }, [colWidths, gridCols])

    const rowOffsets = useMemo(() => {
        const offsets = [0]
        for (let i = 0; i < gridRows; i++) {
            offsets.push(offsets[i] + getRowHeight(i))
        }
        return offsets
    }, [rowHeights, gridRows])

    // Visible cells calculation
    const visibleSelection = useMemo(() => {
        let rStart = 0, rEnd = gridRows, cStart = 0, cEnd = gridCols

        for (let r = 0; r < gridRows; r++) {
            if (rowOffsets[r] >= scrollState.top) { rStart = Math.max(0, r - 5); break }
        }
        for (let r = rStart; r < gridRows; r++) {
            if (rowOffsets[r] > scrollState.top + viewportSize.height) { rEnd = Math.min(gridRows, r + 5); break }
        }

        for (let c = 0; c < gridCols; c++) {
            if (colOffsets[c] >= scrollState.left) { cStart = Math.max(0, c - 5); break }
        }
        for (let c = cStart; c < gridCols; c++) {
            if (colOffsets[c] > scrollState.left + viewportSize.width) { cEnd = Math.min(gridCols, c + 5); break }
        }

        return { rStart, rEnd, cStart, cEnd }
    }, [scrollState, viewportSize, rowOffsets, colOffsets, gridRows, gridCols])

    const getCellValue = useCallback((r, c) => {
        return rows[r]?.[c] || ''
    }, [rows])

    const setCellValue = useCallback((r, c, value) => {
        // Start from the latest store rows (not this render's copy) so two quick
        // commits can never overwrite each other
        const newRows = [...(useAppStore.getState().gridData?.rows || rows)]
        if (!newRows[r]) newRows[r] = Array(gridCols).fill('')
        newRows[r] = [...newRows[r]]
        newRows[r][c] = value
        setGridData({ rows: newRows, cols })
    }, [rows, setGridData, cols, gridCols])

    const getDisplayValue = useCallback((val) => {
        if (typeof val === 'string' && val.startsWith('=')) {
            try {
                // Other sheets come from the store; the active one uses the live rows
                const allSheets = sheets.map((s, i) => (i === activeSheetIndex ? { ...s, rows } : s))
                return evaluateFormula(val, { rows, cols, namedRanges, sheets: allSheets })
            } catch (e) {
                console.error("Evaluation Error:", e)
                return "#ERROR!"
            }
        }
        return val
    }, [rows, cols, namedRanges, sheets, activeSheetIndex])

    const isNumeric = (val) => {
        if (typeof val === 'number') return true
        if (typeof val !== 'string') return false
        return !isNaN(parseFloat(val)) && isFinite(val)
    }

    const handleScroll = (e) => {
        const { scrollTop, scrollLeft, clientHeight, clientWidth } = e.currentTarget
        setScrollState({ top: scrollTop, left: scrollLeft })
        setViewportSize({ height: clientHeight, width: clientWidth })
    }

    // Initial sizing and resize observer
    useEffect(() => {
        if (!gridRef.current) return

        const updateSize = () => {
            if (gridRef.current) {
                setViewportSize({
                    width: gridRef.current.clientWidth,
                    height: gridRef.current.clientHeight
                })
            }
        }

        // Initial measurement
        updateSize()

        const resizeObserver = new ResizeObserver(() => updateSize())
        resizeObserver.observe(gridRef.current)

        return () => resizeObserver.disconnect()
    }, [])

    // Formula Ref Selection State
    const isSelectingRef = useRef(false)
    const refStartPos = useRef(null) // { strIndex, length, row, col }

    // Sync selected cell value from gridData to store
    useEffect(() => {
        if (!selectedCell) return
        const val = rows[selectedCell.row]?.[selectedCell.col] || ''
        const ref = `${cols[selectedCell.col]}${selectedCell.row + 1}`

        const currentStoreCell = useAppStore.getState().selectedCell

        // Only update if value or ref actually changed to prevent loops
        if (!currentStoreCell || currentStoreCell.value !== val || currentStoreCell.ref !== ref || currentStoreCell.row !== selectedCell.row || currentStoreCell.col !== selectedCell.col) {
            useAppStore.getState().setSelectedCell({
                ...selectedCell,
                value: val,
                ref
            })
        }
    }, [gridData?.rows, selectedCell, rows, cols])

    // Unified Selection Helper
    const selectCell = (r, c) => {
        const val = rows[r]?.[c] || ''
        const ref = `${cols[c]}${r + 1}`

        // 1. Update Local State
        setSelectedCell({ row: r, col: c })
        setSelectionRange(null)

        // 2. Sync Global Store
        // Handled by useEffect, but done here for immediate feedback.
        useAppStore.getState().setSelectedCell({ row: r, col: c, value: val, ref })

        // 3. Trigger Callbacks
        if (onCellSelect) onCellSelect(ref)
        if (onSelectionChange) onSelectionChange({ row: r, col: c, ref, value: val })

        // 4. Focus Grid Cell (UI). Focus right away when the cell is already rendered so
        // keys typed immediately after Enter/Tab aren't lost; retry after layout otherwise.
        document.getElementById(`cell-${r}-${c}`)?.focus()
        requestAnimationFrame(() => {
            // Don't steal focus if the user already started typing into an editor
            if (!isTextEditor(document.activeElement)) document.getElementById(`cell-${r}-${c}`)?.focus()
            scrollToCell(r, c)
        })
    }

    const handleCellClick = (r, c) => {
        // Special Mode: If editing a formula, click inserts reference
        if (editingCell && editValue.startsWith('=') && isSelectingRef.current) {
            return
        }

        if (editingCell && editValue.startsWith('=')) {
            // Fallback for click without drag
            const ref = `${cols[c]}${r + 1}`
            if (inputRef.current) {
                const start = inputRef.current.selectionStart || 0
                const end = inputRef.current.selectionEnd || 0
                const newVal = editValue.substring(0, start) + ref + editValue.substring(end)
                setEditValue(newVal)
                setTimeout(() => {
                    inputRef.current?.focus()
                    const newPos = start + ref.length
                    inputRef.current?.setSelectionRange(newPos, newPos)
                }, 10)
            }
            return
        }

        if (editingCell) {
            setCellValue(editingCell.row, editingCell.col, editValue)
            setEditingCell(null)
        }

        // Use Unified Helper
        selectCell(r, c)
    }

    const handleCellMouseDown = (r, c, e) => {
        if (editingCell && editValue.startsWith('=') && e.button === 0) {
            e.preventDefault()

            // 1. Calculate Initial Ref
            const ref = `${cols[c]}${r + 1}`
            let newStr = editValue
            let insertIdx = editValue.length

            if (inputRef.current) {
                const start = inputRef.current.selectionStart || 0
                const end = inputRef.current.selectionEnd || 0
                const before = editValue.substring(0, start)
                const after = editValue.substring(end)
                newStr = before + ref + after
                insertIdx = start
            } else {
                newStr += ref
            }

            setEditValue(newStr)

            // 2. Start Drag Mode
            isSelectingRef.current = true
            refStartPos.current = {
                strIndex: insertIdx,
                length: ref.length,
                row: r,
                col: c,
                startCell: { r, c } // Track initial cell
            }
            return
        }

        if (e.button !== 0) return
        setIsDragging(true)
        setSelectedCell({ row: r, col: c })
        setSelectionRange({ start: { row: r, col: c }, end: { row: r, col: c } })
    }

    const handleCellMouseEnter = (r, c) => {
        // Formula Selection Drag
        if (isSelectingRef.current && refStartPos.current) {
            const { strIndex, length, row: startRow, col: startCol, startCell } = refStartPos.current

            // Check if the cell selection has actually moved.
            if (startCell.r === r && startCell.c === c) return;

            const minR = Math.min(startRow, r)
            const maxR = Math.max(startRow, r)
            const minC = Math.min(startCol, c)
            const maxC = Math.max(startCol, c)

            let newRef = `${cols[minC]}${minR + 1}`
            if (minR !== maxR || minC !== maxC) {
                newRef += `:${cols[maxC]}${maxR + 1}`
            }

            setEditValue(prev => {
                const before = prev.substring(0, strIndex)
                const after = prev.substring(strIndex + refStartPos.current.length) // Use current tracked length

                refStartPos.current.length = newRef.length
                return before + newRef + after
            })
            return
        }

        if (isDragging && selectionRange) {
            setSelectionRange({ ...selectionRange, end: { row: r, col: c } })
        }
    }

    const handleCellMouseUp = () => {
        setIsDragging(false)
        // Stop Formula Ref Drag
        if (isSelectingRef.current) {
            isSelectingRef.current = false
            refStartPos.current = null
            // Ensure focus returns to input
            if (inputRef.current) {
                const len = editValue.length
                inputRef.current.setSelectionRange(len, len)
                inputRef.current.focus()
            }
            return
        }

        if (selectionRange) {
            const { start, end } = selectionRange
            if (start.row === end.row && start.col === end.col) {
                setSelectionRange(null) // Single cell, no range
                selectCell(start.row, start.col) // Ensure store is updated
            } else if (onCellSelect) {
                const minR = Math.min(start.row, end.row)
                const maxR = Math.max(start.row, end.row)
                const minC = Math.min(start.col, end.col)
                const maxC = Math.max(start.col, end.col)
                onCellSelect(`${cols[minC]}${minR + 1}:${cols[maxC]}${maxR + 1}`)
            }
        }
    }

    useEffect(() => {
        const handleGlobalMouseUp = () => setIsDragging(false)
        document.addEventListener('mouseup', handleGlobalMouseUp)
        return () => document.removeEventListener('mouseup', handleGlobalMouseUp)
    }, [])

    // Sync initial selected cell to store
    useEffect(() => {
        useAppStore.getState().setSelectedCell(selectedCell)
    }, [])

    // Listen for formula insertion requests
    const pendingFormulaInsert = useAppStore(state => state.pendingFormulaInsert)
    const clearPendingInsert = useAppStore(state => state.clearPendingInsert)

    useEffect(() => {
        if (pendingFormulaInsert && pendingFormulaInsert.formula) {
            let target = selectedCell

            // If a specific target cell was desired (e.g. from Lambda Modal), restore selection to it.
            if (pendingFormulaInsert.targetCell) {
                target = pendingFormulaInsert.targetCell
                setSelectedCell(target)
                // Also update global store to match
                useAppStore.getState().setSelectedCell(target)
            }

            // Enter edit mode with the formula
            setEditingCell(target)
            setEditValue(pendingFormulaInsert.formula)

            // Clear the pending insert
            clearPendingInsert()

            // Focus the formula bar after a short delay
            setTimeout(() => {
                const formulaBar = document.querySelector('textarea[value*="="]')
                if (formulaBar) {
                    formulaBar.focus()
                    formulaBar.setSelectionRange(formulaBar.value.length, formulaBar.value.length)
                }
            }, 100)
        }
    }, [pendingFormulaInsert, selectedCell, clearPendingInsert])



    // Document-level keyboard handler for Delete/Backspace
    useEffect(() => {
        const handleKeyDown = (e) => {
            // 1. Skip if currently editing a cell or formula.
            if (editingCell) return

            // 2. Skip if the focus is on an input or textarea (Search bar, Formula bar, etc.)
            const activeTag = document.activeElement?.tagName
            if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return

            // 3. Ensure focus is actually within the grid (Fix for Blockly deletion clearing cells)
            if (gridRef.current && !gridRef.current.contains(document.activeElement)) return

            // 4. Handle Delete/Backspace for Grid
            if (e.key === 'Delete' || e.key === 'Backspace') {
                e.preventDefault()

                // Batch update: create a copy of rows
                const newRows = [...(gridData?.rows || rows)]
                let hasChanges = false

                if (selectionRange) {
                    // Clear Range
                    const minR = Math.min(selectionRange.start.row, selectionRange.end.row)
                    const maxR = Math.max(selectionRange.start.row, selectionRange.end.row)
                    const minC = Math.min(selectionRange.start.col, selectionRange.end.col)
                    const maxC = Math.max(selectionRange.start.col, selectionRange.end.col)

                    for (let r = minR; r <= maxR; r++) {
                        // Ensure row exists
                        if (!newRows[r]) newRows[r] = Array(gridCols).fill('')
                        // Clone row to avoid mutation
                        newRows[r] = [...newRows[r]]

                        for (let c = minC; c <= maxC; c++) {
                            if (newRows[r][c] !== '') {
                                newRows[r][c] = ''
                                hasChanges = true
                            }
                        }
                    }
                } else {
                    // Clear Single Cell
                    const r = selectedCell.row
                    const c = selectedCell.col
                    if (!newRows[r]) newRows[r] = Array(gridCols).fill('')
                    newRows[r] = [...newRows[r]]

                    if (newRows[r][c] !== '') {
                        newRows[r][c] = ''
                        hasChanges = true
                    }
                }

                if (hasChanges) {
                    setGridData({ ...gridData, rows: newRows, cols })
                }
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [editingCell, selectionRange, selectedCell, gridData, rows, cols, gridCols, setGridData])


    const handleCellDoubleClick = (r, c) => {
        setEditingCell({ row: r, col: c })
        setEditValue(getCellValue(r, c))
    }

    const scrollToCell = (row, col) => {
        if (!gridRef.current) return
        const rowOff = rowOffsets[row]
        const colOff = colOffsets[col]
        const rowHeight = getRowHeight(row)
        const colWidth = getColWidth(col)
        const { scrollTop, scrollLeft, clientHeight, clientWidth } = gridRef.current

        if (rowOff < scrollTop) gridRef.current.scrollTop = rowOff
        if (rowOff + rowHeight > scrollTop + clientHeight - HEADER_SIZE) {
            gridRef.current.scrollTop = rowOff + rowHeight - clientHeight + HEADER_SIZE
        }
        if (colOff < scrollLeft) gridRef.current.scrollLeft = colOff
        if (colOff + colWidth > scrollLeft + clientWidth - HEADER_SIZE) {
            gridRef.current.scrollLeft = colOff + colWidth - clientWidth + HEADER_SIZE
        }
    }

    const handleCellKeyDown = (e, r, c) => {
        if (editingCell) return

        let next = null

        if (e.key === 'Enter' || e.key === 'F2') {
            e.preventDefault()
            handleCellDoubleClick(r, c)
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
            // Fallback for cell specific deletion (though global handler should catch this generally)
            // preventing double handling if global caught it is tricky, but event validation helps.
            // Leaving this empty or calling preventDefault is fine since global handler does the work.
            // Let the Global Handler handle logic to ensure consistency.
            e.preventDefault()
        } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            next = { row: Math.max(0, r - 1), col: c }
        } else if (e.key === 'ArrowDown') {
            e.preventDefault()
            next = { row: Math.min(gridRows - 1, r + 1), col: c }
        } else if (e.key === 'ArrowLeft') {
            e.preventDefault()
            next = { row: r, col: Math.max(0, c - 1) }
        } else if (e.key === 'ArrowRight') {
            e.preventDefault()
            next = { row: r, col: Math.min(gridCols - 1, c + 1) }
        } else if (e.key === 'Tab') {
            e.preventDefault()
            next = { row: r, col: e.shiftKey ? Math.max(0, c - 1) : Math.min(gridCols - 1, c + 1) }
        } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            // Start typing - replace cell content. preventDefault so this same key isn't
            // also delivered to the input once it receives focus (which doubled it).
            e.preventDefault()
            // Enter edit mode synchronously and focus the input right away, so the
            // following keystrokes land in it (no keys lost while waiting for an effect)
            flushSync(() => {
                setEditingCell({ row: r, col: c })
                setEditValue(e.key)
            })
            if (inputRef.current) {
                inputRef.current.focus()
                inputRef.current.setSelectionRange(e.key.length, e.key.length)
            }
        }

        if (next) {
            selectCell(next.row, next.col)
        }
    }

    const commitEdit = () => {
        if (editingCell) {
            // Always keep what the user typed. An incomplete or malformed formula is stored
            // as-is and shows #ERROR! so it can be fixed (it used to silently empty the cell).
            setCellValue(editingCell.row, editingCell.col, editValue)
            setEditingCell(null)
        }
    }

    const handleInputKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault()
            // Commit synchronously so the next keystroke never sees a stale "editing" state
            flushSync(() => commitEdit())
            const nextRow = Math.min(gridRows - 1, selectedCell.row + 1)
            selectCell(nextRow, selectedCell.col)

        } else if (e.key === 'Escape') {
            e.preventDefault() // prevent bubbling or default browser escape behavior
            setEditingCell(null)
            // Restore focus to grid container or cell to keep keyboard nav working
            requestAnimationFrame(() => {
                document.getElementById(`cell-${selectedCell.row}-${selectedCell.col}`)?.focus()
            })
        } else if (e.key === 'Tab') {
            e.preventDefault()
            flushSync(() => commitEdit())
            const nextCol = e.shiftKey ? Math.max(0, selectedCell.col - 1) : Math.min(gridCols - 1, selectedCell.col + 1)
            selectCell(selectedCell.row, nextCol)
        }
    }

    useEffect(() => {
        if (editingCell && inputRef.current) {
            // Already focused (typing-to-edit focuses synchronously)
            if (document.activeElement === inputRef.current) return
            // Avoid stealing focus if the Formula Bar is being edited.
            if (document.activeElement?.tagName === 'TEXTAREA') return

            inputRef.current.focus()
            // Caret at the end (like Excel). Selecting all used to make the 2nd typed
            // character replace the 1st one when editing started by typing.
            const len = inputRef.current.value.length
            inputRef.current.setSelectionRange(len, len)
        }
    }, [editingCell])

    // Column/Row resize handlers
    const handleResizeStart = (type, index, e) => {
        e.preventDefault()
        e.stopPropagation()
        setResizing({ type, index })
        setResizeStart(type === 'col' ? e.clientX : e.clientY)
        setResizeStartSize(type === 'col' ? getColWidth(index) : getRowHeight(index))
    }

    const handleResizeMove = useCallback((e) => {
        if (!resizing) return
        const delta = resizing.type === 'col' ? e.clientX - resizeStart : e.clientY - resizeStart
        const newSize = Math.max(30, resizeStartSize + delta)
        if (resizing.type === 'col') {
            setColWidths(prev => ({ ...prev, [resizing.index]: newSize }))
        } else {
            setRowHeights(prev => ({ ...prev, [resizing.index]: newSize }))
        }
    }, [resizing, resizeStart, resizeStartSize])

    useEffect(() => {
        if (resizing) {
            const handleMouseUp = () => setResizing(null)
            document.addEventListener('mousemove', handleResizeMove)
            document.addEventListener('mouseup', handleMouseUp)
            return () => {
                document.removeEventListener('mousemove', handleResizeMove)
                document.removeEventListener('mouseup', handleMouseUp)
            }
        }
    }, [resizing, handleResizeMove])

    // Panel resize handlers
    // Panel resize handlers
    const handlePanelResize = useCallback((e) => {
        if (!isResizing.current) return

        let newWidth
        if (isLeft) {
            newWidth = e.clientX - 48 // Subtract Sidebar width
        } else {
            newWidth = window.innerWidth - e.clientX
        }

        const constrained = Math.max(300, Math.min(newWidth, window.innerWidth * 0.9))
        if (onWidthChange) onWidthChange(constrained)
    }, [onWidthChange, isLeft])

    const stopPanelResize = useCallback(() => {
        isResizing.current = false
        document.body.style.cursor = 'default'
        document.removeEventListener('mousemove', handlePanelResize)
        document.removeEventListener('mouseup', stopPanelResize)
    }, [handlePanelResize])

    const startPanelResize = useCallback((e) => {
        e.preventDefault()
        e.stopPropagation()
        isResizing.current = true
        document.body.style.cursor = 'col-resize'
        document.addEventListener('mousemove', handlePanelResize)
        document.addEventListener('mouseup', stopPanelResize)
    }, [handlePanelResize, stopPanelResize])

    // Formula highlight logic
    const formulaHighlights = useMemo(() => {
        if (!editingCell || !editValue || !editValue.startsWith('=')) return []

        const highlights = []
        // Use Unified Green Styling for the highlights throughout the grid.
        const colors = ['#12B37C']
        let colorIdx = 0

        // Regex for Ranges (A1:B2) or Single Cells (A1)
        // Also capture Named Ranges if possible, but basic regex first
        // Avoid matching "SUM" or "B1" if it's inside a string? For now simple regex.

        // Match: 
        // 1. Reference: [A-Z]+[0-9]+(?::[A-Z]+[0-9]+)?
        // 2. Named Range: [a-zA-Z_][a-zA-Z0-9_]* (Check against namedRanges)

        // Tokenize by separators to ensure safe parsing.
        const tokens = editValue.split(/([+*^/(),&=-]|\s+)/)

        const usedRefs = new Set() // unique refs to assign consistent colors? or just cycle? 
        // Excel cycles distinct refs. Same ref = same color.

        const refColorMap = new Map()

        tokens.forEach(token => {
            const t = token.trim().toUpperCase()
            if (!t) return

            let range = null

            // 1. Check Named Range
            const nr = namedRanges.find(n => n.name.toUpperCase() === t)
            if (nr) {
                range = nr.reference // "A1:B2"
            }
            // 2. Check direct reference "A1" or "A1:B2"
            else if (/^[A-Z]+[0-9]+(:[A-Z]+[0-9]+)?$/.test(t)) {
                range = t
            }

            if (range) {
                // Parse range to coordinates
                const parts = range.replace(/\$/g, '').split(':')

                const parse = (s) => {
                    const m = s.match(/^([A-Z]+)([0-9]+)$/)
                    if (!m) return null
                    let col = 0
                    for (let i = 0; i < m[1].length; i++) col = col * 26 + (m[1].charCodeAt(i) - 64)
                    return { r: parseInt(m[2]) - 1, c: col - 1 }
                }

                const s = parse(parts[0])
                if (s) {
                    const e = parts[1] ? parse(parts[1]) : s

                    // Assign Color
                    if (!refColorMap.has(range)) {
                        refColorMap.set(range, colors[colorIdx % colors.length])
                        colorIdx++
                    }
                    const color = refColorMap.get(range)

                    highlights.push({
                        minR: Math.min(s.r, e.r),
                        maxR: Math.max(s.r, e.r),
                        minC: Math.min(s.c, e.c),
                        maxC: Math.max(s.c, e.c),
                        color
                    })
                }
            }
        })

        return highlights
    }, [editValue, editingCell, namedRanges])

    const renderCell = (row, col) => {
        const value = getCellValue(row, col)
        const isSelected = selectedCell.row === row && selectedCell.col === col
        const isEditing = editingCell?.row === row && editingCell?.col === col
        const displayValue = isEditing ? editValue : getDisplayValue(value)
        const isNumber = isNumeric(displayValue)

        // Check if cell is in selection range
        let inRange = false
        if (selectionRange) {
            const minR = Math.min(selectionRange.start.row, selectionRange.end.row)
            const maxR = Math.max(selectionRange.start.row, selectionRange.end.row)
            const minC = Math.min(selectionRange.start.col, selectionRange.end.col)
            const maxC = Math.max(selectionRange.start.col, selectionRange.end.col)
            inRange = row >= minR && row <= maxR && col >= minC && col <= maxC
        }

        // Check highlight (Block Reference)
        let isHighlighted = false
        if (parsedHighlight) {
            isHighlighted = row >= parsedHighlight.minR && row <= parsedHighlight.maxR &&
                col >= parsedHighlight.minC && col <= parsedHighlight.maxC
        }

        // Formula Edits Highlight
        let formulaHighlightColor = null
        if (formulaHighlights.length > 0 && !isEditing) {
            // find the LAST matching highlight (overlay order)
            for (const h of formulaHighlights) {
                if (row >= h.minR && row <= h.maxR && col >= h.minC && col <= h.maxC) {
                    formulaHighlightColor = h.color
                }
            }
        }

        const BLOCK_HIGHLIGHT_COLOR = '#12B37C'
        const activeHighlightColor = formulaHighlightColor || (isHighlighted && !isSelected ? BLOCK_HIGHLIGHT_COLOR : null)

        return (
            <div
                key={`${row}-${col}`}
                id={`cell-${row}-${col}`}
                tabIndex={0}
                className={`absolute border-r border-b border-ink-600 bg-ink-900 flex items-center px-1 text-[10px] select-none pointer-events-auto font-mono transition-colors duration-150
                    ${isSelected ? 'ring-2 ring-en-green z-20 bg-ink-800'
                        : isHighlighted ? 'z-10'
                            : inRange ? 'bg-en-blue/20'
                                : 'hover:bg-ink-850'}
                    ${isNumber ? 'justify-end text-right' : 'justify-start text-left'}
                `}
                style={{
                    left: colOffsets[col],
                    top: rowOffsets[row],
                    width: getColWidth(col),
                    height: getRowHeight(row),
                    backgroundColor: activeHighlightColor ? `${activeHighlightColor}40` : undefined,
                    zIndex: activeHighlightColor ? 15 : undefined // Below selection but above normal
                }}
                onClick={() => { handleCellClick(row, col); document.getElementById(`cell-${row}-${col}`)?.focus() }}
                onDoubleClick={() => handleCellDoubleClick(row, col)}
                onKeyDown={(e) => handleCellKeyDown(e, row, col)}
                onMouseDown={(e) => handleCellMouseDown(row, col, e)}
                onMouseEnter={() => handleCellMouseEnter(row, col)}
                onMouseUp={handleCellMouseUp}
            >
                {isEditing ? (
                    <input
                        ref={inputRef}
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onBlur={commitEdit}
                        onKeyDown={handleInputKeyDown}
                        className="w-full h-full outline-none px-1 bg-transparent text-white text-[10px] font-mono"
                    />
                ) : (
                    <span className="truncate w-full text-ink-200" title={value}>
                        {displayValue}
                    </span>
                )}
            </div>
        )
    }

    const visibleCells = []
    for (let r = visibleSelection.rStart; r < visibleSelection.rEnd; r++) {
        for (let c = visibleSelection.cStart; c < visibleSelection.cEnd; c++) {
            visibleCells.push(renderCell(r, c))
        }
    }

    let cellName = `${cols[selectedCell.col]}${selectedCell.row + 1}`
    if (selectionRange) {
        const minR = Math.min(selectionRange.start.row, selectionRange.end.row)
        const maxR = Math.max(selectionRange.start.row, selectionRange.end.row)
        const minC = Math.min(selectionRange.start.col, selectionRange.end.col)
        const maxC = Math.max(selectionRange.start.col, selectionRange.end.col)

        const rawRange = `${cols[minC]}${minR + 1}:${cols[maxC]}${maxR + 1}`
        cellName = rawRange

        // Check if matches a Named Range (exact match)
        const matchedRange = namedRanges.find(nr => nr.reference === rawRange)
        if (matchedRange) {
            cellName = matchedRange.name
        }
    } else {
        // Check single cell named range
        const rawCell = `${cols[selectedCell.col]}${selectedCell.row + 1}`
        const matchedRange = namedRanges.find(nr => nr.reference === rawCell)
        if (matchedRange) {
            cellName = matchedRange.name
        }
    }
    // Handler to manage the Excel file export process
    const handleFileExport = async () => {
        try {
            // Prepare the data by syncing the current grid state into the export list.
            // This ensures that any unsaved changes in the active sheet are included in the file.
            const exportData = sheets.map((sheet, i) => ({
                name: sheet.name,
                rows: i === activeSheetIndex ? (gridData?.rows || rows) : sheet.rows
            }))

            // Trigger the export of all sheets
            const blob = await generateExcelFile(exportData)

            // Create a temporary download link for the generated file
            const url = window.URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            // Use a timestamped filename to keep the files organized
            a.download = `en8blor_export_${new Date().toISOString().slice(0, 10)}.xlsx`
            document.body.appendChild(a)
            a.click()
            document.body.removeChild(a)
            window.URL.revokeObjectURL(url)

            setExportStatus('success')
            setTimeout(() => setExportStatus('idle'), 2000)

        } catch (error) {
            console.error("Export error:", error)
            alert("Export failed: " + error.message)
        }
    }

    const navigateToRange = (refStr) => {
        if (!refStr) return
        const cleanRef = refStr.replace(/\$/g, '').toUpperCase()

        const parseCell = (cellStr) => {
            const match = cellStr.match(/^([A-Z]+)([0-9]+)$/)
            if (!match) return null
            const colStr = match[1]
            const rowStr = match[2]
            let col = 0
            for (let i = 0; i < colStr.length; i++) {
                col = col * 26 + (colStr.charCodeAt(i) - 64)
            }
            col -= 1
            const row = parseInt(rowStr) - 1
            return { row, col }
        }

        const parts = cleanRef.split(':')
        const start = parseCell(parts[0])
        if (!start) return

        const end = parts[1] ? parseCell(parts[1]) : start

        // Update selection
        setSelectedCell(start)
        if (parts[1]) {
            setSelectionRange({ start, end })
        } else {
            setSelectionRange(null)
        }

        // Scroll to view
        scrollToCell(start.row, start.col)

        // Also trigger callback if needed
        if (onCellSelect) onCellSelect(refStr)
    }

    const currentVal = editingCell ? editValue : getCellValue(selectedCell.row, selectedCell.col)

    return (
        <div className={`h-full flex flex-col bg-ink-850 border-ink-600 relative ${isLeft ? 'border-r' : 'border-l'}`} style={{ width }}>
            {/* Horizontal Resize Handle */}
            <div
                className={`absolute top-0 bottom-0 w-1 cursor-col-resize hover:bg-en-green z-50 transition-colors ${isLeft ? 'right-0' : 'left-0'}`}
                onMouseDown={startPanelResize}
            />

            {/* Header */}
            <div className="flex items-center justify-between px-3 py-1.5 border-b border-ink-600 bg-ink-800 shrink-0 gap-2">
                {/* Title - Fixed */}
                <div className="flex items-center gap-2 flex-shrink-0">
                    <TableIcon size={14} className="text-en-green" />
                    <span className="text-[10px] font-bold text-ink-200 uppercase tracking-widest">Grid Editor</span>
                </div>

                {/* Scrollable Toolboxes Container */}
                <div className="flex items-center gap-2 flex-1 overflow-x-auto no-scrollbar min-w-0">

                    {/* Hidden Input for File Import */}
                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileImport}
                        accept=".xlsx,.xlsm"
                        className="hidden"
                        style={{ display: 'none' }}
                    />

                    {/* File Management Toolbox */}
                    <div className="flex items-center bg-black/20 rounded-lg px-1 py-0.5 border border-white/5 flex-shrink-0">
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            className="p-1.5 hover:bg-white/5 rounded-md text-white/40 hover:text-white transition-all"
                            title="Import Excel File"
                        >
                            <Upload size={13} />
                        </button>
                        <button
                            onClick={handleFileExport}
                            className="p-1.5 hover:bg-white/5 rounded-md text-white/40 hover:text-white transition-all"
                            title="Create XLSX File"
                        >
                            <FilePlus size={13} />
                        </button>
                        <button className="p-1.5 hover:bg-white/5 rounded-md text-white/40 hover:text-white transition-all" title="Safe Injection">
                            <ShieldCheck size={13} />
                        </button>
                        <button
                            className="p-1.5 hover:bg-red-500/20 rounded-md text-white/40 hover:text-red-400 transition-all"
                            title="Clear & Reset Grid"
                            onClick={() => {
                                if (confirm("Clear all data?")) {
                                    setGridData({ rows: Array.from({ length: gridRows }, () => Array(gridCols).fill('')), cols });
                                }
                            }}
                        >
                            <Trash2 size={13} />
                        </button>
                        <div className="w-[1px] h-3 bg-white/10 mx-1" />
                        <button className="p-1.5 hover:bg-white/5 rounded-md text-white/40 hover:text-white transition-all" title="Other Actions">
                            <MoreHorizontal size={13} />
                        </button>
                    </div>

                    {/* Named Ranges Toolbox */}
                    <div className="flex items-center bg-black/20 rounded-lg px-1 py-0.5 border border-white/5 gap-1 relative flex-shrink-0">
                        {/* 1) Create New */}
                        <button
                            onClick={onToggleRangeModal}
                            className="p-1.5 hover:bg-white/5 rounded-md text-en-amber hover:bg-en-amber/10 transition-all"
                            title="New Named Range"
                        >
                            <Tag size={13} />
                        </button>

                        <div className="w-[1px] h-3 bg-white/10" />

                        {/* 2) Search Bar */}
                        <div ref={searchRef} className={`relative flex items-center ${isRangeListOpen ? 'z-50' : ''}`}>
                            <Search size={10} className="absolute left-1 text-white/30" />
                            <input
                                type="text"
                                placeholder="Search Ranges..."
                                value={rangeSearch}
                                onFocus={() => setIsRangeListOpen(true)}
                                onChange={(e) => {
                                    setRangeSearch(e.target.value)
                                    setIsRangeListOpen(true)
                                }}
                                className={`bg-transparent border-none outline-none text-[10px] text-white w-24 pl-4 placeholder:text-gray-500 ${isRangeListOpen ? 'relative z-[60]' : ''}`}
                            />
                        </div>

                        {/* 3) Filtered List Dropdown (Popover) */}
                        {isRangeListOpen && (
                            <>
                                <div className="fixed inset-0 z-40" onClick={() => setIsRangeListOpen(false)} />
                                <div
                                    className="fixed w-40 bg-ink-900 border border-ink-600 rounded-lg shadow-2xl z-50 overflow-hidden flex flex-col max-h-64"
                                    style={{ top: dropdownPos.top, left: dropdownPos.left }}
                                >
                                    {filteredRanges.length === 0 ? (
                                        <div className="p-3 text-[10px] text-white/30 italic text-center">No ranges found</div>
                                    ) : (
                                        <div className="overflow-y-auto custom-scrollbar-premium">
                                            {filteredRanges.map(range => (
                                                <div
                                                    key={range.id}
                                                    className="px-3 py-2 hover:bg-white/5 flex flex-col gap-0.5 cursor-pointer border-b border-white/5 last:border-0 group relative"
                                                    onClick={() => {
                                                        navigateToRange(range.reference)
                                                        setIsRangeListOpen(false)
                                                    }}
                                                >
                                                    <div className="flex items-center justify-between pr-14">
                                                        <span className="text-[10px] font-bold text-en-amber truncate" title={range.name}>{range.name}</span>
                                                    </div>
                                                    <span className="absolute top-2 right-1 text-[8px] text-white/30 uppercase border border-white/10 px-1 rounded">{range.scope}</span>

                                                    <span className="text-[9px] text-white/50 font-mono truncate pr-5">{range.reference}</span>

                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            setRangeToDelete(range)
                                                        }}
                                                        className="absolute bottom-1 right-1 opacity-0 group-hover:opacity-100 p-0.5 hover:bg-red-500/20 rounded text-white/30 hover:text-red-400 transition-all"
                                                        title="Delete Range"
                                                    >
                                                        <X size={10} />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* Export Status Label */}
                {exportStatus === 'success' && (
                    <span className="text-[10px] text-en-green font-bold tracking-wide animate-pulse bg-en-green/10 px-2 py-0.5 rounded border border-en-green/20">
                        Exported
                    </span>
                )}

                <button onClick={onClose} className="p-1 hover:bg-white/10 rounded text-ink-400 hover:text-white transition-colors shrink-0">
                    <X size={14} />
                </button>
            </div>

            {/* Formula Bar */}
            <div className="flex flex-col border-b border-ink-600 bg-ink-800 shrink-0" style={{ height: formulaBarHeight }}>
                <div className="flex items-stretch gap-0 flex-1">
                    <div className="w-24 border-r border-ink-600 flex items-center justify-center bg-ink-900 text-ink-200 text-[10px] font-mono px-2 select-none truncate">
                        {cellName}
                    </div>
                    <div className="flex items-center px-2 bg-ink-850 border-r border-ink-600">
                        <span className="text-[10px] font-serif italic font-bold text-ink-400 select-none">fx</span>
                    </div>
                    <div className="flex-1 bg-ink-900 relative">
                        <textarea
                            value={currentVal}
                            onFocus={() => {
                                if (!editingCell) {
                                    setEditingCell(selectedCell)
                                    setEditValue(getCellValue(selectedCell.row, selectedCell.col))
                                }
                            }}
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault()
                                    commitEdit()
                                    e.target.blur()
                                    const nextRow = Math.min(gridRows - 1, selectedCell.row + 1)
                                    setSelectedCell({ row: nextRow, col: selectedCell.col })
                                    requestAnimationFrame(() => {
                                        scrollToCell(nextRow, selectedCell.col)
                                        if (!isTextEditor(document.activeElement)) document.getElementById(`cell-${nextRow}-${selectedCell.col}`)?.focus()
                                    })
                                }
                            }}
                            className="absolute inset-0 w-full h-full bg-transparent text-ink-200 text-[10px] font-mono px-3 pt-[6px] focus:outline-none resize-none overflow-y-auto custom-scrollbar-premium"
                        />
                    </div>
                </div>
                <div
                    className="h-[4px] cursor-row-resize hover:bg-en-green transition-colors flex items-center justify-center bg-ink-600/30 group/fbresizer"
                    onMouseDown={(e) => {
                        const startY = e.clientY, startH = formulaBarHeight
                        const onMove = (me) => setFormulaBarHeight(Math.max(36, Math.min(400, startH + (me.clientY - startY))))
                        const onUp = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp) }
                        document.addEventListener('mousemove', onMove); document.addEventListener('mouseup', onUp)
                    }}
                >
                    <div className="w-10 h-[1px] bg-white/10 group-hover/fbresizer:bg-white/20" />
                </div>
            </div>

            {/* Main grid area */}
            <div className="flex-1 overflow-auto custom-scrollbar-premium relative bg-ink-900" ref={gridRef} onScroll={handleScroll}>
                <div style={{ width: colOffsets[gridCols] + HEADER_SIZE, height: rowOffsets[gridRows] + HEADER_SIZE, position: 'relative' }}>
                    {/* Corner cell */}
                    <div className="sticky top-0 left-0 bg-ink-800 border-r border-b border-ink-600 z-50 flex items-center justify-center" style={{ width: HEADER_SIZE, height: HEADER_SIZE }}>
                        <div className="w-1 h-1 bg-ink-700 rounded-full"></div>
                    </div>

                    {/* Sticky column headers (A, B, C...) */}
                    <div className="sticky top-0 z-40 bg-ink-850" style={{ height: HEADER_SIZE, marginLeft: HEADER_SIZE, marginTop: -HEADER_SIZE, width: colOffsets[gridCols] }}>
                        {Array.from({ length: visibleSelection.cEnd - visibleSelection.cStart }, (_, i) => {
                            const col = visibleSelection.cStart + i
                            return (
                                <div
                                    key={col}
                                    className={`absolute border-r border-b border-ink-600 flex items-center justify-center text-[10px] font-bold ${selectedCell.col === col ? 'bg-ink-750 text-en-green' : 'bg-ink-850 text-ink-400'}`}
                                    style={{ left: colOffsets[col], width: getColWidth(col), height: HEADER_SIZE }}
                                >
                                    {cols[col]}
                                    <div className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize hover:bg-en-green z-10" onMouseDown={(e) => handleResizeStart('col', col, e)} />
                                </div>
                            )
                        })}
                    </div>

                    {/* Sticky row headers (1, 2, 3...) */}
                    <div className="sticky left-0 z-40 bg-ink-850" style={{ width: HEADER_SIZE, height: rowOffsets[gridRows] }}>
                        {Array.from({ length: visibleSelection.rEnd - visibleSelection.rStart }, (_, i) => {
                            const row = visibleSelection.rStart + i
                            return (
                                <div
                                    key={row}
                                    className={`absolute border-b border-r border-ink-600 flex items-center justify-center text-[10px] font-bold ${selectedCell.row === row ? 'bg-ink-750 text-en-green' : 'bg-ink-850 text-ink-400'}`}
                                    style={{ top: rowOffsets[row], height: getRowHeight(row), width: HEADER_SIZE }}
                                >
                                    {row + 1}
                                    <div className="absolute bottom-0 left-0 right-0 h-2 cursor-row-resize hover:bg-en-green z-10" onMouseDown={(e) => handleResizeStart('row', row, e)} />
                                </div>
                            )
                        })}
                    </div>

                    {/* Actual grid cells */}
                    <div className="absolute top-0 left-0 z-10" style={{ transform: `translate(${HEADER_SIZE}px, ${HEADER_SIZE}px)` }}>
                        {visibleCells}
                        {selectedCell && !visibleCells.some(c => c.key === `${selectedCell.row}-${selectedCell.col}`) && renderCell(selectedCell.row, selectedCell.col)}
                    </div>
                </div>
            </div>
            {/* "Quantum" sheet navigator for switching between worksheets */}
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-50">
                <motion.div
                    layout
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    className="bg-ink-900/80 backdrop-blur-2xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.4)] overflow-hidden"
                    style={{ borderRadius: 24 }}
                >
                    {isSheetListOpen ? (
                        <motion.div
                            key="expanded"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="w-[320px] p-3 flex flex-col gap-3"
                        >
                            {/* Header / Search */}
                            <div className="flex items-center gap-2 border-b border-white/5 pb-2">
                                <Search size={14} className="text-white/40" />
                                <input
                                    type="text"
                                    placeholder="Find sheet..."
                                    autoFocus
                                    value={sheetSearch}
                                    onChange={(e) => setSheetSearch(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            const firstMatchIndex = sheets.findIndex(s => !sheetSearch || s.name.toLowerCase().includes(sheetSearch.toLowerCase()))
                                            if (firstMatchIndex !== -1) {
                                                switchSheet(firstMatchIndex)
                                                setIsSheetListOpen(false)
                                                setSheetSearch('')
                                            }
                                        }
                                    }}
                                    className="bg-transparent border-none outline-none text-[12px] text-white placeholder:text-white/20 w-full font-medium"
                                />
                                <button
                                    onClick={(e) => { e.stopPropagation(); setIsSheetListOpen(false); setSheetSearch('') }}
                                    className="p-1 hover:bg-white/10 rounded-full text-white/40 hover:text-white transition-colors"
                                >
                                    <X size={12} />
                                </button>
                            </div>

                            {/* Grid of Sheets */}
                            <div className="grid grid-cols-2 gap-2 max-h-[200px] overflow-y-auto custom-scrollbar-premium pr-1">
                                {sheets.filter(s => !sheetSearch || s.name.toLowerCase().includes(sheetSearch.toLowerCase())).length === 0 && (
                                    <div className="col-span-2 text-center py-4 text-[10px] text-white/30 italic">
                                        No sheets found
                                    </div>
                                )}

                                {sheets.map((sheet, i) => {
                                    // Simple Search Filter
                                    if (sheetSearch && !sheet.name.toLowerCase().includes(sheetSearch.toLowerCase())) return null

                                    return (
                                        <div
                                            key={i}
                                            onClick={() => {
                                                if (renamingSheetIndex !== i) {
                                                    switchSheet(i);
                                                    setIsSheetListOpen(false)
                                                    setSheetSearch('')
                                                }
                                            }}
                                            className={`
                                                p-2 rounded-lg border text-left transition-all relative overflow-hidden group cursor-pointer
                                                ${activeSheetIndex === i
                                                    ? 'bg-en-green/20 border-en-green text-white'
                                                    : 'bg-white/5 border-transparent hover:bg-white/10 text-ink-200'
                                                }
                                            `}
                                        >
                                            <div className="flex items-center gap-2 mb-1">
                                                <LayoutGrid size={10} className={activeSheetIndex === i ? 'text-en-green' : 'text-white/20'} />

                                                {renamingSheetIndex === i ? (
                                                    <input
                                                        autoFocus
                                                        defaultValue={sheet.name}
                                                        onClick={(e) => e.stopPropagation()}
                                                        onBlur={(e) => handleRenameSheet(i, e.target.value)}
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter') handleRenameSheet(i, e.currentTarget.value)
                                                            if (e.key === 'Escape') setRenamingSheetIndex(null)
                                                        }}
                                                        className="bg-transparent border-b border-en-green outline-none text-[10px] font-bold text-white w-full"
                                                    />
                                                ) : (
                                                    <span
                                                        className="text-[10px] font-bold truncate block flex-1"
                                                        onDoubleClick={() => setRenamingSheetIndex(i)}
                                                    >
                                                        {sheet.name}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Rename Action */}
                                            <button
                                                onClick={(e) => { e.stopPropagation(); setRenamingSheetIndex(i); }}
                                                className="absolute top-0 right-7 p-1.5 rounded-b-lg hover:bg-white/10 text-white/20 hover:text-white transition-all z-20"
                                                title="Rename Sheet"
                                            >
                                                <Edit2 size={10} />
                                            </button>

                                            {/* Delete Action */}
                                            <button
                                                onClick={(e) => handleRemoveSheet(e, i)}
                                                className="absolute top-0 right-0 p-1.5 rounded-bl-lg hover:bg-red-500/10 text-white/20 hover:text-red-400 transition-all z-20"
                                                title="Delete Sheet"
                                            >
                                                <X size={10} />
                                            </button>

                                            {/* Active Glow */}
                                            {activeSheetIndex === i && (
                                                <motion.div
                                                    layoutId="activeGlow"
                                                    className="absolute inset-0 bg-en-green/10 blur-xl z-0"
                                                />
                                            )}
                                        </div>
                                    )
                                })}
                            </div>

                            {/* Footer Action */}
                            <button
                                onClick={handleAddSheet}
                                className="flex items-center justify-center gap-2 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] text-ink-400 hover:text-white transition-all border border-transparent hover:border-white/5 group"
                            >
                                <div className="w-4 h-4 rounded-full bg-white/10 flex items-center justify-center group-hover:bg-en-green group-hover:text-white transition-colors">
                                    <Plus size={10} />
                                </div>
                                <span>Create New Sheet</span>
                            </button>
                        </motion.div>
                    ) : (
                        <motion.div
                            key="collapsed"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="flex items-center p-1.5 gap-1"
                        >
                            {/* Sheet Count Badge */}
                            <div className="w-8 h-8 flex items-center justify-center rounded-full bg-en-green/10 border border-en-green/20 text-en-green text-[10px] font-bold mr-1 shadow-[0_0_12px_rgba(18,179,124,0.15)] backdrop-blur-md select-none" title="Total sheets">
                                {sheets.length}
                            </div>

                            <button
                                onClick={() => switchSheet(Math.max(0, activeSheetIndex - 1))}
                                disabled={activeSheetIndex === 0}
                                className="w-8 h-8 flex items-center justify-center rounded-full text-ink-400 hover:text-white hover:bg-white/10 disabled:opacity-30 transition-all active:scale-90"
                            >
                                <ChevronLeft size={16} />
                            </button>

                            <button
                                onClick={() => { setIsSheetListOpen(true); setSheetSearch('') }}
                                className="h-8 px-4 flex items-center gap-3 rounded-full hover:bg-white/5 transition-all group border border-transparent hover:border-white/10"
                            >
                                <div className="flex flex-col items-start justify-center">
                                    <span className="text-[9px] text-en-green font-bold uppercase tracking-wider leading-none mb-0.5">Active</span>
                                    <span className="text-[12px] text-white font-medium leading-none max-w-[100px] truncate group-hover:max-w-[120px] transition-all">
                                        {sheets[activeSheetIndex]?.name || 'Sheet1'}
                                    </span>
                                </div>
                                <ChevronUp size={12} className="text-ink-500 group-hover:text-white group-hover:-translate-y-0.5 transition-all" />
                            </button>

                            <button
                                onClick={() => switchSheet(Math.min(sheets.length - 1, activeSheetIndex + 1))}
                                disabled={activeSheetIndex === sheets.length - 1}
                                className="w-8 h-8 flex items-center justify-center rounded-full text-ink-400 hover:text-white hover:bg-white/10 disabled:opacity-30 transition-all active:scale-90"
                            >
                                <ChevronRight size={16} />
                            </button>

                            <div className="w-[1px] h-4 bg-white/10 mx-1" />

                            <button
                                onClick={handleAddSheet}
                                className="w-8 h-8 flex items-center justify-center rounded-full text-en-green bg-en-green/10 hover:bg-en-green hover:text-white transition-all shadow-[0_0_10px_rgba(18,179,124,0.2)] hover:shadow-[0_0_15px_rgba(18,179,124,0.5)] active:scale-90"
                                title="Quick Add Sheet"
                            >
                                <Plus size={16} />
                            </button>
                        </motion.div>
                    )}
                </motion.div>
            </div>
            {/* Delete Confirmation Modal */}
            {rangeToDelete && (
                <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-ink-900 border border-ink-600 rounded-xl shadow-2xl p-4 w-full max-w-xs flex flex-col gap-4">
                        <div className="flex flex-col gap-1">
                            <h3 className="text-sm font-bold text-white">Delete Named Range?</h3>
                            <p className="text-xs text-white/60">
                                Are you sure you want to delete
                                <span className="text-en-amber mx-1 font-mono">{rangeToDelete.name}</span>?
                                This action cannot be undone.
                            </p>
                        </div>
                        <div className="flex items-center gap-2 justify-end">
                            <button
                                onClick={() => setRangeToDelete(null)}
                                className="px-3 py-1.5 rounded-lg text-xs font-medium text-white/60 hover:text-white hover:bg-white/5 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => {
                                    removeNamedRange(rangeToDelete.id)
                                    setRangeToDelete(null)
                                }}
                                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors border border-red-500/20"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div >
    )
}
