import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Globe, FileText, ChevronRight } from 'lucide-react'
import { HOME_FEATURES } from '@/lib/data/homeData'

export default function HomePanel({ onClose }) {
    const [expandedIndex, setExpandedIndex] = useState(3)

    return (
        <motion.div
            initial={{ x: -100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -100, opacity: 0 }}
            className="absolute top-14 left-16 bottom-4 w-72 bg-[#18181b] border border-white/10 rounded-2xl shadow-2xl z-[50] flex flex-col overflow-hidden"
        >
            {/* Header for Dev Panel */}
            <div className="p-3 pb-2 border-b border-white/5 flex items-start justify-between bg-white/[0.02]">
                <div>
                    <h2 className="text-sm font-heading font-bold text-white tracking-tight flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#107C41]"></span>
                        Dev Info
                    </h2>
                </div>
                <button
                    onClick={onClose}
                    className="text-white/20 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/5"
                >
                    <X size={14} />
                </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-4">

                {/* Developer Info */}
                <div className="flex flex-col gap-2 p-3 bg-white/5 rounded-xl border border-white/10">
                    <span className="text-[9px] font-bold text-white/30 uppercase tracking-widest">BY A PASSIONATE</span>
                    <div className="flex flex-col">
                        <span className="text-lg font-bold text-white font-heading">William Montes</span>
                        <span className="text-xs text-[#107C41] font-mono">'montesito'</span>
                    </div>
                </div>

                <div className="flex flex-col gap-1">
                    <span className="text-[9px] font-bold text-white/30 uppercase tracking-widest">Version</span>
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white">v0.1.0-alpha</span>
                        <span className="px-1.5 py-0.5 rounded-full bg-[#107C41]/20 text-[#107C41] text-[9px] font-bold uppercase border border-[#107C41]/20">Dev</span>
                    </div>
                </div>

                <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent w-full" />

                {/* Actions */}
                <div className="flex flex-col gap-2">
                    <span className="text-[9px] font-bold text-white/30 uppercase tracking-widest">Resources</span>
                    <div className="flex gap-2">
                        <button className="flex-1 py-1.5 bg-[#0A84FF]/10 hover:bg-[#0A84FF]/20 border border-[#0A84FF]/20 rounded-md flex items-center justify-center transition-all group" title="Docs">
                            <Globe size={13} className="text-[#0A84FF]" />
                        </button>
                        <button className="flex-1 py-1.5 bg-[#FF9F0A]/10 hover:bg-[#FF9F0A]/20 border border-[#FF9F0A]/20 rounded-md flex items-center justify-center transition-all group" title="Repo">
                            <FileText size={13} className="text-[#FF9F0A]" />
                        </button>
                    </div>
                </div>
            </div>
        </motion.div>
    )
}

