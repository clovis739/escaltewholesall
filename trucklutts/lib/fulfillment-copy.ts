/** Keep saved CMS text and links consistent after retiring the warehouse booking feature. */
const retiredPath = /^(?:https?:\/\/[^/]+)?(?:\/es)?\/(?:appointments|checkout\/visit)(?:[/?#]|$)/i;

/** Old saved wording must not advertise a calendar or deposit workflow that no longer exists. */
export function fulfillmentText(text: string): string {
  if (retiredPath.test(text)) return "/contact";
  if (
    !/appointment|book.{0,35}visit|warehouse visit|visit booking|(?:30|35)%[^.!?\n]{0,60}(?:deposit|payment)/i.test(
      text,
    )
  )
    return text;
  return text
    .replace(
      /[^.!?\n]*(?:appointment|book.{0,35}visit|warehouse visit|visit booking|(?:30|35)%[^.!?\n]{0,60}(?:deposit|payment))[^.!?\n]*[.!?]?/gi,
      " Contact our team for delivery and collection information.",
    )
    .replace(/ {2,}/g, " ")
    .replace(
      /(?:Contact our team for delivery and collection information\.\s*){2,}/g,
      "Contact our team for delivery and collection information.",
    )
    .trim();
}

/** Arrays drop retired navigation links; ordinary content is copied without touching Dates. */
export function currentFulfillmentCopy<T>(value: T): T {
  if (typeof value === "string") return fulfillmentText(value) as T;
  if (Array.isArray(value))
    return value
      .filter(
        (entry) =>
          !(
            entry &&
            typeof entry === "object" &&
            typeof entry.href === "string" &&
            retiredPath.test(entry.href)
          ),
      )
      .map(currentFulfillmentCopy) as T;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype)
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, currentFulfillmentCopy(item)]),
    ) as T;
  return value;
}
