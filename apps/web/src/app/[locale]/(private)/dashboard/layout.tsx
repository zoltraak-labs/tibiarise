import { AccountNav } from "@/components/dashboard/account-nav";
import { isRiselingsEnabled } from "@/domains/pet/flag";

export default function AccountLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="w-full pt-6">
      <AccountNav showPet={isRiselingsEnabled()} />
      {children}
    </div>
  );
}
