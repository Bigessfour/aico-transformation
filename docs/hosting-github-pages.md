# Hosting on GitHub Pages

The staff portal (`apps/portal`) deploys automatically when changes merge to **`main`**, via [.github/workflows/deploy-pages.yml](../.github/workflows/deploy-pages.yml).

**Live URL (after setup):** [https://bigessfour.github.io/aico-transformation/](https://bigessfour.github.io/aico-transformation/)

## One-time owner setup

1. **Enable Pages from Actions**  
   Repository **Settings → Pages → Build and deployment → Source:** choose **GitHub Actions**.

2. **Syncfusion license (optional but recommended)**  
   **Settings → Secrets and variables → Actions → New repository secret**  
   - Name: `SYNCFUSION_LICENSE_KEY`  
   - Value: your Syncfusion license key (never commit this)

   The deploy workflow maps it to `VITE_SYNCFUSION_LICENSE_KEY` at build time. If the secret is missing, the build still succeeds; Syncfusion shows its trial banner.

3. **Merge to `main`**  
   The **Deploy portal to GitHub Pages** workflow runs on push to `main`. First successful run publishes the site.

## How the build works

- Vite `base` is `/aico-transformation/` on Pages builds (`VITE_BASE_PATH`).
- Local `npm run dev:portal` uses `/` unless you set `VITE_BASE_PATH` in `apps/portal/.env`.
- Artifacts come from `apps/portal/dist` using the official `configure-pages`, `upload-pages-artifact`, and `deploy-pages` actions with the `github-pages` environment.

## Repository visibility

The repository is public; the portal serves **example ticket data only** and does not implement GitHub auth in the browser.