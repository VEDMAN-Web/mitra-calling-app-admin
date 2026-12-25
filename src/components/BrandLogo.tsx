import Image from "next/image";

/** The Crush Call logo in the rounded tile used by the side menu and the login page. */
export default function BrandLogo() {
  return (
    <span className="sb-logo logo-img">
      <Image src="/logo.png" alt="" width={80} height={80} priority />
    </span>
  );
}
