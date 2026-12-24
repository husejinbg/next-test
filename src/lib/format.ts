// Fixed locale and time zone so server and browser render the same text.
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const integer = new Intl.NumberFormat("en-US");
export const formatMoney = (value: number) => usd.format(value);
export const formatNumber = (value: number) => integer.format(value);
export const formatDate = (iso: string) => `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
