# Zelda Traveler stylesheets

The stylesheets are grouped by responsibility. Their load order in the root `index.html` is intentional and must be preserved:

1. `core/style.css` — primary application layout and visual system.
2. `account/account-ui.css` — account and registration UI.
3. `components/sidequest-reminders.css` — side-quest reminder components.
4. `theme/design-styles.css` — shared design treatments, including Style 01.
5. `previews/style-preview.css` — preview-specific styling.

Keep the stylesheet order unchanged unless the cascade is deliberately reviewed and browser-tested. All paths are relative to the repository root.
