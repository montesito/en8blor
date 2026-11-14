import React, { useEffect, useRef, useImperativeHandle, forwardRef, useState } from 'react'
import { motion, AnimatePresence, useDragControls } from 'framer-motion'
import { Zap, X, Check, Hash, Type, MousePointer2, User, Plus, Equal, Boxes, Map as MapIcon, Compass as CompassIcon } from 'lucide-react'
import * as Blockly from 'blockly'
import 'blockly/blocks'
import { javascriptGenerator } from 'blockly/javascript'
import { registerBlocks } from '@/blocks/registry'
import { useAppStore } from '@/store/useAppStore'
import { mainTheme } from '@/blocks/theme'
import { registerRenderer } from '@/blocks/renderer'
import { syncFormulaToBlocks } from '@/lib/formula-engine/Gateway'


import WorkspaceControls from './WorkspaceControls'
import GhostGridOverlay from './GhostGridOverlay'

const Workspace = forwardRef((props, ref) => {
    const blocklyDiv = useRef(null)
    const workspaceRef = useRef(null)
    const shelfRef = useRef(null)
    const miniMapRef = useRef(null)
    const miniWorkspaceRef = useRef(null)
    const paletteTargetIdRef = useRef(null) // Safe ref to track the currently targeted block ID for the palette

    const onWorkspaceChangeRef = useRef(null)
    const language = useAppStore(state => state.language)
    const setGeneratedFormula = useAppStore(state => state.setGeneratedFormula)
    const separator = useAppStore(state => state.separator)
    const selectedCell = useAppStore(state => state.selectedCell)
    const generatedFormula = useAppStore(state => state.generatedFormula)

    const [missingStartBlock, setMissingStartBlock] = useState(false)
    const [pendingSyncFormula, setPendingSyncFormula] = useState(null)
    const [paletteTarget, setPaletteTarget] = useState(null) // { id, pos, size, block }
    const [varCycleIndex, setVarCycleIndex] = useState(0)
    const [showShelf, setShowShelf] = useState(false) // Toggleable Shelf state
    const [showMiniMap, setShowMiniMap] = useState(false) // Toggleable Mini Map state
    const dragControls = useDragControls()
    const miniMapDragControls = useDragControls()

    // "Holographic" Ghost Grid State
    const [ghostGrid, setGhostGrid] = useState({
        isOpen: false,
        blockId: null,
        currentRange: '',
        position: { x: 0, y: 0 }
    })

    // Reference App Logic: Check for Formula Mismatch
    useEffect(() => {
        if (!selectedCell || !selectedCell.value || typeof selectedCell.value !== 'string' || !selectedCell.value.startsWith('=')) {
            setPendingSyncFormula(null)
            return
        }

        const cellFormula = selectedCell.value
        const editorFormula = generatedFormula || ""

        // Normalize: Remove whitespace, uppercase
        const normalize = (s) => s.replace(/\s+/g, '').toUpperCase()
        // Handle case where editorFormula is just "=" or empty
        const normEditor = normalize(editorFormula)
        const normCell = normalize(cellFormula)

        // Simple heuristic: If editor is empty/basic and cell has content, mismatch.
        // Or if they just differ.
        if (normEditor !== normCell) {
            setPendingSyncFormula(cellFormula)
        } else {
            setPendingSyncFormula(null)
        }
    }, [selectedCell, generatedFormula])

    const handleManualSync = () => {
        const ws = workspaceRef.current
        if (ws && pendingSyncFormula) {
            try {
                // Sync Logic
                const result = syncFormulaToBlocks(ws, pendingSyncFormula, true)
                if (!result) {
                    console.warn("[Workspace] Sync failed silently")
                }
                // State update will happen via onWorkspaceChange -> setGeneratedFormula -> useEffect
            } catch (e) {
                console.error("Sync failed:", e)
                alert("Error blockifying formula: " + e.message)
            }
        }
    }

    // New Ghost Grid Handler (Triggered by Icon Click)
    useEffect(() => {
        const handleGhostGridEvent = (e) => {
            const { blockId } = e.detail
            const ws = workspaceRef.current
            if (!ws) return

            const block = ws.getBlockById(blockId)
            if (block) {
                const rangeField = block.getField('RANGE') || block.getField('REF')
                const currentVal = rangeField ? rangeField.getValue() : ''

                const blockSvg = block.getSvgRoot()
                let pos = { x: window.innerWidth / 2, y: window.innerHeight / 2 }

                if (blockSvg) {
                    const rect = blockSvg.getBoundingClientRect()
                    pos = {
                        x: rect.right + 24,
                        y: (rect.top + rect.height / 2) - 150
                    }
                }

                setGhostGrid({
                    isOpen: true,
                    blockId: block.id,
                    currentRange: currentVal,
                    position: pos
                })
            }
        }

        window.addEventListener('open-ghost-grid', handleGhostGridEvent)
        return () => window.removeEventListener('open-ghost-grid', handleGhostGridEvent)
    }, [])


    useImperativeHandle(ref, () => ({
        getWorkspace: () => workspaceRef.current,
        expandAll: () => {
            const ws = workspaceRef.current;
            if (ws) {
                ws.getAllBlocks().forEach(block => block.setCollapsed(false));
            }
        },
        collapseAll: () => {
            const ws = workspaceRef.current;
            if (ws) {
                ws.getAllBlocks().forEach(block => block.setCollapsed(true));
            }
        },
        expandSelected: () => {
            try {
                const selected = Blockly.common?.getSelected();
                if (!selected) return;

                // BFS to find the "frontier" of collapsed blocks
                const queue = [{ block: selected, depth: 0 }];
                const collapsedFrontier = [];

                let index = 0;
                while (index < queue.length) {
                    const { block, depth } = queue[index++];

                    if (block.isCollapsed()) {
                        collapsedFrontier.push({ block, depth });
                    } else {
                        // If expanded, traverse inputs to find children
                        block.inputList.forEach(input => {
                            if (input.connection && input.connection.targetBlock()) {
                                queue.push({ block: input.connection.targetBlock(), depth: depth + 1 });
                            }
                        });
                    }
                }

                if (collapsedFrontier.length > 0) {
                    // Sort by depth ASC (Shallowest first)
                    collapsedFrontier.sort((a, b) => a.depth - b.depth);
                    const targetDepth = collapsedFrontier[0].depth;

                    // Expand all blocks at this frontier depth
                    collapsedFrontier.forEach(item => {
                        if (item.depth === targetDepth) {
                            item.block.setCollapsed(false);
                        }
                    });
                }
            } catch (e) {
                console.error("Expand block failed:", e);
            }
        },
        collapseSelected: () => {
            try {
                const selected = Blockly.common?.getSelected();
                if (!selected) return;

                // BFS to find all exposed expanded blocks
                const queue = [{ block: selected, depth: 0 }];
                const expandedNodes = [];

                let index = 0;
                while (index < queue.length) {
                    const { block, depth } = queue[index++];

                    if (!block.isCollapsed()) {
                        expandedNodes.push({ block, depth });

                        // Traverse children
                        block.inputList.forEach(input => {
                            if (input.connection && input.connection.targetBlock()) {
                                queue.push({ block: input.connection.targetBlock(), depth: depth + 1 });
                            }
                        });
                    }
                }

                if (expandedNodes.length > 0) {
                    // Sort by depth DESC (Deepest first)
                    expandedNodes.sort((a, b) => b.depth - a.depth);
                    const targetDepth = expandedNodes[0].depth;

                    // Collapse all blocks at this deepest level
                    expandedNodes.forEach(item => {
                        if (item.depth === targetDepth) {
                            item.block.setCollapsed(true);
                        }
                    });
                }
            } catch (e) {
                console.error("Collapse block failed:", e);
            }
        },
        tidyUp: () => {
            const ws = workspaceRef.current;
            if (ws) {
                const topBlocks = ws.getTopBlocks(true);
                let cursorY = 50;
                topBlocks.forEach(block => {
                    const xy = block.getRelativeToSurfaceXY();
                    block.moveBy(50 - xy.x, cursorY - xy.y);
                    cursorY += block.getHeightWidth().height + 40;
                });
            }
        },
        clear: () => {
            const ws = workspaceRef.current;
            if (ws && window.confirm("Are you sure you want to clear the entire workspace?")) {
                ws.clear();
            }
        },
        save: () => {
            const ws = workspaceRef.current;
            if (ws) {
                const xml = Blockly.Xml.workspaceToDom(ws);
                const xmlText = Blockly.Xml.domToText(xml);
                localStorage.setItem('en8blor_autosave', xmlText);
                alert("Project saved locally!");
            }
        },
        exportWorkspace: () => {
            const ws = workspaceRef.current;
            if (ws) {
                const xml = Blockly.Xml.workspaceToDom(ws);
                const xmlText = Blockly.Xml.domToPrettyText(xml);
                const blob = new Blob([xmlText], { type: 'text/xml' });
                const a = document.createElement('a');
                a.download = `project_${new Date().toISOString().slice(0, 10)}.en8blor`;
                a.href = URL.createObjectURL(blob);
                a.click();
            }
        },
        importWorkspace: () => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.en8blor';
            input.onchange = (e) => {
                const file = e.target.files[0];
                const reader = new FileReader();
                reader.onload = (event) => {
                    const xmlText = event.target.result;
                    const ws = workspaceRef.current;
                    if (ws) {
                        ws.clear();
                        const xml = Blockly.utils.xml.textToDom(xmlText);
                        Blockly.Xml.domToWorkspace(xml, ws);
                    }
                };
                reader.readAsText(file);
            };
            input.click();
        },
        getXml: () => {
            const ws = workspaceRef.current
            if (ws) {
                const xml = Blockly.Xml.workspaceToDom(ws)
                return Blockly.Xml.domToText(xml)
            }
            return null
        },
        loadXml: (xmlText) => {
            const ws = workspaceRef.current
            if (ws && xmlText) {
                // Disable events to prevent history spam during load
                const eventsWasEnabled = Blockly.Events.isEnabled()
                if (eventsWasEnabled) Blockly.Events.disable()

                ws.clear()
                try {
                    const xml = Blockly.utils.xml.textToDom(xmlText)
                    Blockly.Xml.domToWorkspace(xml, ws)

                    // Simple center
                    ws.scrollCenter()
                } catch (e) {
                    console.error("Failed to load XML", e)
                } finally {
                    if (eventsWasEnabled) Blockly.Events.enable()
                }
            }
        },
        loadXmlAppend: (xmlText) => {
            const ws = workspaceRef.current
            if (ws && xmlText) {
                const eventsWasEnabled = Blockly.Events.isEnabled()
                if (eventsWasEnabled) Blockly.Events.disable()

                try {
                    const xml = Blockly.utils.xml.textToDom(xmlText)

                    // 1. Get existing blocks metrics to find a safe spot
                    let maxY = 0
                    ws.getTopBlocks(false).forEach(block => {
                        const xy = block.getRelativeToSurfaceXY()
                        const h = block.getHeightWidth().height
                        if (xy.y + h > maxY) maxY = xy.y + h
                    })

                    // 2. Load new blocks
                    // We capture the new IDs by checking top blocks before and after? 
                    // Or simpler: domToWorkspace adds them. We need to move them *after*.
                    // Actually, we can just load them, then finding the ones that are seemingly at (0,0) or defaults?
                    // Better strategy: Use selection.

                    const newBlockIds = []
                    // Hook into block create event? No, events are disabled.

                    // Alternative: Manually parse XML and set x/y? 
                    // Easiest: Load, then move *everything* that was just selected? No.

                    // Robust: Use Blockly.Xml.domToWorkspace which returns the new block IDs? No it returns void.
                    // But it appends to the workspace.

                    const existingIds = new Set(ws.getTopBlocks(false).map(b => b.id))

                    Blockly.Xml.domToWorkspace(xml, ws)

                    const newBlocks = ws.getTopBlocks(false).filter(b => !existingIds.has(b.id))

                    // 3. Move new blocks to safe spot (below existing)
                    const startY = maxY > 0 ? maxY + 50 : 50
                    let currentY = startY

                    newBlocks.forEach(block => {
                        // Check if block has generic coordinates (often 0,0 or 10,10 from generator)
                        // We force move them.
                        const xy = block.getRelativeToSurfaceXY()
                        block.moveBy(50 - xy.x, currentY - xy.y)
                        currentY += block.getHeightWidth().height + 30

                        // Select the new leader
                        block.select()
                    })

                    ws.scrollCenter()

                } catch (e) {
                    console.error("Failed to append XML", e)
                } finally {
                    if (eventsWasEnabled) Blockly.Events.enable()
                }
            }
        },

        capture: () => {
            alert("Capturing workspace screenshot...");
            // Simple screenshot logic would go here, focusing on current view
        },
        toggleGrid: () => {
            const ws = workspaceRef.current;
            if (!ws) return;
            try {
                const options = ws.options.gridOptions;
                if (!options) return;

                // Simple Logic: 0 = Hidden, 40 = Visible
                const currentSpacing = options.spacing;
                const newSpacing = currentSpacing > 0 ? 0 : 40;

                options.spacing = newSpacing;
                ws.options.gridOptions.spacing = newSpacing;

                // Force Grid Update
                if (ws.getGrid()) {
                    ws.getGrid().update(ws.scale);
                }

                // Force Workspace Redraw
                Blockly.svgResize(ws);
            } catch (e) {
                console.error("Grid toggle error:", e);
            }
        },
        toggleSnap: () => {
            const ws = workspaceRef.current;
            if (ws && ws.options && ws.options.gridOptions) {
                ws.options.gridOptions.snap = !ws.options.gridOptions.snap;
            }
        },
        toggleRadar: () => {
            const ws = workspaceRef.current;
            if (ws) {
                // Ensure workspace knows its current size first
                Blockly.svgResize(ws);
                ws.zoomToFit();
                ws.scrollCenter();
            }
        },
        addBlock: (type) => {
            try {
                let ws = workspaceRef.current
                if (!ws) {
                    ws = Blockly.getMainWorkspace()
                    if (ws) workspaceRef.current = ws
                }
                if (!ws) {
                    console.error("No workspace found")
                    return
                }

                if (!Blockly.Blocks[type]) {
                    if (Blockly.Blocks['excel_' + type]) type = 'excel_' + type
                }

                if (!Blockly.Blocks[type]) {
                    console.error(`[Workspace] Block definition missing for: ${type}`)
                    return
                }

                // Suspend events safely
                const eventsWasEnabled = Blockly.Events.isEnabled()
                if (eventsWasEnabled) Blockly.Events.disable()

                try {
                    const block = ws.newBlock(type)
                    block.initSvg()
                    block.render()

                    // Center block on screen
                    const svg = ws.getParentSvg()
                    let centralized = false

                    if (svg) {
                        const rect = svg.getBoundingClientRect()
                        if (rect.width > 0 && rect.height > 0) {
                            const centerX = rect.left + (rect.width / 2)
                            const centerY = rect.top + (rect.height / 2)

                            const wsPoint = Blockly.utils.svgMath.screenToWsCoordinates(
                                ws,
                                new Blockly.utils.Coordinate(centerX, centerY)
                            )

                            const { width, height } = block.getHeightWidth()
                            const idealX = wsPoint.x - (width / 2)
                            const idealY = wsPoint.y - (height / 2)

                            const currentXY = block.getRelativeToSurfaceXY()
                            block.moveBy(idealX - currentXY.x, idealY - currentXY.y)
                            centralized = true
                        }
                    }

                    if (!centralized) {
                        block.moveBy(ws.scrollX + 50, ws.scrollY + 50)
                    }

                    block.select()

                    if (eventsWasEnabled) Blockly.Events.enable()
                    if (onWorkspaceChangeRef.current) onWorkspaceChangeRef.current()

                } catch (e) {
                    if (eventsWasEnabled) Blockly.Events.enable()
                    console.error("Manual Insertion Error:", e)
                }
            } catch (e) {
                console.error("Block insertion error:", e)
            }
        },
    }))

    // Control Handlers
    const handleCenter = () => {
        if (workspaceRef.current) workspaceRef.current.scrollCenter()
    }
    const handleZoomIn = () => {
        if (workspaceRef.current) workspaceRef.current.zoom(0, 0, 1)
    }
    const handleZoomOut = () => {
        if (workspaceRef.current) workspaceRef.current.zoom(0, 0, -1)
    }
    const handleClear = () => {
        if (workspaceRef.current && window.confirm("Clear all blocks?")) {
            workspaceRef.current.clear()
        }
    }

    useEffect(() => {
        if (!blocklyDiv.current) return

        registerBlocks()

        // Register custom context menu items for refactoring
        const registerRefactorings = () => {
            const registry = Blockly.ContextMenuRegistry.registry
            const wrapOptions = [
                {
                    id: 'wrap_if',
                    text: 'Wrap with IF',
                    type: 'excel_if',
                    input: 'LOGICAL_TEST' // The input to plug the current block into
                },
                {
                    id: 'wrap_and',
                    text: 'Wrap with AND',
                    type: 'excel_op', // 'excel_op' needs configuration for AND? Or is it a separate block? 
                    // Wait, standard 'excel_op' handles +, -, etc. Is there an 'excel_logical_op'?
                    // Looking at previous chats, 'excel_op' might be generic.
                    // Let's stick to known structural blocks: IF, IFS, SWITCH, LET.
                },
                {
                    id: 'wrap_not',
                    text: 'Wrap with NOT',
                    type: 'excel_not', // Assuming this exists or will exist. If not, maybe skip.
                    input: 'VALUE'
                }
            ]

            // NOTE: For now, strictly 'IF' is the most robust one requested.
            // Let's define the specific 'Wrap in IF' item.

            if (!registry.getItem('refactor_wrap_if')) {
                registry.register({
                    id: 'refactor_wrap_if',
                    weight: 200,
                    scopeType: Blockly.ContextMenuRegistry.ScopeType.BLOCK,
                    displayText: '✨ Wrap with IF',
                    preconditionFn: (scope) => {
                        const b = scope.block
                        // Only wrap blocks that return valid values (have output) and aren't themselves purely statement blocks (if any)
                        return (b && b.outputConnection) ? 'enabled' : 'hidden'
                    },
                    callback: (scope) => {
                        const oldBlock = scope.block
                        const ws = oldBlock.workspace
                        Blockly.Events.setGroup(true)

                        const newBlock = ws.newBlock('excel_if')
                        newBlock.initSvg()
                        newBlock.render()

                        // 1. If oldBlock was connected to a parent, transfer that connection to newBlock
                        const parentConnection = oldBlock.outputConnection.targetConnection
                        if (parentConnection) {
                            oldBlock.outputConnection.disconnect()
                            parentConnection.connect(newBlock.outputConnection)
                        }

                        // 2. Move newBlock to oldBlock's position (only matters if it's a top-level block)
                        if (!parentConnection) {
                            const xy = oldBlock.getRelativeToSurfaceXY()
                            newBlock.moveBy(xy.x, xy.y)
                        }

                        // 3. Connect oldBlock to the first input of IF (logical_test = ARG0)
                        const inputConnection = newBlock.getInput('ARG0')?.connection
                        if (inputConnection) {
                            inputConnection.connect(oldBlock.outputConnection)
                        }

                        newBlock.select()
                        Blockly.Events.setGroup(false)
                    }
                })
            }
        }
        registerRefactorings()

        // Register Renderer safely
        const isRendererRegistered = registerRenderer();

        // I'm initializing the Workspace with the necessary controls.
        workspaceRef.current = Blockly.inject(blocklyDiv.current, {
            toolbox: null, // Reverted to null to remove vertical border
            grid: {
                spacing: 40,
                length: 1,
                colour: 'rgba(148, 170, 220, 0.14)', // Subtle blue-grey dots on the ink background
                snap: true
            },
            zoom: {
                controls: false, // Hide default to use our custom React ones
                wheel: true,
                startScale: 1.0,
                maxScale: 3,
                minScale: 0.3,
                scaleSpeed: 1.2,
                pinch: true
            },
            theme: mainTheme,
            renderer: isRendererRegistered ? 'premium_renderer' : 'geras',
            readOnly: false,
            trashcan: false, // Hide default to use our custom React one
            move: {
                scrollbars: true,
                drag: true,
                wheel: true
            }
        })




        // Dynamic Resize Observer for Layout Changes (e.g. Sidebar/Grid toggle)
        const resizeObserver = new ResizeObserver(() => {
            if (workspaceRef.current) {
                Blockly.svgResize(workspaceRef.current)
            }
        })
        if (blocklyDiv.current) {
            resizeObserver.observe(blocklyDiv.current)
        }

        // Force an immediate resize to handle layout shifts
        setTimeout(() => {
            if (workspaceRef.current) {
                Blockly.svgResize(workspaceRef.current)
                workspaceRef.current.scrollCenter();
            }
        }, 50);

        // Initial resize
        Blockly.svgResize(workspaceRef.current)

        // Sync listener
        const onWorkspaceChange = (event) => {
            if (!workspaceRef.current) return

            // --- REAL-TIME LOGIC VALIDATOR ---
            // Diagnoses semantic errors standard checks might miss
            try {
                const ws = workspaceRef.current
                const blocks = ws.getAllBlocks(false)
                const mathTypes = ['excel_sum', 'excel_average', 'excel_min', 'excel_max', 'excel_product', 'excel_number_arithmetic']
                const textTypes = ['excel_string', 'excel_concat', 'excel_text']

                blocks.forEach(block => {
                    let error = null

                    // 1. Math Functions shouldn't take Text
                    if (mathTypes.includes(block.type) || block.type.startsWith('math_')) {
                        block.inputList.forEach(input => {
                            if (input.connection && input.connection.targetBlock()) {
                                const target = input.connection.targetBlock()
                                if (textTypes.includes(target.type) || target.outputConnection?.getCheck()?.includes('String')) {
                                    error = "Type Error: This math function expects Numbers, but received Text."
                                }
                            }
                        })
                    }

                    // 2. Variable/Reference Checks
                    if (block.type === 'excel_reference') {
                        const val = block.getFieldValue('RANGE') || ''
                        if (!val) error = "Warning: Empty Reference"
                    }

                    // Set/Clear Warning
                    if (error) {
                        block.setWarningText(error)
                        // Ensure visual update for Radar
                        if (!block.warning) block.setWarningText(error)
                    } else {
                        block.setWarningText(null)
                    }
                })
            } catch (e) {
                console.warn("Validator error:", e)
            }
            // Ghost Grid trigger removed (now via icon)

            try {
                // Contextual Palette Logic
                const updatePalette = (blockId) => {
                    const block = workspaceRef.current.getBlockById(blockId)
                    // Check if it's a "Formula Block"
                    const primitiveTypes = ['excel_number', 'excel_string', 'excel_reference', 'excel_variable', 'excel_start']
                    const isFormula = block && !primitiveTypes.includes(block.type) && block.inputList.some(i => i.type === Blockly.inputs.inputTypes.VALUE)

                    if (isFormula) {
                        const element = block.getSvgRoot()
                        if (element) {
                            const rect = element.getBoundingClientRect()
                            const containerRect = blocklyDiv.current.getBoundingClientRect()
                            setPaletteTarget({
                                id: blockId,
                                pos: {
                                    x: rect.left - containerRect.left,
                                    y: rect.top - containerRect.top
                                },
                                size: { width: rect.width, height: rect.height }
                            })
                        }
                    } else {
                        setPaletteTarget(null)
                    }
                }

                // Handle Palette Lifecycle Events
                // QUERY: Use the REF to check the current target, not the stale state
                const currentTargetId = paletteTargetIdRef.current

                if (event) {
                    // 1. Selection: Show palette
                    if (event.type === Blockly.Events.SELECTED) {
                        const selectedBlockId = event.newElementId
                        useAppStore.getState().setSelectedBlockId(selectedBlockId)

                        // Sync Ref
                        paletteTargetIdRef.current = selectedBlockId

                        if (selectedBlockId) {
                            // Delay to allow UI to settle
                            setTimeout(() => {
                                // Double check if still selected
                                if (paletteTargetIdRef.current === selectedBlockId) {
                                    updatePalette(selectedBlockId)
                                }
                            }, 50)
                        } else {
                            setPaletteTarget(null) // Deselect
                        }
                    }
                    // 2. Move / Drag: Update position if it's the target block
                    else if ((event.type === Blockly.Events.BLOCK_MOVE || event.type === Blockly.Events.BLOCK_DRAG)) {
                        if (currentTargetId && event.blockId === currentTargetId) {
                            // Use RAF for smoother drag updates? Or just calling it is fine.
                            updatePalette(currentTargetId)
                        }
                    }
                    // 3. Delete: Close if target block is deleted
                    else if (event.type === Blockly.Events.BLOCK_DELETE) {
                        // Check if the deleted block is the one we are tracking
                        // Note: event.ids (array) is sometimes used for multi-delete, but blockId is standard for single
                        if (currentTargetId && event.blockId === currentTargetId) {
                            setPaletteTarget(null)
                            paletteTargetIdRef.current = null
                        }
                    }
                    // 4. Click Background: Close
                    else if (event.type === Blockly.Events.CLICK && !event.blockId) {
                        setPaletteTarget(null)
                        paletteTargetIdRef.current = null
                    }
                }

                // Reference Highlighting Logic (Existing)
                if (event && event.type === Blockly.Events.SELECTED) {
                    const block = workspaceRef.current.getBlockById(event.newElementId)
                    if (block && block.type === 'excel_reference') {
                        const refValue = block.getFieldValue('RANGE')
                        useAppStore.getState().setHighlightedReference(refValue)
                    } else {
                        useAppStore.getState().setHighlightedReference(null)
                    }
                }

                // Handle block changes (e.g., cell reference edits).
                if (event && event.type === Blockly.Events.CHANGE) {
                    const selectedBlockId = useAppStore.getState().selectedBlockId
                    if (selectedBlockId && event.blockId === selectedBlockId) {
                        const block = workspaceRef.current.getBlockById(selectedBlockId)
                        if (block && block.type === 'excel_reference') {
                            const newVal = block.getFieldValue('RANGE')
                            useAppStore.getState().setHighlightedReference(newVal)
                        }
                    }
                }

                // Skip UI events for formula generation (except selection)
                if (event && (event.type === Blockly.Events.UI || event.type === Blockly.Events.CLICK)) {
                    // Only process if it's a selection event
                    if (event.type !== Blockly.Events.SELECTED) return
                }

                const topBlocks = workspaceRef.current.getTopBlocks(false)

                // If workspace is empty, reset everything
                if (topBlocks.length === 0) {
                    setGeneratedFormula('')
                    useAppStore.getState().setSelectedBlockId(null)
                    setMissingStartBlock(false)
                    return
                }

                // Check for excel_start block presence
                const hasStartBlock = topBlocks.some(b => b.type === 'excel_start')

                if (!hasStartBlock) {
                    setMissingStartBlock(true)
                    setGeneratedFormula('')
                    return
                }

                setMissingStartBlock(false)

                const selectedBlockId = useAppStore.getState().selectedBlockId
                let root = null
                let formula = ''

                // Priority 1: If a block is selected, generate its formula
                if (selectedBlockId) {
                    const selectedBlock = workspaceRef.current.getBlockById(selectedBlockId)
                    if (selectedBlock && selectedBlock.type !== 'excel_reference') {
                        // Find the root block (excel_start or top-level formula block)
                        let current = selectedBlock
                        while (current.getParent()) {
                            current = current.getParent()
                        }
                        root = current
                    }
                }

                // Priority 2: If no selection or selected block is a reference, find excel_start
                if (!root) {
                    root = topBlocks.find(b => b.type === 'excel_start')
                }

                // Generate formula
                if (root) {
                    javascriptGenerator.init(workspaceRef.current)
                    formula = javascriptGenerator.blockToCode(root)
                    if (Array.isArray(formula)) formula = formula[0]
                }

                // Construct final string:
                let final = ''
                if (formula) {
                    final = formula.startsWith('=') ? formula : `=${formula}`
                } else if (root && root.type === 'excel_start') {
                    final = '='
                }

                // The separator is applied by the block generators themselves (never a blind
                // text replace, which used to corrupt commas inside strings)
                setGeneratedFormula(final)
            } catch (e) {
                console.warn("Formula generation skipped:", e)
            }
        }

        // Assign to ref for external access
        onWorkspaceChangeRef.current = onWorkspaceChange

        workspaceRef.current.addChangeListener(onWorkspaceChange)

        const wsResizeObserver = new ResizeObserver(() => {
            if (workspaceRef.current) {
                Blockly.svgResize(workspaceRef.current)
            }
        })
        wsResizeObserver.observe(blocklyDiv.current)

        return () => {
            if (workspaceRef.current) {
                workspaceRef.current.dispose()
                workspaceRef.current = null
            }
            wsResizeObserver.disconnect()
            resizeObserver.disconnect()
        }
        // The workspace is created ONCE. Language/separator changes are handled by the
        // effects below without destroying the user's blocks.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // Separator change: just regenerate the formula text
    useEffect(() => {
        onWorkspaceChangeRef.current?.()
    }, [separator])

    // Language change: re-register block definitions (labels) and reload the same blocks
    const lastLanguageRef = useRef(language)
    useEffect(() => {
        const ws = workspaceRef.current
        if (!ws || lastLanguageRef.current === language) return
        lastLanguageRef.current = language

        const xml = Blockly.Xml.workspaceToDom(ws)
        const eventsWereEnabled = Blockly.Events.isEnabled()
        if (eventsWereEnabled) Blockly.Events.disable()
        try {
            ws.clear()
            registerBlocks()
            Blockly.Xml.domToWorkspace(xml, ws)
        } catch (e) {
            console.error("Language switch reload failed:", e)
        } finally {
            if (eventsWereEnabled) Blockly.Events.enable()
        }
        onWorkspaceChangeRef.current?.()
    }, [language])

    // MINI MAP SYNC LOGIC
    useEffect(() => {
        // Cleanup function for when the component unmounts or showMiniMap changes
        const cleanup = () => {
            if (miniWorkspaceRef.current) {
                miniWorkspaceRef.current.dispose()
                miniWorkspaceRef.current = null
            }
        }

        if (!showMiniMap) {
            cleanup()
            return
        }

        // Delay initialization to ensure DOM is ready and animated in
        const timer = setTimeout(() => {
            if (!miniMapRef.current || !workspaceRef.current) return
            if (miniWorkspaceRef.current) return // Prevention

            try {
                // Safe Renderer Check
                // We access the global registry safely, fallback to 'geras' if premium isn't found
                let rendererId = 'geras'
                try {
                    if (Blockly.registry.getClass('renderer', 'premium_renderer')) {
                        rendererId = 'premium_renderer'
                    }
                } catch (e) { /* ignore */ }

                // Initialize Mini Workspace
                const miniWs = Blockly.inject(miniMapRef.current, {
                    readOnly: true,
                    move: {
                        scrollbars: true, // Infinite canvas
                        drag: false,
                        wheel: false
                    },
                    zoom: {
                        controls: false,
                        wheel: false,
                        startScale: 0.1, // Start zoomed out
                        minScale: 0.001, // Allow practically infinite zoom out
                        maxScale: 0.15 // CRITICAL: Never let it zoom in close. Always "Mini".
                    },
                    theme: mainTheme,
                    renderer: rendererId || 'geras', // Fallback
                    trashcan: false, // Ensure no UI takes space
                    grid: { spacing: 60, length: 1, colour: 'rgba(255,255,255,0.03)' }
                })
                miniWorkspaceRef.current = miniWs

                // Hide Rendered Scrollbars Programmatically
                const hideScrollbars = () => {
                    if (!miniMapRef.current) return
                    const content = miniMapRef.current
                    // Inject a style to force hide scrollbars within this specific container
                    const style = document.createElement('style')
                    // Scoped to the minimap container so the main workspace keeps its scrollbars
                    style.textContent = `
                       .en8-minimap .blocklyScrollbarHorizontal, .en8-minimap .blocklyScrollbarVertical,
                       .en8-minimap .blocklyScrollbarHandle, .en8-minimap .blocklyScrollbarBackground {
                           display: none !important;
                       }
                       .en8-minimap .blocklyMainBackground {
                           stroke: none !important;
                       }
                   `
                    content.appendChild(style)
                }
                hideScrollbars()

                // Sync function
                const sync = () => {
                    if (!workspaceRef.current || !miniWs) return
                    try {
                        const mainWs = workspaceRef.current

                        // 1. Capture All Blocks
                        const xml = Blockly.Xml.workspaceToDom(mainWs)

                        // 2. Load into Mini Map
                        Blockly.Events.disable()
                        miniWs.clear()
                        Blockly.Xml.domToWorkspace(xml, miniWs)
                        Blockly.Events.enable()

                        // --- CONTEXT-AWARE RADAR: Inject Status ---
                        const mainBlocks = mainWs.getAllBlocks(false)
                        mainBlocks.forEach(mainBlock => {
                            // 1. Check for Errors (Warnings) -> Pulse Red
                            if (mainBlock.warning) {
                                const miniBlock = miniWs.getBlockById(mainBlock.id)
                                if (miniBlock) {
                                    const svg = miniBlock.getSvgRoot()
                                    if (svg) svg.classList.add('radar-error')
                                }
                            }

                            // 2. Check for Selection (Eval Simulation) -> Pulse Blue
                            // If selected, we assume it's "active/evaluating" context
                            if (Blockly.common.getSelected()?.id === mainBlock.id) {
                                const miniBlock = miniWs.getBlockById(mainBlock.id)
                                if (miniBlock) {
                                    const svg = miniBlock.getSvgRoot()
                                    if (svg) svg.classList.add('radar-eval')
                                }
                            }
                        })

                        // 3. Force Fit with Anchor to Origin (0,0)
                        // This prevents "floaty" behavior where the map just centers the blocks.
                        // By including (0,0), we respect the global coordinate system.
                        setTimeout(() => {
                            if (!miniWs) return
                            Blockly.svgResize(miniWs)

                            const blocks = miniWs.getTopBlocks(false)
                            if (blocks.length === 0) {
                                miniWs.zoomReset()
                                return
                            }

                            // Calculate Bounds
                            let minX = 0, maxX = 100 // Default to some origin scale
                            let minY = 0, maxY = 100

                            // 1. Include Global Origin (Key to "Replica" feel)
                            // This ensures blocks moving right *look* like they move right
                            minX = 0; minY = 0;
                            maxX = 0; maxY = 0;

                            // 2. Expand to include all blocks
                            let hasBlocks = false
                            blocks.forEach(block => {
                                const xy = block.getRelativeToSurfaceXY()
                                const size = block.getHeightWidth()

                                // Initialize if first block (and override 0,0 strictness if needed, 
                                // actually we WANT to keep 0,0 as an anchor, so we just expand)
                                if (!hasBlocks) {
                                    minX = Math.min(minX, xy.x)
                                    maxX = Math.max(maxX, xy.x + size.width)
                                    minY = Math.min(minY, xy.y)
                                    maxY = Math.max(maxY, xy.y + size.height)
                                    hasBlocks = true
                                } else {
                                    minX = Math.min(minX, xy.x)
                                    maxX = Math.max(maxX, xy.x + size.width)
                                    minY = Math.min(minY, xy.y)
                                    maxY = Math.max(maxY, xy.y + size.height)
                                }
                            })

                            // Add Padding (20%)
                            const contentW = maxX - minX
                            const contentH = maxY - minY
                            const margin = Math.max(contentW, contentH) * 0.2

                            const finalMinX = minX - margin
                            const finalMinY = minY - margin
                            const finalW = contentW + (margin * 2)
                            const finalH = contentH + (margin * 2)

                            // Calculate Scale
                            const container = miniMapRef.current.getBoundingClientRect()
                            const scaleX = container.width / finalW
                            const scaleY = container.height / finalH
                            const finalScale = Math.min(scaleX, scaleY, 0.15) // Still Cap Max Scale

                            // Center
                            const centerX = finalMinX + (finalW / 2)
                            const centerY = finalMinY + (finalH / 2)

                            miniWs.zoom(centerX, centerY, finalScale)

                        }, 50)
                    } catch (e) {
                        console.warn("MiniMap sync error", e)
                    }
                }

                // Debounce Sync
                let syncTimeout
                const debouncedSync = () => {
                    clearTimeout(syncTimeout)
                    syncTimeout = setTimeout(sync, 100)
                }

                sync() // Initial sync

                // Listeners
                const mainWs = workspaceRef.current
                const listener = (e) => {
                    if (e.type === Blockly.Events.UI) return
                    if (e.type === Blockly.Events.BLOCK_DRAG && e.isStart) return
                    if (e.type === Blockly.Events.BLOCK_MOVE ||
                        e.type === Blockly.Events.BLOCK_CREATE ||
                        e.type === Blockly.Events.BLOCK_DELETE ||
                        e.type === Blockly.Events.CHANGE) {
                        debouncedSync()
                    }
                }
                mainWs.addChangeListener(listener)

                const miniListener = (e) => {
                    if (e.type === Blockly.Events.CLICK) {
                        const blockId = e.blockId
                        if (blockId && workspaceRef.current) {
                            const mainBlock = workspaceRef.current.getBlockById(blockId)
                            if (mainBlock) {
                                mainBlock.select()
                                workspaceRef.current.centerOnBlock(mainBlock.id)
                            }
                        }
                    }
                }
                miniWs.addChangeListener(miniListener)

                // Store cleanup for this specific instance
                miniWs.cleanupListeners = () => {
                    mainWs.removeChangeListener(listener)
                    clearTimeout(syncTimeout)
                }

            } catch (e) {
                console.error("MiniMap Initialization Failed:", e)
            }
        }, 100) // 100ms delay to allow AnimatePresence to render div

        return () => {
            clearTimeout(timer)
            if (miniWorkspaceRef.current && miniWorkspaceRef.current.cleanupListeners) {
                miniWorkspaceRef.current.cleanupListeners()
            }
            cleanup()
        }
    }, [showMiniMap])


    // --- MAGNETIC FOCUS MODE (SPOTLIGHT) ---
    const [focusRootId, setFocusRootId] = useState(null)
    const lastClickRef = useRef({ time: 0, id: null })

    useEffect(() => {
        const ws = workspaceRef.current
        if (!ws) return

        const updateVisuals = () => {
            const allBlocks = ws.getAllBlocks(false)

            if (!focusRootId) {
                allBlocks.forEach(b => {
                    const svg = b.getSvgRoot()
                    if (svg) svg.classList.remove('dimmed-block', 'spotlight-block')
                })
                return
            }

            const rootBlock = ws.getBlockById(focusRootId)
            let focusSet = new Set()
            if (rootBlock) {
                const trueRoot = rootBlock.getRootBlock()
                const descendants = trueRoot.getDescendants(false)
                descendants.forEach(b => focusSet.add(b.id))
            }

            allBlocks.forEach(b => {
                const svg = b.getSvgRoot()
                if (svg) {
                    if (focusSet.has(b.id)) {
                        svg.classList.add('spotlight-block')
                        svg.classList.remove('dimmed-block')
                    } else {
                        svg.classList.add('dimmed-block')
                        svg.classList.remove('spotlight-block')
                    }
                }
            })
        }
        updateVisuals()
    }, [focusRootId])

    // Detect Double Click via Blockly Events
    useEffect(() => {
        const ws = workspaceRef.current
        if (!ws) return

        const handleBlocklyClick = (e) => {
            // Log ALL clicks to debug
            if (e.type === Blockly.Events.CLICK) {

                if (e.blockId) {
                    const now = Date.now()
                    const last = lastClickRef.current

                    // Relaxed Double Click: 500ms window, matching ID
                    if (last.id === e.blockId && (now - last.time) < 500) {
                        // TRIGGER FOCUS
                        setFocusRootId(prev => {
                            const next = prev === e.blockId ? null : e.blockId
                            return next
                        })
                    }

                    lastClickRef.current = { time: now, id: e.blockId }
                } else {
                    // Background click
                    setFocusRootId(null)
                }
            }
        }

        ws.addChangeListener(handleBlocklyClick)
        return () => ws.removeChangeListener(handleBlocklyClick)
    }, [])

    // --- GESTURE WIRING ("THE SWIPE") ---
    const [gestureWire, setGestureWire] = useState(null) // { startBlockId, startX, startY, currentX, currentY }
    const gestureRef = useRef(null)

    const handleGestureStart = (e) => {
        // Trigger: Shift + Click on a Block
        if (e.shiftKey) {
            // Find if we clicked on a block
            const ws = workspaceRef.current
            // We need to use Blockly's internal hit testing or just trust the event target?
            // React event target might be the SVG path.
            // Let's rely on standard logic:
            // The event is on the container DIV. We need to find the block relative to this.
            // A better way: Hook into Blockly events? No.
            // Let's use getBlockOnSelection? No.

            // We can check if a block is currently selected/hovered?
            // Actually, let's look at the target element.
            let element = e.target
            let blockId = null
            while (element && element !== e.currentTarget) {
                // Blockly blocks have data-id usually or we can map SVG to block
                // Simplified: Use the currently selected block if we are clicking near it?
                // Robust: Blockly.BlockSvg.getBlockFromElement(element) - if available.
                // Or: block.id is strictly internal. 

                // Hack: If Shift is held, we assume the user is trying to "shoot" a wire from the LAST SELECTED block or the one under cursor.
                // Let's use the one under cursor.
                // Blockly.common.getMainWorkspace().getBlockById(...)
                // We'll proceed if we have a valid start.
                break
            }

            // PRO APPROACH: Use Blockly.gesture to intercept? Too complex.
            // SIMPLE: If Shift is held, we start a wire from the *Selected* block (if any) to the mouse.
            const selected = Blockly.common.getSelected()
            if (selected) {
                const svgGroup = selected.getSvgRoot()
                const rect = svgGroup.getBoundingClientRect()
                const containerRect = blocklyDiv.current.getBoundingClientRect()

                // Start from center of block
                const startX = (rect.left - containerRect.left) + (rect.width / 2)
                const startY = (rect.top - containerRect.top) + (rect.height / 2)

                setGestureWire({
                    startBlockId: selected.id,
                    startX,
                    startY,
                    currentX: startX,
                    currentY: startY
                })
                e.preventDefault() // Stop panning/selection
            }
        }
    }

    const handleGestureMove = (e) => {
        if (gestureWire) {
            const containerRect = blocklyDiv.current.getBoundingClientRect()
            setGestureWire(prev => ({
                ...prev,
                currentX: e.clientX - containerRect.left,
                currentY: e.clientY - containerRect.top
            }))
        }
    }

    const handleGestureEnd = (e) => {
        if (!gestureWire) return

        // 1. Find Target Block under cursor
        // We can use document.elementFromPoint
        const targetEl = document.elementFromPoint(e.clientX, e.clientY)
        // Climb up to find block
        const ws = workspaceRef.current

        // HACK: Loop all blocks and check bounding rects (Simpler/Robust)
        const containerRect = blocklyDiv.current.getBoundingClientRect()
        const mouseX = e.clientX - containerRect.left
        const mouseY = e.clientY - containerRect.top

        const allBlocks = ws.getAllBlocks(false)
        let targetBlock = null

        // Find block under cursor (ignoring start block)
        for (let b of allBlocks) {
            if (b.id === gestureWire.startBlockId) continue

            const root = b.getSvgRoot()
            if (root) {
                const bRect = root.getBoundingClientRect()
                const localLeft = bRect.left - containerRect.left
                const localTop = bRect.top - containerRect.top

                if (
                    mouseX >= localLeft &&
                    mouseX <= localLeft + bRect.width &&
                    mouseY >= localTop &&
                    mouseY <= localTop + bRect.height
                ) {
                    targetBlock = b
                    break
                }
            }
        }

        if (targetBlock) {
            // 2. Try to Connect
            const sourceBlock = ws.getBlockById(gestureWire.startBlockId)

            // Logic: Output of Source -> Input of Target
            if (sourceBlock.outputConnection) {
                // Find first compatible value input on target
                const targetConnection = targetBlock.inputList.find(i =>
                    i.connection &&
                    i.connection.checkType_(sourceBlock.outputConnection) // Check compatibility
                )?.connection

                if (targetConnection) {
                    targetConnection.connect(sourceBlock.outputConnection)
                    // Sound effect? Visual pop?
                }
            }
        }

        setGestureWire(null)
    }

    return (
        <div
            className="flex-1 relative bg-ink-900"
            onMouseDownCapture={handleGestureStart}
            onMouseMove={handleGestureMove}
            onMouseUp={handleGestureEnd}
        >
            <div
                ref={blocklyDiv}
                className="absolute inset-0 w-full h-full"
            />

            {/* Gesture Wire SVG Overlay */}
            {gestureWire && (
                <svg className="absolute inset-0 w-full h-full pointer-events-none z-50">
                    <line
                        x1={gestureWire.startX}
                        y1={gestureWire.startY}
                        x2={gestureWire.currentX}
                        y2={gestureWire.currentY}
                        stroke="#0A84FF"
                        strokeWidth="4"
                        strokeDasharray="5,5"
                        strokeLinecap="round"
                    >
                        <animate attributeName="stroke-dashoffset" from="10" to="0" dur="0.2s" repeatCount="indefinite" />
                    </line>
                    <circle cx={gestureWire.currentX} cy={gestureWire.currentY} r="6" fill="#0A84FF" />
                </svg>
            )}

            {/* BLOCK SHELF / STAGING AREA */}
            {/* BLOCK SHELF / ROADMAP */}
            <AnimatePresence>
                {showShelf && (
                    <motion.div
                        ref={shelfRef}
                        drag
                        dragControls={dragControls}
                        dragListener={false}
                        dragMomentum={false}
                        initial={{ opacity: 0, scale: 0.95, x: 20 }}
                        animate={{ opacity: 1, scale: 1, x: 0 }}
                        exit={{ opacity: 0, scale: 0.95, x: 20 }}
                        className="absolute top-4 right-4 w-48 h-96 border-2 border-dashed border-white/20 bg-black/5 hover:bg-black/10 backdrop-blur-none rounded-2xl flex flex-col items-center justify-start p-0 select-none z-30 pointer-events-none hover:border-white/40 transition-all shadow-xl"
                    >
                        {/* Drag Handle */}
                        <div
                            onPointerDown={(e) => dragControls.start(e)}
                            className="w-full h-8 bg-white/10 hover:bg-white/20 rounded-t-xl cursor-grab active:cursor-grabbing flex items-center justify-center pointer-events-auto transition-colors"
                        >
                            <div className="w-8 h-1 bg-white/30 rounded-full" />
                        </div>

                        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center opacity-30">
                            <MapIcon size={32} className="mx-auto mb-2" />
                            <h3 className="text-xs font-bold uppercase tracking-widest mb-1">Roadmap</h3>
                            <p className="text-[10px] font-medium leading-relaxed">
                                Work in progress...
                            </p>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* MINI MAP PANEL */}
            <AnimatePresence>
                {showMiniMap && (
                    <motion.div
                        drag
                        dragControls={miniMapDragControls}
                        dragListener={false}
                        dragMomentum={false}
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        style={{
                            width: 300,
                            // Dynamic height based on main workspace aspect ratio
                            height: workspaceRef.current && blocklyDiv.current
                                ? 300 * (blocklyDiv.current.getBoundingClientRect().height / blocklyDiv.current.getBoundingClientRect().width)
                                : 200
                        }}
                        className="absolute bottom-24 right-6 bg-ink-900 border border-white/10 rounded-xl shadow-2xl z-30 overflow-hidden flex flex-col"
                    >
                        {/* Map Container */}
                        <div className="flex-1 relative bg-black/20 group">
                            <div
                                ref={miniMapRef}
                                className="en8-minimap absolute inset-0 w-full h-full pointer-events-auto cursor-crosshair"
                            />

                            {/* Minimalist Floating Header / Drag Handle - Appears on Hover */}
                            <div
                                onPointerDown={(e) => miniMapDragControls.start(e)}
                                className="absolute top-2 left-2 right-2 flex items-center justify-between p-2 rounded-lg bg-black/60 backdrop-blur-md opacity-0 group-hover:opacity-100 transition-opacity duration-200 cursor-grab active:cursor-grabbing z-10"
                            >
                                <span className="text-[9px] font-thin text-white/20 tracking-widest pl-1">Navigation</span>
                                <button
                                    onClick={(e) => { e.stopPropagation(); setShowMiniMap(false); }}
                                    className="text-white/20 hover:text-white transition-colors"
                                >
                                    <X size={12} />
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Minimalist Formula Detection Prompt - Bottom-Center */}
            <AnimatePresence>
                {pendingSyncFormula && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-ink-800/90 backdrop-blur-md border border-white/5 pr-2 pl-4 py-1.5 rounded-full shadow-2xl flex items-center gap-4 z-50 pointer-events-auto"
                    >
                        <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest pl-1">Formula in {selectedCell?.ref}</span>
                        <div className="h-3 w-px bg-white/10" />
                        <button
                            onClick={handleManualSync}
                            className="text-[11px] font-bold text-en-green hover:text-en-green/80 transition-colors"
                        >
                            en8blor It!
                        </button>
                        <button
                            onClick={() => setPendingSyncFormula(null)}
                            className="bg-white/5 hover:bg-white/10 p-1.5 rounded-full text-white/40 hover:text-white transition-all ml-1"
                        >
                            <X size={12} />
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Missing Start Block Warning */}
            {missingStartBlock && (
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 pointer-events-none z-10 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    <div className="bg-red-500/10 border border-red-500/20 backdrop-blur-md text-red-100 px-4 py-2 rounded-lg shadow-2xl flex items-center gap-2">
                        <span className="text-lg">⚠️</span>
                        <span className="text-xs font-medium font-mono">Insert <span className="bg-red-500/30 px-1 rounded text-white">=</span> block to start</span>
                    </div>
                </div>
            )}

            {/* Contextual Palette - Floating Trigger */}
            <AnimatePresence>
                {paletteTarget && (
                    <motion.div
                        drag
                        dragMomentum={false}
                        initial={{ opacity: 0, scale: 0.95, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 10 }}
                        style={{
                            position: 'absolute',
                            left: paletteTarget.pos.x,
                            top: paletteTarget.pos.y - 65, // Good separation
                        }}
                        className="flex items-center gap-0.5 bg-ink-900/95 backdrop-blur-2xl border border-white/10 p-0.5 rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] z-[100] group cursor-grab active:cursor-grabbing"
                    >
                        <div className="flex items-center gap-1.5 pl-2 pr-1.5 border-r border-white/5 mr-0.5 pointer-events-none">
                            <MousePointer2 size={11} className="text-white/20" />
                            <Boxes size={12} className="text-en-green" />
                            <span className="text-[9px] font-bold text-white/40 uppercase tracking-widest">Inject</span>
                        </div>

                        {[
                            { type: 'number', icon: <Hash size={13} />, label: 'Num' },
                            { type: 'string', icon: <Type size={13} />, label: 'Text' },
                            { type: 'reference', icon: <MousePointer2 size={13} />, label: 'Ref' },
                            { type: 'variable', icon: <User size={13} />, label: 'Var' },
                            { type: 'op', icon: <Plus size={13} />, label: 'Op' },
                            { type: 'cmp', icon: <Equal size={13} />, label: 'Cmp' },
                        ].map(opt => (
                            <button
                                key={opt.type}
                                onClick={() => {
                                    const type = `excel_${opt.type}`
                                    const ws = workspaceRef.current
                                    if (!ws) return

                                    // 1. Create block
                                    const newBlock = ws.newBlock(type)

                                    // SPECIAL LOGIC: Dynamic Variable Naming (X, Y, Z, M)
                                    if (opt.type === 'variable') {
                                        const names = ['x', 'y', 'z', 'm']
                                        const name = names[varCycleIndex % names.length]
                                        newBlock.setFieldValue(name, 'VAR')
                                        setVarCycleIndex(prev => prev + 1)
                                    }

                                    newBlock.initSvg()
                                    newBlock.render()

                                    // 2. Try to connect to target
                                    const targetBlock = ws.getBlockById(paletteTarget.id)
                                    if (targetBlock) {
                                        // Find first empty value input
                                        const emptyInput = targetBlock.inputList.find(i =>
                                            i.type === Blockly.inputs.inputTypes.VALUE &&
                                            !i.connection.targetConnection
                                        )

                                        if (emptyInput) {
                                            emptyInput.connection.connect(newBlock.outputConnection)
                                        } else {
                                            // Fallback: Place nicely below
                                            const xy = targetBlock.getRelativeToSurfaceXY()
                                            newBlock.moveBy(xy.x + 40, xy.y + targetBlock.getHeightWidth().height + 20)
                                        }
                                    }

                                    newBlock.select()
                                }}
                                className="flex flex-col items-center justify-center w-7 h-7 hover:bg-white/10 text-white/40 hover:text-en-green rounded-lg transition-all relative"
                                title={opt.label}
                            >
                                {opt.icon}
                                <span className="absolute -bottom-6 opacity-0 group-hover:opacity-100 text-[9px] font-medium transition-opacity pointer-events-none">{opt.label}</span>
                            </button>
                        ))}

                        <div className="w-px h-4 bg-white/5 mx-0.5" />

                        <button
                            onClick={() => setPaletteTarget(null)}
                            className="w-6 h-6 flex items-center justify-center hover:bg-red-500/20 text-white/20 hover:text-red-400 rounded-md transition-colors"
                        >
                            <X size={12} />
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* "Holographic" Ghost Grid Overlay */}
            <AnimatePresence>
                {ghostGrid.isOpen && (
                    <GhostGridOverlay
                        isOpen={ghostGrid.isOpen}
                        onClose={() => setGhostGrid(prev => ({ ...prev, isOpen: false }))}
                        currentRange={ghostGrid.currentRange}
                        position={ghostGrid.position}
                        onSelect={(newRange) => {
                            const ws = workspaceRef.current
                            if (ws && ghostGrid.blockId) {
                                const block = ws.getBlockById(ghostGrid.blockId)
                                if (block) {
                                    // Update the field
                                    // Supports both 'RANGE' (new standard) and 'REF' (legacy/fallback)
                                    if (block.getField('RANGE')) block.setFieldValue(newRange, 'RANGE')
                                    else if (block.getField('REF')) block.setFieldValue(newRange, 'REF')

                                    // Update state to reflect change instantly in the overlay header
                                    setGhostGrid(prev => ({ ...prev, currentRange: newRange }))
                                }
                            }
                        }}
                    />
                )}
            </AnimatePresence>

            {/* Custom Controls */}
            <WorkspaceControls
                onCenter={handleCenter}
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                onClear={handleClear}
                onToggleShelf={() => setShowShelf(!showShelf)}
                showShelf={showShelf}
                onToggleMiniMap={() => setShowMiniMap(!showMiniMap)}
                showMiniMap={showMiniMap}
            />
        </div>
    )
})

Workspace.displayName = 'Workspace'

export default Workspace


