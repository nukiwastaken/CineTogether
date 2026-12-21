import { Children, type ReactNode, type Ref } from "react";

export function MovieRail({ children, railRef }: { children: ReactNode; railRef?: Ref<HTMLDivElement> }) {
  return (
    <div ref={railRef} className="rail -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      {Children.map(children, child => (
        <div className="w-[46%] shrink-0 snap-start sm:w-[190px] lg:w-[204px]">{child}</div>
      ))}
    </div>
  );
}
