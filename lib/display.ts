export function displayName(value: string | null | undefined): string {
  return (value || "Traveller")
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}
