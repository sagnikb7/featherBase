// Empty by default: Express, the Netlify function, and Vite's dev proxy all share the page's origin.
// Set VITE_API_BASE_URL at build time to call an API hosted on another origin.
export const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
