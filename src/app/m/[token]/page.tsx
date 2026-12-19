import { Suspense } from "react";
import CustomerApp from "@/components/customer/CustomerApp";
import { Spinner } from "@/components/ui";

async function Member({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <CustomerApp initialToken={token} />;
}

export default function MemberPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<Spinner />}>
      <Member params={params} />
    </Suspense>
  );
}
