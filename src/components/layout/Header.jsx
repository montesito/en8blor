import React from 'react'
import { Box, Undo2, Redo2, HelpCircle, GripHorizontal, ArrowLeftRight } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import logo from '@/assets/branding/wm-en8blor-logo.png'

export default function Header({ isPanelSwapped, onToggleLayout }) {
    const { language, separator } = useAppStore()
    return (
        <header
            className="h-12 border-b border-white/5 bg-[#1e1e1e] flex items-center justify-between pl-20 pr-4 select-none z-50 relative"
            style={{ WebkitAppRegion: 'drag' }} // Electron drag region
        >
            {/* Left: Branding (Title & Subtitle) */}
            <div className="flex items-baseline gap-3">
                <h1 className="text-xs font-bold text-white tracking-wide uppercase font-heading leading-none">en8blor</h1>
                <span className="text-[9px] text-white/40 font-medium tracking-wider leading-none">Advanced Visual Excel Formula Editor • Powered by Blockly</span>
            </div>

            {/* Middle: Window Drag Handle (Invisible but functional area if needed) */}
            <div className="flex-1 mx-4 h-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                {/* <GripHorizontal size={16} className="text-white/10" /> */}
            </div>

            {/* Right: Tools, Context, Help & Logo */}
            <div className="flex items-center gap-4" style={{ WebkitAppRegion: 'no-drag' }}> {/* No-drag for buttons */}

                {/* Secondary Toolbox */}
                <div className="flex items-center gap-1 pr-4 border-r border-white/5 h-6">
                    <button className="p-1.5 text-white/40 hover:text-white hover:bg-white/5 rounded-md transition-all" title="Undo">
                        <Undo2 size={14} />
                    </button>
                    <button className="p-1.5 text-white/40 hover:text-white hover:bg-white/5 rounded-md transition-all" title="Redo">
                        <Redo2 size={14} />
                    </button>
                </div>

                {/* Layout Toggle */}
                <button
                    onClick={onToggleLayout}
                    className={`p-1.5 rounded-md transition-all mr-2 ${isPanelSwapped ? 'text-[#107C41] bg-[#107C41]/10' : 'text-white/20 hover:text-white hover:bg-white/5'}`}
                    title="Switch Layout Side"
                >
                    <ArrowLeftRight size={14} />
                </button>

                {/* I'm reusing this space to show the active Language and Separator settings */}
                <div className="flex flex-col items-end">
                    <span className="text-[10px] font-bold text-white/80">{language === 'EN' ? 'English' : 'Español'} Formula Core</span>
                    <span className="text-[9px] text-[#107C41]">Separator: <span className="font-mono bg-white/5 px-1 rounded">{separator}</span></span>
                </div>

                {/* Help */}
                <button className="text-white/20 hover:text-white transition-colors">
                    <HelpCircle size={16} />
                </button>

                {/* Brand icon here on the far right */}
                <div className="p-1.5 bg-[#107C41]/20 rounded-lg text-[#107C41] ml-2">
                    <img src={logo} className="w-4 h-4 object-contain rounded-sm opacity-90" alt="Logo" />
                </div>
            </div>
        </header>
    )
}
