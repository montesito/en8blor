import React, { useState, useEffect } from 'react'
import { X, Wand2, Table as Grid, Type, Check, Play } from 'lucide-react'

export default function LambdaInvocationModal({
    formula,
    onConfirm,
    onCancel,
    onPickCell
}) {
    const [params, setParams] = useState([])
    const [values, setValues] = useState({})
    const [activePickingParam, setActivePickingParam] = useState(null)
    const [separator, setSeparator] = useState(';')

    useEffect(() => {
        // Detect separator preference
        if (formula.includes(',')) setSeparator(',')
        else if (formula.includes(';')) setSeparator(';')

        // Extract parameters from LAMBDA formula
        const lambdaMatch = formula.trim().match(/^=?LAMBDA\s*\(([\s\S]*)\)$/i)
        if (lambdaMatch) {
            const content = lambdaMatch[1]
            const args = []
            let depth = 0
            let current = ''

            for (let i = 0; i < content.length; i++) {
                const char = content[i]
                if (char === '(') depth++
                if (char === ')') depth--

                if (depth === 0 && (char === ',' || char === ';')) {
                    args.push(current)
                    current = ''
                } else {
                    current += char
                }
            }
            args.push(current)

            // The last one is the body/calculation
            if (args.length > 1) {
                const paramNames = args.slice(0, -1)
                    .map(p => p.trim())
                    .filter(p => p.length > 0 && !p.includes('(') && !p.includes(' ') && !p.includes('\n'))
                setParams(paramNames)
            }
        }
    }, [formula])

    const handleSubmit = () => {
        const invokedArgs = params.map(p => values[p] || '0').join(separator + ' ')
        const finalFormula = `${formula}(${invokedArgs})`
        onConfirm(finalFormula)
    }

    // "Modeless" design: The container covers screen but allows clicks through (pointer-events-none)
    // The Modal Card itself captures clicks (pointer-events-auto)
    return (
        <div className="fixed inset-0 z-[1000] flex items-start justify-center pt-2 pointer-events-none">

            {/* Modal Card */}
            <div className={`
                pointer-events-auto
                w-full max-w-[400px]
                bg-[#1e1e1e] rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] 
                border border-[#3e3e42] 
                overflow-hidden 
                animate-in slide-in-from-top-4 duration-300
                flex flex-col
            `}>
                {/* Header */}
                <div className="bg-[#252526] px-4 py-2 border-b border-[#3e3e42] flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="p-1.5 bg-[#107C41]/20 rounded text-[#107C41]">
                            <Wand2 size={14} />
                        </div>
                        <div className="flex flex-col">
                            <h3 className="text-white font-bold text-xs tracking-wide">Test Lambda Function</h3>
                            <span className="text-[10px] text-white/40">Enter parameters to verify logic</span>
                        </div>
                    </div>
                    {/* Close Button */}
                    <button
                        onClick={onCancel}
                        className="p-1 hover:bg-white/10 rounded text-white/40 hover:text-white transition-colors"
                    >
                        <X size={14} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-3 space-y-4 max-h-[60vh] overflow-y-auto custom-scrollbar-premium bg-[#1e1e1e]">

                    {/* Formula Preview */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-white/30 uppercase tracking-widest pl-1">Function Definition</label>
                        <div className="bg-[#252526] border border-[#3e3e42] rounded-lg p-3">
                            <code className="text-[10px] font-mono text-[#107C41] block leading-relaxed break-all">
                                {formula}
                            </code>
                        </div>
                    </div>

                    {/* Parameters Input */}
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold text-white/30 uppercase tracking-widest pl-1">Arguments</label>

                        {params.length === 0 ? (
                            <div className="p-4 border border-dashed border-[#3e3e42] rounded-lg text-center text-white/20 text-xs italic">
                                No parameters found to test.
                            </div>
                        ) : (
                            <div className="grid gap-2">
                                {params.map(param => (
                                    <div key={param} className="group flex items-center gap-2">
                                        <div className="w-16 shrink-0 flex items-center justify-end gap-1.5 text-white/60">
                                            <span className="text-xs font-mono">{param}</span>
                                            <span className="text-white/20">=</span>
                                        </div>
                                        <div className="flex-1 relative">
                                            <input
                                                type="text"
                                                className={`
                                                    w-full bg-[#252526] border text-xs text-white px-3 py-1.5 rounded-md outline-none font-mono
                                                    transition-all
                                                    ${activePickingParam === param
                                                        ? 'border-[#107C41] ring-1 ring-[#107C41]/50'
                                                        : 'border-[#3e3e42] focus:border-[#107C41]'}
                                                `}
                                                placeholder={`Value for ${param}`}
                                                value={values[param] || ""}
                                                onChange={(e) => setValues({ ...values, [param]: e.target.value })}
                                            />
                                            {/* Picker Button */}
                                            <button
                                                onClick={() => {
                                                    const isStop = activePickingParam === param
                                                    setActivePickingParam(isStop ? null : param)
                                                    if (!isStop && onPickCell) {
                                                        onPickCell((ref) => {
                                                            setValues(v => ({ ...v, [param]: ref }))
                                                            setActivePickingParam(null)
                                                        })
                                                    }
                                                }}
                                                className={`
                                                    absolute right-1 top-1 bottom-1 px-2 rounded flex items-center justify-center transition-colors
                                                    ${activePickingParam === param
                                                        ? 'bg-[#107C41] text-white hover:bg-[#0e6b37]'
                                                        : 'hover:bg-white/10 text-white/30 hover:text-white'}
                                                `}
                                                title="Pick from Grid"
                                            >
                                                <Grid size={12} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="p-2 bg-[#252526] border-t border-[#3e3e42] flex justify-end gap-2 shrink-0">
                    <button
                        onClick={onCancel}
                        className="px-3 py-1.5 rounded-md text-xs font-medium text-white/50 hover:bg-white/5 hover:text-white transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={params.length > 0 && params.some(p => !values[p])}
                        className={`
                            px-4 py-1.5 rounded-md text-xs font-bold text-white flex items-center gap-2 transition-all
                            ${params.length > 0 && params.some(p => !values[p])
                                ? 'bg-[#3e3e42] text-white/30 cursor-not-allowed'
                                : 'bg-[#107C41] hover:bg-[#0e6b37] shadow-lg shadow-green-900/20'}
                        `}
                    >
                        <Play size={10} fill="currentColor" />
                        Run & Insert
                    </button>
                </div>

                {/* Picking Indicator (Floating outside if needed, or inside) */}
                {activePickingParam && (
                    <div className="absolute top-2 right-12 bg-[#107C41] px-2 py-0.5 rounded text-[9px] font-bold text-white uppercase tracking-wider animate-pulse pointer-events-none">
                        Picking...
                    </div>
                )}
            </div>
        </div>
    )
}
