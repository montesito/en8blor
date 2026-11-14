/**
 * Defining the basic building blocks for our formula engine. 
 * These types help me represent how a formula is broken down and processed.
 */

/**
 * @typedef {"NAME" | "NUMBER" | "STRING" | "BAD_STRING" | "BOOL" | "ERROR" | "ARRAY" | "REF" | "OP" | "CMP" | "LPAREN" | "RPAREN" | "COMMA" | "UNKNOWN" | "EOF"} FormulaTokenKind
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
 * @typedef {Object} FormulaAstBool
 * @property {"Bool"} kind
 * @property {boolean} value
 */

/**
 * Error literal such as #N/A
 * @typedef {Object} FormulaAstErr
 * @property {"Err"} kind
 * @property {string} value
 */

/**
 * Array constant, kept raw: {1,2;3,4}
 * @typedef {Object} FormulaAstArray
 * @property {"Array"} kind
 * @property {string} raw
 */

/**
 * Postfix percent: 50%
 * @typedef {Object} FormulaAstPercent
 * @property {"Percent"} kind
 * @property {FormulaAst} expr
 */

/**
 * Omitted argument: the gap in SUM(A1,,B1)
 * @typedef {Object} FormulaAstEmpty
 * @property {"Empty"} kind
 */

/**
 * Immediate invocation: LAMBDA(x, x+1)(5)
 * @typedef {Object} FormulaAstInvoke
 * @property {"Invoke"} kind
 * @property {FormulaAst} callee
 * @property {FormulaAst[]} args
 */

/**
 * @typedef {FormulaAstCall | FormulaAstBinary | FormulaAstUnary | FormulaAstParen | FormulaAstNum | FormulaAstStr | FormulaAstRef | FormulaAstName | FormulaAstBool | FormulaAstErr | FormulaAstArray | FormulaAstPercent | FormulaAstEmpty | FormulaAstInvoke} FormulaAst
 */
