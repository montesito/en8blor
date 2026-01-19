import React from 'react'
import { motion } from 'framer-motion'
import { useAppStore } from '@/store/useAppStore'
import { Globe, Hash, X, Settings } from 'lucide-react'

export default function SettingsPanel({ onClose }) {
    const { language, separator, toggleLanguage, setSeparator } = useAppStore()

    return (
        <motion.div
            initial={{ x: -100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -100, opacity: 0 }}
            className="absolute top-14 left-16 bottom-4 w-96 bg-[#18181b] border border-white/10 rounded-2xl shadow-2xl z-[50] flex flex-col overflow-hidden"
        >
            {/* Header */}
            <div className="p-6 pb-4 border-b border-white/5 flex items-start justify-between bg-white/[0.02]">
                <div>
                    <h2 className="text-xl font-heading font-bold text-white tracking-tight flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#107C41]"></span>
                        Settings
                    </h2>
                    <p className="text-[10px] text-white/40 uppercase tracking-widest mt-1 font-medium pl-4">Application Preferences</p>
                </div>
                <button
                    onClick={onClose}
                    className="text-white/20 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/5"
                >
                    <X size={16} />
                </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-8">

                {/* Language Section */}
                <div className="flex flex-col gap-4">
                    <div className="flex items-center gap-2 text-white/20 text-[10px] font-bold uppercase tracking-widest px-1">
                        <Globe size={11} strokeWidth={2} />
                        <span>Formula Core Language</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        {['EN', 'ES'].map((lang) => (
                            <button
                                key={lang}
                                onClick={toggleLanguage}
                                className={`group py-3 px-4 rounded-xl border transition-all text-xs font-bold uppercase tracking-wider flex items-center justify-between ${language === lang
                                        ? "bg-[#107C41] border-[#107C41] text-white shadow-[0_4px_12px_rgba(16,124,65,0.3)]"
                                        : "bg-white/5 border-white/5 text-white/40 hover:bg-white/10 hover:text-white/80"
                                    }`}
                            >
                                <span>{lang === 'EN' ? 'English' : 'Español'}</span>
                                {language === lang && <div className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_5px_white]" />}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent w-full" />

                {/* Separator Section */}
                <div className="flex flex-col gap-4">
                    <div className="flex items-center gap-2 text-white/20 text-[10px] font-bold uppercase tracking-widest px-1">
                        <Hash size={11} strokeWidth={2} />
                        <span>Argument Separator</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        {[',', ';'].map((sep) => (
                            <button
                                key={sep}
                                onClick={() => setSeparator(sep)}
                                className={`group py-3 px-4 rounded-xl border transition-all font-mono text-lg flex items-center justify-center ${separator === sep
                                        ? "bg-white/10 border-[#107C41] text-[#107C41] shadow-[0_0_15px_rgba(16,124,65,0.2)]"
                                        : "bg-white/5 border-white/5 text-white/30 hover:bg-white/10 hover:text-white/80"
                                    }`}
                            >
                                {sep}
                            </button>
                        ))}
                    </div>
                    <p className="text-[10px] text-white/30 italic px-2">
                        Controls how function arguments are separated in the generated formula string.
                    </p>
                </div>
            </div>

            {/* Footer */}
            <div className="pt-6 border-t border-white/5 flex flex-col items-center text-center gap-3 pb-6">
                <span className="text-[9px] text-white/20 font-mono flex items-center gap-2">
                    <Settings10Icon size={10} />
                    <span>User Configuration</span>
                </span>
            </div>
        </motion.div>
    )
}

function Settings10Icon({ size = 12, ...props }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            {...props}
        >
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
        </svg>
    )
}
