"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Phone, Mail, MapPin, Pencil, CreditCard, ExternalLink } from "lucide-react";
import { signOut } from "@/lib/auth-client";
import api from "@/lib/api";
import { SOCIAL_PLATFORMS, type SocialLinks } from "@/lib/social";
import EditProfileModal from "./EditProfileModal";
import ChangePasswordModal from "../../seller/profile/ChangePasswordModal";
import DeleteAccountModal, { deleteAccountErrorMessage } from "../../seller/profile/DeleteAccountModal";
import NotificationPreferences from "@/components/profile/NotificationPreferences";

interface User {
  name: string;
  email: string;
  phone?: string | null;
  postalCode?: string | null;
  postalArea?: string | null;
  addressFormatted?: string | null;
  addressPlaceId?: string | null;
  addressLatitude?: string | null;
  addressLongitude?: string | null;
  socialLinks?: SocialLinks | null;
}

interface Props {
  user: User;
}

const TABS = ["Profile", "Security", "Billing", "Notifications", "Delete"] as const;
type Tab = typeof TABS[number];

export default function ProfileTabs({ user }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("Profile");
  const [modalOpen, setModalOpen] = useState(false);

  const nameParts = (user.name ?? "").split(" ");
  const [firstName, setFirstName] = useState(nameParts[0] ?? "");
  const [lastName, setLastName] = useState(nameParts.slice(1).join(" ") ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [postalCode, setPostalCode] = useState(user.postalCode ?? "");
  const [postalArea, setPostalArea] = useState(user.postalArea ?? "");
  const [addressFormatted, setAddressFormatted] = useState(
    user.addressFormatted ?? "",
  );
  const [addressPlaceId, setAddressPlaceId] = useState(user.addressPlaceId ?? "");
  const [addressLatitude, setAddressLatitude] = useState(
    user.addressLatitude ?? "",
  );
  const [addressLongitude, setAddressLongitude] = useState(
    user.addressLongitude ?? "",
  );
  const [socialLinks, setSocialLinks] = useState<SocialLinks>(
    user.socialLinks ?? {},
  );

  const fullName = [firstName, lastName].filter(Boolean).join(" ");
  const displayLocation = addressFormatted || postalArea || postalCode;
  const savedSocials = SOCIAL_PLATFORMS.filter((p) => socialLinks[p.key]);

  return (
    <div className="dealer-profile__tabs flex flex-col gap-8">
      <div className="border-b border-[#E2E8F0] flex">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-6 py-3 text-[13px] transition-colors ${
              activeTab === tab
                ? "font-semibold text-primary border-b-2 border-primary -mb-px"
                : "font-normal text-[#64748B] border-b-2 border-transparent -mb-px hover:text-neutral-3"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === "Profile" && (
        <>
          <div className="bg-white p-5 flex flex-col gap-5">
            <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:gap-4">
                <div className="w-20 h-20 sm:w-30 sm:h-30 rounded-full bg-neutral-8 border border-neutral-9 shrink-0 flex items-center justify-center">
                  <span className="text-2xl sm:text-3xl font-bold text-neutral-5">
                    {firstName ? firstName[0].toUpperCase() : "?"}
                  </span>
                </div>

                <div className="flex flex-col items-center gap-2 sm:items-start sm:gap-3">
                  <p className="text-2xl sm:text-[28px] font-semibold text-[#0F172A] leading-8">
                    {fullName || "—"}
                  </p>
                  <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
                    <ContactItem
                      icon={<Phone className="w-4 h-4 text-neutral-5" />}
                      value={phone}
                      placeholder="Telephone number"
                    />
                    <ContactItem
                      icon={<Mail className="w-4 h-4 text-neutral-5" />}
                      value={user.email}
                      placeholder="Email"
                    />
                    <ContactItem
                      icon={<MapPin className="w-4 h-4 text-neutral-5" />}
                      value={displayLocation}
                      placeholder="Business address"
                    />
                  </div>
                </div>
              </div>

              <button
                onClick={() => setModalOpen(true)}
                className="flex items-center gap-2 w-full sm:w-40 sm:h-12.5 justify-center py-3 text-sm font-normal text-primary border border-primary hover:bg-primary/5 transition-colors"
              >
                <Pencil className="w-4 h-4" />
                Edit
              </button>
            </div>

            {savedSocials.length > 0 && (
              <div className="flex flex-col gap-2 border-t border-neutral-8 pt-4">
                <span className="text-[11px] font-medium text-neutral-4 opacity-80">
                  Website & Social Links
                </span>
                <div className="flex flex-wrap gap-2">
                  {savedSocials.map((p) => {
                    const Icon = p.icon;
                    return (
                      <a
                        key={p.key}
                        href={socialLinks[p.key]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-neutral-8 px-3 py-1.5 text-[13px] text-neutral-2 hover:border-primary hover:text-primary transition-colors"
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {p.label}
                        <ExternalLink className="w-3 h-3 opacity-60" />
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {modalOpen && (
            <EditProfileModal
              initialFirstName={firstName}
              initialLastName={lastName}
              initialPhone={phone}
              initialEmail={user.email}
              initialAddressFormatted={addressFormatted}
              initialAddressPlaceId={addressPlaceId}
              initialAddressLatitude={addressLatitude}
              initialAddressLongitude={addressLongitude}
              initialPostalCode={postalCode}
              initialCity={postalArea}
              initialSocialLinks={socialLinks}
              onSave={(data) => {
                setFirstName(data.firstName);
                setLastName(data.lastName);
                setPhone(data.phone);
                setPostalCode(data.postalCode);
                setPostalArea(data.city);
                setAddressFormatted(data.addressFormatted);
                setAddressPlaceId(data.addressPlaceId);
                setAddressLatitude(data.addressLatitude);
                setAddressLongitude(data.addressLongitude);
                setSocialLinks(data.socialLinks);
              }}
              onClose={() => setModalOpen(false)}
            />
          )}
        </>
      )}

      {activeTab === "Security" && <SecurityTab />}
      {activeTab === "Billing" && <BillingTab />}
      {activeTab === "Notifications" && <NotificationPreferences />}
      {activeTab === "Delete" && <DeleteTab />}
    </div>
  );
}

function ContactItem({
  icon,
  value,
  placeholder,
}: {
  icon: React.ReactNode;
  value: string;
  placeholder: string;
}) {
  return (
    <div className="flex items-center gap-2 h-5">
      {icon}
      <span className="text-[13px] text-[#0C0913]/50">{value || placeholder}</span>
    </div>
  );
}

function SecurityTab() {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      <div
        className="bg-white p-8 flex items-center justify-between gap-4"
        style={{
          boxShadow: "0px 0px 3px rgba(182,182,182,0.30)",
          outline: "1px #EFF5F7 solid",
        }}
      >
        <div className="flex flex-col gap-3">
          <p className="text-[28px] font-semibold text-[#0F172A] leading-8">
            Change password
          </p>
          <p className="text-base text-[#0C0913]/50">
            Update your account password.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="shrink-0 w-40 h-12.5 flex items-center justify-center text-base font-normal text-primary border border-primary hover:bg-primary/5 transition-colors"
        >
          Edit
        </button>
      </div>
      {modalOpen && <ChangePasswordModal onClose={() => setModalOpen(false)} />}
    </>
  );
}

function BillingTab() {
  const [loading, setLoading] = useState(false);

  const openPortal = async () => {
    setLoading(true);
    try {
      const res = await api.post<{ url: string }>("/stripe/subscription/portal");
      window.location.href = res.data.url;
    } catch {
      setLoading(false);
    }
  };

  return (
    <div
      className="bg-white p-8 flex items-center justify-between gap-4"
      style={{
        boxShadow: "0px 0px 3px rgba(182,182,182,0.30)",
        outline: "1px #EFF5F7 solid",
      }}
    >
      <div className="flex flex-col gap-3">
        <p className="text-[28px] font-semibold text-[#0F172A] leading-8">
          Manage subscription
        </p>
        <p className="text-base text-[#0C0913]/50">
          Update your payment method, view invoices, or cancel your subscription.
        </p>
      </div>
      <button
        onClick={openPortal}
        disabled={loading}
        className="shrink-0 w-40 h-12.5 flex items-center justify-center gap-2 text-base font-normal text-primary border border-primary hover:bg-primary/5 transition-colors disabled:opacity-60"
      >
        <CreditCard className="w-4 h-4" />
        {loading ? "Opening…" : "Billing"}
      </button>
    </div>
  );
}

function DeleteTab() {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);

  const handleDelete = async () => {
    try {
      await api.delete("/users/me");
    } catch (e) {
      throw new Error(deleteAccountErrorMessage(e));
    }
    await signOut();
    router.push("/signin");
  };

  return (
    <>
      <div
        className="bg-white p-8 flex items-center justify-between gap-4"
        style={{
          boxShadow: "0px 0px 3px rgba(182,182,182,0.30)",
          outline: "1px #EFF5F7 solid",
        }}
      >
        <div className="flex flex-col gap-3">
          <p className="text-[28px] font-semibold text-[#0F172A] leading-8">
            Delete profile
          </p>
          <p className="text-base text-[#0C0913]/50">
            Are you sure you want to delete your profile? Once you delete your
            profile, it cannot be restored.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="shrink-0 w-40 h-12.5 flex items-center justify-center text-base font-normal text-white bg-error border border-error hover:bg-error/90 transition-colors"
        >
          Delete
        </button>
      </div>
      {modalOpen && (
        <DeleteAccountModal
          onConfirm={handleDelete}
          onClose={() => setModalOpen(false)}
        />
      )}
    </>
  );
}
