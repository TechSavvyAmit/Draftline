<div align="center">

# 📐 Draftline

**An interactive, high-craft digital whiteboard and architectural diagramming studio built for visual thinking, system design, and structured data modeling.**

<p>
  <img src="https://img.shields.io/badge/TypeScript-99.3%25-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-Frontend-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/Vite-Bundler-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-Styling-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Bun-Runtime-000000?style=for-the-badge&logo=bun&logoColor=white" alt="Bun" />
</p>

<p>
  <a href="#-key-features">Features</a> •
  <a href="#-tech-stack">Tech Stack</a> •
  <a href="#-getting-started">Getting Started</a> •
  <a href="#-project-structure">Project Structure</a> •
  <a href="#-roadmap">Roadmap</a> •
  <a href="#-contributing">Contributing</a>
</p>

> Inspired by Excalidraw—redesigned as a focused **Drafting Studio** with isolated per-shape rich text styling, structured ER schema cards, and smart content-aware navigation.

<!-- Drag and drop a screenshot of Draftline Studio here or commit docs/preview.png and uncomment below -->
<!-- <img src="./docs/preview.png" alt="Draftline Studio Preview" width="100%" /> -->

</div>

---

## ✨ Key Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🎨 Purpose-Built Studio Workspace</h3>
      <ul>
        <li><strong>Adaptive Light &amp; Dark Themes:</strong> Distraction-free architectural canvas with automatic stroke and text contrast adaptation.</li>
        <li><strong>Dual Rendering Modes:</strong> Switch seamlessly between <strong>Clean Vector</strong> precision and <strong>Hand-Drawn Sketchy</strong> aesthetics.</li>
        <li><strong>Multi-Board Organization:</strong> Manage multiple diagrams across boards with local persistence.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>📝 Isolated Rich Text Engine</h3>
      <ul>
        <li><strong>Strict Per-Shape Text Isolation:</strong> Format headings, body text, colors, alignment, and lists inside one box without affecting other elements.</li>
        <li><strong>Dynamic Box Fitting:</strong> Powered by <code>fitRichParagraphsToBox</code> to automatically scale and wrap rich paragraphs inside shape bounds.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🗄️ Structured ER Schema Cards</h3>
      <ul>
        <li><strong>Database Entity Modeling:</strong> Editable table titles, column names, and data types built directly onto the canvas.</li>
        <li><strong>Constraint Badges:</strong> Dedicated <code>constraint</code> support (<code>PK</code>, <code>FK</code>, <code>UQ</code>, etc.) with adaptive theme colors and crisp table layout constants.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🧭 Smart Content-Aware Navigation</h3>
      <ul>
        <li><strong>Bounded Canvas Focus:</strong> Content-aware scrolling and zoom controls keep diagrams centered instead of losing work in empty space.</li>
        <li><strong>Full Diagramming Toolkit:</strong> Rectangles, diamonds, ellipses, freehand ink, sticky notes, frames, connectors/arrows, and architecture shapes.</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Language** | TypeScript (`99.3%`) | Strict type safety across canvas state, ER models, and rendering |
| **UI Framework** | React | Modular studio workspace, toolbars, and interactive modals |
| **Styling** | Tailwind CSS | Responsive utility-first design system and Light/Dark theming |
| **Build Tool** | Vite | Fast HMR development server and optimized production bundling |
| **Package Manager** | Bun (`bun.lock`) | Fast dependency installation and script execution |

---

## 🚀 Getting Started

### Prerequisites

- **[Bun](https://bun.sh/)** *(recommended, matching `bun.lock`)* or **[Node.js](https://nodejs.org/) v18+**

### Quick Start

1. **Clone the repository**
   ```bash
   git clone https://github.com/TechSavvyAmit/Draftline.git
   cd Draftline
   ```

2. **Install dependencies**
   ```bash
   bun install
   # Or with npm:
   # npm install
   ```

3. **Set up environment variables** *(if applicable)*
   ```bash
   cp .env.example .env
   ```
   > [!NOTE]
   > Inspect `.env.example` and `package.json` for any environment flags or custom script names required by your local setup.

4. **Run the development server**
   ```bash
   bun run dev
   # Or: npm run dev
   ```

5. **Create a production build**
   ```bash
   bun run build
   # Or: npm run build
   ```

---

## 📁 Project Structure

<details open>
<summary><strong>Click to expand / collapse repository layout</strong></summary>

```text
Draftline/
├── src/                # Application source (components, canvas engine, state, types, utils)
├── index.html          # Entry HTML template
├── metadata.json       # App metadata configuration
├── package.json        # Dependencies and scripts
├── tsconfig.json       # TypeScript configuration and path aliases
├── vite.config.ts      # Vite bundler configuration
├── bun.lock            # Bun lockfile
└── .env.example        # Environment variable template
```

</details>

---

## 🗺️ Roadmap

- [x] Project scaffold with React, Vite, TypeScript, and Tailwind CSS
- [x] ER diagram schema table cards with column `constraint` support and adaptive colors
- [x] Dynamic rich-text box fitting (`fitRichParagraphsToBox`)
- [ ] Keyboard shortcut reference & interactive onboarding tour
- [ ] Expanded export presets & starter architecture templates
- [ ] Real-time collaborative whiteboarding

---

## 🤝 Contributing

Contributions, bug reports, and feature ideas are always welcome!

1. Fork the repository
2. Create a feature branch (`git checkout -b feat/your-feature`)
3. Commit your changes (`git commit -m "feat: add your feature"`)
4. Push to your branch (`git push origin feat/your-feature`)
5. Open a Pull Request

---

## 📄 License

Distributed under the **MIT License**. Add a `LICENSE` file to the repository if you intend to publish under MIT.

<br/>

<div align="center">
  <sub>Built by <a href="https://github.com/TechSavvyAmit">@TechSavvyAmit</a> • Craft-first visual diagramming</sub>
</div>
