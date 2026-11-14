# <img src="src/assets/branding/en8blor-logo-vivid.svg" height="40"> EN8BLOR

**Advanced editor for creating and editing Excel formulas** *(also compatible with Google Sheets)* powered by Blockly

> **Give it a try:** Click the **Live App** button below or click here: [**en8blor**](https://montesito.github.io/en8blor/)

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/montesito/en8blor) [![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE) [![Status](https://img.shields.io/badge/status-active-success.svg)](https://github.com/montesito/en8blor) • [![Live App](https://img.shields.io/badge/Live_App-🌐-brightgreen)](https://montesito.github.io/en8blor/) [![Spanish Docs](https://img.shields.io/badge/Spanish_Docs-📚-orange)](README_SP.md) [![Repository](https://img.shields.io/badge/Repository-💻-lightgrey)](https://github.com/montesito/en8blor)

---

> **Note:** Some Google Sheets-specific formulas have not been tested, such as `ARRAYFORMULA` and other Google Sheets-specific functions.

> **📌 Important Note**
> 
> This tool has worked well for my specific needs, and I've decided to share it to help others who might find it useful. Please keep in mind that there are many features pending improvement and development. This is a platform that can evolve based on community interest and needs.
> 
> The natural evolution path is to become an **Excel-integrated add-in**, which would further enhance the editor and eliminate the need for the grid, leveraging Excel's full native potential. In fact, I've migrated to this solution (add-in), though it's a bit more complex, so I continue developing it in parallel.
> 
> I invite you to use the platform, experiment with it, and share your experience. Your feedback and use cases are valuable for its evolution.

## How EN8BLOR Was Born

This editor began as a personal solution to facilitate the creation and editing of advanced Excel formulas that I use in my models and tools. Over time, I incorporated features that allowed me to test formulas directly on the platform, without constantly switching between the editor and Excel — a process that became tedious.

After many years developing advanced tools and models in Excel for different objectives, I realized that building complex and extensive formulas is a real challenge. Excel's native editor doesn't help much in this regard, and creating long formulas becomes a real problem.

EN8BLOR was born from that need: making formula creation more intuitive, visual, and efficient.
<br>
<img src="src/assets/images/en8bler-adv-formula-creator-01.png" width="100%">


## The Heart of EN8BLOR

The **core** of this platform is formula creation and editing. That's why the editing area is the most important. The cell grid, while useful, is secondary and complementary.

With this in mind, the design prioritizes the editing and user experience:

* **The editor occupies the entire window** with a minimalist interface, where tools take up minimal necessary space
* **The grid can be shown or hidden** and its size adjusted horizontally, without affecting the editor's functionality
* **Dedicated tools** strategically placed so the editor works independently
* **Organized formula generation**: the output is automatically formatted to facilitate reading, maintaining compatibility with Excel and Google Sheets

  **Example formatting:**
  
  **Before:**
  ```excel
  =LAMBDA(a,b, LET(result, a * b, result))
  ```
  
  **After:**
  ```excel
  =LAMBDA(
      A,
      B,
      LET(
          RESULT, A * B,
          RESULT
      )
  )
  ```
* **The generation area is integrated** within the editor, not as a separate element
* **Configurable toolboxes** that can be shown or hidden as needed

All of this contributes to allowing you to focus completely on building formulas easily and visually.

![Editor Look and Feel](src/assets/gifs/editor-panel-general-presentation.gif)

## General Structure

The interface is designed to be clear and functional:

1. **Vertical menu bar** in the left frame, minimalist and efficient
2. **Top frame** with relevant information
3. **Formula editor** located by default on the left side of the screen
4. **Cell grid** (Excel simulation) by default on the right side, occupying approximately 20% of the platform window width

Each editor has its dedicated toolboxes, so they function independently. Additionally, you can swap the editors' positions (left ↔ right) according to your preference.

![General Structure](src/assets/videos/app-structure.gif)

## Main Features

### Formula Construction and Editing

1. **Creating formulas using visual blocks**: Build complex formulas intuitively by dragging and connecting blocks, powered by Blockly
2. **Real-time generation**: The platform generates the formula automatically and organizes it to facilitate reading (using indentation, etc.)
3. **Formula decoding**: Copy a formula from anywhere, paste it in the decoder, and it will automatically create the corresponding blocks
4. **Integrated examples**: The platform offers examples for each function, facilitating and enhancing learning and tool usage
5. **Multiple formulas in the editor**: You can insert and manage several formulas simultaneously. When selecting a block, the corresponding formula is shown in the generation area
6. **Intelligent floating toolbox**: When selecting a formula block (like LET or SUM), a minimalist floating toolbox appears above the block, allowing you to quickly insert parameters and algebraic operations
And more...

![Formula Editor](src/assets/videos/formula-editor.gif)

### Cell Grid and Simulation

7. **Configurable grid**: You can show or hide the cell editor and adjust its size as needed
8. **Insertion and evaluation**: Insert newly created formulas from the editor's formula generator into the grid, and the platform will evaluate them automatically
9. **Excel simulation**: The grid simulates important functionalities such as:
   * Data entry
   * Natural cell editing
   * Keyboard navigation (Enter, arrow keys, etc.)
   * Cell and range selection
7.  **Configurable grid**: You can show or hide the cell editor and adjust its size as needed
8.  **Insertion and evaluation**: Insert newly created formulas from the editor's formula generator into the grid, and the platform will evaluate them automatically
9.  **Excel simulation**: The grid simulates important functionalities such as:
    *   Data entry
    *   Natural cell editing
    *   Keyboard navigation (Enter, arrow keys, etc.)
    *   Cell and range selection
    *   Others

### Intelligent Features

10. **Advanced support for LAMBDA formulas**: The platform automatically identifies required arguments and displays a window to enter them manually or by selecting references (cells, ranges, or named ranges). Once confirmed, the LAMBDA formula is formatted and inserted into the grid, where it will be evaluated automatically.

    **Example**: `=LAMBDA(a,b, a*b)` is formatted with arguments as:

    ```excel
    =LAMBDA(a,b, a*b)(A1,B1)
    ```
    *(if you select A1 and B1 as references)*

    This functionality is especially useful, as Excel doesn't do this process automatically and many users don't know how to test LAMBDA formulas. Again, facilitating and enhancing learning for these super powerful formula types, even for very advanced users.

11. **Flexible references**: Reference blocks (cells or ranges) can be entered manually or selected as in Excel. Additionally, it includes an advanced feature: a floating "ghost grid" that allows selecting references without needing the main grid (you don't need the main grid visible...It's very useful).

12. **Intelligent decoding from the grid**: If you select a cell with a formula, the platform identifies it and asks if you want to decode it into blocks in the formula editor. Upon confirmation, it creates the blocks automatically.

### Workbook Management

13. **Worksheets**: Create and delete workbook sheets with a more intuitive and visual interface than Excel, minimalist and focused on user experience...More beautiful than Excel

14. **XLSX export**: Export the grid content, including formulas inserted in the grid, to an XLSX file, automatically managing elements such as formula separators according to the user's regional settings ("," or ";")

15. **Workbook import**: Import Excel workbooks and edit their content, including all sheets. Recognizes formulas and allows decoding them in real time

16. **Named ranges**: Create named ranges with functionality more intuitive and attractive than Excel. Named ranges can be used directly in formulas

### Internationalization

17. **Multi-language support for formulas**: Although the platform is in English, you can configure it to handle formulas in English or Spanish. This allows creating formulas directly in either language, respecting Excel's native definitions.

![Formula Editor](src/assets/videos/formula-editor.gif)

## Additional Features

Beyond the main characteristics, EN8BLOR includes additional features that enhance the user experience:

### Editor Tools: Some native to Blockly, but improved:

1. **Zoom In/Out** of the formula editor to adjust visualization
2. **Focus and center** formula blocks
3. **Collapse/expand** formula blocks for better visual organization
4. **Minimap** to visualize all blocks contained in the editor

### Library and Project Management

5. **My Snippets Library**: Save formulas you've created in your personal library with a dedicated icon
6. **Formula filtering**: Filter the formula list by category and by name
7. **Dropdown lists**: Quick access to argument types in formulas and basic algebraic operators (including the "—" operator)
8. **Project saving**: Save your formulas in `.en8blor` format (example: `project_2025-09-30.en8blor`)
9. **Project import**: Import previously saved projects from your computer (`.en8blor` files)

![Additional Features](src/assets/videos/additional-features.gif)

## Roadmap

---

**EN8BLOR** — Simplifying the creation of complex formulas, one block at a time.

*Developed by [montesito](https://github.com/montesito)*

