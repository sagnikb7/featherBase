function parseRange(input, start, end) {
  if (start >= end)
    throw new Error(`Invalid range "${input}": left must be less than right.`);
  if (start < 1 || !Number.isSafeInteger(end))
    throw new Error(`Invalid range "${input}": values must be positive safe integers.`);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function parseList(input) {
  let values;
  try {
    values = JSON.parse(input);
  } catch {
    throw new Error(`Invalid array format: "${input}". Example: "[23,56,67]"`);
  }

  if (values.length === 0) throw new Error('Array must have at least one element.');
  const invalidIndex = values.findIndex((value) => !Number.isSafeInteger(value) || value < 1);
  if (invalidIndex !== -1)
    throw new Error(`Invalid number "${values[invalidIndex]}": must be a positive safe integer.`);
  return [...new Set(values)].sort((a, b) => a - b);
}

export function parseCatalogNumbers(raw, { allowSingle = false } = {}) {
  const input = raw?.trim() ?? '';
  const range = /^(\d+)-(\d+)$/.exec(input);
  if (range) return parseRange(input, Number(range[1]), Number(range[2]));
  if (input.startsWith('[')) return parseList(input);

  if (allowSingle && /^\d+$/.test(input)) {
    const value = Number(input);
    if (!Number.isSafeInteger(value) || value < 1)
      throw new Error(`Invalid file number "${input}": must be a positive safe integer.`);
    return [value];
  }

  const formats = allowSingle ? 'a number ("48"), a range' : 'a range';
  throw new Error(`Unrecognised input: "${input}". Use ${formats} ("34-67") or array ("[23,56,67]").`);
}
