import React from 'react'
import { motion } from 'framer-motion'
import { MANAGEMENT_ACTIONS, WORKSPACE_ACTIONS, VIEW_ACTIONS } from './constants'

export default function ManagementToolbox({ onAction, viewOptions = {} }) {
    return (
        <motion.div
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -20, opacity: 0 }}
            className="h-9 bg-[#1e1e1e]/80 backdrop-blur-md border-b border-white/5 flex items-center px-4 gap-4 select-none overflow-hidden"
        >
            {/* Block management actions group */}
            <div className="flex items-center gap-1">
                <span className="text-[9px] font-bold text-white/20 uppercase tracking-widest mr-2">Blocks</span>
                <div className="flex gap-1">
                    {MANAGEMENT_ACTIONS.map(action => (
                        <motion.button
                            key={action.id}
                            onMouseDown={(e) => { e.preventDefault(); onAction(action.id); }}
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.95 }}
                            className={`p-1.5 rounded-md flex items-center justify-center transition-colors ${action.danger
                                ? 'hover:bg-red-500/10 text-white/40 hover:text-red-400'
                                : 'hover:bg-white/5 text-white/40 hover:text-white'
                                }`}
                            title={action.tooltip}
                        >
                            <action.icon size={15} strokeWidth={2} />
                        </motion.button>
                    ))}
                </div>
            </div>

            {/* Separator */}
            <div className="w-px h-4 bg-white/10" />

            {/* Visualization options controls */}
            <div className="flex items-center gap-1">
                <span className="text-[9px] font-bold text-white/20 uppercase tracking-widest mr-2">View</span>
                <div className="flex gap-1">
                    {VIEW_ACTIONS.map(action => {
                        const isActive = viewOptions[action.id];
                        const isToggle = action.id !== 'view_map';

                        return (
                            <motion.button
                                key={action.id}
                                onMouseDown={(e) => { e.preventDefault(); onAction(action.id); }}
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.95 }}
                                className={`p-1.5 rounded-md flex items-center justify-center transition-colors border ${isActive && isToggle
                                    ? 'bg-[#107C41]/20 text-[#107C41] border-[#107C41]/30'
                                    : 'hover:bg-white/5 text-white/40 hover:text-white border-transparent'
                                    }`}
                                title={action.tooltip}
                            >
                                <action.icon size={15} strokeWidth={2} />
                            </motion.button>
                        );
                    })}
                </div>
            </div>

            {/* Separator */}
            <div className="w-px h-4 bg-white/10" />

            {/* Project-level status and file management */}
            <div className="flex items-center gap-1">
                <span className="text-[9px] font-bold text-white/20 uppercase tracking-widest mr-2">Project</span>
                <div className="flex gap-1">
                    {WORKSPACE_ACTIONS.map(action => (
                        <motion.button
                            key={action.id}
                            onMouseDown={(e) => { e.preventDefault(); onAction(action.id); }}
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.95 }}
                            className="p-1.5 rounded-md flex items-center justify-center transition-colors hover:bg-white/5 text-white/40 hover:text-white"
                            title={action.tooltip}
                        >
                            <action.icon size={15} strokeWidth={2} />
                        </motion.button>
                    ))}
                </div>
            </div>
        </motion.div>
    )
}
