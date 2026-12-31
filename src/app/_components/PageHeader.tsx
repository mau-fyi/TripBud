import Link from "next/link";
import { LogoutButton } from "./LogoutButton";

export interface HeaderActionLink {
  href: string;
  label: string;
}

interface PageHeaderProps {
  username: string;
  currentTripTitle?: string;
  links?: HeaderActionLink[];
  showLogout?: boolean;
}

export function PageHeader({
  username,
  currentTripTitle,
  links = [],
  showLogout = false,
}: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-end gap-4 px-4 py-3">
      <span className="tb-badge-btn px-2 py-1 text-sm" data-testid="header-greeting">
        Hi <span id="nameSpan">{username}</span>!
      </span>

      {currentTripTitle ? (
        <span
          className="tb-badge-btn px-2 py-1 text-sm"
          data-testid="header-current-trip"
        >
          Current trip: <span id="tripTitle">{currentTripTitle}</span>
        </span>
      ) : null}

      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="tb-btn-primary px-4 py-2 text-sm text-center min-w-[8vw]"
        >
          {link.label}
        </Link>
      ))}

      {showLogout ? <LogoutButton /> : null}
    </header>
  );
}
