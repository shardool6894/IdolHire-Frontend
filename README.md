# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Deploying to Cloudflare Pages
- Build command `npm run build`, output directory `dist`, Node 22.
- Set `VITE_API_URL` (for example `https://api.yourdomain.com/api`) and `VITE_GOOGLE_CLIENT_ID` as build variables. The build writes `dist/_headers`, and its content-security-policy allows API calls only to the origin in `VITE_API_URL`, so rebuild after changing it.
- `public/_redirects` sends every path to `index.html` so page refreshes work with the React router.
- On the API, set `CLIENT_ORIGIN` to the Pages address (and `COOKIE_DOMAIN` if the site and API share a parent domain).
