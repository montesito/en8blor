import * as Blockly from 'blockly';

export function registerRenderer() {
    try {
        const P_RENDERER = 'premium_renderer';

        // 1. Check if already registered
        if (Blockly.blockRendering.registry.registry_[P_RENDERER]) {
            return true;
        }

        // 2. Resolve Base Renderer Class (Geras)
        const GerasRendererClass = Blockly.blockRendering.registry.getClass('geras');
        if (!GerasRendererClass) {
            console.error("Critical: 'geras' renderer not found in registry. Cannot extend properly.");
            return false;
        }

        // 3. Resolve Base Constants Class dynamically
        // Use dependency injection by analyzing the Geras renderer instance itself
        let BaseConstantsClass = null;
        try {
            // Create a temporary instance to inspect its constants provider
            const tmpRenderer = new GerasRendererClass('tmp_geras_probe');
            const tmpConstants = tmpRenderer.makeConstants_();
            BaseConstantsClass = tmpConstants.constructor;
        } catch (e) {
            console.warn("Could not probe Geras constants via instance. Using fallback strategy.", e);
            BaseConstantsClass = Blockly.blockRendering.ConstantProvider; // Absolute fallback
        }

        // 4. Define Custom Constants
        // Extend the ACTUAL class used by Geras to ensure all required properties are present.
        class CustomConstantsProvider extends BaseConstantsClass {
            constructor() {
                super();
                // Rounded Corners
                this.CORNER_RADIUS = 12; // Increased for visibility

                // Adjust notch to be compatible with rounded look
                this.NOTCH_WIDTH = 20;
                this.NOTCH_HEIGHT = 4;
                this.TAB_WIDTH = 8;

                // Visual Tweaks
                this.emboss = false;

                // CRITICAL: Recalculate Geometry
                // The parent constructor called init() with default values.
                // Call it again to regenerate paths (corners, notches) with the new values.
                // This ensures CORNER_RADIUS is actually applied to the path generation logic.
                if (typeof this.init === 'function') {
                    this.init();
                }
            }
        }

        // 5. Define Custom Path Object to handle "Living Pipes" styling
        class CustomPathObject extends Blockly.geras.PathObject {
            /**
             * Override setPath to ensure our custom classes are applied whenever the block is redrawn.
             * This fixes the issue where the "Living Pipes" effect wasn't visible until selection.
             */
            setPath(pathString) {
                super.setPath(pathString);
                this.applyLivingPipeStyle();
            }

            updateSelected(enable) {
                super.updateSelected(enable);
                this.applyLivingPipeStyle();
            }

            applyLivingPipeStyle() {
                if (this.svgPath) {
                    const block = this.sourceBlock_;
                    if (block) {
                        // 1. Remove old pipe classes to avoid accumulation or mismatches
                        this.svgPath.classList.remove('pipe-number', 'pipe-string', 'pipe-boolean', 'pipe-error');

                        // 2. Identify Type based on Output Check or Block Type
                        let type = 'default';

                        // Check explicit Output Connection checks (e.g. ['Number'])
                        if (block.outputConnection) {
                            const check = block.outputConnection.getCheck();
                            if (check) {
                                if (check.includes('Number')) type = 'number';
                                else if (check.includes('String')) type = 'string';
                                else if (check.includes('Boolean')) type = 'boolean';
                            }
                        }

                        // Fallback: Check block type explicitly (e.g. 'excel_number')
                        if (type === 'default') {
                            if (block.type.includes('number') || block.type.includes('math')) type = 'number';
                            if (block.type.includes('string') || block.type.includes('text')) type = 'string';
                            if (block.type.includes('compare') || block.type.includes('logic')) type = 'boolean';
                        }

                        // 3. Add Magic Class
                        if (type !== 'default') {
                            this.svgPath.classList.add(`pipe-${type}`);
                        }
                    }
                }
            }
        }

        // 6. Define Custom Renderer
        class CustomRenderer extends GerasRendererClass {
            constructor(name) {
                super(name);
            }
            makeConstants_() {
                return new CustomConstantsProvider();
            }
            makePathObject_(root, style) {
                return new CustomPathObject(root, style, this.getConstants());
            }
        }

        // 7. Register
        Blockly.blockRendering.register(P_RENDERER, CustomRenderer);
        console.log("Premium Renderer (Rounded + Living Pipes) registered successfully.");
        return true;

    } catch (e) {
        console.error("Failed to register premium renderer:", e);
        return false;
    }
}
