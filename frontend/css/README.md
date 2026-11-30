# Frontend Stylesheet Architecture (`frontend/css/`)

## Purpose
This directory documents the styling rules, CSS custom property design tokens, layout grids, and responsive media breakpoints for TripPlanner 2.0.

## Runtime Location
The primary stylesheet is served at runtime from **`/public/css/style.css`** and mirrored at root **`/css/style.css`**.

## Design Token Reference (`:root`)
- **Primary Colors**:
  - `--primary-color: #2563eb` (Royal Blue)
  - `--primary-hover: #1d4ed8`
  - `--secondary-color: #0f172a` (Slate Dark)
  - `--accent-color: #f59e0b` (Amber Gold)
- **Neutral Palette**:
  - `--text-dark: #1e293b`
  - `--text-muted: #64748b`
  - `--bg-light: #f8fafc`
  - `--card-bg: #ffffff`
  - `--border-color: #e2e8f0`
- **Component Geometry & Shadows**:
  - `--radius-sm: 6px`, `--radius-md: 12px`, `--radius-lg: 18px`
  - `--shadow-sm: 0 1px 3px rgba(0,0,0,0.1)`
  - `--shadow-md: 0 4px 6px -1px rgba(0,0,0,0.1)`
- **Responsive Breakpoints**:
  - Mobile: `< 768px` (Single column, toggleable hamburger navigation drawer)
  - Tablet: `768px - 1024px` (2-column grids)
  - Desktop: `> 1024px` (3/4-column card grids, persistent sidebar layouts)
