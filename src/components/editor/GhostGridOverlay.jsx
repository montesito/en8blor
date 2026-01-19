import React, { useState, useRef, useEffect, useMemo } from 'react'
import { motion, AnimatePresence, useDragControls } from 'framer-motion'
import { useAppStore } from '@/store/useAppStore'
import { X, Check } from 'lucide-react'

// Constants for grid size
const CELL_WIDTH = 60
const CELL_HEIGHT = 28
const VISIBLE_COLS = 12
const VISIBLE_ROWS = 15

export default function GhostGridOverlay({
    isOpen,
    onClose,
    currentRange,
    onSelect,
    position // {x, y} for cursor-based positioning
}) {
    const gridData = useAppStore(state => state.gridData)
    const { rows } = gridData || { rows: [] }

    const [isDragging, setIsDragging] = useState(false)
    const [selection, setSelection] = useState(null) // { r1, c1, r2, c2 }
    const [hoverCell, setHoverCell] = useState(null)

    // Manual Size State for Resizing
    // Default size tries to show a reasonable amount of grid
    // "A LITTLER GREATER BY DEFAULT"
    const [size, setSize] = useState({ width: CELL_WIDTH * 10, height: CELL_HEIGHT * 14 })

    const dragControls = useDragControls() // Controls for manual drag trigger

    // Parse initial range if provided (e.g. "A1:B2")
    useEffect(() => {
        if (isOpen && currentRange) {
            // Simple parser logic (A1 -> 0,0)
            const parseRef = (ref) => {
                const match = ref.match(/([A-Z]+)([0-9]+)/)
                if (!match) return null
                let col = 0
                for (let i = 0; i < match[1].length; i++) {
                    col = col * 26 + (match[1].charCodeAt(i) - 64)
                }
                return { col: col - 1, row: parseInt(match[2]) - 1 }
            }

            const parts = currentRange.split(':')
            const start = parseRef(parts[0])
            if (start) {
                const end = parts[1] ? parseRef(parts[1]) : start
                setSelection({
                    r1: Math.min(start.row, end.row),
                    c1: Math.min(start.col, end.col),
                    r2: Math.max(start.row, end.row),
                    c2: Math.max(start.col, end.col)
                })
            }
        }
    }, [isOpen, currentRange])

    const getColumnName = (index) => {
        let name = ''
        let i = index
        while (i >= 0) {
            name = String.fromCharCode((i % 26) + 65) + name
            i = Math.floor(i / 26) - 1
        }
        return name
    }

    const handleMouseDown = (r, c) => {
        setIsDragging(true)
        setSelection({ r1: r, c1: c, r2: r, c2: c })
    }

    const handleMouseEnter = (r, c) => {
        setHoverCell({ r, c })
        if (isDragging) {
            setSelection(prev => ({
                ...prev,
                r2: r,
                c2: c
            }))
        }
    }

    const handleMouseUp = () => {
        setIsDragging(false)
        if (selection) {
            // Commit selection automatically or wait for confirm?
            // "Interactive 'Ghost Grid'... user swipes... to select"
            // Let's finalize on swipe end for fluidity, or offer a checkmark.
            // For now, update parent immediately on end of drag? 
            // Better UX: Update parent continuously or on end?
            // Let's do on select end.

            const rStart = Math.min(selection.r1, selection.r2)
            const rEnd = Math.max(selection.r1, selection.r2)
            const cStart = Math.min(selection.c1, selection.c2)
            const cEnd = Math.max(selection.c1, selection.c2)

            const startRef = `${getColumnName(cStart)}${rStart + 1}`
            const endRef = `${getColumnName(cEnd)}${rEnd + 1}`
            const rangeStr = (startRef === endRef) ? startRef : `${startRef}:${endRef}`

            onSelect(rangeStr)

            // Optional: Close on mouse up? Or keep open for refinement?
            // "Stop context switching" -> fast.
            // Maybe close after 500ms or click outside?
            // Let's keep it open until explicit close or click away, 
            // but update the block in real-time.
        }
    }

    // Styles for "Holographic" effect
    // Dark semi-transparent background, neon blue borders/selection

    if (!isOpen) return null

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 10 }}
                style={{
                    zIndex: 1000,
                    position: 'fixed',
                    left: position?.x || '50%',
                    top: position?.y || '50%',
                }}
                drag
                dragControls={dragControls}
                dragListener={false}
                dragMomentum={false}
                onPointerDown={(e) => e.stopPropagation()} // Prevent clicks from reaching underlying workspace
                className="pointer-events-auto flex flex-col items-center"
            >
                <div
                    // "A LITTLER MORE TRANSPARENT" -> bg-black/20
                    className="bg-black/20 backdrop-blur-md border border-white/5 rounded-3xl shadow-2xl overflow-hidden flex flex-col relative"
                    style={{ width: size.width, height: size.height }} // Apply dynamic size
                >

                    {/* Minimalist Header & Drag Handle */}
                    <div
                        onPointerDown={(e) => {
                            e.stopPropagation();
                            dragControls.start(e);
                        }}
                        className="h-7 border-b border-white/5 flex items-center justify-between px-3 bg-white/5 cursor-grab active:cursor-grabbing gap-4 shrink-0"
                    >
                        {/* Traffic Light Close (Left) */}
                        <button
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={onClose}
                            className="group flex items-center justify-center w-3 h-3 rounded-full bg-[#FF5F57] hover:bg-[#FF5F57]/80 shadow-[0_0_8px_rgba(255,95,87,0.3)] transition-all"
                        >
                            <X size={8} className="text-black/50 opacity-0 group-hover:opacity-100" />
                        </button>

                        {/* Selection Info (Right/Center) */}
                        <div className="flex items-center gap-2 pointer-events-none">
                            <span className="text-[9px] font-medium font-mono text-white/40 tracking-wider">
                                {selection ? (
                                    `${Math.abs(selection.r2 - selection.r1) + 1}R x ${Math.abs(selection.c2 - selection.c1) + 1}C`
                                ) : 'SELECT RANGE'}
                            </span>
                            <div className={`w-1.5 h-1.5 rounded-full ${selection ? 'bg-[#107C41] shadow-[0_0_5px_#107C41]' : 'bg-white/10'}`} />
                        </div>
                    </div>

                    {/* Grid Canvas */}
                    <div
                        className="relative overflow-auto custom-scrollbar cursor-default flex-1 w-full" // Reset cursor for grid area
                        onPointerDown={(e) => e.stopPropagation()} // Stop propagation to allow cell selection but prevent window drag
                        onMouseUp={handleMouseUp}
                        onMouseLeave={handleMouseUp}
                    >
                        {/* Render a subset of rows/cols for performance, or full? 
                            Let's render a reasonable window (e.g. 50x20)
                        */}
                        <div
                            className="grid"
                            style={{
                                gridTemplateColumns: `40px repeat(${50}, ${CELL_WIDTH}px)`,
                                width: 'max-content'
                            }}
                        >
                            {/* Header Row */}
                            {/* "CAOLUMNS LETTER AND ROWS NOMBRE: LIGHTER AND MORE TRANSPARENT" */}
                            <div className="sticky top-0 z-20 bg-black/20 backdrop-blur-md border-b border-white/5 h-[24px] flex items-center justify-center text-[9px] text-white/40 font-mono">#</div>
                            {Array.from({ length: 50 }).map((_, c) => (
                                <div key={`head-${c}`} className="sticky top-0 z-20 bg-black/20 backdrop-blur-md border-b border-white/5 border-r border-white/5 h-[24px] flex items-center justify-center text-[9px] text-white/40 font-medium">
                                    {getColumnName(c)}
                                </div>
                            ))}

                            {/* Rows */}
                            {Array.from({ length: 100 }).map((_, r) => (
                                <React.Fragment key={`row-${r}`}>
                                    {/* Number Column */}
                                    <div className="sticky left-0 z-10 bg-black/20 backdrop-blur-md border-r border-white/5 text-[9px] text-white/40 flex items-center justify-center font-mono hover:text-white transition-colors">
                                        {r + 1}
                                    </div>

                                    {/* Cells */}
                                    {Array.from({ length: 50 }).map((__, c) => {
                                        // Is Selected?
                                        let isSel = false
                                        if (selection) {
                                            const rMin = Math.min(selection.r1, selection.r2)
                                            const rMax = Math.max(selection.r1, selection.r2)
                                            const cMin = Math.min(selection.c1, selection.c2)
                                            const cMax = Math.max(selection.c1, selection.c2)
                                            isSel = r >= rMin && r <= rMax && c >= cMin && c <= cMax
                                        }

                                        const val = rows[r]?.[c] || ''

                                        return (
                                            <div
                                                key={`c-${r}-${c}`}
                                                className={`
                                                    border-r border-b border-white/5 text-[10px] flex items-center px-2 truncate cursor-crosshair transition-colors
                                                    ${isSel ? 'bg-white/10 text-white font-medium' : 'text-white/40 hover:bg-white/5'}
                                                `}
                                                style={{ height: CELL_HEIGHT }}
                                                onMouseDown={() => handleMouseDown(r, c)}
                                                onMouseEnter={() => handleMouseEnter(r, c)}
                                            >
                                                {val}
                                            </div>
                                        )
                                    })}
                                </React.Fragment>
                            ))}
                        </div>
                    </div>

                    {/* Resize Handle */}
                    <motion.div
                        drag
                        dragMomentum={false}
                        onDrag={(e, info) => {
                            setSize(prev => ({
                                width: Math.max(200, prev.width + info.delta.x),
                                height: Math.max(150, prev.height + info.delta.y)
                            }))
                        }}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize flex items-center justify-center z-50 hover:bg-white/10 rounded-tl-md"
                    >
                        <div className="w-1.5 h-1.5 border-r-2 border-b-2 border-white/20" />
                    </motion.div>
                </div>

                {/* Decoration: Connection Line to Cursor? (Optional) */}
            </motion.div>
        </AnimatePresence>
    )
}
