import React from 'react'
import { Undo2, Redo2, HelpCircle, ArrowLeftRight } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import logo from '@/assets/branding/en8blor-logo-vivid.svg'

export default function Header({ isPanelSwapped, onToggleLayout }) {
    const { language, separator } = useAppStore()
    return (
        <header
            className="h-12 border-b border-white/5 bg-ink-900 flex items-center justify-between pl-20 pr-4 select-none z-50 relative"
            style={{ WebkitAppRegion: 'drag' }} // Electron drag region
        >
            {/* Tri-colour identity line: the three interlocking blocks of the logo */}
            <div className="absolute top-0 left-0 right-0 h-[2px] en-tricolor-line opacity-80" />

            {/* Left: Branding (Logo, Wordmark & Tagline) */}
            <div className="flex items-center gap-2.5">
                <img src={logo} className="w-5 h-5 object-contain drop-shadow-[0_0_6px_rgba(10,132,255,0.35)]" alt="EN8BLOR logo" />
                <div className="flex items-baseline gap-3">
                    <h1 className="text-[13px] font-extrabold tracking-wide uppercase font-heading leading-none en-gradient-text">en8blor</h1>
                    <span className="text-[9px] text-ink-400 font-medium tracking-wider leading-none">
                        The formula <span className="text-white/70">enabler</span> • Visual Excel formula editor
                    </span>
                </div>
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
                    className={`p-1.5 rounded-md transition-all mr-2 ${isPanelSwapped ? 'text-en-blue bg-en-blue/10' : 'text-white/20 hover:text-white hover:bg-white/5'}`}
                    title="Switch Layout Side"
                >
                    <ArrowLeftRight size={14} />
                </button>

                {/* I'm reusing this space to show the active Language and Separator settings */}
                <div className="flex flex-col items-end">
                    <span className="text-[10px] font-bold text-white/80">{language === 'EN' ? 'English' : 'Español'} Formula Core</span>
                    <span className="text-[9px] text-en-cyan">Separator: <span className="font-mono bg-white/5 px-1 rounded text-white/80">{separator}</span></span>
                </div>

                {/* Help */}
                <button className="text-white/20 hover:text-white transition-colors">
                    <HelpCircle size={16} />
                </button>

            </div>
        </header>
    )
}
