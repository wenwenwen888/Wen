import { useEffect } from 'react';

const SITE_ORIGIN = 'https://www.wenxing.wiki';
const DEFAULT_TITLE = '中华温氏村落志 · 温姓源流与村落数字文化展厅';
const DEFAULT_DESC =
  '搜集并整理全国（含港澳台）34 省 2,664 座温姓聚居村落、宗祠堂号、迁徙脉络、交互式族谱树与字辈反查的数字文化展厅。';

interface DocumentMetaOptions {
  title?: string;
  description?: string;
  canonicalPath?: string;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let el = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function useDocumentMeta({ title, description, canonicalPath }: DocumentMetaOptions) {
  useEffect(() => {
    const finalTitle = title ? `${title} · 中华温氏村落志` : DEFAULT_TITLE;
    const finalDesc = (description || DEFAULT_DESC).replace(/\s+/g, ' ').trim().slice(0, 180);
    const cleanPath = canonicalPath
      ? canonicalPath.startsWith('/')
        ? canonicalPath
        : `/${canonicalPath}`
      : window.location.pathname || '/';
    const canonicalUrl = `${SITE_ORIGIN}${cleanPath}`;

    document.title = finalTitle;
    upsertMeta('name', 'description', finalDesc);
    upsertMeta('property', 'og:title', finalTitle);
    upsertMeta('property', 'og:description', finalDesc);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertCanonical(canonicalUrl);
  }, [title, description, canonicalPath]);
}
