export type AuthInputError = { field: "email" | "password" | "displayName"; message: string };

export function validateEmail(value: string): AuthInputError | null {
  const email = value.trim();
  if (!email) return { field: "email", message: "Enter your email address." };
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { field: "email", message: "Enter a valid email address." };
  }
  return null;
}

export function validatePassword(value: string): AuthInputError | null {
  if (value.length < 10) return { field: "password", message: "Use at least 10 characters." };
  if (value.length > 72) return { field: "password", message: "Use 72 characters or fewer." };
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/\d/.test(value)) {
    return { field: "password", message: "Include a lowercase letter, uppercase letter and number." };
  }
  return null;
}

export function validateDisplayName(value: string): AuthInputError | null {
  const name = value.trim();
  if (!name) return { field: "displayName", message: "Enter your name." };
  if (name.length > 80) return { field: "displayName", message: "Use 80 characters or fewer." };
  return null;
}
