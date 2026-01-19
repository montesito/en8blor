en8blor
> **The Integrated Development Environment (IDE) for Excel Logic**

![Hero Banner](docs/assets/en8blor_hero_banner.png)

<div align="center">

[![Status](https://img.shields.io/badge/Status-Alpha_v0.1-007AFF?style=for-the-badge)]()
[![License](https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-macOS%20%7C%20Windows-lightgrey?style=for-the-badge)]()
[![Online](https://img.shields.io/badge/Deploy-Online-success?style=for-the-badge)](https://montesito.github.io/en8blor/)

<br/>

[![Try it Online](https://img.shields.io/badge/🚀_Launch-Web_App-0FB27C?style=for-the-badge&logo=rocket&logoColor=white&labelColor=18181b)](https://montesito.github.io/en8blor/)

<br/>

**[Website](https://en8blor.dev) • [Docs](https://docs.en8blor.dev) • [Discord](https://discord.gg/placeholder)**

</div>

---

**EN8BLOR — An advanced, block-based visual Excel formula editor powered by Blockly, built to simplify creation, learning, and understanding.**

---

## 🌌 Empowering Human Innovation

**en8blor** exists for one reason: to unlock the dormant potential within **every** user.

**en8blor** is born from a shared reality: great ideas shouldn't struggle against their tools.

I built this platform to bridge the gap between imagination and execution. It transforms the frustration of syntax errors into the joy of building.
This is a workspace designed with empathy for every creator. It doesn't matter if you are just starting or leading the industry—your potential is the only limit here.

We stripped away the barriers so you can focus on what matters: **your ideas**.

We empower you to:
*   **Dream Bigger**: When the tool is intuitive, your ambition can grow. Tackle challenges you previously thought were impossible.
*   **Build Faster**: Eliminate the friction between thought and action. Your hands move as fast as your mind, snapping ideas together in a fluid flow state.
*   **Understand Deeper**: See the invisible connections in your logic. Watch data flow like water. True mastery comes from seeing the whole picture, and we give you that view.

This is not just a tool. It is a partner in your creative process, designed to make you smarter, faster, and more confident.

---

## 🧬 What is en8blor?
> **noun. /en-ay-blor/ "The Enabler"**

The name reflects our core mission: to **ENABLE** capabilities that simply do not exist in standard spreadsheets.

### 1. Enables **Visual Architecture**
*   **Visual Logic**: Create robust formulas using blocks, powered by a customized Blockly engine.
*   **Full Freedom**: A massive, unconstrained "Infinite Canvas" allows you to map out logic spatially.
*   **Persistence**: Save your block structures to a local library and import them into any future project.

### 2. Enables **Deep Understanding**
*   **Smart Decoding**: We don't just paste text. Whether you paste a formula string or select a cell in the grid, the app automatically decompiles it into a readable visual tree.
*   **Auto-Formatting**: Logic is "Pretty Printed" in real-time. As you build or decode, the app organizes indentation and structure for instant readability.

### 3. Enables **In-Situ Validation**
*   **The Simulation Grid**: Test your logic immediately in a high-fidelity Excel simulation. No switching apps.
*   **Native References**: Select ranges just like in Excel—click and drag on the grid to spawn references in your code.
*   **Live Alerts**: The app proactively warns you of reference errors or logical conflicts before you deploy.

### 4. Enables **Data Continuity**
*   **High-Fidelity I/O**: Import `.xlsx` files with full fidelity (values, formulas, formatting).
*   **Workbook Management**: Create, delete, and reorder sheets within the app.
*   **Seamless Export**: Generate a production-ready Excel file that retains all your created data and injected formulas.

### 5. Enables **Mastery**
*   **Learning by Examples**: Access a vast library of Formula Recipes. Drag active examples onto the canvas to learn best practices on the fly.
*   **Flexible Interface**: Toggle every panel. Collapse toolboxes for focus, or expand them for discovery.

---

## 🧠 Advanced Logic Engine

This is not just for `SUM` and `AVERAGE`. en8blor is built for the "New Excel"—the era of Dynamic Arrays and Lambda calculus.

### 1. Visual `LET` Scoping
Legacy nested IFs are a nightmare to debug. en8blor visualizes `LET` functions as **Variable Containers**. 
*   Define variables (`NetPrice`, `TaxRate`) visually.
*   Drag entire logic branches into these variables.
*   The system handles the complex parenthesis and syntax nesting automatically.

### 2. The `LAMBDA` Architect
Building custom functions is treated as a first-class citizen.
*   **Parameter Definition**: Visually define inputs (`price`, `qty`) for your function.
*   **Recursive Logic**: Build complex recursion loops using `MAP`, `REDUCE`, and `SCAN` blocks that snap together intuitively.

### 3. Smart Injection & Argument Mapping
The "Killer Feature" for deployment. When you are ready to send your visual LAMBDA to the grid:
1.  **Detection**: The app analyzes your block tree and identifies every abstract argument (e.g., `x`, `y`, `cutoff_date`).
2.  **Prompting**: A "Smart Modal" appears, asking you to map these abstract inputs to real grid data (e.g., Map `cutoff_date` -> `Sheet1!A1`).
3.  **Compilation**: The engine constructs the final, executable generic formula: `=LAMBDA(x,y, ...)(A1, ...)` and injects it surgically into the active cell.

---

## ⚡ Accelerated Learning Curve

We believe advanced logic should be accessible to everyone, not just MVPs.

### 📚 The Component Library
*   **400+ Functions**: A comprehensive library covering Finance, Statistics, Text, and Array manipulation.
*   **Variant Examples**: We don't just give you the block; we provide pre-built **"Recipes"**. Need to know how to use `XLOOKUP` with `LET`? Drag the pre-built example onto your canvas and start dissecting it immediately.
*   **Visual Documentation**: Hover over any block to see a live visual guide of what it does and what inputs it expects.

---

## 🔄 The "Design-Mock-Deploy" Workflow

### Phase 1: Decompile ("Blockify")
Start with what you have. Select any complex cell in your sheet and click **"en8blor It!"**.
> *The raw text string is parsed into a beautiful, color-coded block tree, revealing the hidden logic structure instantly.*

### Phase 2: Mock & Refine
Use the **In-Situ Grid** to test changes.
> *Modify the blocks. The "Sandbox" allows you to run the logic against dummy data without risking your actual spreadsheet model.*

### Phase 3: Smart Inject
Deploy with confidence.
> *The engine minifies your logic into an optimized string and injects it, preserving your existing cell formatting.*

---

## 🛠 Technical Foundation

Built on a robust stack designed for performance and stability.

| Tech | Role |
| :--- | :--- |
| **Electron** | Native OS integration & File System access. |
| **React 18** | High-performance UI rendering. |
| **Blockly** | Heavily customized for "Living Pipes" and modern Excel syntax. |
| **ExcelJS** | Lossless Excel file parsing and generation. |

---

## 📦 Getting Started

### Prerequisites
*   Node.js v18+

### Quick Start

```bash
# 1. Clone & Install
git clone https://github.com/montesito/en8blor.git
cd en8blor
npm install

# 2. Run the IDE
npm run electron:dev
```

### Production Build
```bash
npm run electron:build
```

---

## 📄 License & Credits

Distributed under the MIT License.

**Built with ❤️ by [montesito](https://github.com/montesito)**
*"The best way to predict the future is to invent it."*
