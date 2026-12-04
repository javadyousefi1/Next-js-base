"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { FormEvent } from "react";
import { useForm } from "react-hook-form";

import { useRegisterMutation } from "../auth.api";
import { registerInputSchema, type RegisterInput } from "../schemas/auth.schema";
import { useAuthMessages } from "./use-auth-messages";
import { useSignInSuccess } from "./use-sign-in-success";

/** Registration: one step. The backend answers with tokens, so the new user is signed in. */
export function useRegisterForm() {
  // react-hook-form keeps mutable state in refs; opt this hook out of React Compiler memoization.
  "use no memo";

  const messages = useAuthMessages();
  const onSignedIn = useSignInSuccess();

  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerInputSchema),
    defaultValues: { firstName: "", lastName: "", phoneNumber: "", password: "" },
  });

  const mutation = useRegisterMutation();

  const submit = form.handleSubmit((values) => mutation.mutate(values, { onSuccess: onSignedIn }));

  const fieldError = (name: keyof RegisterInput) =>
    messages.fieldError(form.formState.errors[name]?.message);

  return {
    register: form.register,
    onSubmit: (event: FormEvent<HTMLFormElement>) => void submit(event),
    errors: {
      firstName: fieldError("firstName"),
      lastName: fieldError("lastName"),
      phoneNumber: fieldError("phoneNumber"),
      password: fieldError("password"),
    },
    formError: messages.formError(mutation.error),
    isSubmitting: mutation.isPending || mutation.isSuccess,
  };
}
