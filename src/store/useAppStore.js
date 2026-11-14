import { create } from 'zustand'
import { CATEGORIZED_FORMULAS } from '@/lib/excel/formulas'

// I'm transforming the object to an array format for compatibility with legacy components
const libraryData = {
    categories: Object.entries(CATEGORIZED_FORMULAS).map(([catName, formulas]) => ({
        id: catName, // e.g. 'Math'
        name: catName,
        formulas: formulas.map(f => ({
            id: f.name, // I'm keeping the ID as the name (e.g. SUM) for block type generation
            name: f.name,
            tooltip: f.description || `Excel ${f.name} function`,
            description: f.description,
            syntax: f.syntax,
            returns: f.returns,
            argTypes: f.argTypes,
            example: f.example
        }))
    }))
}

// Accepts either a value or an updater function, like React's setState
const resolve = (updater, prev) => (typeof updater === 'function' ? updater(prev) : updater)

export const useAppStore = create((set) => ({
    language: 'EN', // 'EN' or 'ES'
    separator: ',', // ',' or ';'
    generatedFormula: '',
    gridData: null,
    fileName: null,
    library: libraryData,
    selectedBlockId: null, // Track which block is selected for formula display
    selectedCell: null, // Track selected cell for formula insertion { row, col }
    pendingFormulaInsert: null, // { formula: string, timestamp: number } - triggers grid to insert formula
    highlightedReference: null, // Track referenced cell/range to highlight from block selection

    setLanguage: (lang) => set({ language: lang }),
    setSeparator: (sep) => set({ separator: sep }),
    setGeneratedFormula: (formula) => set({ generatedFormula: formula }),
    setGridData: (data) => set({ gridData: data }),

    // Workbook state lives here (not inside the grid component) so hiding the grid
    // never loses sheets, the active sheet, or column/row sizes.
    sheets: [{ name: 'Sheet1', rows: [] }],
    activeSheetIndex: 0,
    colWidths: {},
    rowHeights: {},
    setSheets: (updater) => set((state) => ({ sheets: resolve(updater, state.sheets) })),
    setActiveSheetIndex: (index) => set({ activeSheetIndex: index }),
    setColWidths: (updater) => set((state) => ({ colWidths: resolve(updater, state.colWidths) })),
    setRowHeights: (updater) => set((state) => ({ rowHeights: resolve(updater, state.rowHeights) })),
    setFileName: (name) => set({ fileName: name }),
    setSelectedBlockId: (blockId) => set({ selectedBlockId: blockId }),
    setSelectedCell: (cell) => set({ selectedCell: cell }),
    setHighlightedReference: (ref) => set({ highlightedReference: ref }),

    // Trigger formula insertion into grid's formula bar
    insertFormulaToGrid: (formula, targetCell = null) => set({
        pendingFormulaInsert: { formula, targetCell, timestamp: Date.now() }
    }),

    clearPendingInsert: () => set({ pendingFormulaInsert: null }),

    addFormula: (categoryName, formula) => set((state) => {
        const newLibrary = { ...state.library }
        const category = newLibrary.categories.find(c => c.name === categoryName)
        if (category) {
            category.formulas.push(formula)
        }
        return { library: newLibrary }
    }),

    // I'm implementing the logic to toggle between EN/ES and update the formula separator.
    toggleLanguage: () => set((state) => {
        const nextLang = state.language === 'EN' ? 'ES' : 'EN'
        const nextSep = nextLang === 'ES' ? ';' : ','
        return { language: nextLang, separator: nextSep }
    }),

    // Named Ranges State
    namedRanges: [
        { id: '1', name: 'TAX_RATE', reference: '$G$2', sheet: 'Settings', scope: 'Global' },
        { id: '2', name: 'SALES_DATA', reference: '$A$2:$D$50', sheet: 'Data', scope: 'Global' }
    ],
    addNamedRange: (range) => set((state) => ({
        namedRanges: [...state.namedRanges, { ...range, id: Date.now().toString() }]
    })),
    removeNamedRange: (id) => set((state) => ({
        namedRanges: state.namedRanges.filter(r => r.id !== id)
    }))
}))
