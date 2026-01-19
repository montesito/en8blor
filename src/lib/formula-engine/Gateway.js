/**
 * This is the "Gateway," which connects formula strings to Blockly blocks.
 * It takes a raw formula string, parse it into an AST, and then 
 * programmatically build the corresponding blocks in the workspace.
 * This ensures that when you type a formula in the grid, the blocks update automatically.
 */

import * as Blockly from 'blockly';
// import { FormulaAst } from './types';
import { tokenize } from './lexer';
import { parse } from './parser';



/**
 * This is the shared helper to parse a formula string into an AST.
 */
function parseFormulaToAst(formula) {
    if (!formula) return null;
    const tokens = tokenize(formula);
    return parse(tokens);
}


/**
 * @param {Blockly.WorkspaceSvg} workspace 
 * @param {string} formula 
 * @param {boolean} shouldClear 
 * @returns {Blockly.BlockSvg | null}
 */
export function syncFormulaToBlocks(workspace, formula, shouldClear = true) {
    if (!formula) {
        console.warn("[Gateway] No formula provided");
        return null;
    }

    // Auto-fix: If a leading '=' is missing, I'll add it to ensure consistent parsing.
    if (!formula.startsWith('=')) {
        formula = '=' + formula;
    }

    console.log("[Gateway] Syncing formula:", formula, "shouldClear:", shouldClear);

    try {
        const ast = parseFormulaToAst(formula);

        if (shouldClear) {
            workspace.clear();
        }

        // Starting with the special "excel_start" block, which represents the '=' sign in Excel
        const rootBlock = workspace.newBlock('excel_start');
        if (!rootBlock) {
            throw new Error("Could not create excel_start block. Is it registered?");
        }

        // Initial render to ensure generic dimensions
        rootBlock.initSvg();
        rootBlock.render();

        // Connect the AST (Build the tree)
        const inputConnection = rootBlock.getInput('FORMULA')?.connection;
        if (inputConnection) {
            try {
                const built = buildBlockForAst(workspace, ast);
                if (built && built.outputConnection) {
                    inputConnection.connect(built.outputConnection);
                    console.log("[Gateway] Successfully connected AST tree to Root Block.");
                }
            } catch (e) {
                console.error("[Gateway] Build/Connect failed:", e);
                // Returning the rootBlock even if the interior failed to connect.
            }
        }

        // Handling the intelligent placement of the blocks now that the tree is built

        let targetX, targetY;
        const svg = workspace.getParentSvg();

        // Strategy A: Robust Screen Centering
        if (svg) {
            const rect = svg.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                const centerX = rect.left + (rect.width / 2);
                const centerY = rect.top + (rect.height / 2);

                const wsPoint = Blockly.utils.screenToWsCoordinates(
                    workspace,
                    new Blockly.utils.Coordinate(centerX, centerY)
                );

                // If clearing, center exactly
                if (shouldClear) {
                    targetX = wsPoint.x - 20; // 20px offset approx
                    targetY = wsPoint.y - 20;
                } else {
                    // Find non-overlapping spot below center-ish
                    // (Simplified vertical stack logic roughly below the center view)
                    let bottom = wsPoint.y + 50;
                    workspace.getTopBlocks(false).forEach(b => {
                        if (b.id === rootBlock.id) return;
                        const pos = b.getRelativeToSurfaceXY();
                        const h = (/** @type {any} */(b).getHeightWidth?.().height) || 60;
                        // Only care about blocks that are also somewhat central? 
                        // Just stack arbitrarily for safety
                        if (pos.y > bottom - 100) bottom = Math.max(bottom, pos.y + h + 20);
                    });
                    targetX = wsPoint.x - 20;
                    targetY = bottom;
                }

                rootBlock.moveBy(targetX, targetY);
                rootBlock.select();

                console.log("[Gateway] Placed block using Screen Coordinates at", targetX, targetY);

                // Exiting early since the placement is already handled.
                return rootBlock;
            }
        }

        // Strategy B: Fallback Metrics
        const metrics = workspace.getMetrics();
        const viewLeft = metrics.viewLeft || 0;
        const viewTop = metrics.viewTop || 0;
        const viewWidth = metrics.viewWidth || 0;
        const viewHeight = metrics.viewHeight || 0;

        if (shouldClear) {
            // Absolute Center of Viewport
            const cx = viewLeft + (viewWidth / 2);
            const cy = viewTop + (viewHeight / 2);
            targetX = cx - 20;
            targetY = cy - 20;
        } else {
            // Find spot below other blocks
            let bottom = viewTop + 50;
            workspace.getTopBlocks(false).forEach(b => {
                if (b.id === rootBlock.id) return;
                const pos = b.getRelativeToSurfaceXY();
                const height = (/** @type {any} */(b).getHeightWidth?.().height) || 80;
                bottom = Math.max(bottom, pos.y + height + 40);
            });
            targetX = viewLeft + (viewWidth / 2) - 20;
            targetY = bottom;
        }

        rootBlock.moveBy(targetX, targetY);
        rootBlock.select();




        console.log("[Gateway] Sync complete. Blocks in workspace:", workspace.getAllBlocks(false).length);

        return rootBlock;
    } catch (e) {
        console.error("[Gateway] Error syncing blocks:", e);
        return null;
    }
}

// Helper to init and render block if workspace is visible
function initBlock(block) {
    if (block.workspace && block.workspace.rendered) {
        block.initSvg();
        block.render();
    }
    return block;
}

/**
 * @param {Blockly.WorkspaceSvg} workspace 
 * @param {import("./types").FormulaAst} ast 
 * @returns {Blockly.BlockSvg | null}
 */
function buildBlockForAst(workspace, ast) {
    let block = null;

    switch (ast.kind) {
        case 'Num': {
            // Primitives: Init at end
            block = workspace.newBlock('excel_number');
            block.setFieldValue(String(ast.value), 'NUM');
            break;
        }
        case 'Str': {
            block = workspace.newBlock('excel_string');
            block.setFieldValue(ast.value, 'TEXT');
            break;
        }
        case 'Name': {
            block = workspace.newBlock('excel_variable');
            block.setFieldValue(ast.value, 'VAR');
            break;
        }
        case 'Ref': {
            block = workspace.newBlock('excel_reference');
            block.setFieldValue(ast.value, 'RANGE');
            break;
        }
        case 'Binary': {
            const mathOps = ['+', '-', '*', '/', '^', '&'];
            const compOps = ['=', '>', '<', '<>', '<=', '>='];

            if (mathOps.includes(ast.op)) {
                // Containers: Init immediately
                block = initBlock(workspace.newBlock('excel_op'));
                block.setFieldValue(ast.op, 'OP');
                connectChild(workspace, block, 'A', ast.left);
                connectChild(workspace, block, 'B', ast.right);
            } else if (compOps.includes(ast.op)) {
                block = initBlock(workspace.newBlock('excel_cmp'));
                block.setFieldValue(ast.op, 'OP');
                connectChild(workspace, block, 'A', ast.left);
                connectChild(workspace, block, 'B', ast.right);
            }
            break;
        }
        case 'Unary': {
            if (ast.op === '--') {
                block = initBlock(workspace.newBlock('excel_op'));
                block.setFieldValue('--', 'OP');
                connectChild(workspace, block, 'B', ast.expr);
            } else {
                block = initBlock(workspace.newBlock('excel_op'));
                block.setFieldValue('-', 'OP');

                // Zero primitive: Init at end is default, but here I need it connected now.
                // It's a leaf, so I can just create it. 
                // Wait, if connectChild calls buildBlockForAst, it will be inited at end of that recursive call.
                // But here I'm manually creating a zero block.
                const zero = initBlock(workspace.newBlock('excel_number'));
                zero.setFieldValue(0, 'NUM');
                // Do I need to init it to connect it? Actually, if both are not inited it's fine.
                // But 'block' is inited.

                block.getInput('A')?.connection?.connect(zero.outputConnection);
                connectChild(workspace, block, 'B', ast.expr);
            }
            break;
        }
        case 'Paren': {
            block = initBlock(workspace.newBlock('excel_group'));
            block.setFieldValue('PAREN', 'TYPE');
            connectChild(workspace, block, 'INNER', ast.inner);
            break;
        }
        case 'Call': {
            const name = ast.name.trim().toUpperCase();
            const blockType = `excel_${name.toLowerCase()}`;

            if (Blockly.Blocks[blockType]) {
                block = initBlock(workspace.newBlock(blockType));

                const argc = ast.args.length;

                // --- ROBUST ARG SYNC (Mirrors Reference App's astToBlockly) ---
                // For known blocks, I'll update the mutation state (actualArgCount).
                // and call updateShape_() to let the block rebuild its inputs properly.
                // This avoids manually hacking inputs (add/remove) which can desync.

                block.actualArgCount = argc;

                // Update UI counter if present
                const countField = block.getField('ARG_COUNT');
                if (countField) countField.setValue(String(argc));

                // Trigger the block's internal logic to rebuild ARG inputs
                if (block.updateShape_) {
                    block.updateShape_();
                } else {
                    // Fallback for blocks without dynamic shape (shouldn't happen for excel_*)
                    // Manual rebuild if updateShape_ is missing
                    let i = 0;
                    while (block.getInput('ARG' + i)) {
                        block.removeInput('ARG' + i);
                        i++;
                    }
                    for (let j = 0; j < argc; j++) {
                        block.appendValueInput('ARG' + j).setCheck(null).setAlign(Blockly.inputs.Align.RIGHT);
                    }
                }

                // Connect args
                for (let j = 0; j < argc; j++) {
                    connectChild(workspace, block, 'ARG' + j, ast.args[j]);
                }

            } else {
                // --- FALLBACK FOR UNKNOWN FUNCTIONS (I'm using a generic block for robustness) ---
                console.warn(`Block type ${blockType} not found. Using generic callback.`);

                // Create generic call block
                block = initBlock(workspace.newBlock('excel_generic_call'));
                block.setFieldValue(name, 'CMD');

                // Set arg count and rebuild shape
                block.argCount = ast.args.length;
                if (block.updateShape_) block.updateShape_();

                // Connect args
                for (let i = 0; i < ast.args.length; i++) {
                    connectChild(workspace, block, 'ARG' + i, ast.args[i]);
                }
            }
            break;
        }
        case 'Invoke': {
            // IIFE / Curried call: e.g. =LAMBDA(x,x+1)(5)
            // I'm reverting the special "Invoke" block naming to keep it consistent.            // Better Approach: Treat it as the callee for blockification if possible, or skip.
            return buildBlockForAst(workspace, ast.callee);
        }
    }

    // Final Init/Render (Safe to call repeatedly, ensures primitives are rendered)
    if (block) {
        block.initSvg();
        block.render();
    }

    return block;
}

/**
 * @param {Blockly.WorkspaceSvg} workspace 
 * @param {Blockly.BlockSvg} parent 
 * @param {string} inputName 
 * @param {import("./types").FormulaAst} ast 
 */
function connectChild(workspace, parent, inputName, ast) {
    const input = parent.getInput(inputName);
    if (input && input.connection) {
        const child = buildBlockForAst(workspace, ast);
        if (child && child.outputConnection) {
            input.connection.connect(child.outputConnection);
        }
    }
}
