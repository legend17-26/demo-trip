# TripPlanner 2.0 Styles Architecture

- **`globals.css`**: Master stylesheet bridge referencing core design tokens and reset rules.
- **`components/`**: Modular styles for UI components (cards, forms, modals).
- **`pages/`**: View-specific style customizations (destinations, planner, budget).

Production static views consume `public/css/style.css` (with strict byte-parity maintained with root `css/style.css`).
