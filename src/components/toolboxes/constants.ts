import { Maximize2, Minimize2, Plus, Minus, LayoutTemplate, Trash2, Focus, Save, Download, Upload, Camera, Grid, Magnet, Map } from 'lucide-react'

export const MANAGEMENT_ACTIONS = [
    { id: 'collapse', label: 'Collapse All', icon: Minimize2, tooltip: 'Collapse all blocks' },
    { id: 'expand', label: 'Expand All', icon: Maximize2, tooltip: 'Expand all blocks' },
    { id: 'block_collapse', label: 'Collapse Block', icon: Minus, tooltip: 'Collapse selected block' },
    { id: 'block_expand', label: 'Expand Block', icon: Plus, tooltip: 'Expand selected block' },
    { id: 'clean', label: 'Tidy Up', icon: LayoutTemplate, tooltip: 'Auto-align blocks' },
    { id: 'center', label: 'Focus Center', icon: Focus, tooltip: 'Center workspace' },
    { id: 'clear', label: 'Clear All', icon: Trash2, tooltip: 'Clear workspace', danger: true },
]

export const VIEW_ACTIONS = [
    { id: 'view_grid', label: 'Grid', icon: Grid, tooltip: 'Toggle background grid' },
    { id: 'view_snap', label: 'Snap', icon: Magnet, tooltip: 'Toggle block snapping' },
    { id: 'view_map', label: 'Radar', icon: Map, tooltip: 'Toggle workspace minimap' },
]

export const WORKSPACE_ACTIONS = [
    { id: 'ws_save', label: 'Save Project', icon: Save, tooltip: 'Save current workspace' },
    { id: 'ws_export', label: 'Export JSON', icon: Download, tooltip: 'Download project file' },
    { id: 'ws_import', label: 'Import JSON', icon: Upload, tooltip: 'Upload project file' },
    { id: 'ws_screenshot', label: 'Capture Workspace', icon: Camera, tooltip: 'Save workspace as image' },
]
