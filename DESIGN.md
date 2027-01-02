# Design: the Admin Panel

The storefront is separate: its Themes are in `src/app/(store)`, and the Merchant picks one.

## Overview

A working tool, in Hebrew and right to left. It should be quick to scan and look the same on every screen. Color marks an action, the current place or a state, and never decorates. Everything is in `src/app/admin/admin.module.css`.

## Colors

Use the variables at the top of `.admin`, not literal values.

- `--ink` for text, `--muted` for hints and table headings.
- `--surface` for the page, `--subtle` for the menu and a hovered row, `--line` for dividers, `--control` for the borders of fields.
- `--accent` for links, the primary button and focus. `--danger` for deleting and for errors.
- Each state has a `-fill` with an `-ink` (badges), or a `-tint` with a border (messages).

## Typography

Assistant everywhere, with digits of equal width. h1 is 1.75rem, h2 is 1.25rem, and the title of a panel is 1.125rem. Hints and table headings are 0.875rem.

## Layout

- From 64rem the menu is a column at the side that stays in place. Below that it wraps under the logo. Its groups are daily work, catalog, setup, and the way to the storefront.
- A page is up to 60rem wide and a form up to 36rem. A form of several subjects is a `.longForm`: each subject is a `FormSection` with a title, 6rem apart with a line between them, and the `SaveBar` stays at the bottom of the screen.
- On a phone a table shows what the Merchant needs in order to recognize the row. `.wideOnly` hides a column there, and `.phoneOnly` shows its detail under another one. Wrap each table in `.scroll`.

## Components

- Buttons: `.primary` for the main action of the screen, `.secondary`, and `.danger`. A link that deletes, inside a table, is `.dangerLink`.
- Saving: every form that saves uses `useSave` and `SaveButton` (save-button.tsx). The button is disabled until something changes, and leaving with unsaved changes asks first. Pass what the form keeps outside its fields as `extra`, and put `data-helper` on a field that isn't saved.
- Messages: `.notice`, `.warning` and `.error`, with a full border and a tint.
- States of Orders, Coupons and stock: `.status`.
- Fields: the `Field` component, which ties the label, hint and error to the control.

## Do's and Don'ts

- Do use logical properties, and check every screen at 1280px and 390px.
- Do keep the focus outline that `.admin :focus-visible` sets.
- Don't put a thick bar at one side of a box, or a card inside a card.
