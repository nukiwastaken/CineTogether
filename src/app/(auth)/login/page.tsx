"use client";

import { CloudAuth } from "@/components/cloud-auth";
import { useLibrary } from "@/lib/store";

export default function LoginPage() {
  const { cloud } = useLibrary();
  return <CloudAuth page="login" session={cloud} />;
}
