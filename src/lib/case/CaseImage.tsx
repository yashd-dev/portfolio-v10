import type { ComponentPropsWithoutRef } from "react";

type CaseImageProps = Omit<ComponentPropsWithoutRef<"img">, "alt" | "src"> & {
  alt: string;
  src: string;
  caption?: string;
  buttonClassName?: string;
};

export default function CaseImage({
  alt,
  src,
  caption,
  buttonClassName,
  ...props
}: CaseImageProps) {
  return (
    <button
      aria-haspopup="dialog"
      aria-label={`View image: ${alt}`}
      className={`mx-auto block w-full max-w-full cursor-zoom-in border-0 bg-transparent p-0 ${buttonClassName ?? ""}`}
      data-case-image-caption={caption}
      data-case-image-src={src}
      data-case-image-title={alt}
      data-cursor="View image"
      type="button"
    >
      <img alt={alt} src={src} {...props} />
    </button>
  );
}
