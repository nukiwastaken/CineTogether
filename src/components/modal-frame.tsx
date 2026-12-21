"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export function ModalFrame({
  onClose: closeModal,
  title,
  text,
  wide,
  children,
}: {
  onClose: () => void;
  title: string;
  text?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={closeModal}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
        className={cn("modal-pop max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-line bg-elev p-5 shadow-2xl sm:rounded-3xl sm:p-6", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-3xl leading-none">{title}</h2>
            {text ? <p className="mt-2 text-sm text-muted">{text}</p> : null}
          </div>
          <button type="button" onClick={closeModal} aria-label="Закрыть" className="grid size-9 place-items-center rounded-full bg-card-2">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
