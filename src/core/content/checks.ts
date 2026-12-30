/** Small checks of values from a content file. Each one reports, and never throws. */
export type Report = (field: string, message: string) => void;
export type Fields = Record<string, unknown>;

export function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The object, when it is one, after a report of its missing and unknown fields. */
export function checkFields(value: unknown, path: string, names: readonly string[], report: Report, optional: readonly string[] = []): Fields | null {
  if (!isObject(value)) {
    report(path, 'must be an object');
    return null;
  }
  for (const name of names) if (value[name] === undefined) report(join(path, name), 'is missing');
  for (const name of Object.keys(value)) if (!names.includes(name) && !optional.includes(name)) report(join(path, name), 'is unknown');
  return value;
}

export function join(path: string, name: string): string {
  return path === '' ? name : `${path}.${name}`;
}

// From here on, `undefined` is a missing field: checkFields has already reported it.

export function checkText(value: unknown, field: string, report: Report): void {
  if (value === undefined) return;
  if (typeof value !== 'string') report(field, 'must be a text');
  else if (value.trim() === '') report(field, 'is empty');
  else if (value !== value.trim()) report(field, 'has a space at the start or end');
}

export function checkList(value: unknown, field: string, report: Report, checkItem: (item: unknown, field: string) => void): void {
  if (value === undefined) return;
  if (!Array.isArray(value)) report(field, 'must be a list');
  else value.forEach((item: unknown, n) => checkItem(item, `${field}[${n}]`));
}

export function checkOneOf(value: unknown, options: readonly string[], field: string, report: Report): void {
  if (value !== undefined && !(options as readonly unknown[]).includes(value)) report(field, `must be one of ${options.join(', ')}`);
}

export function checkBoolean(value: unknown, field: string, report: Report): void {
  if (value !== undefined && typeof value !== 'boolean') report(field, 'must be true or false');
}

export function checkCount(value: unknown, field: string, report: Report): void {
  if (value !== undefined && !isCount(value)) report(field, 'must be a whole number, 1 or more');
}

export function checkRange(value: unknown, field: string, report: Report): void {
  if (value === undefined) return;
  if (!Array.isArray(value) || value.length !== 2) report(field, 'must be a range [from, to]');
  else if (!value.every(isCount)) report(field, 'must have whole numbers, 1 or more');
  else if ((value[0] as number) > (value[1] as number)) report(field, 'goes down');
}

function isCount(value: unknown): boolean {
  return Number.isSafeInteger(value) && (value as number) >= 1;
}

/** Lower case with hyphens, and not used before. */
export function checkNewId(value: unknown, field: string, seen: Set<string>, report: Report): void {
  if (value === undefined) return;
  if (typeof value !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(value)) report(field, 'must be lower case with hyphens');
  else if (seen.has(value)) report(field, 'is used twice');
  else seen.add(value);
}
