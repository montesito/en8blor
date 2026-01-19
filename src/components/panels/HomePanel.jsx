import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Globe, FileText, ChevronRight } from 'lucide-react'
import { HOME_FEATURES } from '@/lib/data/homeData'
import logo from '@/assets/branding/wm-en8blor-logo.png'

export default function HomePanel({ onClose }) {
    const [expandedIndex, setExpandedIndex] = useState(3)

    return (
        <motion.div
            initial={{ x: -100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -100, opacity: 0 }}
            className="absolute top-14 left-16 bottom-4 w-72 bg-[#18181b] border border-white/10 rounded-2xl shadow-2xl z-[50] flex flex-col overflow-hidden"
        >
            {/* Header for the home panel */}
            <div className="p-3 pb-2 border-b border-white/5 flex items-start justify-between bg-white/[0.02]">
                <div>
                    <h2 className="text-sm font-heading font-bold text-white tracking-tight flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0A84FF]"></span>
                        Home
                    </h2>
                </div>
                <button
                    onClick={onClose}
                    className="text-white/20 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/5"
                >
                    <X size={14} />
                </button>
            </div>

            {/* Scrollable container for the main content */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-4">

                {/* Branding section for en8blor */}
                <div className="flex flex-col gap-2">
                    <div className="flex flex-col">
                        <h3 className="text-xl font-bold font-heading text-white tracking-tighter">en8blor</h3>
                        <p className="text-xs text-[#0A84FF] font-medium tracking-wide">Advanced Visual Editor</p>
                    </div>
                    <p className="text-[10px] text-white/50 leading-relaxed font-light border-l-2 border-white/10 pl-2">
                        State-of-the-art visual engine for Excel logic. Powered by Blockly.
                    </p>
                </div>

                <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent w-full" />

                {/* Strategic Capabilities */}
                <div className="flex flex-col gap-2">
                    <h4 className="text-[9px] font-bold text-white/30 uppercase tracking-widest flex items-center gap-2">
                        Capabilities
                    </h4>

                    <div
                        className="flex flex-col gap-1"
                        onMouseLeave={() => setExpandedIndex(3)}
                    >
                        {HOME_FEATURES.map((feat, i) => (
                            <div
                                key={i}
                                className={`flex flex-col rounded-lg transition-all duration-300 border ${expandedIndex === i ? 'bg-[#0A84FF]/10 border-[#0A84FF]/20' : 'bg-transparent border-transparent hover:bg-white/[0.03]'}`}
                                onMouseEnter={() => setExpandedIndex(i)}
                            >
                                <div className="flex items-center w-full p-2 gap-2 cursor-default">
                                    <div className={`flex items-center justify-center w-3 h-3 rounded-full transition-all duration-300 ${expandedIndex === i ? 'bg-[#0A84FF] text-white rotate-90' : 'bg-white/5 text-white/40'}`}>
                                        <ChevronRight size={8} className="stroke-[3]" />
                                    </div>
                                    <span className={`text-[10px] font-bold flex-1 transition-colors ${expandedIndex === i ? 'text-white' : 'text-white/60'}`}>
                                        {feat.title}
                                    </span>
                                </div>

                                <AnimatePresence initial={false}>
                                    {expandedIndex === i && (
                                        <motion.div
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: 'auto', opacity: 1 }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={{ duration: 0.2, ease: "easeOut" }}
                                        >
                                            <div className="px-3 pb-2 pl-[24px] pt-0">
                                                <p className="text-[10px] text-white/60 leading-relaxed font-light">
                                                    {feat.desc}
                                                </p>
                                                {feat.code && (
                                                    <div className="mt-2 bg-[#0d0d0d] border border-white/5 rounded-md p-2 overflow-x-auto shadow-inner">
                                                        <pre className="text-[9px] font-mono text-[#0A84FF] leading-relaxed">
                                                            {feat.code}
                                                        </pre>
                                                    </div>
                                                )}
                                                {feat.gif && (
                                                    <div className="mt-2 bg-black/40 border border-white/5 rounded-md overflow-hidden shadow-lg">
                                                        <div className="px-4 py-3 flex items-center justify-center bg-[#151518] relative overflow-hidden group-hover:bg-[#151518]/80 transition-colors">
                                                            {/* Grid Background */}
                                                            <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:16px_16px]" />
                                                            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(10,132,255,0.08)_0%,transparent_70%)]" />

                                                            {/* Strategic Block Scene */}
                                                            {/* Static Logo Image */}
                                                            <motion.div
                                                                initial={{ opacity: 0, scale: 0.95 }}
                                                                animate={{ opacity: 1, scale: 1 }}
                                                                transition={{ duration: 0.4 }}
                                                                className="relative z-10 flex flex-col items-center justify-center px-0 py-4"
                                                            >
                                                                <img
                                                                    src={logo}
                                                                    alt="EN8BLOR Logo"
                                                                    className="w-24 h-24 object-contain opacity-90 drop-shadow-2xl"
                                                                />

                                                                <div className="mt-4 flex items-center gap-2">
                                                                    <div className="h-px w-6 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                                                                    <span className="text-[9px] text-white/40 font-mono tracking-wider uppercase whitespace-nowrap">Rethink Formula Creation</span>
                                                                    <div className="h-px w-6 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                                                                </div>
                                                            </motion.div>

                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent w-full" />

                {/* Developer info and main actions in the footer */}
                <div className="flex items-center justify-between gap-4 pt-2">
                    <div className="flex gap-2">
                        <button className="p-1.5 bg-[#0A84FF]/10 hover:bg-[#0A84FF]/20 border border-[#0A84FF]/20 rounded-md transition-all group" title="Website">
                            <Globe size={12} className="text-[#0A84FF]" />
                        </button>
                        <button className="p-1.5 bg-[#FF9F0A]/10 hover:bg-[#FF9F0A]/20 border border-[#FF9F0A]/20 rounded-md transition-all group" title="Tutorial">
                            <FileText size={12} className="text-[#FF9F0A]" />
                        </button>
                    </div>

                    <span className="text-[9px] text-white/20 font-mono">
                        © 2025 montesito
                    </span>
                </div>
            </div>
        </motion.div>
    )
}
