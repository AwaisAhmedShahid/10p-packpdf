export function checkoutHref(interval: "monthly" | "yearly"): string | null {
  const variant =
    interval === "yearly"
      ? import.meta.env.VITE_LEMONSQUEEZY_VARIANT_YEARLY
      : import.meta.env.VITE_LEMONSQUEEZY_VARIANT_MONTHLY;
  if (!variant) return null;
  return `https://store.lemonsqueezy.com/checkout/buy/${variant}`;
}
