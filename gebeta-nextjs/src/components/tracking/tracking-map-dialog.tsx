"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { LiveDeliveryMap, type LiveDeliveryMapProps } from "./live-delivery-map";

export function TrackingMapDialog({
  open,
  onOpenChange,
  title,
  subtitle,
  ...mapProps
}: LiveDeliveryMapProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
        <DialogPrimitive.Content className="fixed inset-3 z-50 flex flex-col overflow-hidden rounded-2xl border border-black/10 bg-white shadow-2xl sm:inset-8">
          <header className="flex items-center justify-between gap-3 border-b border-black/10 px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <DialogPrimitive.Title className="truncate text-base font-bold text-[#42104F]">
                {title}
              </DialogPrimitive.Title>
              {subtitle && (
                <DialogPrimitive.Description className="truncate text-xs text-gray-500">
                  {subtitle}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="Close live map"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gray-100 text-gray-700 hover:bg-gray-200"
              >
                <X size={18} />
              </button>
            </DialogPrimitive.Close>
          </header>
          <div className="min-h-0 flex-1 p-3 sm:p-4">
            <LiveDeliveryMap {...mapProps} height="100%" showExpand={false} />
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
