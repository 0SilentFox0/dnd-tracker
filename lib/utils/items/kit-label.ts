/** "srd-2024_chain-mail" -> "chain-mail" */
export const slugTail = (slug: string) =>
    slug.slice(slug.lastIndexOf('_') + 1);

/** Item name for a slug the campaign has no artifact for: "srd-2024_chain-mail" -> "chain mail" */
export const kitItemLabel = (slug: string) =>
    slugTail(slug).replace(/-/g, ' ');
