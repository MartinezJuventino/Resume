/** Resolves a file from `public/` with a relative URL so GitHub Pages can host the game off the site root. */
export function publicAsset(path: string): string {
  const clean = path.replace(/^\/+/, '');
  return `./${clean}`;
}
