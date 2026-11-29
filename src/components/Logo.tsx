import Image from "next/image";

/** Full logo (mark + BACKSPIN wordmark) for sign-in and status cards. */
export function Logo({ size = 96 }: { size?: number }) {
  return <Image className="logo-img" src="/logo.jpg" alt="Backspin" width={size} height={size} priority />;
}

/** Mark only, for nav bars. */
export function LogoMark({ size = 34 }: { size?: number }) {
  return <Image className="logo-mark" src="/logo-mark.jpg" alt="" width={size} height={size} priority />;
}
