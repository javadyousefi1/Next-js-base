/** The short form of an invite link shown in the table: `https://host/join/k7m2p9qa` → `…/join/k7m2p9qa`. */
export function shortInviteLink(url: string): string {
  const token = url.split("/").findLast((part) => part !== "") ?? url;
  return `…/join/${token}`;
}
