/**
 * Defining the basic building blocks for our formula engine. 
 * These types help me represent how a formula is broken down and processed.
 */

/**
 * Defining the basic building blocks for our formula engine. 
 * These types help me represent how a formula is broken down and processed.
 */

/**
 * @typedef {"NAME" | "NUMBER" | "STRING" | "REF" | "OP" | "CMP" | "LPAREN" | "RPAREN" | "COMMA" | "EOF"} FormulaTokenKind
 */

/**
 * @typedef {Object} FormulaToken
 * @property {FormulaTokenKind} kind
 * @property {string} text
 * @property {number} start
 * @property {number} end
 */

/**
 * @typedef {Object} FormulaAstCall
 * @property {"Call"} kind
 * @property {string} name
 * @property {FormulaAst[]} args
 */

/**
 * @typedef {Object} FormulaAstBinary
 * @property {"Binary"} kind
 * @property {string} op
 * @property {FormulaAst} left
 * @property {FormulaAst} right
 */

/**
 * @typedef {Object} FormulaAstUnary
 * @property {"Unary"} kind
 * @property {string} op
 * @property {FormulaAst} expr
 */

/**
 * @typedef {Object} FormulaAstParen
 * @property {"Paren"} kind
 * @property {FormulaAst} inner
 */

/**
 * @typedef {Object} FormulaAstNum
 * @property {"Num"} kind
 * @property {number} value
 */

/**
 * @typedef {Object} FormulaAstStr
 * @property {"Str"} kind
 * @property {string} value
 */

/**
 * @typedef {Object} FormulaAstRef
 * @property {"Ref"} kind
 * @property {string} value
 */

/**
 * @typedef {Object} FormulaAstName
 * @property {"Name"} kind
 * @property {string} value
 */

/**
 * @typedef {Object} FormulaAstError
 * @property {"Error"} kind
 * @property {string} message
 */

/**
 * @typedef {FormulaAstCall | FormulaAstBinary | FormulaAstUnary | FormulaAstParen | FormulaAstNum | FormulaAstStr | FormulaAstRef | FormulaAstName | FormulaAstError} FormulaAst
 */
