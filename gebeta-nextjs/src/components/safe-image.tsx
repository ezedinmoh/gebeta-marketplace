"use client";
import { useState, type ImgHTMLAttributes } from "react";

/** Keeps missing catalog media branded until replacement photography is supplied. */
export function SafeImage({ src, alt, onError, ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const [failedSrc, setFailedSrc] = useState<string | undefined>();
  const srcStr = typeof src === "string" ? src : undefined;
  const failed = !srcStr || srcStr.startsWith('/__l5e/') || failedSrc === srcStr;
  return <img decoding="async" {...props} src={failed ? '/gebeta-symbol.svg' : srcStr} alt={alt} data-placeholder={failed || undefined} onError={(event) => { setFailedSrc(srcStr); onError?.(event); }} />;
}
