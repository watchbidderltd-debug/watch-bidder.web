"use client";

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronDown, LogOut, User, Menu, X, LifeBuoy, Store, ShieldCheck, Search } from 'lucide-react';
import { useSession, signOut } from '@/lib/auth-client';
import { useSocket } from '@/context/SocketContext';
import ContactSupportModal from '@/components/ContactSupportModal';
import DealerSearchBar from '@/components/dealer/DealerSearchBar';
import Avatar from '@/components/ui/Avatar';

const NAV_LINKS = [
  { href: '/dealer/dashboard', label: 'DASHBOARD' },
  { href: '/dealer/auctions', label: 'AUCTIONS' },
  { href: '/dealer/inventory', label: 'INVENTORY' },
  { href: '/dealer/directory', label: 'DIRECTORY' },
  { href: '/dealer/offers', label: 'OFFERS' },
  { href: '/dealer/bids', label: 'MY BIDS' },
  { href: '/dealer/messages', label: 'MESSAGES' },
  { href: '/dealer/notifications', label: 'NOTIFICATIONS' },
];

export default function DealerNav() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { unreadNotifications, unreadMessages } = useSocket();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchToggleRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const user = session?.user;

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    if (dropdownOpen) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [dropdownOpen]);

  // Expanded search: focus the field, then close on outside click or Escape.
  // The toggle is excluded from the outside check so its own mousedown doesn't
  // close and reopen in the same click.
  useEffect(() => {
    if (!searchOpen) return;
    searchInputRef.current?.focus();
    function handleDown(e: MouseEvent) {
      const target = e.target as Node;
      if (
        searchRef.current &&
        !searchRef.current.contains(target) &&
        searchToggleRef.current &&
        !searchToggleRef.current.contains(target)
      ) {
        setSearchOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        searchToggleRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', handleDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [searchOpen]);

  // Collapse on navigation so the row never covers the page you landed on —
  // including on browser back/forward. Adjusted during render rather than in an
  // effect: an effect here would setState synchronously and cascade a render.
  // The typed query lives in DealerSearchBar and survives this.
  const [searchPathname, setSearchPathname] = useState(pathname);
  if (searchPathname !== pathname) {
    setSearchPathname(pathname);
    setSearchOpen(false);
  }

  const handleSignOut = async () => {
    await signOut();
    router.push('/signin');
  };

  return (
    <nav className="dealer-nav relative bg-white border-b border-neutral-7 px-4 md:px-8 py-3 flex items-center justify-between font-montserrat">

      {/* dealer-nav__logo */}
      <Link href="/dealer/dashboard" className="dealer-nav__logo flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/shield-light.svg" alt="" className="h-7 w-auto" />
        <span className="text-[20px] font-extrabold tracking-tight text-black">WATCH BIDDER</span>
      </Link>

      {/* dealer-nav__links: desktop */}
      <div className="dealer-nav__links hidden md:flex items-center gap-6">
        {NAV_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`flex items-center gap-1.5 text-sm tracking-wider uppercase transition-colors ${
              pathname.startsWith(link.href)
                ? 'font-bold text-black'
                : 'font-semibold text-black/40 hover:text-black'
            }`}
          >
            {link.label}
            {((link.href === '/dealer/notifications' && unreadNotifications > 0) ||
              (link.href === '/dealer/messages' && unreadMessages > 0)) && (
              <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
            )}
          </Link>
        ))}
      </div>

      {/* dealer-nav__right */}
      <div className="dealer-nav__right flex items-center gap-2">

        {/* dealer-nav__search-toggle — h-8 matches the avatar so the nav stays
            57px tall; the notifications pages hard-code calc(100vh-57px). */}
        <button
          ref={searchToggleRef}
          type="button"
          aria-label="Search"
          aria-expanded={searchOpen}
          onClick={() => setSearchOpen((v) => !v)}
          className="dealer-nav__search-toggle flex h-8 w-8 items-center justify-center rounded-lg text-black hover:bg-neutral-9 transition-colors"
        >
          <Search className="w-5 h-5" />
        </button>

        {/* dealer-nav__avatar-dropdown */}
        <div className="dealer-nav__avatar-dropdown relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen((v) => !v)}
            className="flex items-center gap-1.5 hover:opacity-80 transition-opacity"
          >
            <Avatar
              src={user?.image}
              name={user?.name}
              className="dealer-nav__avatar w-8 h-8 rounded-full bg-neutral-8 text-neutral-3"
              textClassName="text-xs font-semibold"
            />
            <ChevronDown
              className={`w-4 h-4 text-neutral-4 hidden sm:block transition-transform ${
                dropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {dropdownOpen && (
            <div className="dealer-nav__dropdown-menu absolute right-0 top-full mt-2 w-56 bg-white border border-neutral-8 rounded-lg shadow-lg z-50 py-1 overflow-hidden">
              <div className="px-4 py-3 border-b border-neutral-8">
                <p className="text-sm font-semibold text-black">{user?.name ?? 'User'}</p>
                <p className="text-xs text-neutral-5">{user?.email}</p>
              </div>
              <Link
                href="/dealer/profile"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-3 px-4 py-2.5 text-sm text-neutral-3 hover:bg-neutral-9 transition-colors"
              >
                <User className="w-4 h-4" /> Profile
              </Link>
              <Link
                href="/dealer/public-profile"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-3 px-4 py-2.5 text-sm text-neutral-3 hover:bg-neutral-9 transition-colors"
              >
                <Store className="w-4 h-4" /> Public profile
              </Link>
              <Link
                href="/dealer/vouches"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-3 px-4 py-2.5 text-sm text-neutral-3 hover:bg-neutral-9 transition-colors"
              >
                <ShieldCheck className="w-4 h-4" /> My vouches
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

        {/* dealer-nav__mobile-toggle */}
        <button
          className="dealer-nav__mobile-toggle md:hidden p-2 -mr-2"
          onClick={() => setMobileMenuOpen(true)}
        >
          <Menu className="w-6 h-6 text-black" />
        </button>
      </div>

      {/* dealer-nav__search — overlays the nav row rather than sitting below it,
          so nav height never changes and the panel can't cover a page's own
          header. Toggled with hidden/flex, never unmounted: this is the single
          DealerSearchBar instance, and keeping it mounted is what preserves the
          typed query across route changes. No z-* or transform here — either
          would create a stacking context and trap the results panel's z-50. */}
      <div
        ref={searchRef}
        className={`dealer-nav__search absolute inset-y-0 inset-x-4 md:inset-x-8 items-center gap-2 bg-white ${
          searchOpen ? 'flex' : 'hidden'
        }`}
      >
        <div className="flex-1 min-w-0">
          <DealerSearchBar inputRef={searchInputRef} />
        </div>
        <button
          type="button"
          aria-label="Close search"
          onClick={() => {
            setSearchOpen(false);
            searchToggleRef.current?.focus();
          }}
          className="dealer-nav__search-close flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-4 hover:bg-neutral-9 hover:text-black transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* dealer-nav__mobile-overlay */}
      {mobileMenuOpen && (
        <div className="dealer-nav__mobile-overlay fixed inset-0 z-50 bg-white flex flex-col md:hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-7">
            <Link
              href="/dealer/auctions"
              className="flex items-center gap-2"
              onClick={() => setMobileMenuOpen(false)}
            >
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
                className={`relative px-4 py-3 rounded-lg text-sm font-semibold uppercase tracking-wider transition-colors ${
                  pathname.startsWith(link.href)
                    ? 'text-black bg-neutral-9 font-bold'
                    : 'text-black/40 hover:bg-neutral-9'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  {link.label}
                  {((link.href === '/dealer/notifications' && unreadNotifications > 0) ||
                    (link.href === '/dealer/messages' && unreadMessages > 0)) && (
                    <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                  )}
                </span>
              </Link>
            ))}
            <div className="border-t border-neutral-8 mt-4 pt-4">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSupportOpen(true);
                }}
                className="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold text-neutral-3 hover:bg-neutral-9 w-full"
              >
                <LifeBuoy className="w-5 h-5" /> Contact Support
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  void handleSignOut();
                }}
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
