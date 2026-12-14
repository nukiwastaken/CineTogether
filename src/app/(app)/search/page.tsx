import { Suspense } from "react";
import { Boot } from "@/components/ui";
import { SearchScreen } from "./ui";

export default function SearchPage() {
  return (
    <Suspense fallback={<Boot />}>
      <SearchScreen />
    </Suspense>
  );
}
