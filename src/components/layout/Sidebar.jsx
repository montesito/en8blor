import {
    SquareFunction,
    Table,
    Settings,
    LayoutDashboard,
    Home,
    Wrench
} from 'lucide-react'
import { motion } from 'framer-motion'
import clsx from 'clsx'

const NAV_ITEMS = [
    { id: 'home', icon: Home, label: 'Home' },
    { id: 'formulas', icon: SquareFunction, label: 'Formula Lab' },
    { id: 'grid', icon: Table, label: 'Grid Space' },
    { id: 'management', icon: LayoutDashboard, label: 'Admin' },
    { id: 'dev', icon: Wrench, label: 'Dev' },
]

export default function Sidebar({ activePanel, activeGrid, onSelect }) {
    return (
        <aside
            className="w-12 h-full border-r border-white/5 flex flex-col items-center py-12 glass z-40"
            style={{ WebkitAppRegion: 'drag', background: 'rgba(8, 10, 16, 0.55)' }}
        >
            <div className="flex-1 flex flex-col gap-2" style={{ WebkitAppRegion: 'no-drag' }}>
                {NAV_ITEMS.map((item) => {
                    // Logic: Use activePanel for standard items, but activeGrid for the grid toggle
                    const isActive = item.id === 'grid' ? activeGrid : activePanel === item.id

                    return (
                        <button
                            key={item.id}
                            onClick={() => onSelect(item.id)}
                            className={clsx(
                                "p-2 rounded-lg transition-all duration-300 group relative",
                                isActive
                                    ? "bg-en-blue/10 text-white shadow-[0_0_18px_rgba(10,132,255,0.35)]"
                                    : "text-white/20 hover:text-white/80 hover:bg-white/5"
                            )}
                            title={item.label}
                        >
                            <item.icon size={20} strokeWidth={1} /> {/* Ultra-thin strokes for a premium look */}

                            {/* Advanced HUD-style tooltip */}
                            <span className="absolute left-14 top-1/2 -translate-y-1/2 bg-black/90 backdrop-blur-xl px-2.5 py-1.5 rounded-lg text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-all pointer-events-none whitespace-nowrap border border-white/10 shadow-2xl scale-95 group-hover:scale-100 origin-left">
                                {item.label}
                            </span>

                            {/* Active Indicator */}
                            {isActive && (
                                <motion.div
                                    layoutId={item.id === 'grid' ? "active-grid" : "active-nav"}
                                    className="absolute -left-3 top-1/2 -translate-y-1/2 w-1 h-4 rounded-r-full bg-gradient-to-b from-en-blue via-en-violet to-en-coral shadow-[0_0_10px_rgba(139,92,246,0.8)]"
                                />
                            )}
                        </button>
                    )
                })}
            </div>

            {/* Bottom Settings Icon */}
            <div className="mt-auto" style={{ WebkitAppRegion: 'no-drag' }}>
                <button
                    onClick={() => onSelect('settings')}
                    className={clsx(
                        "p-2 rounded-lg transition-all duration-300 text-white/20 hover:text-white/80 hover:bg-white/5",
                        activePanel === 'settings' && "text-white bg-en-blue/10"
                    )}
                >
                    <Settings size={20} strokeWidth={1} />
                </button>
            </div>
        </aside>
    )
}
