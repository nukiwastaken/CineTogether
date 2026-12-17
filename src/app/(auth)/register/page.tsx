"use client";

import { CloudAuth } from "@/components/cloud-auth";
import { useLibrary } from "@/lib/store";

export default function RegisterPage() {
  const { cloud } = useLibrary();
  return <CloudAuth page="register" session={cloud} />;
}
