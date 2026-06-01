import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4 gap-6">
      <Image
        src="/assets/Gold_Coin.gif"
        width={64}
        height={64}
        alt="Lost gold coin"
      />
      <h1 className="text-4xl font-bold">404 — Page Not Found</h1>
      <p className="text-muted-foreground max-w-md">
        Looks like this page died in a hunt. Even the best adventurers get lost sometimes.
      </p>
      <Button asChild>
        <Link href="/">Back to Safety</Link>
      </Button>
    </div>
  );
}
