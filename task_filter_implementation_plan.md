# Task Filtration Panel - Implementation Plan

## Overview
The goal is to implement a right-side slide-over filter panel for the **Tasks Page** that works seamlessly across both Tile and Table views. This panel will provide advanced filtering options including multi-select for priorities and statuses, date ranges, progress sliders, and sorting options, exactly as requested in the design mockups. The existing column-based filtration will remain untouched.

## Phase 1: Component Creation (`TaskFilterPanel.tsx`)
Create a new reusable UI component for the right-side drawer.

**UI Elements to Implement:**
1. **Header:** Title "Filters" and a close (X) button.
2. **Project Filter:** A searchable dropdown to select a specific project.
3. **Priority Filter:** Checkboxes for `High`, `Medium`, `Low` (with respective red, orange/medium, green colors).
4. **Status Filter:** Checkboxes for `Created`, `In Progress`, `Pending`, `Completed`, `On Hold`, `Cancelled`.
5. **Due Date Filter:**
   - Dropdown for range preset (e.g., "Custom Range").
   - Two date pickers for `Start Date` and `End Date`.
6. **Assignee Filter:** A searchable dropdown to select a team member.
7. **Progress Filter:** A dual-thumb range slider to filter tasks by completion percentage (0% to 100%).
8. **Sort By:** Two dropdowns side-by-side:
   - Field: (e.g., `Due Date`, `Created Date`, `Priority`)
   - Order: (`Ascending`, `Descending`)
9. **Footer Buttons:** `Reset` (clears all panel filters) and `Apply Filters` (triggers the API call and closes/updates the view).

## Phase 2: State Management in `TasksPage.tsx`
1. **Panel Visibility State:** 
   ```typescript
   const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
   ```
2. **Filter State Object:**
   ```typescript
   const [advancedFilters, setAdvancedFilters] = useState({
     project: '',
     priorities: [],
     statuses: [],
     dateRange: { start: '', end: '' },
     assignee: '',
     progress: [0, 100],
     sortBy: { field: 'due_date', order: 'asc' }
   });
   ```
3. **Trigger Button:** 
   - Modify the existing funnel icon button (or add a dedicated "Advanced Filters" button right next to the view toggles) to set `setIsFilterPanelOpen(true)`.
   - Ensure the new window slides in from the right side of the screen, overlaying the content near the "New Task" area.

## Phase 3: API Integration & Data Fetching
1. **Dropdown Data:** 
   - Fetch the list of available Projects and Assignees using existing API endpoints (`/projects/v1/projects-list/` and `/users/v1/users-list/` or equivalent) to populate the dropdowns in the filter panel.
2. **Query Builder Update:**
   - Update the `buildQuery` function in `TasksPage.tsx` to append the new advanced filter parameters to the backend API request.
   - Example query additions: `&priority=high,medium&status=in_progress&progress_min=20&progress_max=80&sort_by=due_date&sort_order=asc`.
3. **Backend Compatibility:** Ensure that the `/tasks/v1/tasks-list/` endpoint supports these advanced filter query parameters.

## Phase 4: UI Polish & Animation
1. Add a CSS keyframe animation (`slideInRight`) for the panel to ensure a smooth transition when opening and closing.
2. Add a semi-transparent backdrop overlay that closes the panel when clicked outside.
3. Ensure the active filter states are visually represented (e.g., showing a badge with the count of active filters on the funnel icon).

## Questions / Clarifications
- Should the `Apply Filters` button immediately close the panel, or keep it open while the background tasks update?
- For the backend API, do we already have support for all these query parameters (like `progress_min`, `progress_max`, `sort_by`), or will the backend need minor updates to support this specific filtration?
