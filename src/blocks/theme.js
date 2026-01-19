import * as Blockly from 'blockly'

const PASTEL_PALETTE = {
    'math_category': { primary: '#64B5F6', secondary: '#42A5F5', tertiary: '#1E88E5' },
    'logical_category': { primary: '#FFB74D', secondary: '#FF9800', tertiary: '#F57C00' },
    'text_category': { primary: '#81C784', secondary: '#66BB6A', tertiary: '#4CAF50' },
    'lookup_category': { primary: '#BA68C8', secondary: '#AB47BC', tertiary: '#8E24AA' },
    'date_category': { primary: '#E57373', secondary: '#EF5350', tertiary: '#F44336' },
    'financial_category': { primary: '#4DB6AC', secondary: '#26A69A', tertiary: '#009688' },
    'engineering_category': { primary: '#90A4AE', secondary: '#78909C', tertiary: '#607D8B' },
    'information_category': { primary: '#A1887F', secondary: '#8D6E63', tertiary: '#795548' },
    'database_category': { primary: '#FF8A65', secondary: '#FF7043', tertiary: '#F4511E' },
    'web_category': { primary: '#4DD0E1', secondary: '#26C6DA', tertiary: '#00BCD4' },
    'statistical_category': { primary: '#FFD54F', secondary: '#FFCA28', tertiary: '#FFC107' },
    'compatibility_category': { primary: '#E0E0E0', secondary: '#BDBDBD', tertiary: '#9E9E9E' }
};

// Generate styles to avoid duplication
const blockStyles = {
    "hat_blocks": { "colourPrimary": "#333", "hat": "cap" },
    "start_block_style": {
        "colourPrimary": "#1f3660", // Dark Blue
        "colourText": "#ffffff"
    },
    "data_type_style": {
        "colourPrimary": "#00838F", // Teal (Darker for contrast)
        "colourText": "#ffffff"
    },
    "operational_style": {
        "colourPrimary": "#EF6C00", // Deep Orange
        "colourText": "#ffffff"
    },
    "reference_style": {
        "colourPrimary": "#C2185B", // Berry
        "colourText": "#ffffff"
    }
};
const categoryStyles = {};

Object.keys(PASTEL_PALETTE).forEach(key => {
    const p = PASTEL_PALETTE[key];
    // Workspace Block Style
    blockStyles[key] = {
        'colourPrimary': p.primary,
        'colourSecondary': p.secondary,
        'colourTertiary': p.tertiary
    };
    // Toolbox Flyout Style
    categoryStyles[key] = {
        'colour': p.primary
    };
});

export const mainTheme = Blockly.Theme.defineTheme('main_theme', {
    'base': Blockly.Themes ? (Blockly.Themes.Classic || Blockly.Themes.Standard) : null,
    'blockStyles': blockStyles,
    'categoryStyles': categoryStyles,
    'componentStyles': {
        'workspaceBackgroundColour': '#1e1e1e', // Matches app bg
        'toolboxBackgroundColour': '#252526',
        'toolboxForegroundColour': '#CCCCCC',
        'flyoutBackgroundColour': '#252526',
        'flyoutForegroundColour': '#CCCCCC',
        'flyoutOpacity': 0.9,
        'scrollbarColour': '#424242',
        'scrollbarOpacity': 0.6,
        'insertionMarkerColour': '#007AFF',
        'insertionMarkerOpacity': 0.3,
        'markerColour': '#007AFF',
        'cursorColour': '#FFFFFF',
    },
    'fontStyle': {
        'family': 'Geist Mono, Inter, monospace',
        'weight': '400',
        'size': 11
    },
    'startHats': false
})

