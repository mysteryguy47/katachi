/** Where a name's lamp lives on the site, and its picture for sharing. */
export const formPath = (name: string) => `/form/${encodeURIComponent(name)}`;
export const cardPath = (name: string) => `${formPath(name)}/card.jpg`;
export const CARD_SIZE = { width: 1200, height: 630 };
