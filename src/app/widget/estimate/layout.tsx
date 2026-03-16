import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reimbursement Estimate",
  robots: "noindex, nofollow",
};

export default function WidgetEstimateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-white p-4">
      <div className="mx-auto max-w-md">{children}</div>
    </div>
  );
}
