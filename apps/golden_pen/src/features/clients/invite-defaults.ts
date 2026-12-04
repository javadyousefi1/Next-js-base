import { toLatinDigits } from "@/features/auth/schemas/auth.schema";

/**
 * The invite dialog's prefill for a client whose phone already has an account: an individual's
 * display name is split into first / last name (first word, rest); a legal entity's whole name
 * goes into the first name (the invite needs one when it names a phone).
 */
export function inviteDefaultsFor(client: {
  type: "1" | "2";
  displayName: string;
  phoneNumber: string;
}) {
  const name = client.displayName.trim();
  const [firstName = "", ...rest] = name.split(/\s+/);
  const isIndividual = client.type === "1";

  return {
    firstName: isIndividual ? firstName : name,
    lastName: isIndividual ? rest.join(" ") : "",
    phoneNumber: toLatinDigits(client.phoneNumber.trim()),
  };
}
