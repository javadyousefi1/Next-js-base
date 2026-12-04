/** The letter of the avatar: the first letter of the name, without the «شرکت» prefix of a company. */
export function clientInitial(name: string) {
  return name
    .replace(/^شرکت\s+/, "")
    .trim()
    .charAt(0);
}
