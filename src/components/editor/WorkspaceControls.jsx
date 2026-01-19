import React from 'react';
import { Maximize2, ZoomIn, ZoomOut, Trash2, Archive, Map as MapIcon, Compass as CompassIcon } from 'lucide-react';

const WorkspaceControls = ({
    onCenter,
    onZoomIn,
    onZoomOut,
    onClear,
    onToggleShelf,
    showShelf,
    onToggleMiniMap,
    showMiniMap
}) => {
    return (
        <div className="absolute bottom-6 left-6 flex flex-col gap-2 z-[40]">
            <div className="flex flex-col glass rounded-xl overflow-hidden border border-white/5 shadow-2xl">
                <button
                    onClick={onCenter}
                    className="p-2.5 text-white/40 hover:text-white hover:bg-white/5 transition-all outline-none"
                    title="Focus Center"
                >
                    <Maximize2 size={16} strokeWidth={2} />
                </button>
                <div className="h-px bg-white/5" />
                <button
                    onClick={onZoomIn}
                    className="p-2.5 text-white/40 hover:text-white hover:bg-white/5 transition-all outline-none"
                    title="Zoom In"
                >
                    <ZoomIn size={16} strokeWidth={2} />
                </button>
                <button
                    onClick={onZoomOut}
                    className="p-2.5 text-white/40 hover:text-white hover:bg-white/5 transition-all outline-none"
                    title="Zoom Out"
                >
                    <ZoomOut size={16} strokeWidth={2} />
                </button>
                <div className="h-px bg-white/5" />
                <button
                    onClick={onToggleShelf}
                    className={`p-2.5 transition-all outline-none ${showShelf ? 'text-[#FF9F0A] bg-[#FF9F0A]/10' : 'text-white/40 hover:text-white hover:bg-white/5'}`}
                    title="Toggle Roadmap"
                >
                    <MapIcon size={16} strokeWidth={2} />
                </button>
                <button
                    onClick={onToggleMiniMap}
                    className={`p-2.5 transition-all outline-none ${showMiniMap ? 'text-[#3B82F6] bg-[#3B82F6]/10' : 'text-white/40 hover:text-white hover:bg-white/5'}`}
                    title="Toggle Mini Map"
                >
                    <CompassIcon size={16} strokeWidth={2} />
                </button>
            </div>

            <button
                onClick={onClear}
                className="p-2.5 glass rounded-xl text-white/30 hover:text-red-400 hover:bg-red-400/5 transition-all border border-white/5 shadow-2xl outline-none"
                title="Clear Workspace"
            >
                <Trash2 size={16} strokeWidth={2} />
            </button>
        </div>
    );
};

export default WorkspaceControls;
