/** What a date and time field shows for this moment in Dhaka, wherever the seller is. */
export const dhaka = (ms: number) => new Date(ms + 6 * 60 * 60_000).toISOString().slice(0, 16);
/** The next time it is this hour in Dhaka. */
export const next = (hour: string) => {
  const today = `${dhaka(Date.now()).slice(0, 10)}T${hour}`;
  return today > dhaka(Date.now() + 5 * 60_000) ? today : `${dhaka(Date.now() + 24 * 60 * 60_000).slice(0, 10)}T${hour}`;
};
