/** Saves text as a CSV file on the person's own computer. */
export function saveCsv(name: string, text: string): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const linksFile = (payout: number) => `totient-payout-${payout}-links.csv`;
