import { clsx } from "clsx";
import { twMerge } from "tailwind-merge"
import { formatUnits } from "viem"
import Decimal from 'decimal.js';

const MAX_UINT256 = 2n ** 256n - 1n;

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function truncateEther(weiValue, decimals = 2) {
    const divisor = 10n ** 18n;
    const integerPart = weiValue / divisor;
    const fractionalPart = weiValue % divisor;

    if (decimals === 0) return integerPart.toString();
    let fractionStr = fractionalPart.toString().padStart(18, '0');
    fractionStr = fractionStr.substring(0, decimals);
    return `${integerPart}.${fractionStr}`;
}

export function parseEtherToWei(etherString) {
    let [integer, fraction = ""] = etherString.split(".");
    fraction = fraction.padEnd(18, "0").slice(0, 18);
    return BigInt(integer + fraction);
}

export const formatTokenBalance = (value, decimals = 18) => {
  if (!value) return '0';
  
  const formatted = formatUnits(value, decimals);
  
  return parseFloat(formatted).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  });
};

// Formats a BigInt into a truncated, readable UI string. Automatically handles small (thousands) and large (millions+) values.
export function formatSmartMoney(value, decimals = 18, displayDecimals = 2) {
  if (!value) return "0";

  // 1. Shift decimal point using BigInt math to avoid precision loss early
  const divisor = 10n ** BigInt(decimals);
  const integerPart = value / divisor;
  const fractionalPart = value % divisor;

  const floatValue = Number(integerPart) + Number(fractionalPart) / Number(divisor);

  const isLarge = Math.abs(floatValue) >= 1000000;

  return new Intl.NumberFormat('en-US', {
    notation: isLarge ? "compact" : "standard",
    compactDisplay: "short",
    minimumFractionDigits: 0,
    maximumFractionDigits: displayDecimals,
    useGrouping: true,
  }).format(floatValue);
}

export function formatSmartNotation(value, threshold = 1000000) {
  const num = typeof value === 'string' && value.length > 15 ? BigInt(value) : Number(value);

  if (typeof num === 'number' && Math.abs(num) < threshold) {
    return num.toString();
  }
  return Number(num).toExponential(2); 
}

export function formatToCurrency(value, currencyCode = 'USD', locale = 'en-US') {
  const numericValue = Number(value);

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currencyCode,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(numericValue);
}

export function normalizeDate(isoString) {
  // Parse the ISO string
  const date = new Date(isoString);

  // Return a readable local format (Adjust locales/options as needed)
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}


export function formatQuantity(qty) {
  const num = parseFloat(qty);
  if (isNaN(num)) return '0';
  return num.toFixed(2);
}

export const formatPrice = (price) => {
  const num = parseFloat(price);
  if (isNaN(num)) return price;

  // Clamp: treat < 0.5% as 1¢, > 99.5% as 99¢
  if (num < 0.005) return 1;
  if (num > 0.995) return 99;

  // Round to nearest cent
  return Math.round(num * 100);
};

export function formatPercentage(str) {
  // Parse the string into a floating-point number
  const num = parseFloat(str);

  // Use toLocaleString for easy percentage formatting
  return num.toLocaleString(undefined, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });
}

export function formatBalance(weiAmount, currencyCode = 'USD', locale = 'en-US') {
  try {
    const wei = new Decimal(weiAmount);
    const xusd = wei.dividedBy(new Decimal(10).pow(18));
    const rounded = xusd.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const number = rounded.toNumber();
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currencyCode,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(number);
  } catch (e) {
    return '0.00';
  }
}

export function formatTransactionAmount(amount, currencyCode = 'USD', locale = 'en-US') {
  try {
    const value = new Decimal(amount);
    const rounded = value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const number = rounded.toNumber();
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currencyCode,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(number);
  } catch (e) {
    return '0.00';
  }
}

export function formatHealthFactor(healthFactor) {
  if (!healthFactor || healthFactor === 0n) return '∞';
  if (healthFactor === MAX_UINT256) return '∞';
  
  const divisor = 10n ** 18n;
  const integerPart = healthFactor / divisor;
  const fractionalPart = healthFactor % divisor;
  const fractionalValue = Number(fractionalPart) / Number(divisor);
  const value = Number(integerPart) + fractionalValue;
  
  // Show up to 2 decimal places
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}