import { writeFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDirectory = path.dirname(fileURLToPath(import.meta.url));
const officialSiteUrl = 'https://vunnam-hospital-piduguralla.vercel.app';

function normalizeSiteUrl(value) {
  if (!value) return '';
  const url = new URL(value.includes('://') ? value : `https://${value}`);
  if (url.protocol !== 'https:') throw new Error('VITE_SITE_URL must use HTTPS.');
  return url.origin;
}

function resolveSiteUrl(value) {
  const configuredSiteUrl = normalizeSiteUrl(value);
  if (configuredSiteUrl && configuredSiteUrl !== officialSiteUrl) {
    console.warn(`Ignoring configured site URL ${configuredSiteUrl}; using the official URL ${officialSiteUrl}.`);
  }
  return officialSiteUrl;
}

function seoFilesPlugin(siteUrl, hospitalData) {
  return {
    name: 'vunnam-hospital-seo-files',
    apply: 'build',
    transformIndexHtml(html) {
      const structuredData = {
        '@context': 'https://schema.org',
        '@type': 'Hospital',
        name: 'VUNNAM HOSPITAL – PIDUGURALLA',
        description: 'Vunnam Hospital in Piduguralla, Andhra Pradesh.',
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Piduguralla',
          addressRegion: 'Andhra Pradesh',
          addressCountry: 'IN',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 16.479248,
          longitude: 79.8929393,
        },
        ...(siteUrl ? {
          logo: `${siteUrl}/vunnam-hospitals-logo.svg`,
          image: `${siteUrl}/hospital-building.jpg`,
        } : {}),
        ...(hospitalData.phone ? { telephone: hospitalData.phone } : {}),
        ...(hospitalData.email ? { email: hospitalData.email } : {}),
        ...(siteUrl ? { url: `${siteUrl}/` } : {}),
      };
      const tags = [
        `<script type="application/ld+json">${JSON.stringify(structuredData).replace(/</g, '\\u003c')}</script>`,
      ];
      return html.replace('</head>', `    ${tags.join('\n    ')}\n  </head>`);
    },
    closeBundle() {
      const sitemap = siteUrl
        ? `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${siteUrl}/</loc></url>\n</urlset>\n`
        : '';
      const sitemapLine = siteUrl ? `Sitemap: ${siteUrl}/sitemap.xml\n` : '';
      const outputDirectory = path.join(frontendDirectory, 'dist');
      writeFileSync(path.join(outputDirectory, 'robots.txt'), `User-agent: *\nAllow: /\n${sitemapLine}`, 'utf8');
      if (sitemap) {
        writeFileSync(path.join(outputDirectory, 'sitemap.xml'), sitemap, 'utf8');
      } else {
        console.warn('VITE_SITE_URL is unset; robots.txt will allow crawling, but sitemap.xml will be generated after the production URL is configured.');
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, frontendDirectory, 'VITE_');
  const siteUrl = resolveSiteUrl(env.VITE_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || '');
  const hospitalData = {
    phone: env.VITE_HOSPITAL_PHONE || '',
    email: env.VITE_HOSPITAL_EMAIL || '',
  };
  return {
    root: frontendDirectory,
    envDir: frontendDirectory,
    define: { __SITE_URL__: JSON.stringify(siteUrl) },
    plugins: [react(), seoFilesPlugin(siteUrl, hospitalData)],
  };
});