import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Copy, Check, ArrowRight, Eye, EyeOff, AlertTriangle, Sigma, Bookmark } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { checkCircularReference, formatFormula } from '@/lib/utils/formulaUtils'

export default function FormulaOutput({ onInvoke, onSave }) {
    const rawFormula = useAppStore(state => state.generatedFormula)
    const formula = formatFormula(rawFormula)
    const selectedCell = useAppStore(state => state.selectedCell)
    const gridData = useAppStore(state => state.gridData)
    const insertFormulaToGrid = useAppStore(state => state.insertFormulaToGrid)

    const [copied, setCopied] = useState(false)
    const [isVisible, setIsVisible] = useState(true)
    const [alert, setAlert] = useState(null) // { type: 'success' | 'warning' | 'error', message: string }

    const handleCopy = () => {
        if (!formula) return
        navigator.clipboard.writeText(formula)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    const showAlert = (type, message, duration = 3000) => {
        setAlert({ type, message })
        setTimeout(() => setAlert(null), duration)
    }

    const handleInsert = () => {
        // Use formula (formatted) instead of rawFormula
        if (!formula) {
            showAlert('error', 'No formula to insert')
            return
        }

        // --- Robust detection for naked lambdas ---
        if (onInvoke) {
            // Note: rawFormula is still better for logic checks like regex to avoid format artifacts,
            // but use the pretty one for the actual insertion.
            let finalFormula = rawFormula.trim()
            if (!finalFormula.startsWith('=')) finalFormula = '=' + finalFormula
            const upper = finalFormula.toUpperCase()

            // Match LAMBDA followed explicitly by ( with optional whitespace.
            const lambdaMatch = upper.match(/LAMBDA\s*\(/)

            if (lambdaMatch) {
                // Start counting from the opening parenthesis of LAMBDA
                // match.index is start of "LAMBDA", match[0] is "LAMBDA(" (or "LAMBDA (")
                const startParenIndex = lambdaMatch.index + lambdaMatch[0].lastIndexOf('(')

                let depth = 0
                let lastCloseParenIndex = -1

                for (let i = startParenIndex; i < upper.length; i++) {
                    if (upper[i] === '(') depth++
                    else if (upper[i] === ')') depth--

                    if (depth === 0) {
                        lastCloseParenIndex = i
                        break
                    }
                }

                // If a closing paren is found, and there's nothing meaningful after it (just whitespace).
                if (lastCloseParenIndex !== -1) {
                    const tail = upper.slice(lastCloseParenIndex + 1).trim()
                    if (tail === '') {
                        // It is a Naked Lambda (not invoked yet)
                        // Pass the formatted formula for invocation editing just in case
                        onInvoke(formula)
                        return
                    }
                }
            }
        }
        // ---------------------------------------------------------

        if (!selectedCell) {
            showAlert('warning', 'Please select a cell in the grid first')
            return
        }

        const { row, col } = selectedCell

        // Check for circular references using standard formula logic
        // Using rawFormula for checking because checkCircularReference logic might not handle newlines perfectly.
        // Actually, using the formatted formula for checks too if inserting it.
        // But to be safe and avoid regression on the checker, check the raw version.
        // Using the formatted formula for the final insertion as intended.
        const circularCheck = checkCircularReference(rawFormula, row, col, gridData)

        if (circularCheck.hasCircular) {
            showAlert('warning', `${circularCheck.message}. Press ESC to cancel or clear the formula bar.`, 6000)
            // I'll still allow the insertion, but I'll make sure to show a warning.
        }

        // Trigger formula insertion into grid's formula bar - USING FORMATTED FORMULA
        insertFormulaToGrid(formula)

        if (!circularCheck.hasCircular) {
            showAlert('success', `Formula ready to insert into ${columnToLetter(col)}${row + 1}. Press Enter to confirm.`, 4000)
        }
    }

    // Helper function to convert column numbers to letters easily
    const columnToLetter = (col) => {
        let letter = ''
        let num = col

        while (num >= 0) {
            letter = String.fromCharCode(65 + (num % 26)) + letter
            num = Math.floor(num / 26) - 1
        }

        return letter
    }

    if (!formula) return null

    return (
        <div className="flex flex-col items-end gap-3 group/hud">
            {/* Display alert messages if any */}
            <AnimatePresence>
                {alert && (
                    <motion.div
                        initial={{ opacity: 0, y: -10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -10, scale: 0.95 }}
                        className={`glass-card px-4 py-2 rounded-xl shadow-lg border flex items-center gap-2 ${alert.type === 'success'
                            ? 'bg-green-500/10 border-green-500/30 text-green-400'
                            : alert.type === 'warning'
                                ? 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400'
                                : 'bg-red-500/10 border-red-500/30 text-red-400'
                            }`}
                    >
                        {alert.type === 'warning' && <AlertTriangle size={14} />}
                        <span className="text-xs font-medium">{alert.message}</span>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Button to toggle the visibility of the formula display */}
            <div className={`flex gap-2 transition-all duration-300 ${isVisible ? 'opacity-0 group-hover/hud:opacity-100' : 'opacity-100'}`}>
                <button
                    onClick={() => setIsVisible(!isVisible)}
                    className={`p-1.5 glass rounded-lg transition-all border border-white/5 shadow-2xl outline-none ${isVisible ? 'bg-en-green/20 text-en-green border-en-green/30' : 'text-white/40 hover:text-white hover:bg-white/5'}`}
                    title={isVisible ? "Hide Formula" : "Show Formula"}
                >
                    <motion.div animate={{ rotate: isVisible ? 0 : -90 }}>
                        <Sigma size={14} strokeWidth={2.5} />
                    </motion.div>
                </button>
            </div>

            <AnimatePresence>
                {isVisible && (
                    <motion.div
                        initial={{ x: 20, opacity: 0, scale: 0.95 }}
                        animate={{ x: 0, opacity: 1, scale: 1 }}
                        exit={{ x: 20, opacity: 0, scale: 0.95 }}
                        className="glass-card relative overflow-hidden px-3 py-2.5 min-w-[300px] max-w-[520px] flex items-start gap-3 shadow-[0_12px_40px_rgba(0,0,0,0.55)] border border-ink-600 bg-ink-950/95 backdrop-blur-xl rounded-2xl"
                    >
                        {/* Result label */}
                        {/* Brand hairline */}
                        <div className="absolute top-0 left-0 right-0 h-px en-gradient opacity-70" />
                        <span className="text-[10px] font-bold text-ink-400 uppercase tracking-wider whitespace-nowrap pl-1 pt-0.5">Result</span>

                        {/* Actual formula content display */}
                        <div className="flex-1 overflow-auto max-h-[40vh] custom-scrollbar-premium">
                            <code className="text-en-green font-mono text-xs break-all whitespace-pre-wrap block leading-relaxed">
                                {formula}
                            </code>
                        </div>

                        {/* Actions available for the formula */}
                        <div className="flex items-center gap-1 border-l border-white/10 pl-2">
                            <button
                                onClick={handleInsert}
                                className={`p-1.5 transition-all rounded-full ${selectedCell
                                    ? 'text-white/40 hover:text-en-green hover:bg-en-green/10'
                                    : 'text-white/20 hover:text-white/60' // Enabled but dimmed
                                    }`}
                                title={selectedCell ? "Insert into selected cell" : "Select a cell first"}
                            // Disabled removed to allow Lambda detection
                            >
                                <ArrowRight size={14} strokeWidth={2} />
                            </button>
                            <button
                                onClick={onSave}
                                className="p-1.5 text-white/40 hover:text-purple-400 transition-all rounded-full hover:bg-purple-500/10"
                                title="Save as Snippet"
                            >
                                <Bookmark size={14} strokeWidth={2} />
                            </button>
                            <button
                                onClick={handleCopy}
                                className="p-1.5 text-white/40 hover:text-en-green transition-all rounded-full hover:bg-en-green/10"
                                title="Copy to Clipboard"
                            >
                                {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} strokeWidth={2} />}
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
