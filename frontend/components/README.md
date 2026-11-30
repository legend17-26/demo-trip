# Frontend UI Components (`frontend/components/`)

## Purpose
This directory documents the reusable client-side UI patterns and HTML templates used across TripPlanner 2.0.

## Component Patterns
1. **Global Navigation Bar (`navbar`)**: Responsive header with brand logo, primary navigation links (Destinations, Planner, Budget, Map, AI Chat), and dynamic auth state (Login/Register buttons for guests vs Profile avatar and Logout for authenticated users).
2. **Attraction Card (`destination-card`)**: Card component featuring verified photography, attribution badge, category pill, distance indicator, star rating, and "Add to Itinerary" / "Bookmark" action buttons.
3. **Day Itinerary Block (`day-block`)**: Container for scheduled day activities with day header, date indicator, drag handle for reordering, activity list, and "Add Activity" trigger.
4. **Activity Item (`activity-item`)**: Activity row displaying time slot, title, category icon, estimated cost, and quick edit/delete buttons.
5. **Expense List Item (`expense-item`)**: Row displaying expense category badge, date, description, monetary value, and delete action.
6. **Toast Notification (`toast`)**: Ephemeral popup feedback element (success, error, warning, info) rendered by `js/ui-utils.js`.
7. **Modal Dialog (`modal`)**: Accessible overlay dialogs for activity creation, expense logging, and confirmation prompts.
