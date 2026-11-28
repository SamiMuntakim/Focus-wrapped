# Focus Wrapped: design notes

Running log of design and implementation decisions, for the final report.

## Stack and deployment
- **Observable Framework 1.13** (static site, Plot/D3/Inputs built in). Course-sanctioned tool.
- **GitHub Pages via GitHub Actions** (`.github/workflows/deploy.yml`, from the Framework docs). Deploys on every push to `main`. Relative links mean no base-path config is needed for the `/Focus-wrapped/` subpath.
- Deployed a placeholder page first (Fri Nov 28) to remove deployment risk before building.
- Sidebar, pager, TOC and default footer turned off: the dashboard is one scrolling story, not a docs site.
