# Accessibility Statement — Setu Swarm (WCAG 2.2 AA)

Setu Swarm is designed and tested to conform to **WCAG 2.2 Level AA**:

- **Semantic Landmarks & Headings**: Every page uses `<header>`, `<nav>`, `<main id="main-content">`, and `<footer>`, a single `<h1>`, and logical `<h2>`/`<h3>` hierarchy.
- **Keyboard Navigation**: Skip-to-content link (`.skip-link`), full keyboard operability, and high-visibility `:focus-visible` outlines (`3px solid`).
- **Map Alternatives**: Every Leaflet map (`SwarmMap.tsx`) is paired with an `AccessibleLocationTable` (`<table>` with `<th scope="col">` and `<caption>`) so screen-reader and keyboard users have full spatial parity.
- **Colour, Contrast & Motion**:
  - "Monsoon Signal" dark theme (`#0B1026` / `#F1F5F9`), matching light theme, and high-contrast mode (`[data-contrast="high"]`).
  - Risk levels are always communicated via colour + icon + explicit text (`RiskBadge.tsx`), never colour alone.
  - Respects `prefers-reduced-motion` and `prefers-color-scheme`.
  - All interactive controls meet `>= 44px` minimum target height.
- **Live Regions & Form Errors**: Agent feeds and status banners use `aria-live="polite"`; critical alerts use `role="alert"`; form errors link to inputs via `aria-describedby`.
- **Automated Verification**: `npm run test:a11y` runs `@axe-core/playwright` (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) across all 11 routes.
