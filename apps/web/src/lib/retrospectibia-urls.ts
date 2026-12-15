/** Site-relative links of one character's story: the page and its images. */
export function retrospectibiaUrls(name: string, locale: string) {
  const slug = encodeURIComponent(name.trim());
  const image = `/api/og/retrospectibia/${slug}.png?locale=${locale}`;
  return {
    page: `/${locale}/retrospectibia?name=${slug}`,
    /** 1200×630, for link previews. */
    wide: image,
    /** 1080×1920, for Instagram and WhatsApp stories. */
    story: `${image}&format=story`,
  };
}
