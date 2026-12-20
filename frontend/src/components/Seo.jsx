import { useEffect } from 'react';

function setMeta(selector, attribute, key, content) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.append(element);
  }
  element.content = content;
}

export default function Seo({ title, description, noIndex = false }) {
  useEffect(() => {
    const siteUrl = __SITE_URL__ || window.location.origin;
    document.title = title;
    setMeta('meta[name="description"]', 'name', 'description', description);
    setMeta('meta[name="robots"]', 'name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');
    setMeta('meta[property="og:title"]', 'property', 'og:title', title);
    setMeta('meta[property="og:description"]', 'property', 'og:description', description);
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    if (noIndex) {
      document.head.querySelector('link[rel="canonical"]')?.remove();
      return;
    }

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.append(canonical);
    }
    canonical.href = `${siteUrl}/`;
    setMeta('meta[property="og:url"]', 'property', 'og:url', canonical.href);
    setMeta('meta[property="og:image"]', 'property', 'og:image', `${siteUrl}/hospital-building.jpg`);
    setMeta('meta[name="twitter:url"]', 'name', 'twitter:url', canonical.href);
    setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', `${siteUrl}/hospital-building.jpg`);
  }, [title, description, noIndex]);

  return null;
}
