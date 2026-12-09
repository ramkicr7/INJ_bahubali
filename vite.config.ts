import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

function storefrontMetadata(siteUrl: string, verification: string): Plugin {
  let origin = '';
  try {
    const url = new URL(siteUrl);
    if (url.protocol === 'https:' && !url.username && !url.password) origin = url.origin;
  } catch { /* Local builds can omit the public deployment URL. */ }
  const robots = origin ? 'User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ' + origin + '/sitemap.xml\n' : 'User-agent: *\nDisallow: /\n';
  return {
    name: 'storefront-metadata',
    transformIndexHtml(html) {
      const tags = [];
      if (origin) {
        tags.push({ tag: 'link', attrs: { rel: 'canonical', href: origin + '/' } });
        tags.push({ tag: 'meta', attrs: { property: 'og:url', content: origin + '/' } });
        tags.push({ tag: 'meta', attrs: { property: 'og:image', content: origin + '/inj-logo.webp' } });
      }
      if (/^[\w-]+$/.test(verification)) tags.push({ tag: 'meta', attrs: { name: 'google-site-verification', content: verification } });
      if (!origin) tags.push({ tag: 'meta', attrs: { name: 'robots', content: 'noindex' } });
      tags.push({ tag: 'script', attrs: { type: 'application/ld+json' }, children: JSON.stringify({
        '@context': 'https://schema.org', '@type': 'Organization', name: 'INJ EXPORTS', ...(origin ? { url: origin, logo: origin + '/inj-logo.webp' } : {}),
      }) });
      return { html, tags };
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots });
      if (origin) this.emitFile({ type: 'asset', fileName: 'sitemap.xml',
        source: '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' + origin + '/</loc></url></urlset>' });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react(), storefrontMetadata(env.VITE_SITE_URL, env.VITE_GOOGLE_SITE_VERIFICATION)],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    optimizeDeps: { exclude: ['lucide-react'] },
  };
});

