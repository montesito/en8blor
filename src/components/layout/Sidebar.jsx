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
            style={{ WebkitAppRegion: 'drag', background: 'rgba(10, 10, 10, 0.4)' }}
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
                                    ? "bg-white/10 text-[#107C41] shadow-[0_0_15px_rgba(16,124,65,0.3)]"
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
                                    className="absolute -left-3 top-1/2 -translate-y-1/2 w-1 h-3 bg-[#107C41] rounded-r-full shadow-[0_0_10px_#107C41]"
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
                        activePanel === 'settings' && "text-[#107C41]"
                    )}
                >
                    <Settings size={20} strokeWidth={1} />
                </button>
            </div>
        </aside>
    )
}
