import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { X } from 'lucide-react'

export default function SaveSnippetModal({ onClose, onSave, defaultName }) {
    const [name, setName] = useState(defaultName || '')
    const [description, setDescription] = useState('')

    const handleSubmit = (e) => {
        e.preventDefault()
        if (!name.trim()) return
        onSave({ name: name.trim(), description: description.trim() })
    }

    return (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center pointer-events-none bg-black/20 backdrop-blur-[2px]">
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                className={`
                    pointer-events-auto
                    w-[340px]
                    bg-[#18181b]/90 backdrop-blur-xl
                    rounded-2xl 
                    border border-white/10 
                    shadow-2xl 
                    overflow-hidden
                `}
            >
                <div className="p-5 flex flex-col gap-5">
                    {/* Header */}
                    <div className="flex items-center justify-between">
                        <div className="flex flex-col gap-0.5">
                            <h3 className="text-sm font-medium text-white">Save Snippet</h3>
                            <p className="text-[10px] text-white/40">Add current blocks to your library</p>
                        </div>
                        <button onClick={onClose} className="p-1 -mr-2 -mt-2 text-white/20 hover:text-white transition-colors">
                            <X size={14} />
                        </button>
                    </div>

                    {/* Form */}
                    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                        <div className="space-y-1">
                            <input
                                placeholder="Name e.g. 'VAT Calc'"
                                value={name}
                                onChange={e => setName(e.target.value)}
                                className="w-full bg-white/5 border border-white/5 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[#007AFF]/50 focus:bg-white/10 transition-all"
                                autoFocus
                            />
                        </div>
                        <div className="space-y-1">
                            <textarea
                                placeholder="Description (Optional)"
                                value={description}
                                onChange={e => setDescription(e.target.value)}
                                className="w-full bg-white/5 border border-white/5 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#007AFF]/50 focus:bg-white/10 transition-all resize-none h-16"
                            />
                        </div>

                        {/* Actions */}
                        <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-3 py-1.5 rounded-lg text-xs font-medium text-white/40 hover:text-white transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={!name.trim()}
                                className="bg-[#007AFF] text-white px-4 py-1.5 rounded-lg text-xs font-bold hover:bg-[#0062cc] disabled:opacity-50 transition-colors shadow-lg shadow-blue-500/20"
                            >
                                Save
                            </button>
                        </div>
                    </form>
                </div>
            </motion.div>
        </div>
    )
}
