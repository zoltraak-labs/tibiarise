import { AccountNav } from "@/components/dashboard/account-nav";

export default function AccountLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="w-full pt-6">
      <AccountNav />
      {children}
    </div>
  );
}
