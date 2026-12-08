export function formatPaise(amountPaise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(amountPaise / 100);
}

export function formatRupeeInput(amountPaise: number): string {
  return String(amountPaise / 100);
}
