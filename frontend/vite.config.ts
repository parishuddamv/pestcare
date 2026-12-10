import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Build modes:
 *   npm run build        -> dist/       website + app together (one domain)
 *   npm run build:site   -> dist-site/  public website only   (www.yourdomain.com)
 *   npm run build:app    -> dist-app/   login portal + app    (app.yourdomain.com)
 */

// Public pages for the sitemap. Service and article URLs match the seeded content; add new ones here.
const SITE_PAGES = ['/', '/commercial-pest-control', '/residential-pest-control', '/services', '/about', '/contact', '/amc-plans', '/tips', '/book-now', '/privacy', '/terms']
const SERVICE_SLUGS = ['cockroach-control', 'termite-treatment', 'bed-bug-treatment', 'mosquito-control', 'rodent-control',
  'general-pest-control', 'apartment-society-pest-control', 'commercial-pest-management', 'restaurant-pest-management',
  'commercial-termite-treatment', 'disinfection-sanitisation', 'vehicle-pest-control']
const TIP_SLUGS = ['prevent-cockroaches-in-kitchen', 'monsoon-mosquito-control', 'signs-of-termites', 'rodent-proofing-tips']

function seo(appMode: string, siteUrl: string): Plugin {
  const isApp = appMode === 'app'
  return {
    name: 'pestcare-seo',
    transformIndexHtml(html) {
      if (isApp) {
        return html
          .replace(/<meta name="description"[^>]*>/, '<meta name="robots" content="noindex, nofollow" />')
          .replace(/<title>.*<\/title>/, '<title>PestCare | Customer &amp; Staff Login</title>')
          .replace(/<!-- og:start -->[\s\S]*<!-- og:end -->/, '')
          .replace(/<!-- hero-preload:start -->[\s\S]*?<!-- hero-preload:end -->/, '')
      }
      const abs = (p: string) => (siteUrl ? siteUrl + p : p)
      return html
        .replace('%OG_IMAGE%', abs('/images/og-image.jpg'))
        .replace('%OG_URL%', abs('/'))
        .replace('<!-- canonical -->', siteUrl ? `<link rel="canonical" href="${siteUrl}/" />` : '')
    },
    generateBundle() {
      const robots = isApp
        ? 'User-agent: *\nDisallow: /\n'
        : `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /tech\n${siteUrl ? `Sitemap: ${siteUrl}/sitemap.xml\n` : ''}`
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots })
      if (!isApp && siteUrl) {
        const urls = [...SITE_PAGES, ...SERVICE_SLUGS.map((s) => `/services/${s}`), ...TIP_SLUGS.map((s) => `/tips/${s}`)]
        const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
          + urls.map((u) => `  <url><loc>${siteUrl}${u}</loc></url>`).join('\n') + '\n</urlset>\n'
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: xml })
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const appMode = env.VITE_APP_MODE || (mode === 'site' || mode === 'app' ? mode : 'all')
  const siteUrl = (env.VITE_SITE_URL || '').replace(/\/+$/, '')
  return {
    plugins: [react(), seo(appMode, siteUrl)],
    define: { 'import.meta.env.VITE_APP_MODE': JSON.stringify(appMode) },
    build: { outDir: appMode === 'all' ? 'dist' : `dist-${appMode}` },
    server: {
      port: appMode === 'app' ? 5174 : 5173,
      proxy: { '/api': 'http://localhost:8080' },
    },
  }
})
