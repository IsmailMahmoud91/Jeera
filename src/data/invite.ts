/**
 * Accepts what people actually paste ("chat.whatsapp.com/CODE", with or without
 * https and tracking parameters) and returns the canonical link the database stores,
 * or null when it is not a WhatsApp group invite.
 */
export function parseInvite(link: string): string | null {
  const match = /^(?:https?:\/\/)?chat\.whatsapp\.com\/(?:invite\/)?([A-Za-z0-9]{10,})(?:[/?#].*)?$/.exec(link.trim());
  return match ? `https://chat.whatsapp.com/${match[1]}` : null;
}
