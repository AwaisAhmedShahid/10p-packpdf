const naturalName = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export function compareNaturalNames(a: string, b: string): number {
  return naturalName.compare(a, b);
}

export function sortByNaturalName<T extends { name: string }>(items: readonly T[]): T[] {
  return [...items].sort((left, right) => compareNaturalNames(left.name, right.name));
}
