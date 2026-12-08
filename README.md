<div align="center">

# 📐 Drafltine

**A fast, interactive digital whiteboard and diagramming tool for system design, flowcharts, and database modeling.**

<p>
  <img src="https://img.shields.io/badge/TypeScript-99.3%25-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Bun-000000?style=flat-square&logo=bun&logoColor=white" alt="Bun" />
</p>

<p>
  <a href="#features">Features</a> •
  <a href="#tech-stack">Tech Stack</a> •
  <a href="#running-locally">Running Locally</a> •
  <a href="#roadmap">Roadmap</a> •
  <a href="#contributing">Contributing</a>
</p>

> Inspired by Excalidraw—redesigned as a focused **Drafting Studio** with isolated per-shape rich text styling, structured ER schema cards, and smart content-aware navigation.

<!-- Drag and drop a screenshot of Draftline Studio here or commit docs/preview.png and uncomment below -->
<!-- <img src="./docs/preview.png" alt="Draftline Studio Preview" width="100%" /> -->

</div>

<!-- Drop a screenshot of your canvas in docs/preview.png and uncomment below -->
<!-- ![Draftline Preview](./docs/preview.png) -->

Draftline is inspired by Excalidraw, built to fix a few everyday whiteboarding frustrations—like text formatting bleeding across multiple boxes, awkward infinite-canvas scrolling when working on smaller diagrams, and missing native database schema cards.

---

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>📝 Per-Shape Rich Text</h3>
      <p>Format headings, body copy, colors, lists, and alignment inside a single shape without touching anything else on the board. Text wraps and scales cleanly to fit its container.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🗄️ Built-In ER Schema Cards</h3>
      <p>Model database tables directly on the canvas with editable table names, columns, data types, and key constraints (<code>PK</code>, <code>FK</code>, <code>UQ</code>).</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🧭 Content-Aware Navigation</h3>
      <p>Stay focused on your diagram instead of getting lost in blank space. Smart bounded scrolling and zoom controls keep your work centered and easy to navigate.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🎨 Vector, Sketchy & Themes</h3>
      <p>Switch between crisp vector shapes and a hand-drawn look, toggle Light and Dark mode with automatic contrast updates, and keep multiple boards saved locally.</p>
    </td>
  </tr>
</table>

**Also included:** Rectangles, diamonds, ellipses, freehand drawing, sticky notes, frames, connectors/arrows, and architecture shapes.

---

## Tech Stack

| | Technology |
| :--- | :--- |
| **Language** | TypeScript |
| **UI** | React + Tailwind CSS |
| **Build Tool** | Vite |
| **Package Manager** | Bun (or npm) |

---

## Running Locally

Make sure you have [Bun](https://bun.sh/) or [Node.js](https://nodejs.org/) (v18+) installed.

```bash
# 1. Clone the repository
git clone https://github.com/TechSavvyAmit/Draftline.git
cd Draftline

# 2. Install dependencies
bun install        # or: npm install

# 3. Start the dev server
bun run dev        # or: npm run dev
```

To build for production:

```bash
bun run build      # or: npm run build
```

---

## Project Layout

```text
Draftline/
├── src/               # Components, canvas rendering, state, types, and helpers
├── index.html         # App entry point
├── package.json       # Scripts and dependencies
├── tsconfig.json      # TypeScript config
└── vite.config.ts     # Vite config
```

---

## Roadmap

- [x] Core canvas, multi-board storage, and light/dark themes
- [x] Isolated per-shape rich text with automatic box fitting
- [x] ER diagram table cards with column constraints
- [ ] Keyboard shortcuts cheatsheet & onboarding guide
- [ ] Starter architecture templates & expanded export presets
- [ ] Real-time collaboration

---

## Contributing

Pull requests and bug reports are welcome!

1. Fork the repo and create a branch (`git checkout -b feat/my-feature`)
2. Commit your changes (`git commit -m "feat: add my feature"`)
3. Push to your branch and open a Pull Request

---

## License

MIT © [Amit](https://github.com/TechSavvyAmit)
