/**
 * This is the "Gateway," which connects formula strings to Blockly blocks.
 * It takes a raw formula string, parse it into an AST, and then 
 * programmatically build the corresponding blocks in the workspace.
 * This ensures that when you type a formula in the grid, the blocks update automatically.
 */

import * as Blockly from 'blockly';
import { tokenize } from './lexer';
import { parse } from './parser';
import { EXCEL_FORMULAS } from '@/lib/excel/formulas';

// Spanish function name -> English block name (BUSCARV -> VLOOKUP)
const SPANISH_TO_ENGLISH = new Map(
    EXCEL_FORMULAS.filter(f => f.name_es).map(f => [f.name_es.toUpperCase(), f.name])
);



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

    // Parse first: a malformed formula throws a FormulaParseError *before* the
    // workspace is touched, so callers can show the message and nothing is lost.
    const ast = parseFormulaToAst(formula);

    try {

        if (shouldClear) {
            workspace.clear();
        }

        // Starting with the special "excel_start" block, which represents the '=' sign in Excel
        const rootBlock = workspace.newBlock('excel_start');
        if (!rootBlock) {
            throw new Error("Could not create excel_start block. Is it registered?");
        }

        // Initial render to ensure generic dimensions
        initBlock(rootBlock);

        // Connect the AST (Build the tree)
        const inputConnection = rootBlock.getInput('FORMULA')?.connection;
        if (inputConnection) {
            try {
                const built = buildBlockForAst(workspace, ast);
                if (built && built.outputConnection) {
                    inputConnection.connect(built.outputConnection);
                }
            } catch (e) {
                console.error("[Gateway] Build/Connect failed:", e);
                // Returning the rootBlock even if the interior failed to connect.
            }
        }

        // Headless workspace (tests): nothing to position
        if (!workspace.rendered) return rootBlock;

        // Handling the intelligent placement of the blocks now that the tree is built

        let targetX, targetY;
        const svg = workspace.getParentSvg();

        // Strategy A: Robust Screen Centering
        if (svg) {
            const rect = svg.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                const centerX = rect.left + (rect.width / 2);
                const centerY = rect.top + (rect.height / 2);

                const wsPoint = Blockly.utils.svgMath.screenToWsCoordinates(
                    workspace,
                    new Blockly.utils.Coordinate(centerX, centerY)
                );

                // If clearing, anchor the formula near the top-left of the visible area so
                // large formulas grow into view instead of off-screen
                if (shouldClear) {
                    const anchor = Blockly.utils.svgMath.screenToWsCoordinates(
                        workspace,
                        new Blockly.utils.Coordinate(rect.left + 90, rect.top + 70)
                    );
                    targetX = anchor.x;
                    targetY = anchor.y;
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
        case 'Empty':
            // Omitted argument: leave the input unconnected (generates "SUM(A1,,B1)")
            return null;
        case 'Num': {
            block = workspace.newBlock('excel_number');
            block.setFieldValue(String(ast.value), 'NUM');
            break;
        }
        case 'Str': {
            block = workspace.newBlock('excel_string');
            block.setFieldValue(ast.value, 'TEXT');
            break;
        }
        case 'Bool': {
            block = workspace.newBlock('excel_literal');
            block.setFieldValue(ast.value ? 'TRUE' : 'FALSE', 'VALUE');
            break;
        }
        case 'Err': {
            block = workspace.newBlock('excel_literal');
            block.setFieldValue(ast.value, 'VALUE');
            break;
        }
        case 'Array': {
            block = workspace.newBlock('excel_literal');
            block.setFieldValue(ast.raw, 'VALUE');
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
        case 'Percent': {
            block = initBlock(workspace.newBlock('excel_percent'));
            connectChild(workspace, block, 'VALUE', ast.expr);
            break;
        }
        case 'Binary': {
            const mathOps = ['+', '-', '*', '/', '^', '&'];
            const type = mathOps.includes(ast.op) ? 'excel_op' : 'excel_cmp';
            block = initBlock(workspace.newBlock(type));
            block.setFieldValue(ast.op, 'OP');
            connectChild(workspace, block, 'A', ast.left);
            connectChild(workspace, block, 'B', ast.right);
            break;
        }
        case 'Unary': {
            // Unary forms are excel_op blocks with the left input left empty: -x, --x, +x
            let op = ast.op;
            let expr = ast.expr;
            if (op === '-' && expr.kind === 'Unary' && expr.op === '-') {
                op = '--';
                expr = expr.expr;
            }
            block = initBlock(workspace.newBlock('excel_op'));
            block.setFieldValue(op, 'OP');
            connectChild(workspace, block, 'B', expr);
            break;
        }
        case 'Paren': {
            block = initBlock(workspace.newBlock('excel_group'));
            block.setFieldValue('PAREN', 'TYPE');
            connectChild(workspace, block, 'INNER', ast.inner);
            break;
        }
        case 'Call': {
            let name = ast.name.trim().toUpperCase().replace(/^_XLFN\./, '').replace(/^_XLWS\./, '');
            if (!Blockly.Blocks[`excel_${name.toLowerCase()}`] && SPANISH_TO_ENGLISH.has(name)) {
                name = SPANISH_TO_ENGLISH.get(name);
            }
            const blockType = `excel_${name.toLowerCase()}`;
            const argc = ast.args.length;

            if (Blockly.Blocks[blockType]) {
                block = initBlock(workspace.newBlock(blockType));

                // Update the mutation state and let the block rebuild its ARG inputs
                block.actualArgCount = argc;
                const countField = block.getField('ARG_COUNT');
                if (countField) countField.setValue(String(argc));
                if (block.updateShape_) block.updateShape_();
            } else {
                // Unknown function: generic block keeps the name as typed
                block = initBlock(workspace.newBlock('excel_generic_call'));
                block.setFieldValue(name, 'CMD');
                block.argCount = argc;
                if (block.updateShape_) block.updateShape_();
            }

            for (let i = 0; i < argc; i++) {
                connectChild(workspace, block, 'ARG' + i, ast.args[i]);
            }
            break;
        }
        case 'Invoke': {
            // Immediate call: LAMBDA(x, x+1)(5) — keep both the function and its arguments
            block = initBlock(workspace.newBlock('excel_invoke'));
            block.argCount = ast.args.length;
            block.updateShape_();
            connectChild(workspace, block, 'CALLEE', ast.callee);
            ast.args.forEach((arg, i) => connectChild(workspace, block, 'ARG' + i, arg));
            break;
        }
        default:
            console.warn('[Gateway] Unsupported AST node:', ast.kind);
            return null;
    }

    // Final Init/Render (safe to call repeatedly, ensures primitives are rendered)
    if (block) initBlock(block);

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
