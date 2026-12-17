"use client";

import { CloudAuth } from "@/components/cloud-auth";
import { useLibrary } from "@/lib/store";

export default function ForgotPage() {
  const { cloud } = useLibrary();
  return <CloudAuth page="forgot" session={cloud} />;
}
