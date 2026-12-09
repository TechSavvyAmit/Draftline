<div align="center">

# 📐 Draftline

**An interactive digital whiteboard and drafting studio for system design, flowcharts, and database modeling.**

[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Bun](https://img.shields.io/badge/Bun-000000?style=flat-square&logo=bun&logoColor=white)](https://bun.sh/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=flat-square)](#license)

[Overview](#overview) •
[Features](#features) •
[Tech Stack](#tech-stack) •
[Getting Started](#getting-started) •
[Project Structure](#project-structure) •
[Roadmap](#roadmap) •
[Contributing](#contributing)

</div>

---

## Overview

**Draftline** is a fast, interactive digital whiteboard inspired by Excalidraw—redesigned as a focused **Drafting Studio** for brainstorming, diagramming, system design, and visual collaboration.

It is built to solve everyday whiteboarding frustrations such as text formatting bleeding across multiple shapes, getting lost in unbounded infinite canvases on smaller diagrams, and lacking native database schema modeling tools.

---

## Features

| Feature | Description |
| :--- | :--- |
| 📝 **Per-Shape Rich Text** | Format headings, body copy, colors, lists, and alignment inside a single shape without affecting other elements on the board. Text wraps and scales cleanly to fit its container. |
| 🗄️ **Built-In ER Schema Cards** | Model database tables directly on the canvas with editable table names, columns, data types, and key constraints (`PK`, `FK`, `UQ`). |
| 🧭 **Content-Aware Navigation** | Stay focused on your diagram instead of losing your place in blank space. Smart bounded scrolling and zoom controls keep your work centered and easy to navigate. |
| 🎨 **Vector, Sketchy & Themes** | Switch between crisp vector geometry and a hand-drawn sketchy look, toggle Light and Dark themes with automatic contrast updates, and persist multiple boards locally. |

### Drawing & Diagramming Primitives

- **Core Shapes:** Rectangles, diamonds, and ellipses
- **Freehand & Notes:** Freehand drawing and sticky notes
- **Structure & Flow:** Frames, connectors/arrows, and architecture shapes

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Language** | TypeScript |
| **UI & Styling** | React + Tailwind CSS |
| **Build Tool** | Vite |
| **Package Manager** | Bun (or npm) |

---

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) (recommended) **or** [Node.js](https://nodejs.org/) (v18+)

### Installation & Local Development

```bash
# 1. Clone the repository
git clone https://github.com/TechSavvyAmit/Draftline.git
cd Draftline

# 2. Install dependencies
bun install        # or: npm install

# 3. (Optional) Configure environment variables
cp .env.example .env

# 4. Start the development server
bun run dev        # or: npm run dev
```

### Production Build

```bash
bun run build      # or: npm run build
```

---

## Project Structure

```text
Draftline/
├── src/                  # Components, canvas rendering, state management, types, and helpers
├── .env.example          # Example environment variable configuration
├── .gitignore            # Git ignore rules
├── bun.lock              # Bun lockfile
├── index.html            # Application entry point
├── metadata.json         # Project metadata
├── package-lock.json     # npm lockfile
├── package.json          # Project scripts and dependencies
├── tsconfig.json         # TypeScript configuration
└── vite.config.ts        # Vite configuration
```

---

## Roadmap

- [x] Core canvas, multi-board local storage, and light/dark themes
- [x] Isolated per-shape rich text with automatic box fitting
- [x] ER diagram table cards with column constraints (`PK`, `FK`, `UQ`)
- [ ] Keyboard shortcuts cheatsheet & onboarding guide
- [ ] Starter architecture templates & expanded export presets
- [ ] Real-time collaboration

---

## Contributing

Contributions, bug reports, and feature suggestions are welcome!

1. Fork the repository.
2. Create a feature branch:
   ```bash
   git checkout -b feat/my-feature
   ```
3. Commit your changes:
   ```bash
   git commit -m "feat: add my feature"
   ```
4. Push to your branch and open a Pull Request.

---

## License

This project is licensed under the MIT License — © [Amit](https://github.com/TechSavvyAmit).
