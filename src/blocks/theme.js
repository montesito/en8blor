import * as Blockly from 'blockly'

/**
 * EN8BLOR block palette
 * ---------------------
 * Vivid, saturated hues on a deep ink workspace. The three logo colours anchor the
 * most-used categories (Math = blue, Text = emerald, Date = coral); the rest spread
 * across the spectrum so each category is recognisable at a glance.
 * Every primary keeps enough contrast for the white block labels.
 */
const CATEGORY_PALETTE = {
    'math_category': { primary: '#0A84FF', secondary: '#3D9BFF', tertiary: '#0067D6' },
    'logical_category': { primary: '#8B5CF6', secondary: '#A47BFF', tertiary: '#6D3FE0' },
    'text_category': { primary: '#12A472', secondary: '#2CC38E', tertiary: '#0B7F58' },
    'lookup_category': { primary: '#C935E0', secondary: '#DB5FEE', tertiary: '#A21DB8' },
    'date_category': { primary: '#F03E33', secondary: '#FF6A60', tertiary: '#C72A21' },
    'financial_category': { primary: '#0D9488', secondary: '#21B3A6', tertiary: '#0A7068' },
    'engineering_category': { primary: '#5B5FEF', secondary: '#7C80FF', tertiary: '#4144C7' },
    'information_category': { primary: '#0284C7', secondary: '#24A3E6', tertiary: '#0369A1' },
    'database_category': { primary: '#EA6A12', secondary: '#FF8A3D', tertiary: '#C2540A' },
    'web_category': { primary: '#0891B2', secondary: '#22B5D6', tertiary: '#06708A' },
    'statistical_category': { primary: '#D97706', secondary: '#F59E0B', tertiary: '#B45309' },
    'compatibility_category': { primary: '#5B6782', secondary: '#76829E', tertiary: '#465169' },
    'cube_category': { primary: '#9D4EDD', secondary: '#B573F0', tertiary: '#7E34BC' },
};

// Structural blocks
const blockStyles = {
    "hat_blocks": { "colourPrimary": "#1C2333", "hat": "cap" },
    // "=" start block: the signature electric indigo between brand blue and violet
    "start_block_style": { "colourPrimary": "#4F5BFF", "colourText": "#ffffff" },
    // Number / String / Variable / Literal
    "data_type_style": { "colourPrimary": "#0E7490", "colourText": "#ffffff" },
    // Math / Compare / Brackets / Percent
    "operational_style": { "colourPrimary": "#F2542D", "colourText": "#ffffff" },
    // Cell & range references
    "reference_style": { "colourPrimary": "#D61F69", "colourText": "#ffffff" },
};
const categoryStyles = {};

Object.keys(CATEGORY_PALETTE).forEach(key => {
    const p = CATEGORY_PALETTE[key];
    blockStyles[key] = {
        'colourPrimary': p.primary,
        'colourSecondary': p.secondary,
        'colourTertiary': p.tertiary
    };
    categoryStyles[key] = { 'colour': p.primary };
});

export const mainTheme = Blockly.Theme.defineTheme('main_theme', {
    'base': Blockly.Themes ? (Blockly.Themes.Classic || Blockly.Themes.Standard) : null,
    'blockStyles': blockStyles,
    'categoryStyles': categoryStyles,
    'componentStyles': {
        'workspaceBackgroundColour': '#0D1118',
        'toolboxBackgroundColour': '#121722',
        'toolboxForegroundColour': '#C8D0DE',
        'flyoutBackgroundColour': '#121722',
        'flyoutForegroundColour': '#C8D0DE',
        'flyoutOpacity': 0.9,
        'scrollbarColour': '#2A3347',
        'scrollbarOpacity': 0.6,
        'insertionMarkerColour': '#0A84FF',
        'insertionMarkerOpacity': 0.35,
        'markerColour': '#0A84FF',
        'cursorColour': '#FFFFFF',
    },
    'fontStyle': {
        'family': 'Geist Mono, Inter, monospace',
        'weight': '400',
        'size': 11
    },
    'startHats': false
})
