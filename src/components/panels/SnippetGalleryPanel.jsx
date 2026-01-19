import React from 'react'
import { motion } from 'framer-motion'
import { Trash, Book, X, Play } from 'lucide-react'

export default function SnippetGalleryPanel({ snippets, onLoad, onDelete, onClose }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-12 left-2 z-[60] w-72 bg-[#1e1e1e] border border-[#3e3e42] rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden"
        >
            {/* Header */}
            <div className="flex items-center justify-between px-3 py-2 bg-[#252526] border-b border-[#3e3e42] shrink-0">
                <div className="flex items-center gap-2">
                    <Book size={14} className="text-[#107C41]" />
                    <span className="text-xs font-bold text-white tracking-wide">My Snippets</span>
                    <span className="text-[10px] text-white/30 px-1.5 py-0.5 bg-white/5 rounded-full ml-1">
                        {snippets.length}
                    </span>
                </div>
                <button
                    onClick={onClose}
                    className="text-white/30 hover:text-white transition-colors"
                >
                    <X size={14} />
                </button>
            </div>

            {/* List */}
            <div className="max-h-[400px] overflow-y-auto p-3 space-y-2 custom-scrollbar">
                {snippets.length === 0 ? (
                    <div className="p-8 text-center border border-dashed border-[#3e3e42] rounded-lg flex flex-col items-center gap-2">
                        <Book size={24} className="text-[#3e3e42]" />
                        <span className="text-xs text-white/30 italic">Library is empty</span>
                    </div>
                ) : snippets.map(snippet => (
                    <div
                        key={snippet.id}
                        className="group relative flex items-center gap-3 p-2 bg-[#2d2d30] hover:bg-[#3e3e42] border border-[#3e3e42] hover:border-[#107C41]/50 rounded-lg transition-all cursor-pointer"
                        onClick={() => onLoad(snippet.xml)}
                    >
                        {/* Icon/Thumbnail area */}
                        <div className="w-8 h-8 rounded bg-[#107C41]/10 flex items-center justify-center text-[#107C41] font-bold text-xs shrink-0 border border-[#107C41]/20 group-hover:scale-105 transition-transform">
                            {snippet.name ? snippet.name.charAt(0).toUpperCase() : '?'}
                        </div>

                        {/* Text Content */}
                        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                            <span className="text-xs font-bold text-white/90 group-hover:text-[#107C41] transition-colors truncate">
                                {snippet.name}
                            </span>
                            <span className="text-[10px] text-white/40 truncate">
                                {snippet.description || 'No description'}
                            </span>
                        </div>

                        {/* Action Overlay (Delete) */}
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                if (confirm('Delete snippet?')) onDelete(snippet.id);
                            }}
                            className="absolute right-2 opacity-0 group-hover:opacity-100 p-1.5 hover:bg-[#3e3e42] text-white/20 hover:text-red-400 rounded transition-all"
                            title="Delete"
                        >
                            <Trash size={12} />
                        </button>
                    </div>
                ))}
            </div>
        </motion.div>
    )
}
