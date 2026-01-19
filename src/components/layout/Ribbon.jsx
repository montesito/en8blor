import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Search, Zap, ChevronDown, Check, Book } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { useSnippetStore } from '@/store/useSnippetStore'
import FormulaVariantsPanel from '../panels/FormulaVariantsPanel'
import SnippetGalleryPanel from '../panels/SnippetGalleryPanel'

const DATA_TYPES = [
    { label: 'Data Types...', block: null },
    { label: 'Number', block: 'excel_number' },
    { label: 'String', block: 'excel_string' },
    { label: 'Reference', block: 'excel_reference' },
    { label: 'Variable', block: 'excel_variable' }
]

const OPERATION_TYPES = [
    { label: 'Operationals...', block: null },
    { label: 'Math', block: 'excel_op' },
    { label: 'Compare', block: 'excel_cmp' },
    { label: 'Separator', block: 'excel_comma' },
    { label: 'Brackets', block: 'excel_group' }
]

export default function Ribbon({ onClose, onDecompile, onSelectFormula, onLoadSnippet }) {
    const library = useAppStore(state => state.library)
    const { snippets, removeSnippet } = useSnippetStore()
    const [selectedCategory, setSelectedCategory] = useState('all')
    const [searchTerm, setSearchTerm] = useState('')
    const [isPasting, setIsPasting] = useState(false)
    const [formulaString, setFormulaString] = useState('')
    const [activeFormula, setActiveFormula] = useState(null)
    const [showSnippetPanel, setShowSnippetPanel] = useState(false)

    const handleDecompile = () => {
        if (formulaString) {
            onDecompile(formulaString)
            setFormulaString('')
            setIsPasting(false)
            onClose()
        }
    }

    // Filtering the items for the ribbon based on category and search term
    const getItems = () => {
        const base = selectedCategory === 'all'
            ? library.categories.flatMap(c => c.formulas)
            : library.categories.find(c => c.id === selectedCategory)?.formulas || []
        return base
    }

    const visibleItems = getItems().filter(f => f.name.toLowerCase().includes(searchTerm.toLowerCase()))

    return (
        <motion.div
            initial={{ y: -60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -60, opacity: 0 }}
            className="relative h-10 bg-[#2d2d30] border-b border-[#3e3e42] flex items-center px-2 gap-2 shadow-xl z-50 select-none"
        >
            {/* Dedicated button for the Snippets Library */}
            <div className="relative">
                <button
                    onClick={() => setShowSnippetPanel(!showSnippetPanel)}
                    className={`flex items-center justify-center w-8 h-8 rounded-md transition-colors border ${showSnippetPanel ? 'bg-[#007AFF] text-white border-[#007AFF]' : 'bg-[#3e3e42] text-white/60 hover:text-white border-white/5 hover:bg-[#444]'}`}
                    title="My Snippets Library"
                >
                    <Book size={14} />
                </button>
                <AnimatePresence>
                    {showSnippetPanel && (
                        <SnippetGalleryPanel
                            snippets={snippets}
                            onLoad={(xml) => {
                                if (confirm('Load snippet? Current workspace will be replaced.')) onLoadSnippet(xml);
                                setShowSnippetPanel(false);
                            }}
                            onDelete={removeSnippet}
                            onClose={() => setShowSnippetPanel(false)}
                        />
                    )}
                </AnimatePresence>
            </div>

            <div className="w-px h-6 bg-white/10" />

            {/* Equals sign to start a formula */}
            <button
                onClick={() => onSelectFormula('excel_start')}
                className="flex items-center justify-center w-8 h-8 bg-white/5 hover:bg-white/10 rounded-md text-[#888] hover:text-white font-serif font-bold text-xl transition-colors cursor-pointer border border-white/5"
                title="Insert Start Block"
            >
                =
            </button>

            {/* Category dropdown for filtering */}
            <div className="relative group">
                <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="appearance-none bg-[#3e3e42] text-white/90 text-[11px] font-medium h-7 pl-3 pr-8 rounded-md border border-white/5 outline-none focus:border-[#007AFF] cursor-pointer"
                >
                    <option value="all">All Categories</option>
                    {library.categories.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" size={12} />
            </div>

            {/* Search Bar */}
            <div className="relative group w-40">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white/20 group-hover:text-white/40 transition-colors" size={12} />
                <input
                    type="text"
                    placeholder="Search Formula"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-[#3e3e42] text-white/90 text-[11px] h-7 pl-8 pr-3 rounded-md border border-white/5 outline-none focus:border-[#007AFF] placeholder:text-gray-500 transition-all"
                />
            </div>

            {/* List of Formulas & Dropdowns (Combined Scrollable) */}
            <div className="flex-1 flex gap-2 overflow-x-auto no-scrollbar items-center h-full mask-linear-fade px-2">

                {/* Formulas */}
                <div className="flex gap-1">
                    {visibleItems.map(item => (
                        <button
                            key={item.id}
                            onClick={(e) => {
                                e.stopPropagation()
                                if (activeFormula?.id === item.id) {
                                    setActiveFormula(null)
                                } else {
                                    setActiveFormula(item)
                                }
                            }}
                            className={`flex-shrink-0 px-2 py-1 rounded text-[11px] font-medium transition-colors border whitespace-nowrap
                                ${activeFormula?.id === item.id
                                    ? 'bg-[#007AFF] text-white border-[#007AFF]'
                                    : 'bg-[#333] hover:bg-[#444] text-[#ccc] hover:text-white border-white/5'}
                            `}
                            title={item.tooltip}
                        >
                            {item.name}
                        </button>
                    ))}
                </div>

                <div className="w-px h-6 bg-white/10 flex-shrink-0" />

                {/* Data Types Dropdown */}
                <div className="relative group flex-shrink-0">
                    <select
                        onChange={(e) => {
                            const blockType = e.target.value
                            if (blockType) {
                                onSelectFormula(blockType)
                                e.target.value = "" // Reset selection
                            }
                        }}
                        className="appearance-none bg-[#333] hover:bg-[#444] text-white/90 text-[11px] font-medium h-7 pl-3 pr-8 rounded-md border border-white/5 outline-none focus:border-[#007AFF] cursor-pointer"
                    >
                        {DATA_TYPES.map((type, idx) => (
                            <option key={idx} value={type.block || ""}>{type.label}</option>
                        ))}
                    </select>
                    <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" size={12} />
                </div>

                <div className="w-px h-6 bg-white/10 flex-shrink-0" />

                {/* Operationals Dropdown */}
                <div className="relative group flex-shrink-0">
                    <select
                        onChange={(e) => {
                            const blockType = e.target.value
                            if (blockType) {
                                onSelectFormula(blockType)
                                e.target.value = "" // Reset selection
                            }
                        }}
                        className="appearance-none bg-[#333] hover:bg-[#444] text-white/90 text-[11px] font-medium h-7 pl-3 pr-8 rounded-md border border-white/5 outline-none focus:border-[#007AFF] cursor-pointer"
                    >
                        {OPERATION_TYPES.map((type, idx) => (
                            <option key={idx} value={type.block || ""}>{type.label}</option>
                        ))}
                    </select>
                    <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" size={12} />
                </div>
            </div>

            <div className="w-px h-6 bg-white/10 mx-2" />

            {/* Paste Formula Input (Toggle) */}
            <div className="relative">
                <button
                    onClick={() => setIsPasting(!isPasting)}
                    className={`w-7 h-7 flex items-center justify-center rounded transition-colors ${isPasting ? 'bg-[#007AFF] text-white' : 'text-[#FF9F0A] hover:bg-[#FF9F0A]/10'
                        }`}
                    title="Decode Formula"
                >
                    <Zap size={14} fill={isPasting ? "currentColor" : "none"} />
                </button>

                {/* Popover Input */}
                <AnimatePresence>
                    {isPasting && (
                        <motion.div
                            initial={{ width: 0, opacity: 0 }}
                            animate={{ width: 280, opacity: 1 }}
                            exit={{ width: 0, opacity: 0 }}
                            className="absolute right-0 top-full mt-2 h-10 bg-[#252526] border border-[#3e3e42] rounded-lg shadow-2xl flex items-center overflow-hidden"
                        >
                            <input
                                autoFocus
                                type="text"
                                value={formulaString}
                                onChange={(e) => setFormulaString(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleDecompile()}
                                placeholder="Paste =SUM(...) here"
                                className="flex-1 bg-transparent border-none text-[11px] text-white px-3 focus:outline-none placeholder:text-gray-500 h-full"
                            />
                            <button
                                onClick={handleDecompile}
                                className="h-full px-3 hover:bg-[#333] text-[#007AFF] transition-colors border-l border-[#3e3e42]"
                            >
                                <Check size={14} />
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Close */}
            <button onClick={onClose} className="ml-2 text-white/20 hover:text-white hover:bg-white/10 p-1.5 rounded-full transition-colors">
                <X size={16} />
            </button>

            {/* Formula Variants Floating Panel */}
            <AnimatePresence>
                {activeFormula && (
                    <FormulaVariantsPanel
                        formula={activeFormula}
                        onClose={() => setActiveFormula(null)}
                        onInsertDefault={() => {
                            onSelectFormula(`excel_${activeFormula.id.toLowerCase()}`)
                            setActiveFormula(null)
                        }}
                        onInsertExample={(code) => {
                            onDecompile(code, false) // false = Do not clear workspace
                            setActiveFormula(null)
                        }}
                    />
                )}
            </AnimatePresence>
        </motion.div >
    )
}
