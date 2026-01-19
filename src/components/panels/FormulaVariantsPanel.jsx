import React from 'react'
import { motion } from 'framer-motion'
import { X, Play, Box } from 'lucide-react'
import { MY_FORMULA_EXAMPLES } from '@/lib/data/formulaExamples'

export default function FormulaVariantsPanel({ formula, onClose, onInsertDefault, onInsertExample }) {
    if (!formula) return null

    // Fetch the primary example from the registry first
    const primaryExample = formula.example

    // Search for advanced variants in the formula examples library (case-insensitive)
    const variantsKey = Object.keys(MY_FORMULA_EXAMPLES).find(
        key => key.toLowerCase() === (formula.id || formula.name).toLowerCase()
    )
    const advancedVariants = variantsKey ? MY_FORMULA_EXAMPLES[variantsKey] : []

    // Filtering out the primary example if it's already in the variants to avoid duplicates
    const finalVariants = advancedVariants.filter(v => v !== primaryExample)

    return (
        <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute top-12 left-0 z-[60] w-72 max-h-[85vh] bg-[#1e1e1e] border border-[#3e3e42] rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col"
        >
            {/* Header */}
            <div className="flex items-center justify-between px-3 py-2 bg-[#252526] border-b border-[#3e3e42]">
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-[#107C41]"></div>
                    <span className="text-xs font-bold text-white tracking-wide">{formula.name}</span>
                </div>
                <button
                    onClick={onClose}
                    className="text-white/30 hover:text-white transition-colors"
                >
                    <X size={14} />
                </button>
            </div>

            {/* Metadata Section */}
            <div className="px-3 py-3 bg-[#2d2d30] border-b border-[#3e3e42] space-y-2 shrink-0">
                <p className="text-[11px] text-white/70 leading-relaxed font-medium">{formula.description}</p>

                {formula.syntax && (
                    <div className="flex items-center gap-2">
                        <span className="text-[9px] font-bold text-white/30 uppercase tracking-wider">SYNTAX</span>
                        <div className="font-mono text-[10px] text-[#4fc1ff] bg-[#4fc1ff]/10 px-1.5 py-0.5 rounded border border-[#4fc1ff]/20">
                            {formula.syntax}
                        </div>
                    </div>
                )}

                <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {formula.returns && (
                        <div className="flex items-center gap-1.5">
                            <span className="text-[9px] font-bold text-white/30 uppercase tracking-wider">RETURNS</span>
                            <span className="text-[10px] text-zinc-400 font-medium bg-[#3e3e42] px-1.5 py-0.5 rounded">{formula.returns}</span>
                        </div>
                    )}
                    {formula.argTypes && formula.argTypes.length > 0 && (
                        <div className="flex items-center gap-1.5">
                            <span className="text-[9px] font-bold text-white/30 uppercase tracking-wider">ARGS</span>
                            <div className="flex gap-1">
                                {formula.argTypes.map((type, i) => (
                                    <span key={i} className="text-[10px] text-zinc-400 font-medium bg-[#3e3e42] px-1.5 py-0.5 rounded">{type}</span>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Scrollable Content */}
            <div className="p-3 space-y-5 overflow-y-auto custom-scrollbar flex-1 min-h-0">

                {/* --- SECTION: BASIC BLOCK --- */}
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-white/30 uppercase tracking-widest pl-1">Standard Block</label>
                    <button
                        onClick={onInsertDefault}
                        className="w-full group flex items-center gap-3 p-2 bg-[#2d2d30] hover:bg-[#3e3e42] border border-[#3e3e42] hover:border-[#107C41]/50 rounded-lg transition-all text-left"
                    >
                        <div className="w-8 h-8 rounded bg-[#107C41]/20 flex items-center justify-center text-[#107C41] group-hover:scale-110 transition-transform">
                            <Box size={16} />
                        </div>
                        <div className="flex flex-col">
                            <span className="text-xs font-bold text-white/90 group-hover:text-[#107C41] transition-colors">{formula.name}</span>
                            <span className="text-[10px] text-white/40">Insert empty structure</span>
                        </div>
                    </button>
                </div>

                {/* --- SECTION: EXAMPLES --- */}
                <div className="space-y-3">
                    <label className="text-[10px] font-bold text-white/30 uppercase tracking-widest pl-1">Formula Recipes</label>

                    <div className="space-y-2">
                        {/* Primary Example */}
                        {primaryExample && (
                            <ExampleCard
                                formulaString={primaryExample}
                                label="Primary Example"
                                color="#FF9F0A"
                                onClick={() => onInsertExample(primaryExample)}
                            />
                        )}

                        {/* Advanced Variants */}
                        {finalVariants.map((variant, idx) => (
                            <ExampleCard
                                key={idx}
                                formulaString={variant}
                                label={`Variant ${idx + 1}`}
                                color="#107C41"
                                onClick={() => onInsertExample(variant)}
                            />
                        ))}

                        {/* No Examples State */}
                        {!primaryExample && finalVariants.length === 0 && (
                            <div className="p-4 border border-dashed border-[#3e3e42] rounded-lg text-center">
                                <span className="text-xs text-white/20 italic">No recipes found for this function.</span>
                            </div>
                        )}
                    </div>
                </div>

            </div>
        </motion.div>
    )
}

/**
 * Sub-component for an example card to keep the main code clean and readable
 */
function ExampleCard({ formulaString, label, onClick, color }) {
    return (
        <button
            onClick={onClick}
            className="w-full group relative overflow-hidden flex flex-col gap-2 p-3 bg-[#2d2d30] hover:bg-[#3e3e42] border border-[#3e3e42] hover:border-white/20 rounded-lg transition-all text-left"
        >
            <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-wider opacity-30 group-hover:opacity-60 transition-opacity" style={{ color: color }}>
                    {label}
                </span>
                <Play size={10} className="text-white/10 group-hover:text-white/60 transition-colors" />
            </div>
            <code className="text-[11px] font-mono text-white/80 group-hover:text-white break-all leading-tight">
                {formulaString}
            </code>
        </button>
    )
}
