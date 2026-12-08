export const SSPART_LOGO_URL =
  '/assets/aistudio/file_0000000068c88211a2fe9429e85bc7a7_a154461b.png';

interface SspartLogoProps {
  className?: string;
  alt?: string;
}

export function SspartLogo({
  className = 'w-9 h-9',
  alt = 'S Spot Courier - sspartcourier.online',
}: SspartLogoProps) {
  return (
    <img
      src={SSPART_LOGO_URL}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="eager"
      decoding="async"
      className={`rounded-full object-cover object-center shrink-0 select-none bg-white ${className}`}
    />
  );
}
