import { AuthShell } from "@/components/auth-shell";

export default function SignupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AuthShell>{children}</AuthShell>;
}
