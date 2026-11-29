"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import type { RelocationMeta } from "./ElectricWizard";
import type { ConversionMeta } from "./HeatPumpWizard";

type CustomerDetails = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  suburb: string;
  postcode: string;
  propertyType: string;
};

const EMPTY_CUSTOMER: CustomerDetails = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  address: "",
  suburb: "",
  postcode: "",
  propertyType: "",
};

// Admin-only quick-fill for testing (so admins don't retype Step 4 each time).
const TEST_CUSTOMER: CustomerDetails = {
  firstName: "Darren",
  lastName: "Sheldrick",
  email: "admin@suncityhotwater.com.au",
  phone: "0413 861 166",
  address: "2 Tanawha Tourist Dr, Tanawha QLD 4556, Australia",
  suburb: "Tanawha",
  postcode: "4556",
  propertyType: "House",
};
const TEST_FILL_KEY = "suncity_admin_testfill"; // remembers the toggle across quotes

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-slate-400 outline-none focus:border-[#db231f] focus:ring-2 focus:ring-[#db231f]/30 transition [&_option]:bg-[#0d1220] [&_option]:text-white";

export default function GenerateQuote({
  region,
  systemType,
  capacityLitres,
  extraIds,
  extrasComplete,
  relocation,
  systemLocation,
  sizeBandId,
  conversion,
  existingType,
  existingSizeLabel,
}: {
  region: string;
  systemType: string;
  capacityLitres: number | null;
  extraIds: string[];
  extrasComplete: boolean;
  relocation?: RelocationMeta;
  systemLocation?: "inside" | "outside" | null;
  sizeBandId?: string | null;
  conversion?: ConversionMeta | null;
  existingType?: string | null;
  existingSizeLabel?: string | null;
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [addressInput, setAddressInput] = useState("");

  const [customer, setCustomer] = useState<CustomerDetails>({ ...EMPTY_CUSTOMER });

  // Admin-only test-fill toggle, remembered across quotes via localStorage.
  const [testFill, setTestFill] = useState(false);
  useEffect(() => {
    if (isAdmin && localStorage.getItem(TEST_FILL_KEY) === "1") {
      setTestFill(true);
      setCustomer({ ...TEST_CUSTOMER });
      setAddressInput(TEST_CUSTOMER.address);
    }
  }, [isAdmin]);

  // Public customers: name, email and mobile come from their account (locked).
  const isCustomer = session?.user?.role === "customer";
  useEffect(() => {
    if (!isCustomer) return;
    fetch("/api/customer/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => {
        if (me) {
          setCustomer((s) => ({
            ...s,
            firstName: me.firstName,
            lastName: me.lastName,
            email: me.email,
            phone: me.phone,
          }));
        }
      })
      .catch(() => {});
  }, [isCustomer]);
  const lockedClass = isCustomer ? " opacity-70 cursor-not-allowed" : "";

  const toggleTestFill = (on: boolean) => {
    setTestFill(on);
    if (on) {
      localStorage.setItem(TEST_FILL_KEY, "1");
      setCustomer({ ...TEST_CUSTOMER });
      setAddressInput(TEST_CUSTOMER.address);
    } else {
      localStorage.removeItem(TEST_FILL_KEY);
      setCustomer({ ...EMPTY_CUSTOMER });
      setAddressInput("");
    }
  };

  const customerComplete = Object.values(customer).every((v) =>
    v?.toString().trim()
  );

  const handleGenerate = async () => {
    setError(null);
    if (!capacityLitres) {
      setError("Please select a tank size.");
      return;
    }
    for (const [key, value] of Object.entries(customer)) {
      if (!value?.toString().trim()) {
        setError(`Please fill in "${key.replace(/([A-Z])/g, " $1")}".`);
        return;
      }
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/pricing/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          regionCode: region,
          systemType,
          capacityLitres,
          extraIds,
          customer,
          systemLocation,
          ...(existingType ? { existingType } : {}),
          ...(existingSizeLabel ? { existingSizeLabel } : {}),
          ...(sizeBandId ? { sizeBandId } : {}),
          ...(relocation ? { relocation } : {}),
          ...(conversion ? { conversion } : {}),
        }),
      });
      const data = await res.json();

      if (res.ok && data.quoteId) {
        router.push(`/quote/${data.quoteId}`);
      } else {
        setError(data.error || "Failed to generate quote. Please try again.");
      }
    } catch {
      setError("Failed to generate quote. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {isAdmin && (
        <label className="flex items-center gap-3 rounded-lg border border-sky-400/30 bg-sky-500/10 px-4 py-3 cursor-pointer">
          <input
            type="checkbox"
            checked={testFill}
            onChange={(e) => toggleTestFill(e.target.checked)}
            className="h-4 w-4"
          />
          <span className="text-sm font-semibold text-sky-200">
            🧪 Fill test details (admin only)
          </span>
          <span className="ml-auto text-xs text-sky-300/70">stays on across quotes</span>
        </label>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <input
          placeholder="First name"
          value={customer.firstName}
          readOnly={isCustomer}
          onChange={(e) =>
            setCustomer((s) => ({ ...s, firstName: e.target.value }))
          }
          className={inputClass + lockedClass}
        />
        <input
          placeholder="Last name"
          value={customer.lastName}
          readOnly={isCustomer}
          onChange={(e) =>
            setCustomer((s) => ({ ...s, lastName: e.target.value }))
          }
          className={inputClass + lockedClass}
        />
        <input
          placeholder="Email"
          type="email"
          value={customer.email}
          readOnly={isCustomer}
          onChange={(e) =>
            setCustomer((s) => ({ ...s, email: e.target.value }))
          }
          className={inputClass + lockedClass}
        />
        <input
          placeholder="Mobile"
          type="tel"
          value={customer.phone}
          readOnly={isCustomer}
          onChange={(e) =>
            setCustomer((s) => ({ ...s, phone: e.target.value }))
          }
          className={inputClass + lockedClass}
        />

        {/* Google address autocomplete */}
        <div className="relative">
          <input
            placeholder="Start typing address..."
            value={addressInput}
            onChange={async (e) => {
              const value = e.target.value;
              setAddressInput(value);
              if (value.length < 3) {
                setSuggestions([]);
                return;
              }
              const res = await fetch(
                `/api/google/autocomplete?input=${encodeURIComponent(value)}`
              );
              const data = await res.json();
              const qldOnly = (data.predictions || []).filter((p: any) =>
                p.description.includes("QLD")
              );
              setSuggestions(qldOnly);
            }}
            className={inputClass}
          />
          {suggestions.length > 0 && (
            <div className="absolute z-50 bg-[#0d1220] border border-white/10 w-full mt-1 rounded-lg shadow-xl max-h-60 overflow-y-auto">
              {suggestions.map((s) => (
                <div
                  key={s.place_id}
                  className="p-2 hover:bg-white/10 cursor-pointer text-sm text-slate-200"
                  onClick={async () => {
                    const res = await fetch(
                      `/api/google/place-details?placeId=${encodeURIComponent(
                        s.place_id
                      )}`
                    );
                    const data = await res.json();
                    const components = data.result.address_components || [];
                    const suburb =
                      components.find((c: any) =>
                        c.types.includes("locality")
                      )?.long_name || "";
                    const postcode =
                      components.find((c: any) =>
                        c.types.includes("postal_code")
                      )?.long_name || "";
                    const fullAddress =
                      data.result.formatted_address || s.description;
                    setCustomer((prev) => ({
                      ...prev,
                      suburb,
                      postcode,
                      address: fullAddress,
                    }));
                    setAddressInput(fullAddress);
                    setSuggestions([]);
                  }}
                >
                  {s.description}
                </div>
              ))}
            </div>
          )}
        </div>

        <input
          placeholder="Postcode"
          value={customer.postcode}
          onChange={(e) =>
            setCustomer((s) => ({ ...s, postcode: e.target.value }))
          }
          className={inputClass}
        />

        {/* CMS-mapped dropdowns (exact key strings from lib/cms-mapping.ts) */}
        <select
          value={customer.propertyType}
          onChange={(e) =>
            setCustomer((s) => ({ ...s, propertyType: e.target.value }))
          }
          className={inputClass}
        >
          <option value="">Property type…</option>
          <option value="House">House</option>
          <option value="Unit">Unit</option>
          <option value="Townhouse">Townhouse</option>
          <option value="Commercial">Commercial</option>
        </select>

        {/* Existing-system type and Inside/Outside are no longer asked here —
            they're derived from Step 1 (system type) and Step 3 (Inside/Outside)
            and sent to the CRM automatically. */}
      </div>

      {/* Admin only: generating does NOT email the homeowner */}
      {isAdmin && (
        <div className="flex items-start gap-3 rounded-lg border border-sky-400/30 bg-sky-500/10 px-4 py-3 text-sm text-sky-100">
          <span aria-hidden="true" className="text-base leading-5">ℹ️</span>
          <p>
            <strong className="text-sky-200">Admin note:</strong> Generating this quote will{" "}
            <strong>not</strong> email the homeowner. You can open it any time from the{" "}
            <strong>Admin Dashboard</strong>, make any changes, then click{" "}
            <strong>&ldquo;Email quote to homeowner&rdquo;</strong> on the quote page when
            it&apos;s ready to send.
          </p>
        </div>
      )}

      <button
        onClick={handleGenerate}
        disabled={
          generating || !extrasComplete || !customerComplete || !capacityLitres
        }
        className="btn-primary w-full"
      >
        {generating ? "Generating quote…" : "Generate quote (3 options)"}
      </button>

      {!extrasComplete && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3 text-sm font-semibold text-red-300">
          ⚠️ Please answer all extras before generating the quote.
        </div>
      )}
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3 text-sm font-semibold text-red-300">
          {error}
        </div>
      )}
    </div>
  );
}
