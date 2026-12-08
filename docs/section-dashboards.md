# Section dashboards

Section headings in the staff sidebar now open an overview while toggling their existing navigation. The nested **Section dashboard** link returns to the overview. Existing list, editing and transaction URLs remain intact. Finance opens the existing Fee Insights dashboard when the user has access; Store retains its existing landing page.

The main school-head dashboard adds six months of fee collections, a fee percentage comparison and an attendance donut before the existing attention and quick-link panels. The fee comparison is explicitly month-to-date versus the previous full month. No comparison appears when the previous amount is zero. Increases are green, decreases red and unchanged values neutral. Attendance represents recorded marks, not unique students, because the source aggregates multiple sessions.

`/insights/[module]` provides library, examinations, timetable, transport, academic setup, student management, staff, hostel, campus, communication and access overviews. System has a workspace launcher. Each data request and quick link is filtered through existing permissions and module entitlements. Failed sources are shown as unavailable rather than zero. Communication pagination is exhausted before presenting totals.

Library starts with live data. **Preview sample data** switches to an explicitly labeled, in-memory collection; it never writes records. The category filter applies to stock, titles and overdue loans. Overdue loans come from the complete inventory's open issues, avoiding the 200-record limit on issue history. Due dates follow the existing Asia/Kolkata calendar, and items due today are not overdue.

Examination filters select a class, section and assessment. Performance is for the selected assessment, and pass percentages include only students with complete marks. Absent papers count as zero in subject averages. Results still require `results:read`. Timetable supports year and section filters, weekly load, assignment coverage and progress bars. Transport shows recorded seats, vehicle status and driver assignment records; it does not infer live trip status or occupancy.

No schema migrations or sample database writes are required. Two existing read responses gain optional information: principal fee history and timetable section grade names.

## Verification

- `node --test scripts/tests/dashboard-insights.test.mjs`: covers date boundaries, incomplete assessments and signed percentage comparisons.
- `NODE_OPTIONS=--max-old-space-size=8192 ./node_modules/.bin/tsc --noEmit --pretty false`: full repository checking currently reports errors in existing files; the dashboard change files have no reported diagnostics.
- Local HTTP checks returned 200 for the library and examination overview routes. These checks confirm compilation, not authenticated interaction or visual appearance.

For visual acceptance, sign in with a school account and check each module in light and dark themes at desktop and mobile widths. Confirm preview/live switching, empty records, failed requests, class/section selections and a restricted staff role. Existing create/edit actions remain in the linked management pages.
