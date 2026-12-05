import React, { useState, useRef } from 'react'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import Workspace from '@/components/editor/Workspace'
import Ribbon from '@/components/layout/Ribbon'
import FormulaOutput from '@/components/editor/FormulaOutput'
import SettingsPanel from '@/components/panels/SettingsPanel'
import CellsGrid from '@/components/grid/CellsGrid'

import DevPanel from '@/components/panels/DevPanel'
import HomePanel from '@/components/panels/HomePanel'
import ManagementToolbox from '@/components/toolboxes/ManagementToolbox'
import LambdaInvocationModal from '@/components/modals/LambdaInvocationModal'
import SaveSnippetModal from '@/components/modals/SaveSnippetModal'
import NamedRangeModal from '@/components/modals/NamedRangeModal'
import { motion, AnimatePresence } from 'framer-motion'
import { Settings } from 'lucide-react'
import { syncFormulaToBlocks } from '@/lib/formula-engine/Gateway'
import { readFormulaFromLocation } from '@/lib/utils/formulaUrl'
import { useAppStore } from '@/store/useAppStore'
import { useSnippetStore } from '@/store/useSnippetStore'

function App() {
    // Managing the UI state for panels and visibility
    const [activePanel, setActivePanel] = useState(null)
    const [isRibbonVisible, setIsRibbonVisible] = useState(false)
    const [isManagementVisible, setIsManagementVisible] = useState(false)
    const [isPanelSwapped, setIsPanelSwapped] = useState(false)

    // These are for the grid, kept independent of the other states
    const [isGridVisible, setIsGridVisible] = useState(true)
    const [gridWidth, setGridWidth] = useState(350)
    const [gridHeight, setGridHeight] = useState(300)


    const [pickerRequest, setPickerRequest] = useState(null)
    const [modalPickingCallback, setModalPickingCallback] = useState(null)

    const [missingStartBlock, setMissingStartBlock] = useState(false)

    // These options are for the editor's view
    const [viewOptions, setViewOptions] = useState({
        view_grid: true,
        view_snap: true,
        view_map: false
    })


    // This is where I store lambda invocation data
    const [lambdaToInvoke, setLambdaToInvoke] = useState(null)
    const [lambdaTargetCell, setLambdaTargetCell] = useState(null)


    // Handling snippet management state here
    const [snippetModalOpen, setSnippetModalOpen] = useState(false)
    const [pendingSnippetXml, setPendingSnippetXml] = useState(null)
    const addSnippet = useSnippetStore(state => state.addSnippet)

    // This part is for named ranges
    const { namedRanges, addNamedRange, removeNamedRange, generatedFormula } = useAppStore()
    const [showRangeModal, setShowRangeModal] = useState(false)

    const workspaceRef = useRef(null)
    const insertFormulaToGrid = useAppStore(state => state.insertFormulaToGrid)

    // Listening for cell picker events coming from Blockly
    React.useEffect(() => {
        const handlePickerReq = (e) => {
            setPickerRequest(e.detail)
            setIsGridVisible(true) // Open grid if closed
            setActivePanel('grid') // Ideally highlight grid
        }
        window.addEventListener('open-cell-picker', handlePickerReq)
        return () => window.removeEventListener('open-cell-picker', handlePickerReq)
    }, [])

    const setSelectedCell = useAppStore(state => state.setSelectedCell)

    const handleSelectionChanged = (cellData) => {
        // If picking for a lambda, ignore this.
        if (pickerRequest || modalPickingCallback) return

        setSelectedCell(cellData)
    }

    const handleCellSelect = (cellRef) => {
        // 1. Priority: Modal Picking (Lambda or Named Range)
        if (modalPickingCallback) {
            modalPickingCallback(cellRef)
            // Won't clear the callback immediately if continuous updates are needed, 
            // but usually a single pick is preferred. The modal handles the flow.
            // Keep the picking mode active until the modal closes or I stop it.
            // Actually, Modal's onPickCell callback is usually distinct.
            // Let's assume one-shot pick for now for simplicity, or just pass simple ref.
            // The Modal implementation updates values on every pick if I pass the logic correctly.
            return
        }

        // 2. Blockly Picking
        if (!pickerRequest) return

        const ws = workspaceRef.current?.getWorkspace()
        if (ws) {
            const block = ws.getBlockById(pickerRequest.blockId)
            if (block) {
                // Determine which field to update. Updated Registry uses 'RANGE'
                if (block.getField('RANGE')) {
                    block.setFieldValue(cellRef, 'RANGE')
                } else {
                    block.setFieldValue(cellRef, 'REF')
                }
            }
        }
        setPickerRequest(null) // Stop picking
    }

    const togglePanel = (panelId) => {
        // ID: 'formulas' -> Toggle Ribbon
        if (panelId === 'formulas') {
            setIsRibbonVisible(!isRibbonVisible)
            setActivePanel(!isRibbonVisible ? 'formulas' : null)
            return
        }

        // ID: 'grid' -> Toggle Persistent Grid
        if (panelId === 'grid') {
            setIsGridVisible(!isGridVisible)
            // Do NOT affect activePanel or close other things
            return
        }

        // Other panels (file, settings, management, ranges) -> behavior: generic toggles
        setActivePanel(activePanel === panelId ? null : panelId)
    }

    const handleDecompile = (str, shouldClear = true) => {
        const workspace = workspaceRef.current?.getWorkspace()
        if (workspace) {
            try {
                syncFormulaToBlocks(workspace, str, shouldClear)
            } catch (e) {
                // Parse errors are thrown before the workspace is modified
                alert(`Could not decode this formula:\n${e.message}`)
            }
        }
    }

    // Open with a formula from the address: #formula=<encoded> or ?formula=<encoded>
    React.useEffect(() => {
        let frame = 0
        let lastLoaded = null
        const loadFromLocation = (attempt = 0) => {
            const formula = readFormulaFromLocation(window.location)
            if (!formula || formula === lastLoaded) return
            const workspace = workspaceRef.current?.getWorkspace()
            if (!workspace) {
                // Blockly is injected by the Workspace effect; wait a few frames if needed
                if (attempt < 60) frame = requestAnimationFrame(() => loadFromLocation(attempt + 1))
                return
            }
            try {
                syncFormulaToBlocks(workspace, formula, true)
                lastLoaded = formula
            } catch {
                // Invalid input is ignored quietly
            }
        }
        const onHashChange = () => loadFromLocation()
        loadFromLocation()
        window.addEventListener('hashchange', onHashChange)
        return () => {
            cancelAnimationFrame(frame)
            window.removeEventListener('hashchange', onHashChange)
        }
    }, [])

    const handleAddBlock = (type) => {
        workspaceRef.current?.addBlock(type)
    }

    // Snippet Handlers
    const handleSaveSnippetRequest = () => {
        const xml = workspaceRef.current?.getXml()
        if (xml && xml.length > 50) { // Minimal validation
            setPendingSnippetXml(xml)
            setSnippetModalOpen(true)
        } else {
            // Optional: Internal Feedback via HUD or alerting mechanic
            console.warn("Workspace empty or invalid for saving snippet")
        }
    }

    const handleConfirmSaveSnippet = (data) => {
        const currentFormula = generatedFormula
        addSnippet({
            ...data,
            xml: pendingSnippetXml,
            formula_preview: currentFormula
        })
        setSnippetModalOpen(false)
        setPendingSnippetXml(null)
    }

    const handleLoadSnippet = (xml) => {
        workspaceRef.current?.loadXml(xml)
    }

    const handleLambdaInvokeRequest = (formula) => {
        // Capturing the target cell for the formula insertion.
        const currentSelected = useAppStore.getState().selectedCell
        setLambdaTargetCell(currentSelected)
        setLambdaToInvoke(formula)
    }

    const handleManagementAction = (action) => {
        switch (action) {
            case 'expand': workspaceRef.current?.expandAll(); break;
            case 'collapse': workspaceRef.current?.collapseAll(); break;
            case 'block_expand': workspaceRef.current?.expandSelected(); break;
            case 'block_collapse': workspaceRef.current?.collapseSelected(); break;
            case 'clean': workspaceRef.current?.tidyUp(); break;
            case 'center': workspaceRef.current?.getWorkspace()?.scrollCenter(); break;
            case 'clear': workspaceRef.current?.clear(); break;
            // Workspace Actions
            case 'ws_save': workspaceRef.current?.save(); break;
            case 'ws_export': workspaceRef.current?.exportWorkspace(); break;
            case 'ws_import': workspaceRef.current?.importWorkspace(); break;
            case 'ws_screenshot': workspaceRef.current?.capture(); break;
            // View Actions
            case 'view_grid':
                workspaceRef.current?.toggleGrid();
                setViewOptions(prev => ({ ...prev, view_grid: !prev.view_grid }));
                break;
            case 'view_snap':
                workspaceRef.current?.toggleSnap();
                setViewOptions(prev => ({ ...prev, view_snap: !prev.view_snap }));
                break;
            case 'view_map':
                workspaceRef.current?.toggleRadar();
                setViewOptions(prev => ({ ...prev, view_map: !prev.view_map }));
                setTimeout(() => setViewOptions(prev => ({ ...prev, view_map: false })), 2000);
                break;
        }
    }

    return (
        <div className="flex flex-col h-screen w-screen overflow-hidden bg-ink-950">
            {/* Header: Full Width at Top */}
            <Header
                isPanelSwapped={isPanelSwapped}
                onToggleLayout={() => setIsPanelSwapped(!isPanelSwapped)}
            />

            {/* Main Body: Sidebar + Workspace */}
            <div className="flex flex-1 overflow-hidden relative">
                {/* Vertical Icon Bar */}
                <Sidebar
                    activePanel={activePanel}
                    activeGrid={isGridVisible} // Separate from editor view options
                    onSelect={togglePanel}
                />

                {/* Main Content Area */}
                <main className="relative flex-1 flex flex-col overflow-hidden">

                    {/* Content Container */}
                    <div className={`flex-1 relative flex overflow-hidden ${isPanelSwapped ? 'flex-row-reverse' : ''}`}>

                        {/* Left: Blockly */}
                        <div
                            className="flex-1 relative flex flex-col overflow-hidden"
                        >
                            {/* Toolbars Stack */}
                            <div className="absolute top-0 left-0 right-0 z-30 flex flex-col pointer-events-none">
                                {/* 1. Formula Ribbon */}
                                <AnimatePresence>
                                    {isRibbonVisible && (
                                        <div className="pointer-events-auto">
                                            <Ribbon
                                                onClose={() => setIsRibbonVisible(false)}
                                                onDecompile={handleDecompile}
                                                onSelectFormula={handleAddBlock}
                                                onLoadSnippet={handleLoadSnippet}
                                            />
                                        </div>
                                    )}
                                </AnimatePresence>

                                {/* 2. Unified Management & Workspace Toolbar */}
                                <AnimatePresence>
                                    {isManagementVisible && (
                                        <div className="pointer-events-auto">
                                            <ManagementToolbox
                                                onAction={handleManagementAction}
                                                viewOptions={viewOptions}
                                            />
                                        </div>
                                    )}
                                </AnimatePresence>
                            </div>



                            {/* HUD Toggle (Top-Right) */}
                            <div className="absolute right-4 z-40 flex flex-col pointer-events-none">
                                <motion.div
                                    animate={{ top: isRibbonVisible ? 44 : 4 }}
                                    transition={{ type: "spring", stiffness: 400, damping: 35 }}
                                    className="absolute right-0"
                                >
                                    <button
                                        onClick={() => setIsManagementVisible(!isManagementVisible)}
                                        className={`p-1.5 glass rounded-lg transition-all pointer-events-auto border border-white/5 shadow-2xl outline-none ${isManagementVisible ? 'bg-en-blue/20 text-en-blue border-en-blue/30' : 'text-white/40 hover:text-white hover:bg-white/5'}`}
                                        title="Advanced Tools"
                                    >
                                        <motion.div animate={{ rotate: isManagementVisible ? 0 : -90 }}>
                                            <Settings size={14} strokeWidth={2.5} />
                                        </motion.div>
                                    </button>
                                </motion.div>
                            </div>


                            <Workspace ref={workspaceRef} />

                            {/* Floating HUD */}
                            <div className="absolute bottom-6 right-6 flex flex-col gap-4 pointer-events-none">
                                {/* Selection Mode Banner */}
                                <AnimatePresence>
                                    {(pickerRequest || modalPickingCallback) && (
                                        <motion.div
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: 20 }}
                                            className="bg-ink-900/95 backdrop-blur-md border border-white/10 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-4 pointer-events-auto min-w-[300px]"
                                        >
                                            <div className="relative flex h-3 w-3">
                                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-500 opacity-75"></span>
                                                <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500"></span>
                                            </div>
                                            <div className="flex-1 flex flex-col">
                                                <span className="text-xs font-medium text-white/50 uppercase tracking-wider">Selection Mode</span>
                                                <span className="text-sm font-medium text-white/90">Select a cell or range from the grid</span>
                                            </div>
                                            <button
                                                onClick={() => {
                                                    setPickerRequest(null)
                                                    setModalPickingCallback(null) // Cancel picking
                                                }}
                                                className="text-white/40 hover:text-white transition-colors bg-white/5 hover:bg-white/10 p-1.5 rounded-lg"
                                            >
                                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                            </button>
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                <div className="pointer-events-auto">
                                    <FormulaOutput
                                        onInvoke={handleLambdaInvokeRequest}
                                        onSave={handleSaveSnippetRequest}
                                    />
                                </div>
                            </div>

                            {/* Modals Overlay */}
                            <AnimatePresence>
                                {(activePanel === 'settings' || activePanel === 'home' || activePanel === 'dev' || snippetModalOpen) && (
                                    <div className="absolute inset-0 z-40 bg-black/50 backdrop-blur-sm flex items-center justify-center">
                                        {activePanel === 'settings' && <SettingsPanel onClose={() => setActivePanel(null)} />}
                                        {activePanel === 'home' && <HomePanel onClose={() => setActivePanel(null)} />}
                                        {activePanel === 'dev' && <DevPanel onClose={() => setActivePanel(null)} />}
                                        {snippetModalOpen && (
                                            <SaveSnippetModal
                                                onClose={() => setSnippetModalOpen(false)}
                                                onSave={handleConfirmSaveSnippet}
                                            // defaultName={`Snippet #${useSnippetStore.getState().snippets.length + 1}`}
                                            />
                                        )}
                                    </div>
                                )}
                            </AnimatePresence>

                            {/* Named Range Creation Modal (Layered on top) */}
                            <AnimatePresence>
                                {showRangeModal && (
                                    <NamedRangeModal
                                        onConfirm={(data) => {
                                            const existing = (namedRanges || []).find(r => r.name.toLowerCase() === data.name.toLowerCase())
                                            if (existing) {
                                                alert(`Named Range "${data.name}" already exists. Please use a unique name.`)
                                                return
                                            }
                                            addNamedRange(data)
                                            setShowRangeModal(false)
                                            setModalPickingCallback(null)
                                        }}
                                        onCancel={() => {
                                            setShowRangeModal(false)
                                            setModalPickingCallback(null)
                                        }}
                                        onPickCell={(cb) => {
                                            setModalPickingCallback(() => cb)
                                            setIsGridVisible(true)
                                        }}
                                    />
                                )}
                            </AnimatePresence>

                            {/* Lambda Invocation Modal */}
                            <AnimatePresence>
                                {lambdaToInvoke && (
                                    <LambdaInvocationModal
                                        formula={lambdaToInvoke}
                                        onConfirm={(finalFormula) => {
                                            // Pass the original target cell to restore selection
                                            insertFormulaToGrid(finalFormula, lambdaTargetCell)
                                            setLambdaToInvoke(null)
                                            setModalPickingCallback(null)
                                            setLambdaTargetCell(null)
                                        }}
                                        onCancel={() => {
                                            setLambdaToInvoke(null)
                                            setModalPickingCallback(null)
                                            setLambdaTargetCell(null)
                                        }}
                                        onPickCell={(cb) => {
                                            setModalPickingCallback(() => cb)
                                            setIsGridVisible(true) // Ensure grid is open
                                        }}
                                    />
                                )}
                            </AnimatePresence>
                        </div>

                        {/* Right: Persistent Grid */}
                        <AnimatePresence>
                            {isGridVisible && (
                                <CellsGrid
                                    isLeft={isPanelSwapped}
                                    onClose={() => setIsGridVisible(false)}
                                    width={gridWidth}
                                    onWidthChange={setGridWidth}
                                    onCellSelect={(ref) => handleCellSelect(ref)}
                                    onSelectionChange={handleSelectionChanged}
                                    onToggleRangeModal={() => setShowRangeModal(true)}
                                />
                            )}
                        </AnimatePresence>
                    </div>
                </main>
            </div>
        </div>
    )
}

export default App
