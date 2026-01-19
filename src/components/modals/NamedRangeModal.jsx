import React, { useState, useEffect } from 'react'
import { X, Table as Grid, List, Plus, Tag } from 'lucide-react'
import { motion, useDragControls } from 'framer-motion'

export default function NamedRangeModal({
    onConfirm,
    onCancel,
    onPickCell
}) {
    const [name, setName] = useState('')
    const [reference, setReference] = useState('')
    const [sheet, setSheet] = useState('Sheet1')
    const [scope, setScope] = useState('Global')
    const [isPicking, setIsPicking] = useState(false)
    const dragControls = useDragControls()

    const handleSubmit = () => {
        if (!name || !reference) return
        onConfirm({ name, reference, sheet, scope })
    }

    return (
        <div className="fixed inset-0 z-[1000] flex items-start justify-center pt-24 pointer-events-none">
            <motion.div
                drag
                dragControls={dragControls}
                dragListener={false}
                dragMomentum={false}
                className="pointer-events-auto w-full max-w-[400px] bg-[#1e1e1e] rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-[#3e3e42] overflow-hidden flex flex-col"
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
            >

                {/* Header */}
                <div
                    onPointerDown={(e) => dragControls.start(e)}
                    className="bg-[#252526] px-4 py-3 border-b border-[#3e3e42] flex items-center justify-between shrink-0 cursor-grab active:cursor-grabbing"
                >
                    <div className="flex items-center gap-3 pointer-events-none">
                        <div className="p-1.5 bg-[#FF9F0A]/20 rounded text-[#FF9F0A]">
                            <Tag size={14} />
                        </div>
                        <div className="flex flex-col">
                            <h3 className="text-white font-bold text-xs tracking-wide">New Named Range</h3>
                            <span className="text-[10px] text-white/40">Define a memorable name for cells</span>
                        </div>
                    </div>
                    <button onClick={onCancel} className="p-1 hover:bg-white/10 rounded text-white/40 hover:text-white transition-colors pointer-events-auto">
                        <X size={14} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-4 space-y-4 bg-[#1e1e1e]">

                    {/* Name Input */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-white/30 uppercase tracking-widest pl-1">Name</label>
                        <input
                            value={name}
                            onChange={(e) => setName(e.target.value.replace(/\s+/g, '_').toUpperCase())}
                            placeholder="e.g. TAX_RATE"
                            className="w-full bg-[#252526] border border-[#3e3e42] focus:border-[#107C41] text-xs text-white px-3 py-2 rounded-md outline-none font-mono placeholder-gray-500 transition-all"
                            autoFocus
                        />
                        <div className="text-[9px] text-white/20 pl-1">Use underscores for spaces. No special chars.</div>
                    </div>

                    {/* Reference Input */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-white/30 uppercase tracking-widest pl-1">Refers To</label>
                        <div className="relative">
                            <input
                                value={reference}
                                onChange={(e) => setReference(e.target.value)}
                                placeholder="e.g. A1:B10"
                                className={`w-full bg-[#252526] border text-xs text-white px-3 py-2 rounded-md outline-none font-mono placeholder-gray-500 transition-all ${isPicking ? 'border-[#107C41] ring-1 ring-[#107C41]/50' : 'border-[#3e3e42] focus:border-[#107C41]'}`}
                            />
                            <button
                                onClick={() => {
                                    const nextState = !isPicking
                                    setIsPicking(nextState)
                                    if (nextState && onPickCell) {
                                        onPickCell((ref) => {
                                            setReference(ref)
                                            setIsPicking(false)
                                        })
                                    }
                                }}
                                className={`absolute right-1 top-1 bottom-1 px-2 rounded flex items-center justify-center transition-colors ${isPicking ? 'bg-[#107C41] text-white' : 'hover:bg-white/10 text-white/30 hover:text-white'}`}
                                title="Pick from Grid"
                            >
                                <Grid size={14} />
                            </button>
                        </div>
                    </div>

                    {/* Meta Group */}
                    <div className="grid grid-cols-2 gap-4">
                        {/* Scope */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-white/30 uppercase tracking-widest pl-1">Scope</label>
                            <select
                                value={scope}
                                onChange={(e) => setScope(e.target.value)}
                                className="w-full bg-[#252526] border border-[#3e3e42] text-xs text-white px-2 py-2 rounded-md outline-none focus:border-[#107C41] appearance-none"
                            >
                                <option value="Global">Workbook (Global)</option>
                                <option value="Sheet1">Sheet1</option>
                            </select>
                        </div>
                        {/* Sheet (Hidden or Auto) - for now simplified to be part of scope logic or managed externally */}
                    </div>

                </div>

                {/* Footer */}
                <div className="p-3 bg-[#252526] border-t border-[#3e3e42] flex justify-end gap-2 shrink-0">
                    <button onClick={onCancel} className="px-3 py-1.5 rounded-md text-xs font-medium text-white/50 hover:bg-white/5 hover:text-white transition-colors">
                        Cancel
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={!name || !reference}
                        className="bg-[#107C41] text-white px-4 py-1.5 rounded-md text-xs font-bold hover:bg-[#0e6b37] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-lg shadow-green-900/20 flex items-center gap-2"
                    >
                        <Plus size={12} strokeWidth={3} />
                        Create Range
                    </button>
                </div>
            </motion.div>
        </div>
    )
}
