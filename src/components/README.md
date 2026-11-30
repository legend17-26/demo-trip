# TripPlanner 2.0 Components Architecture

This directory organizes reusable UI components across 5 modular categories:

- **`common/`**: Generic, stateless primitives (buttons, modals, badges, loaders, alerts).
- **`layout/`**: Structural layout frames (headers, footers, containers, view wrappers).
- **`navigation/`**: Application navigation elements (navbars, user dropdown menus, breadcrumbs).
- **`forms/`**: Input validation and form handlers (Trip creation, Activity modal, Expense form).
- **`cards/`**: Content presentation cards (Attraction cards, Destination search cards, Itinerary cards).

Static frontend views consume shared JavaScript controllers located in `public/js/` and `js/`, with component contracts ready for progressive React enhancement.
