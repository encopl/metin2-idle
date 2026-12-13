# Deployment

## Automatic GitHub Pages publishing

The repository workflow builds and tests the PWA on every push to `main`.

For the first public deployment, enable Pages once in the repository:

1. Open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Return to **Actions → Deploy playable PWA to GitHub Pages** and rerun the latest workflow.

The workflow token can publish to an already enabled Pages site, but this repository's current GitHub Actions integration cannot create the Pages site through the API. The workflow therefore does not fail or discard the build when Pages is unavailable.

## Downloadable build fallback

When Pages is not enabled, the workflow uploads the production `dist/` directory as an Actions artifact named **metin2-idle-pwa-build**. Download and extract that artifact from the successful workflow run to test the built PWA locally. It is a build artifact, not a public hosting URL.

## Release checks

A publishable build must pass:

- Source-data validation scripts.
- TypeScript project checks.
- Vitest suite.
- Vite production build.
- `npm audit --omit=dev` for production dependencies.
