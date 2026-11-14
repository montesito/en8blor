import * as Blockly from 'blockly'
import { javascriptGenerator } from 'blockly/javascript'
import { useAppStore } from '@/store/useAppStore'
import { EXCEL_FORMULAS } from '@/lib/excel/formulas'
import { toggleAbsCell, getAbsState } from '@/lib/utils/absRefUtils'

// Helper for clickable labels in blocks
class ClickableLabel extends Blockly.FieldLabelSerializable {
    constructor(text, onClick) {
        super(text);
        this.onClick_ = onClick;
    }
    showEditor_() {
        if (this.onClick_) this.onClick_();
    }
}

// --- Generation helpers -------------------------------------------------------

// The argument separator is read at generation time, so changing it in Settings
// never requires rebuilding the workspace.
const argSep = () => `${useAppStore.getState().separator || ','} `

// Excel operator precedence (higher binds tighter). Used to add parentheses
// when an operator block is nested inside another one.
const OP_PRECEDENCE = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 }
const UNARY_PRECEDENCE = 6

function blockPrecedence(block) {
    if (!block || (block.type !== 'excel_op' && block.type !== 'excel_cmp')) return Infinity
    const op = block.getFieldValue('OP')
    const hasLeft = !!block.getInputTargetBlock('A')
    if (block.type === 'excel_op' && !hasLeft && (op === '-' || op === '--' || op === '+')) return UNARY_PRECEDENCE
    if (op === '--') return OP_PRECEDENCE['-'] // "a -- b" is read by Excel as a - (-b)
    return OP_PRECEDENCE[op] ?? Infinity
}

/** Generates code for an operand, wrapping it in () when precedence requires it. */
function operandCode(parent, inputName, isRight) {
    const child = parent.getInputTargetBlock(inputName)
    const code = javascriptGenerator.valueToCode(parent, inputName, javascriptGenerator.ORDER_NONE)
    if (!child || !code) return code
    const mine = blockPrecedence(parent)
    const theirs = blockPrecedence(child)
    // Left operand: wrap only if it binds looser. Right operand: also wrap on ties (Excel is left-associative).
    const needsParens = isRight ? theirs <= mine : theirs < mine
    return needsParens ? `(${code})` : code
}

export function registerBlocks() {
    const { language, library } = useAppStore.getState()

    // I'm defining the static blocks first to ensure they are always available

    // This is my root block, representing the "=" sign in Excel
    Blockly.Blocks['excel_start'] = {
        init: function () {
            this.appendValueInput("FORMULA")
                .setCheck(null)
                .appendField(new Blockly.FieldLabel("=", "whiteText bigText")) // Apply custom classes
                .setAlign(Blockly.inputs.Align.RIGHT)
            this.setStyle('start_block_style') // Uses theme (Dark gray bg + White text)
            this.setTooltip("Start of Formula")
            this.setDeletable(true)
            this.setInputsInline(true)
        }
    }

    javascriptGenerator.forBlock['excel_start'] = function (block) {
        const val = javascriptGenerator.valueToCode(block, 'FORMULA', javascriptGenerator.ORDER_NONE)
        return val || ''
    }

    // This is the block I use for cell and range references
    Blockly.Blocks['excel_reference'] = {
        init: function () {
            // Original SVG Icons (Arrows)
            const COL_ARROW_ICON = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHJlY3QgeD0iOCIgeT0iMiIgd2lkdGg9IjgiIGhlaWdodD0iMjAiIHJ4PSIyIi8+PHBhdGggZD0iTTEyIDJ2MjAiLz48L3N2Zz4=';
            const ROW_ARROW_ICON = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHJlY3QgeD0iMiIgeT0iOCIgd2lkdGg9IjIwIiBoZWlnaHQ9IjgiIHJ4PSIyIi8+PHBhdGggZD0iTTIgMTJoMjAiLz48L3N2Zz4=';
            // Sleek, Premium Magnifying Glass
            const SELECT_ICON = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSJ3aGl0ZSIgc3Ryb2tlLXdpZHRoPSIxLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PGNpcmNsZSBjeD0iMTEiIGN5PSIxMSIgcj0iOCIvPjxwYXRoIGQ9Ik0yMSAyMWwtNC4zNTQtNC4zNTQiLz48L3N2Zz4=';
            // Minimalist Grid Icon for Ghost Grid
            const GRID_ICON = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSJ3aGl0ZSIgc3Ryb2tlLXdpZHRoPSIxLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PHJlY3QgeD0iMyIgeT0iMyIgd2lkdGg9IjE4IiBoZWlnaHQ9IjE4IiByeD0iMiIgcnk9IjIiLz48cGF0aCBkPSJNMyA5aDE4TTMgMTVoMThNOSAzdjE4TTE1IDN2MTgiLz48L3N2Zz4=';

            // Custom Checkbox Icons (Premium FX)
            const CHECKBOX_UNCHECKED = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI2ZmZiIgc3Ryb2tlPSJyZ2JhKDAsMCwwLDAuMSkiIHN0cm9rZS13aWR0aD0iMSI+PHJlY3QgeD0iMiIgeT0iMiIgd2lkdGg9IjIwIiBoZWlnaHQ9IjIwIiByeD0iNCIvPjwvc3ZnPg==';
            const CHECKBOX_CHECKED = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI+PHJlY3QgeD0iMiIgeT0iMiIgd2lkdGg9IjIwIiBoZWlnaHQ9IjIwIiByeD0iNCIgZmlsbD0iIzIyMiIvPjxwYXRoIGQ9Ik03IDEybDMuNSAzLjVMMTggNyIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utd2lkdGg9IjMiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgZmlsbD0ibm9uZSIvPjwvc3ZnPg==';

            // Helper to update checkbox states based on RANGE text
            const updateAbsControls = (block) => {
                const ref = block.getFieldValue("RANGE") || "";
                const state = getAbsState(ref);

                const colCheck = block.getField("FIX_COL");
                if (colCheck) colCheck.setValue(state.col ? CHECKBOX_CHECKED : CHECKBOX_UNCHECKED);

                const rowCheck = block.getField("FIX_ROW");
                if (rowCheck) rowCheck.setValue(state.row ? CHECKBOX_CHECKED : CHECKBOX_UNCHECKED);
            };

            const textInput = new Blockly.FieldTextInput("A1", (newVal) => {
                setTimeout(() => updateAbsControls(this), 0);
                return newVal;
            });

            this.appendDummyInput("MAIN_CONTENT")
                .appendField(new Blockly.FieldLabel("Reference", "whiteText"))
                .appendField(textInput, "RANGE")
                .appendField(new Blockly.FieldImage(
                    SELECT_ICON,
                    16, 16,
                    "Select Range from Editor",
                    function () {
                        const blockId = this.getSourceBlock().id;
                        window.dispatchEvent(new CustomEvent('open-cell-picker', { detail: { blockId } }));
                    }
                ))
                .appendField(" ")
                .appendField(new Blockly.FieldImage(
                    GRID_ICON,
                    16, 16,
                    "Open Ghost Grid",
                    function () {
                        const blockId = this.getSourceBlock().id;
                        window.dispatchEvent(new CustomEvent('open-ghost-grid', { detail: { blockId } }));
                    }
                ));

            this.appendDummyInput("ABS_CTRL")
                .setAlign(Blockly.inputs.Align.RIGHT)
                .appendField(new Blockly.FieldImage(
                    CHECKBOX_UNCHECKED,
                    18, 18,
                    "Fix Col",
                    function () {
                        const block = this.getSourceBlock();
                        const current = block.getFieldValue("RANGE") || "";
                        const next = toggleAbsCell(current, "col");
                        block.setFieldValue(next, "RANGE");
                        updateAbsControls(block);
                    }
                ), "FIX_COL")
                .appendField(new Blockly.FieldImage(COL_ARROW_ICON, 18, 18, "Col"))
                .appendField("  ")
                .appendField(new Blockly.FieldImage(
                    CHECKBOX_UNCHECKED,
                    18, 18,
                    "Fix Row",
                    function () {
                        const block = this.getSourceBlock();
                        const current = block.getFieldValue("RANGE") || "";
                        const next = toggleAbsCell(current, "row");
                        block.setFieldValue(next, "RANGE");
                        updateAbsControls(block);
                    }
                ), "FIX_ROW")
                .appendField(new Blockly.FieldImage(ROW_ARROW_ICON, 18, 18, "Row"));

            this.setOutput(true, "Any")
            this.setStyle('reference_style');
            this.setTooltip("Cell reference")
            this.setInputsInline(false)

            setTimeout(() => updateAbsControls(this), 0);
        }
    }

    javascriptGenerator.forBlock['excel_reference'] = function (block) {
        const text = block.getFieldValue('RANGE')
        return [text, javascriptGenerator.ORDER_ATOMIC]
    }

    // 1.2 Primitive Blocks (Number, String, Boolean, etc.)

    // NUMBER
    Blockly.Blocks['excel_number'] = {
        init: function () {
            this.appendDummyInput()
                .appendField(new Blockly.FieldLabel("Number", "whiteText"))
                .appendField(new Blockly.FieldNumber(0), "NUM");
            this.setOutput(true, "Number");
            this.setStyle('data_type_style');
            this.setTooltip("A numeric value");
        }
    };
    javascriptGenerator.forBlock['excel_number'] = function (block) {
        return [String(block.getFieldValue('NUM')), javascriptGenerator.ORDER_ATOMIC];
    };

    // STRING
    Blockly.Blocks['excel_string'] = {
        init: function () {
            this.appendDummyInput()
                .appendField(new Blockly.FieldLabel("String", "whiteText"))
                .appendField('"')
                .appendField(new Blockly.FieldTextInput("text"), "TEXT")
                .appendField('"');
            this.setOutput(true, "String");
            this.setStyle('data_type_style');
            this.setTooltip("Text string");
        }
    };
    javascriptGenerator.forBlock['excel_string'] = function (block) {
        // Excel escapes a double quote inside text by doubling it
        const text = String(block.getFieldValue('TEXT') ?? '').replace(/"/g, '""');
        return [`"${text}"`, javascriptGenerator.ORDER_ATOMIC];
    };

    // VARIABLE (for LET, LAMBDA)
    Blockly.Blocks['excel_variable'] = {
        init: function () {
            this.appendDummyInput()
                .appendField(new Blockly.FieldLabel("Variable", "whiteText"))
                .appendField(new Blockly.FieldTextInput("x"), "VAR");
            this.setOutput(true, "Any");
            this.setStyle('data_type_style');
            this.setTooltip("Variable name");
        }
    };
    javascriptGenerator.forBlock['excel_variable'] = function (block) {
        return [block.getFieldValue('VAR'), javascriptGenerator.ORDER_ATOMIC];
    };

    // MATH OPERATOR (OP)
    Blockly.Blocks['excel_op'] = {
        init: function () {
            const dropdown = new Blockly.FieldDropdown([
                ['+', '+'], ['-', '-'], ['*', '*'], ['/', '/'], ['^', '^'], ['--', '--'], ['&', '&']
            ]);

            this.appendValueInput("A")
                .setCheck(null)
                .appendField(new Blockly.FieldLabel("Math", "whiteText"));
            this.appendValueInput("B").setCheck(null).appendField(dropdown, "OP");

            // Apply styling classes to the dropdown
            if (dropdown.setCssClass) dropdown.setCssClass("whiteText");

            this.setInputsInline(true);
            this.setOutput(true, "Any");
            this.setStyle('operational_style');
            this.setTooltip("Math Operator");
        }
    };
    javascriptGenerator.forBlock['excel_op'] = function (block) {
        const op = block.getFieldValue('OP');
        const hasLeft = !!block.getInputTargetBlock('A');
        const b = operandCode(block, 'B', true) || '0';

        // Unary forms: -x, --x, +x (left input left empty on purpose)
        if (!hasLeft && (op === '-' || op === '--' || op === '+')) {
            return [`${op}${b}`, javascriptGenerator.ORDER_ATOMIC];
        }
        const a = operandCode(block, 'A', false) || '0';
        return [`${a} ${op} ${b}`, javascriptGenerator.ORDER_ATOMIC];
    };

    // COMPARISON OPERATOR (CMP)
    Blockly.Blocks['excel_cmp'] = {
        init: function () {
            const dropdown = new Blockly.FieldDropdown([
                ['=', '='], ['>', '>'], ['<', '<'], ['>=', '>='], ['<=', '<='], ['<>', '<>']
            ]);

            this.appendValueInput("A")
                .setCheck(null)
                .appendField(new Blockly.FieldLabel("Compare", "whiteText"));
            this.appendValueInput("B").setCheck(null).appendField(dropdown, "OP");

            if (dropdown.setCssClass) dropdown.setCssClass("whiteText");

            this.setInputsInline(true);
            this.setOutput(true, "Boolean");
            this.setStyle('operational_style');
            this.setTooltip("Comparison");
        }
    };
    javascriptGenerator.forBlock['excel_cmp'] = function (block) {
        const op = block.getFieldValue('OP');
        const a = operandCode(block, 'A', false) || '0';
        const b = operandCode(block, 'B', true) || '0';
        return [`${a} ${op} ${b}`, javascriptGenerator.ORDER_ATOMIC];
    };

    // PARENTHESES / BRACKETS (BRA) -> Interpreted as Grouping
    Blockly.Blocks['excel_group'] = {
        init: function () {
            const dropdown = new Blockly.FieldDropdown([['()', 'PAREN'], ['{}', 'BRACE']]);
            this.appendValueInput("INNER")
                .appendField(new Blockly.FieldLabel("Brackets", "whiteText"))
                .appendField(dropdown, "TYPE")
                .setCheck(null);

            if (dropdown.setCssClass) dropdown.setCssClass("whiteText");

            this.setInputsInline(true);
            this.setOutput(true, "Any");
            this.setStyle('operational_style');
            this.setTooltip("Group with () or {}");
        }
    };
    javascriptGenerator.forBlock['excel_group'] = function (block) {
        const type = block.getFieldValue('TYPE');
        const inner = javascriptGenerator.valueToCode(block, 'INNER', javascriptGenerator.ORDER_NONE) || '';
        if (type === 'BRACE') {
            return [`{${inner}}`, javascriptGenerator.ORDER_ATOMIC];
        }
        return [`(${inner})`, javascriptGenerator.ORDER_ATOMIC];
    };

    // I've included explicit LPAREN / RPAREN / COMMA blocks for when disjoint tokens are needed.
    // (Usually discouraged in Blockly but I've included them as types)
    Blockly.Blocks['excel_lparen'] = {
        init: function () { this.appendDummyInput().appendField("("); this.setOutput(true, "Any"); this.setColour("#7F8AA3"); }
    };
    javascriptGenerator.forBlock['excel_lparen'] = function () { return ["(", javascriptGenerator.ORDER_ATOMIC]; };

    Blockly.Blocks['excel_rparen'] = {
        init: function () { this.appendDummyInput().appendField(")"); this.setOutput(true, "Any"); this.setColour("#7F8AA3"); }
    };
    javascriptGenerator.forBlock['excel_rparen'] = function () { return [")", javascriptGenerator.ORDER_ATOMIC]; };

    Blockly.Blocks['excel_comma'] = {
        init: function () {
            const dropdown = new Blockly.FieldDropdown([[',', ','], [';', ';']]);
            this.appendDummyInput()
                .appendField(new Blockly.FieldLabel("Separator", "whiteText"))
                .appendField(dropdown, "SEP");
            this.setOutput(true, "Any");
            this.setStyle('operational_style');
        }
    };
    javascriptGenerator.forBlock['excel_comma'] = function (block) { return [block.getFieldValue('SEP'), javascriptGenerator.ORDER_ATOMIC]; };

    // 1.3 Generic Function Call (Fallback for unknown functions) - Mirrors Reference App's basic_raw_call
    Blockly.Blocks['excel_generic_call'] = {
        init: function () {
            this.appendDummyInput()
                .appendField(new Blockly.FieldTextInput("FUNC"), "CMD");
            this.setOutput(true, "Any");
            this.setStyle('math_category'); // Default style
            this.setTooltip("Unknown Function");
            this.setInputsInline(true);
        },
        mutationToDom: function () {
            const container = Blockly.utils.xml.createElement('mutation');
            container.setAttribute('args', this.argCount || 0);
            return container;
        },
        domToMutation: function (xmlElement) {
            this.argCount = parseInt(xmlElement.getAttribute('args'), 10) || 0;
            this.updateShape_();
        },
        updateShape_: function () {
            // Remove existing inputs
            for (let i = 0; this.getInput('ARG' + i); i++) {
                this.removeInput('ARG' + i);
            }
            // Add inputs
            for (let i = 0; i < (this.argCount || 0); i++) {
                this.appendValueInput('ARG' + i).setCheck(null).setAlign(Blockly.inputs.Align.RIGHT);
            }
        }
    };
    javascriptGenerator.forBlock['excel_generic_call'] = function (block) {
        const funcName = block.getFieldValue('CMD');
        const args = [];
        const count = block.argCount || 0;
        for (let i = 0; i < count; i++) {
            const code = javascriptGenerator.valueToCode(block, 'ARG' + i, javascriptGenerator.ORDER_NONE) || '';
            args.push(code);
        }
        return [`${funcName}(${args.join(argSep())})`, javascriptGenerator.ORDER_ATOMIC];
    };

    // LITERAL: raw token emitted verbatim (TRUE/FALSE, #N/A, array constants {1,2;3,4})
    Blockly.Blocks['excel_literal'] = {
        init: function () {
            this.appendDummyInput()
                .appendField(new Blockly.FieldLabel("Literal", "whiteText"))
                .appendField(new Blockly.FieldTextInput("TRUE"), "VALUE");
            this.setOutput(true, "Any");
            this.setStyle('data_type_style');
            this.setTooltip("Literal value: TRUE, FALSE, an error like #N/A, or an array constant like {1,2;3,4}");
        }
    };
    javascriptGenerator.forBlock['excel_literal'] = function (block) {
        return [block.getFieldValue('VALUE') || '', javascriptGenerator.ORDER_ATOMIC];
    };

    // PERCENT: x%
    Blockly.Blocks['excel_percent'] = {
        init: function () {
            this.appendValueInput("VALUE")
                .setCheck(null)
                .appendField(new Blockly.FieldLabel("Percent", "whiteText"));
            this.appendDummyInput().appendField("%");
            this.setInputsInline(true);
            this.setOutput(true, "Number");
            this.setStyle('operational_style');
            this.setTooltip("Percent: divides the value by 100 (50% = 0.5)");
        }
    };
    javascriptGenerator.forBlock['excel_percent'] = function (block) {
        const child = block.getInputTargetBlock('VALUE');
        let code = javascriptGenerator.valueToCode(block, 'VALUE', javascriptGenerator.ORDER_NONE) || '0';
        if (blockPrecedence(child) !== Infinity) code = `(${code})`;
        return [`${code}%`, javascriptGenerator.ORDER_ATOMIC];
    };

    // INVOKE: calls the result of an expression, e.g. LAMBDA(x, x+1)(5)
    Blockly.Blocks['excel_invoke'] = {
        init: function () {
            this.appendValueInput("CALLEE")
                .setCheck(null)
                .appendField(new Blockly.FieldLabel("Invoke", "whiteText"));
            this.argCount = 1;
            this.updateShape_();
            this.setOutput(true, "Any");
            this.setStyle('logical_category');
            this.setTooltip("Calls a function value (e.g. a LAMBDA) with the given arguments");
            this.setInputsInline(false);
        },
        mutationToDom: function () {
            const container = Blockly.utils.xml.createElement('mutation');
            container.setAttribute('args', this.argCount || 0);
            return container;
        },
        domToMutation: function (xmlElement) {
            this.argCount = parseInt(xmlElement.getAttribute('args'), 10) || 0;
            this.updateShape_();
        },
        updateShape_: function () {
            let current = 0;
            while (this.getInput('ARG' + current)) current++;
            for (let i = current - 1; i >= (this.argCount || 0); i--) this.removeInput('ARG' + i);
            for (let i = current; i < (this.argCount || 0); i++) {
                this.appendValueInput('ARG' + i).setCheck(null).setAlign(Blockly.inputs.Align.RIGHT)
                    .appendField(i === 0 ? "with" : "");
            }
        }
    };
    javascriptGenerator.forBlock['excel_invoke'] = function (block) {
        const callee = javascriptGenerator.valueToCode(block, 'CALLEE', javascriptGenerator.ORDER_NONE) || '';
        const args = [];
        for (let i = 0; i < (block.argCount || 0); i++) {
            args.push(javascriptGenerator.valueToCode(block, 'ARG' + i, javascriptGenerator.ORDER_NONE) || '');
        }
        return [`${callee}(${args.join(argSep())})`, javascriptGenerator.ORDER_ATOMIC];
    };

    // I've created a custom block for the LAMBDA function with a pretty-print generator
    Blockly.Blocks['excel_lambda'] = {
        init: function () {
            // MINIMALIST HORIZONTAL HEADER with Stepper
            const countField = new Blockly.FieldTextInput("2", function (newValue) {
                const val = parseInt(newValue, 10);
                if (isNaN(val) || val < 0) return null;
                const block = this.getSourceBlock();
                block.actualArgCount = val;
                block.updateShape_();
                return String(val);
            });
            countField.setSpellcheck(false);

            // Stepper Icons
            const PLUS_ICON = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PGxpbmUgeDE9IjEyIiB5MT0iNSIgeDI9IjEyIiB5Mj0iMTkiPjwvbGluZT48bGluZSB4MT0iNSIgeTE9IjEyIiB4Mj0iMTkiIHkyPSIxMiI+PC9saW5lPjwvc3ZnPg==';
            const MINUS_ICON = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PGxpbmUgeDE9IjUiIHkxPSIxMiIgeDI9IjE5IiB5Mj0iMTIiPjwvbGluZT48L3N2Zz4=';

            this.appendDummyInput()
                .appendField("LAMBDA")
                .appendField("  ")
                .appendField(new Blockly.FieldImage(MINUS_ICON, 16, 16, "-", function () {
                    const block = this.getSourceBlock();
                    if (block.actualArgCount > 0) {
                        block.actualArgCount--;
                        block.updateShape_();
                        block.setFieldValue(String(block.actualArgCount), 'ARG_COUNT');
                    }
                }))
                .appendField(countField, 'ARG_COUNT')
                .appendField(new Blockly.FieldImage(PLUS_ICON, 16, 16, "+", function () {
                    const block = this.getSourceBlock();
                    block.actualArgCount++;
                    block.updateShape_();
                    block.setFieldValue(String(block.actualArgCount), 'ARG_COUNT');
                }));

            this.actualArgCount = 2; // Default: 1 param + body
            this.updateShape_();
            this.setOutput(true, "Any");
            this.setStyle('logical_category');
            this.setTooltip("Create a custom function. Last argument is calculation.");
            this.setInputsInline(false);
        },
        mutationToDom: function () {
            const container = Blockly.utils.xml.createElement('mutation');
            container.setAttribute('args', this.actualArgCount);
            return container;
        },
        domToMutation: function (xmlElement) {
            this.actualArgCount = parseInt(xmlElement.getAttribute('args'), 10) || 0;
            this.updateShape_();
        },
        updateShape_: function () {
            // Smart update to preserve connections for LAMBDA

            // 1. Identify current 'ARG' inputs
            let currentArgCount = 0;
            while (this.getInput(`ARG${currentArgCount}`)) {
                currentArgCount++;
            }

            // 2. Remove excess inputs (current > target)
            for (let i = currentArgCount - 1; i >= this.actualArgCount; i--) {
                this.removeInput(`ARG${i}`);
            }

            // 3. Add new inputs (current < target)
            for (let i = currentArgCount; i < this.actualArgCount; i++) {
                this.appendValueInput(`ARG${i}`)
                    .setCheck(null)
                    .setAlign(Blockly.inputs.Align.RIGHT);
            }
        }
    };
    javascriptGenerator.forBlock['excel_lambda'] = function (block) {
        const args = [];
        const count = block.actualArgCount || 0;

        // Collect all arguments
        for (let i = 0; i < count; i++) {
            const code = javascriptGenerator.valueToCode(block, `ARG${i}`, javascriptGenerator.ORDER_NONE);
            if (code) args.push(code);
        }

        const INDENT = "    ";

        // 1. Separate Body (Last arg)
        let body = "";
        if (args.length > 0) {
            body = args.pop();
        }

        // 2. Generate Pretty Code
        if (args.length > 0) {
            // I have parameters AND a body to generate.
            // Format:
            // LAMBDA(
            //     arg1, 
            //     arg2, 
            //     body
            // )
            const argsJoined = args.join(',\n' + INDENT);

            // Note: I'm using a simple comma for now to match my standard expected output format.
            // But standard JS/Excel usually implies comma or semicolon based on locale. 
            // The provided example uses newlines aggressively.

            return [`LAMBDA(\n${INDENT}${argsJoined},\n${INDENT}${body}\n)`, javascriptGenerator.ORDER_FUNCTION_CALL];
        } else {
            // Just body or empty
            return [`LAMBDA(${body})`, javascriptGenerator.ORDER_FUNCTION_CALL];
        }
    };

    // Now I'm generating dynamic blocks from the Excel formulas list, which I use as my source of truth

    // Remove manual color map to rely on theme.js
    // const categoryColors = ... (Deleted)

    if (Array.isArray(EXCEL_FORMULAS)) {
        EXCEL_FORMULAS.forEach(formula => {
            const blockName = `excel_${formula.name.toLowerCase()}`

            // I'll skip manually defined blocks like LAMBDA or LET.
            if (Blockly.Blocks[blockName]) return

            // Determine Display Name based on Language
            let displayName = formula.name
            if (language === 'ES' && formula.name_es) {
                displayName = formula.name_es
            }

            // Map category (e.g. "Math") to Theme Style (e.g. "math_category")
            const cat = (formula.category || 'math').toLowerCase();
            // Handle edge cases if category name differs slightly or needs cleaning
            const styleName = `${cat}_category`;

            // Icons for Stepper
            const PLUS_ICON = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PGxpbmUgeDE9IjEyIiB5MT0iNSIgeDI9IjEyIiB5Mj0iMTkiPjwvbGluZT48bGluZSB4MT0iNSIgeTE9IjEyIiB4Mj0iMTkiIHkyPSIxMiI+PC9saW5lPjwvc3ZnPg==';
            const MINUS_ICON = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmZmIiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCI+PGxpbmUgeDE9IjUiIHkxPSIxMiIgeDI9IjE5IiB5Mj0iMTIiPjwvbGluZT48L3N2Zz4=';

            Blockly.Blocks[blockName] = {
                init: function () {
                    // MINIMALIST HORIZONTAL HEADER: Name [-] [Count] [+]
                    // Robust default: use argTypes length (ideal signature) or minArgs (required)
                    const defaultCount = (formula.argTypes && formula.argTypes.length) || formula.minArgs || 0;

                    const countField = new Blockly.FieldTextInput(
                        String(defaultCount),
                        function (newValue) {
                            const val = parseInt(newValue, 10)
                            if (isNaN(val) || val < 0) return null
                            const block = this.getSourceBlock()
                            block.actualArgCount = val
                            block.updateShape_()
                            return String(val)
                        }
                    )
                    countField.setSpellcheck(false)

                    this.appendDummyInput()
                        .appendField(displayName)
                        .appendField("  ") // Spacer
                        .appendField(new Blockly.FieldImage(
                            MINUS_ICON,
                            16, 16,
                            "-",
                            function () {
                                const block = this.getSourceBlock()
                                if (block.actualArgCount > 0) {
                                    block.actualArgCount--
                                    block.updateShape_()
                                    block.setFieldValue(String(block.actualArgCount), 'ARG_COUNT')
                                }
                            }
                        ))
                        .appendField(countField, 'ARG_COUNT')
                        .appendField(new Blockly.FieldImage(
                            PLUS_ICON,
                            16, 16,
                            "+",
                            function () {
                                const block = this.getSourceBlock()
                                block.actualArgCount++
                                block.updateShape_()
                                block.setFieldValue(String(block.actualArgCount), 'ARG_COUNT')
                            }
                        ))


                    // Initial inputs based on defaults
                    this.actualArgCount = defaultCount


                    this.updateShape_()

                    this.setOutput(true, "Any")
                    // Use Theme Style instead of hardcoded color
                    this.setStyle(styleName)

                    this.setTooltip(formula.description || `Excel ${formula.name} function`)
                    this.setDeletable(true)
                    this.setInputsInline(false)
                },

                // Serialization hooks to save the dynamic argument count
                mutationToDom: function () {
                    const container = Blockly.utils.xml.createElement('mutation')
                    container.setAttribute('args', this.actualArgCount)
                    return container
                },

                domToMutation: function (xmlElement) {
                    this.actualArgCount = parseInt(xmlElement.getAttribute('args'), 10) || 0
                    this.updateShape_()
                },

                updateShape_: function () {
                    // Smart update: Only add/remove necessary inputs to preserve connections

                    // 1. Identify current 'ARG' inputs
                    let currentArgCount = 0;
                    while (this.getInput(`ARG${currentArgCount}`)) {
                        currentArgCount++;
                    }

                    // 2. Remove excess inputs (from end)
                    // If I have 5 args but now want 3, I'll remove ARG4 then ARG3.
                    for (let i = currentArgCount - 1; i >= this.actualArgCount; i--) {
                        this.removeInput(`ARG${i}`);
                    }

                    // 3. Add new inputs (at end)
                    // If I have 2 args but now want 4, I'll add ARG2 then ARG3.
                    for (let i = currentArgCount; i < this.actualArgCount; i++) {
                        this.appendValueInput(`ARG${i}`)
                            .setCheck(null)
                            .setAlign(Blockly.inputs.Align.RIGHT);
                    }
                }
            }

            // Function name written into the formula: Spanish when the formula core is ES
            const outputName = () => (useAppStore.getState().language === 'ES' && formula.name_es) ? formula.name_es : formula.name

            javascriptGenerator.forBlock[blockName] = function (block) {
                const args = []
                const count = block.actualArgCount || 0

                if (count > 0) {
                    for (let i = 0; i < count; i++) {
                        // Use ORDER_NONE to prevent parens on individual args
                        const code = javascriptGenerator.valueToCode(block, `ARG${i}`, javascriptGenerator.ORDER_NONE)
                        // Use correct empty check; allow 0 but not undefined/null/empty string
                        if (code === null || code === '') {
                            args.push('') // Push empty string for consecutive commas: SUM(A1,,A2)
                        } else {
                            args.push(code)
                        }
                    }
                    // Generate: NAME(arg1, arg2) using the active language and separator
                    const code = `${outputName()}(${args.join(argSep())})`
                    // Use ORDER_ATOMIC to tell Blockly "I handled precedence, don't wrap me"
                    return [code, javascriptGenerator.ORDER_ATOMIC]
                } else {
                    // Generate: NAME() (Empty parens are standard for 0-arg funcs)
                    // If I decide to remove parentheses for constants (like PI), I'll handle that in the metadata.
                    return [`${outputName()}()`, javascriptGenerator.ORDER_ATOMIC]
                }
            }
        })
    }
}
