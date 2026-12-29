export const GUEST_ROLE = "GUEST";

// Order.userId is required. A reserved, non-login identifier keeps guest
// contacts separate from registered accounts even when the addresses match.
export function guestContactId(email: string) {
  return "guest:" + email;
}
export function receiptAddress(value: string) {
  return value.replace(/^guest:/, "");
}
