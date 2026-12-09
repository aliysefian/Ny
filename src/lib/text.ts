/** Strips Markdown syntax for previews and the search index. */
export const plainText = (md: string) =>
  md
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[`*_>#|]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
