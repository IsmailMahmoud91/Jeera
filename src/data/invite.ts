/**
 * Accepts what people actually paste ("chat.whatsapp.com/CODE", with or without
 * https and tracking parameters) and returns the canonical link the database stores,
 * or null when it is not a WhatsApp group invite.
 */
export function parseInvite(link: string): string | null {
  const match = /^(?:https?:\/\/)?chat\.whatsapp\.com\/(?:invite\/)?([A-Za-z0-9]{10,})(?:[/?#].*)?$/.exec(link.trim());
  return match ? `https://chat.whatsapp.com/${match[1]}` : null;
}

/**
 * Finds a WhatsApp group invite anywhere inside a longer text, such as the message
 * WhatsApp writes when someone shares a group link, and returns the canonical link.
 */
export function findInvite(text: string): string | null {
  const match = /chat\.whatsapp\.com\/(?:invite\/)?([A-Za-z0-9]{10,})/.exec(text);
  return match ? `https://chat.whatsapp.com/${match[1]}` : null;
}
