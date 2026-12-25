const isValidNonNegativePrice = (value) => {
  if (
    value === null ||
    value === undefined ||
    (typeof value === 'string' && value.trim() === '')
  ) {
    return false;
  }
  const price = Number(value);
  return Number.isFinite(price) && price >= 0;
};

const isValidCalendarDate = (dateStr) => {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
};

const hasDuplicateProductIds = (items) => {
  const ids = items.map((i) => String(Number(i.Product_ID)));
  return new Set(ids).size !== ids.length;
};

module.exports = {
  isValidNonNegativePrice,
  isValidCalendarDate,
  hasDuplicateProductIds,
};
