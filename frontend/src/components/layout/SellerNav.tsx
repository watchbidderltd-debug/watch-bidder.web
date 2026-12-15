"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, LogOut, User, Menu, X, LifeBuoy } from "lucide-react";
import { useSession, signOut } from "@/lib/auth-client";
import { useSocket } from "@/context/SocketContext";
import ContactSupportModal from "@/components/ContactSupportModal";
import Avatar from "@/components/ui/Avatar";

const NAV_LINKS = [
  { href: "/seller/dashboard", label: "DASHBOARD" },
  { href: "/seller/messages", label: "MESSAGES" },
  { href: "/seller/notifications", label: "NOTIFICATIONS" },
];

export default function SellerNav() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const { unreadMessages, unreadNotifications } = useSocket();
  const dropdownRef = useRef<HTMLDivElement>(null);

  const user = session?.user;

  // Close dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    if (dropdownOpen) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [dropdownOpen]);

  const handleSignOut = async () => {
    await signOut();
    router.push("/signin");
  };

  return (
    // seller-nav: top navigation bar
    <nav className="seller-nav bg-white border-b border-neutral-7 px-4 md:px-8 py-3 flex items-center justify-between font-montserrat">

      {/* seller-nav__logo */}
      <Link href="/seller/dashboard" className="seller-nav__logo flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/shield-light.svg" alt="" className="h-7 w-auto" />
        <span className="text-[20px] font-extrabold tracking-tight text-black">WATCH BIDDER</span>
      </Link>

      {/* seller-nav__links: desktop center links */}
      <div className="seller-nav__links hidden md:flex items-center gap-6">
        {NAV_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`flex items-center gap-1.5 text-sm tracking-wider uppercase transition-colors ${
              pathname === link.href
                ? "font-bold text-black"
                : "font-semibold text-black/40 hover:text-black"
            }`}
          >
            {link.label}
            {link.href === "/seller/messages" && unreadMessages > 0 && (
              <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
            )}
            {link.href === "/seller/notifications" && unreadNotifications > 0 && (
              <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
            )}
          </Link>
        ))}
      </div>

      {/* seller-nav__right: avatar dropdown + mobile hamburger */}
      <div className="seller-nav__right flex items-center gap-2">

        {/* seller-nav__avatar-dropdown */}
        <div className="seller-nav__avatar-dropdown relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen((v) => !v)}
            className="flex items-center gap-1.5 hover:opacity-80 transition-opacity"
          >
            <Avatar
              src={user?.image}
              name={user?.name}
              className="seller-nav__avatar w-8 h-8 rounded-full bg-neutral-8 text-neutral-3"
              textClassName="text-xs font-semibold"
            />
            <ChevronDown
              className={`w-4 h-4 text-neutral-4 hidden sm:block transition-transform ${
                dropdownOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {/* seller-nav__dropdown-menu */}
          {dropdownOpen && (
            <div className="seller-nav__dropdown-menu absolute right-0 top-full mt-2 w-56 bg-white border border-neutral-8 rounded-lg shadow-lg z-50 py-1 overflow-hidden">
              <div className="px-4 py-3 border-b border-neutral-8">
                <p className="text-sm font-semibold text-black">{user?.name ?? "User"}</p>
                <p className="text-xs text-neutral-5">{user?.email}</p>
              </div>
              <Link
                href="/seller/profile"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-3 px-4 py-2.5 text-sm text-neutral-3 hover:bg-neutral-9 transition-colors"
              >
                <User className="w-4 h-4" /> Profile
              </Link>
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  setSupportOpen(true);
                }}
                className="flex items-center gap-3 px-4 py-2.5 text-sm text-neutral-3 hover:bg-neutral-9 transition-colors w-full text-left"
              >
                <LifeBuoy className="w-4 h-4" /> Contact Support
              </button>
              {/* <Link
                href="/seller/settings"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-3 px-4 py-2.5 text-sm text-neutral-3 hover:bg-neutral-9 transition-colors"
              >
                <Settings className="w-4 h-4" /> Settings
              </Link> */}
              <div className="border-t border-neutral-8 mt-1">
                <button
                  onClick={handleSignOut}
                  className="flex items-center gap-3 px-4 py-2.5 text-sm text-error hover:bg-error/5 transition-colors w-full text-left"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </div>
            </div>
          )}
        </div>

        {/* seller-nav__mobile-toggle: hamburger button */}
        <button
          className="seller-nav__mobile-toggle md:hidden p-2 -mr-2"
          onClick={() => setMobileMenuOpen(true)}
        >
          <Menu className="w-6 h-6 text-black" />
        </button>
      </div>

      {/* seller-nav__mobile-overlay: full-screen mobile menu */}
      {mobileMenuOpen && (
        <div className="seller-nav__mobile-overlay fixed inset-0 z-50 bg-white flex flex-col md:hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-7">
            <Link href="/seller/dashboard" className="flex items-center gap-2" onClick={() => setMobileMenuOpen(false)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/shield-light.svg" alt="" className="h-7 w-auto" />
              <span className="text-[20px] font-extrabold tracking-tight text-black">WATCH BIDDER</span>
            </Link>
            <button className="p-2" onClick={() => setMobileMenuOpen(false)}>
              <X className="w-6 h-6 text-black" />
            </button>
          </div>
          <div className="flex flex-col gap-1 px-4 py-4">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`px-4 py-3 rounded-lg text-sm font-semibold uppercase tracking-wider transition-colors ${
                  pathname === link.href
                    ? "text-black bg-neutral-9 font-bold"
                    : "text-black/40 hover:bg-neutral-9"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  {link.label}
                  {link.href === "/seller/messages" && unreadMessages > 0 && (
                    <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                  )}
                  {link.href === "/seller/notifications" && unreadNotifications > 0 && (
                    <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                  )}
                </span>
              </Link>
            ))}
            <div className="border-t border-neutral-8 mt-4 pt-4">
              <button
                onClick={() => { setMobileMenuOpen(false); setSupportOpen(true); }}
                className="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold text-neutral-3 hover:bg-neutral-9 w-full"
              >
                <LifeBuoy className="w-5 h-5" /> Contact Support
              </button>
              <button
                onClick={() => { setMobileMenuOpen(false); handleSignOut(); }}
                className="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold text-error hover:bg-error/5 w-full"
              >
                <LogOut className="w-5 h-5" /> Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {supportOpen && (
        <ContactSupportModal onClose={() => setSupportOpen(false)} />
      )}
    </nav>
  );
}
