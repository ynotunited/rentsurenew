import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, CheckCircle2, Mail, Phone, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MapboxAddressFields } from "@/components/MapboxAddressFields";
import { PassportPhotoCard } from "@/components/PassportPhotoCard";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRenterWorkspace } from "@/lib/renter-workspace-context";
import { getErrorMessage } from "@/lib/errors";
import { formatDate, rentScoreBandLabel, scoreBandBadgeClass } from "@/lib/renter-workspace-presenters";
import { getRenterOnboarding } from "@/lib/onboarding";
import { isValidNigeriaPhone, nigeriaPhoneMessage } from "@/lib/phone";
import { preparePassportPhotoUpload, uploadPublicAccountDocument } from "@/lib/upload";
import { createRenterProfileActivationPayment, getRenterNinVerificationStatus, getRenterProfileActivation, getRenterProfileAccessRequests, respondToRenterProfileAccessRequest, revokeRenterProfileAccessRequest, startRenterNinVerification, verifyRenterRentScorePayment, type RenterIdentityVerificationAttempt, type RenterProfileAccessRequest, type RenterProfileActivation } from "@/lib/renter-api";
import { toast } from "sonner";
import { useSearchParams } from "react-router-dom";

export default function RenterWorkspaceProfile() {
  const { data, saveProfile, savePassportPhoto } = useRenterWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const [profileDraft, setProfileDraft] = useState({
    organizationName: "",
    registrationNumber: "",
    firstName: "",
    lastName: "",
    phone: "",
    state: "",
    city: "",
    address: "",
    residenceMoveCount5y: "",
    employmentType: "",
    employmentYears: "",
    notes: ""
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [identitySaving, setIdentitySaving] = useState(false);
  const [identityConsent, setIdentityConsent] = useState(false);
  const [identityAttempt, setIdentityAttempt] = useState<RenterIdentityVerificationAttempt | null>(null);
  const [identityStatusLoading, setIdentityStatusLoading] = useState(false);
  const [activation, setActivation] = useState<RenterProfileActivation | null>(null);
  const [activationLoading, setActivationLoading] = useState(false);
  const [activationPaymentStarting, setActivationPaymentStarting] = useState(false);
  const [activationProvider, setActivationProvider] = useState<"PAYSTACK" | "FLUTTERWAVE" | "MONNIFY" | "MANUAL_TRANSFER">("PAYSTACK");
  const [manualActivationInfo, setManualActivationInfo] = useState<{ bankName: string; accountName: string; accountNumber: string; reference: string; instructions: string } | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [profileDirty, setProfileDirty] = useState(false);
  const [profileAccessRequests, setProfileAccessRequests] = useState<RenterProfileAccessRequest[]>([]);
  const [profileAccessLoading, setProfileAccessLoading] = useState(false);
  const [profileAccessSaving, setProfileAccessSaving] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    if (profileDirty) return;
    setProfileDraft({
      organizationName: data.profile.organizationName || "",
      registrationNumber: data.profile.registrationNumber || "",
      firstName: data.profile.firstName || "",
      lastName: data.profile.lastName || "",
      phone: data.profile.phone || "",
      state: data.profile.state || "",
      city: data.profile.city || "",
      address: data.profile.address || "",
      residenceMoveCount5y: data.profile.residenceMoveCount5y == null ? "" : String(Math.min(5, data.profile.residenceMoveCount5y)),
      employmentType: data.profile.employmentType || "",
      employmentYears: data.profile.employmentYears == null ? "" : String(Math.min(5, data.profile.employmentYears)),
      notes: data.profile.notes || ""
    });
  }, [data, profileDirty]);

  useEffect(() => {
    void refreshIdentityStatus();
    void refreshActivationStatus();
    void refreshProfileAccessRequests();
    const paymentReference = searchParams.get("rentScorePaymentRef");
    if (paymentReference) {
      void verifyRenterRentScorePayment(paymentReference)
        .then(async () => {
          await refreshActivationStatus();
          toast.success("Activation payment confirmed. You can now continue identity verification.");
        })
        .catch((error: unknown) => toast.error(getErrorMessage(error, "Payment is not confirmed yet")));
      const cleaned = new URLSearchParams(searchParams);
      cleaned.delete("rentScorePaymentRef");
      setSearchParams(cleaned, { replace: true });
    }
  }, []);

  useEffect(() => {
    if (data?.availableRentScorePaymentProviders.length && !data.availableRentScorePaymentProviders.includes(activationProvider)) {
      setActivationProvider(data.availableRentScorePaymentProviders[0]);
    }
  }, [activationProvider, data?.availableRentScorePaymentProviders]);

  if (!data) return null;
  const profile = data.profile;
  const identityStatusLabel = profile.identityReviewStatus === "APPROVED"
    ? "Identity verified"
    : profile.identityReviewStatus === "PENDING"
      ? "Identity review pending"
      : profile.identityReviewStatus === "FAILED"
        ? "Identity verification failed"
        : "Identity not verified";
  const organizationName = profile.organizationName;
  const phoneError = profileDraft.phone.trim() && !isValidNigeriaPhone(profileDraft.phone) ? nigeriaPhoneMessage() : "";
  const onboarding = useMemo(() => getRenterOnboarding(profile), [profile]);
  const showOnboarding = searchParams.get("onboarding") === "1" || !onboarding.isComplete;

  async function submitProfile() {
    if (!isValidNigeriaPhone(profileDraft.phone)) {
      toast.error(nigeriaPhoneMessage());
      return;
    }
    setProfileSaving(true);
    const success = await saveProfile({
      organizationName: profile.entityType === "COMPANY" ? profileDraft.organizationName : null,
      registrationNumber: profile.entityType === "COMPANY" ? profileDraft.registrationNumber : null,
      firstName: profileDraft.firstName,
      lastName: profileDraft.lastName,
      phone: profileDraft.phone,
      state: profileDraft.state,
      city: profileDraft.city,
      address: profileDraft.address,
      residenceMoveCount5y: profileDraft.residenceMoveCount5y ? Number(profileDraft.residenceMoveCount5y) : null,
      employmentType: profileDraft.employmentType ? (profileDraft.employmentType as "EMPLOYED" | "SELF_EMPLOYED") : null,
      employmentYears: profileDraft.employmentYears ? Number(profileDraft.employmentYears) : null,
      notes: profileDraft.notes || null
    });
    if (success) {
      setProfileDirty(false);
    }
    setProfileSaving(false);
  }

  async function refreshIdentityStatus() {
    try {
      setIdentityStatusLoading(true);
      const response = await getRenterNinVerificationStatus();
      setIdentityAttempt(response.attempt);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Could not refresh identity verification status"));
    } finally {
      setIdentityStatusLoading(false);
    }
  }

  async function refreshActivationStatus() {
    try {
      setActivationLoading(true);
      setActivation(await getRenterProfileActivation());
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Could not load activation status"));
    } finally {
      setActivationLoading(false);
    }
  }

  async function refreshProfileAccessRequests() {
    try {
      setProfileAccessLoading(true);
      const response = await getRenterProfileAccessRequests();
      setProfileAccessRequests(response.items);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Could not load profile access requests"));
    } finally {
      setProfileAccessLoading(false);
    }
  }

  async function answerProfileAccessRequest(requestId: string, action: "APPROVE" | "REJECT") {
    try {
      setProfileAccessSaving(requestId);
      await respondToRenterProfileAccessRequest(requestId, action);
      toast.success(action === "APPROVE" ? "Profile access approved for 30 days" : "Profile access request declined");
      await refreshProfileAccessRequests();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Could not update profile access"));
    } finally {
      setProfileAccessSaving(null);
    }
  }

  async function revokeProfileAccess(requestId: string) {
    try {
      setProfileAccessSaving(requestId);
      await revokeRenterProfileAccessRequest(requestId);
      toast.success("Profile access revoked");
      await refreshProfileAccessRequests();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Could not revoke profile access"));
    } finally {
      setProfileAccessSaving(null);
    }
  }

  async function startActivationPayment() {
    try {
      setActivationPaymentStarting(true);
      const result = await createRenterProfileActivationPayment({
        provider: activationProvider,
        callbackPath: "/account/renter/profile?onboarding=1"
      });
      if (result.checkoutUrl) {
        window.location.assign(result.checkoutUrl);
      } else if (result.manualTransfer) {
        setManualActivationInfo(result.manualTransfer);
        await refreshActivationStatus();
      }
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Could not start activation payment"));
    } finally {
      setActivationPaymentStarting(false);
    }
  }

  async function startIdentityVerification() {
    if (!identityConsent) {
      toast.error("Please provide consent before continuing");
      return;
    }
    try {
      setIdentitySaving(true);
      const response = await startRenterNinVerification();
      window.location.assign(response.hostedUrl);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Could not start identity verification"));
    } finally {
      setIdentitySaving(false);
    }
  }

  function openIdentitySession() {
    if (identityAttempt?.hostedUrl) window.location.assign(identityAttempt.hostedUrl);
  }

  async function handlePassportPhotoUpload(file: File) {
    try {
      setPhotoUploading(true);
      const prepared = await preparePassportPhotoUpload(file);
      const uploaded = await uploadPublicAccountDocument({
        documentType: "PASSPORT_PHOTO",
        file: prepared.file,
        fileName: prepared.fileName,
        contentType: prepared.mimeType
      });
      await savePassportPhoto({
        objectKey: uploaded.objectKey,
        fileName: uploaded.fileName,
        mimeType: uploaded.mimeType as "image/jpeg" | "image/png" | "image/webp",
        fileSize: uploaded.fileSize
      });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to upload passport photo"));
    } finally {
      setPhotoUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--rentsure-blue)]">Renter</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Profile</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your profile and identity.
        </p>
      </div>

      {showOnboarding ? (
        <Card className="border-[var(--rentsure-blue-soft)] bg-[linear-gradient(135deg,#ffffff,#f5f8ff)] shadow-sm">
          <CardHeader className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--rentsure-blue)]">
              {onboarding.isComplete ? "Ready to go" : "Renter onboarding"}
            </div>
            <CardTitle className="text-xl">
              {onboarding.isComplete ? "Profile complete" : "Complete your profile"}
            </CardTitle>
            <p className="text-sm text-slate-600">
              {onboarding.completedCount} of {onboarding.totalCount} key setup steps completed.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {onboarding.steps.map((step) => (
              <div key={step.id} className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-950">{step.title}</p>
                  <p className="mt-1 text-sm text-slate-600">{step.description}</p>
                </div>
                {step.done ? (
                  <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                    Done
                  </Badge>
                ) : (
                  <Badge variant="outline">{step.actionLabel}</Badge>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card className="border-[var(--rentsure-blue-soft)] bg-[linear-gradient(135deg,#ffffff,#f5f8ff)] shadow-sm">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--rentsure-blue)]">Reusable renter profile</p>
            <CardTitle className="mt-2 text-xl">Your RentSure profile</CardTitle>
            <p className="mt-1 text-sm text-slate-600">Your profile, Rent Score and rental activity are kept together for the applications you choose to share.</p>
          </div>
          <Badge className={profile.identityReviewStatus === "APPROVED" ? "w-fit border-emerald-200 bg-emerald-50 text-emerald-700" : "w-fit border-amber-200 bg-amber-50 text-amber-800"}>
            <BadgeCheck className="mr-1 h-3.5 w-3.5" />
            {identityStatusLabel}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
            <div className="rounded-2xl border border-blue-100 bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Rent Score</p>
              <div className="mt-2 flex flex-wrap items-end gap-3">
                <p className="text-4xl font-bold tracking-tight text-slate-950">{data.rentScore.summary.score}<span className="ml-1 text-lg font-medium text-slate-400">/{data.rentScore.summary.maxScore}</span></p>
                <Badge className={scoreBandBadgeClass(data.rentScore.summary.scoreBand)}>{rentScoreBandLabel(data.rentScore.summary.scoreBand)}</Badge>
              </div>
              <p className="mt-3 text-sm text-slate-600">Calculated from information and rental activity recorded on RentSure. It does not guarantee a rental outcome.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-900">Score breakdown</p>
                <span className="text-xs text-slate-500">{data.rentScore.breakdown.length} factors</span>
              </div>
              {data.rentScore.breakdown.length ? (
                <div className="mt-3 divide-y divide-slate-100">
                  {data.rentScore.breakdown.map((factor) => (
                    <div key={factor.ruleId} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                      <span className="min-w-0 text-slate-700">{factor.name}</span>
                      <span className={`shrink-0 font-semibold ${factor.contribution >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                        {factor.contribution > 0 ? "+" : ""}{factor.contribution}
                      </span>
                    </div>
                  ))}
                </div>
              ) : <p className="mt-3 text-sm text-slate-600">No score factors have been recorded yet.</p>}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-900">Rental activity on RentSure</p>
                <p className="mt-1 text-xs text-slate-500">Linked property applications and records available to your account.</p>
              </div>
              <span className="text-xs text-slate-500">Updated {formatDate(profile.updatedAt)}</span>
            </div>
            {data.linkedCases.length ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {data.linkedCases.map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{item.property.name}</p>
                        <p className="mt-1 text-xs text-slate-600">{[item.property.city, item.property.state].filter(Boolean).join(", ") || "Location not provided"}</p>
                      </div>
                      <Badge variant="outline" className="shrink-0 bg-white">{item.decision || item.status.replaceAll("_", " ")}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            ) : <p className="mt-3 text-sm text-slate-600">No rental activity has been linked to your profile yet.</p>}
          </div>
          <p className="text-xs text-slate-500">Contact, address and employment details in the form below are provided by you. Identity verification is shown separately above.</p>
        </CardContent>
      </Card>

      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-lg">Profile access requests</CardTitle>
            <p className="mt-1 text-sm text-slate-600">Only approve a request when you recognise the property team and understand why they need your profile.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void refreshProfileAccessRequests()} disabled={profileAccessLoading}>
            {profileAccessLoading ? "Refreshing..." : "Refresh"}
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {profileAccessRequests.length ? profileAccessRequests.map((request) => (
            <div key={request.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-950">{request.requester.name}</p>
                    <Badge variant="outline">{request.requester.type.toLowerCase()}</Badge>
                    <Badge className={request.status === "APPROVED" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : request.status === "REQUESTED" ? "border-amber-200 bg-amber-50 text-amber-800" : "border-slate-200 bg-slate-50 text-slate-600"}>{request.status.toLowerCase()}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{request.requester.email}</p>
                  <p className="mt-2 text-sm text-slate-800">{request.reason}</p>
                  <p className="mt-2 text-xs text-slate-500">Requested {formatDate(request.requestedAt)}{request.expiresAt ? ` · access expires ${formatDate(request.expiresAt)}` : ""}</p>
                  <p className="mt-1 text-xs text-slate-500">History: {request.events.map((event) => `${event.eventType.toLowerCase()} (${formatDate(event.createdAt)})`).join(" · ")}</p>
                </div>
                {request.status === "REQUESTED" ? (
                  <div className="flex shrink-0 gap-2">
                    <Button variant="outline" size="sm" disabled={profileAccessSaving === request.id} onClick={() => void answerProfileAccessRequest(request.id, "REJECT")}>Decline</Button>
                    <Button size="sm" disabled={profileAccessSaving === request.id} onClick={() => void answerProfileAccessRequest(request.id, "APPROVE")} className="bg-[var(--rentsure-blue)] hover:bg-[var(--rentsure-blue-deep)]">Approve</Button>
                  </div>
                ) : request.status === "APPROVED" ? (
                  <Button variant="outline" size="sm" disabled={profileAccessSaving === request.id} onClick={() => void revokeProfileAccess(request.id)}>Revoke access</Button>
                ) : null}
              </div>
            </div>
          )) : <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600">No profile access requests yet.</p>}
        </CardContent>
      </Card>

      <PassportPhotoCard
        name={organizationName || `${profileDraft.firstName} ${profileDraft.lastName}`.trim() || profile.email}
        imageUrl={profile.passportPhoto?.viewUrl || null}
        createdAt={profile.passportPhoto?.createdAt || null}
        uploading={photoUploading}
        description="Add a profile photo."
        helperText="JPG, PNG, or WEBP."
        onSelectFile={handlePassportPhotoUpload}
      />

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Profile information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {profile.entityType === "COMPANY" ? (
              <>
                <Field
                  label="Company name"
                  value={profileDraft.organizationName}
                  onChange={(value) => {
                    setProfileDirty(true);
                    setProfileDraft((current) => ({ ...current, organizationName: value }));
                  }}
                />
                <Field
                  label="Registration number"
                  value={profileDraft.registrationNumber}
                  onChange={(value) => {
                    setProfileDirty(true);
                    setProfileDraft((current) => ({ ...current, registrationNumber: value }));
                  }}
                />
              </>
            ) : null}
            {profile.entityType === "COMPANY" ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                Keep company details current.
              </div>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="First name"
                value={profileDraft.firstName}
                onChange={(value) => {
                  setProfileDirty(true);
                  setProfileDraft((current) => ({ ...current, firstName: value }));
                }}
              />
              <Field
                label="Last name"
                value={profileDraft.lastName}
                onChange={(value) => {
                  setProfileDirty(true);
                  setProfileDraft((current) => ({ ...current, lastName: value }));
                }}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Phone"
                value={profileDraft.phone}
                onChange={(value) => {
                  setProfileDirty(true);
                  setProfileDraft((current) => ({ ...current, phone: value }));
                }}
                helperText="Use 11 digits starting with 0, or +234 followed by 10 digits."
                errorMessage={phoneError}
              />
              <Field label="Email" value={profile.email} onChange={() => {}} readOnly />
            </div>
            <MapboxAddressFields
              stateValue={profileDraft.state}
              cityValue={profileDraft.city}
              addressValue={profileDraft.address}
              onStateChange={(value) => {
                setProfileDirty(true);
                setProfileDraft((current) => ({ ...current, state: value }));
              }}
              onCityChange={(value) => {
                setProfileDirty(true);
                setProfileDraft((current) => ({ ...current, city: value }));
              }}
              onAddressChange={(value) => {
                setProfileDirty(true);
                setProfileDraft((current) => ({ ...current, address: value }));
              }}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                label="Moves in last 5 years"
                value={profileDraft.residenceMoveCount5y}
                placeholder="Select movement count"
                options={[
                  { value: "1", label: "1 move" },
                  { value: "2", label: "2 moves" },
                  { value: "3", label: "3 or more moves" }
                ]}
                onChange={(value) => {
                  setProfileDirty(true);
                  setProfileDraft((current) => ({ ...current, residenceMoveCount5y: value }));
                }}
              />
              <SelectField
                label="Employment type"
                value={profileDraft.employmentType}
                placeholder="Select employment type"
                options={[
                  { value: "EMPLOYED", label: "Employed" },
                  { value: "SELF_EMPLOYED", label: "Self employed" }
                ]}
                onChange={(value) => {
                  setProfileDirty(true);
                  setProfileDraft((current) => ({ ...current, employmentType: value, employmentYears: "" }));
                }}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                label={profileDraft.employmentType === "SELF_EMPLOYED" ? "Years self employed" : "Years employed"}
                value={profileDraft.employmentYears}
                placeholder="Select number of years"
                options={[
                  { value: "1", label: "1 year" },
                  { value: "2", label: "2 years" },
                  { value: "3", label: "3 years" },
                  { value: "4", label: "4 years" },
                  { value: "5", label: "5+ years" }
                ]}
                onChange={(value) => {
                  setProfileDirty(true);
                  setProfileDraft((current) => ({ ...current, employmentYears: value }));
                }}
              />
            </div>
            <div className="space-y-2">
              <Label>Additional information</Label>
              <Textarea
                value={profileDraft.notes}
                onChange={(event) => {
                  setProfileDirty(true);
                  setProfileDraft((current) => ({ ...current, notes: event.target.value }));
                }}
                className="bg-white"
              />
            </div>
            <Button onClick={() => void submitProfile()} disabled={profileSaving} className="bg-[var(--rentsure-blue)] hover:bg-[var(--rentsure-blue-deep)]">
              {profileSaving ? "Saving..." : "Update profile"}
            </Button>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Identity validation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-950">RentSure profile activation</p>
                    <p className="mt-1 text-sm text-slate-600">One-time activation payment before identity verification. Sharing and reuse of the activated profile remain free.</p>
                  </div>
                  <Badge variant={activation?.status === "PAID" ? "default" : "outline"}>{activationLoading ? "Checking…" : activation?.status === "PAID" ? "Paid" : activation?.status === "PENDING_PAYMENT" ? "Payment pending" : activation?.status === "PAYMENT_FAILED" ? "Payment failed" : "Not activated"}</Badge>
                </div>
                {activation?.status !== "PAID" ? (
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <Select value={activationProvider} onValueChange={(value) => setActivationProvider(value as typeof activationProvider)}>
                      <SelectTrigger className="bg-white sm:max-w-64"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {data.availableRentScorePaymentProviders.map((provider) => <SelectItem key={provider} value={provider}>{provider.replaceAll("_", " ")}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button onClick={() => void startActivationPayment()} disabled={activationPaymentStarting || activationLoading || data.availableRentScorePaymentProviders.length === 0} className="bg-[var(--rentsure-blue)] hover:bg-[var(--rentsure-blue-deep)]">
                      {activationPaymentStarting ? "Starting payment…" : `Pay ₦${(activation?.amountNgn ?? 1500).toLocaleString("en-NG")} to activate`}
                    </Button>
                  </div>
                ) : null}
                {data.availableRentScorePaymentProviders.length === 0 && activation?.status !== "PAID" ? <p className="mt-2 text-xs text-amber-800">Payments are not configured yet. Your profile will not be charged until an enabled payment method is available.</p> : null}
                {manualActivationInfo ? <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3 text-sm"><p className="font-semibold">Bank transfer instructions</p><p className="mt-1">{manualActivationInfo.bankName} · {manualActivationInfo.accountName} · {manualActivationInfo.accountNumber}</p><p>Use reference <strong>{manualActivationInfo.reference}</strong>. {manualActivationInfo.instructions}</p></div> : null}
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-950">NIN verification</p>
                    <p className="mt-1 text-sm text-slate-600">Continue on Dojah’s hosted page. RentSure does not ask you to type your NIN into this form.</p>
                  </div>
                  {profile.identityReviewStatus === "APPROVED" || identityAttempt?.status === "VERIFIED" ? (
                    <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">Verified</Badge>
                  ) : identityAttempt?.status === "SANDBOX_COMPLETED" ? (
                    <Badge className="border-amber-200 bg-amber-50 text-amber-800">Sandbox test only</Badge>
                  ) : identityAttempt?.status === "PENDING" ? (
                    <Badge variant="outline">In progress</Badge>
                  ) : <Badge variant="outline">Not verified</Badge>}
                </div>
                {identityAttempt?.status === "SANDBOX_COMPLETED" ? (
                  <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">This was a mock sandbox result. It does not verify your identity or affect your Rent Score.</p>
                ) : null}
                {identityAttempt?.status === "FAILED" || identityAttempt?.status === "ABANDONED" ? (
                  <p className="mt-3 text-sm text-slate-600">The previous session did not finish. You can start another one.</p>
                ) : null}
                {identityAttempt?.status === "PENDING" ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button variant="outline" onClick={openIdentitySession}>Continue verification</Button>
                    <Button variant="outline" onClick={() => void refreshIdentityStatus()} disabled={identityStatusLoading}>
                      {identityStatusLoading ? "Checking..." : "Check status"}
                    </Button>
                  </div>
                ) : null}
                {identityAttempt?.status !== "PENDING" && identityAttempt?.status !== "VERIFIED" && profile.identityReviewStatus !== "APPROVED" && activation?.status === "PAID" ? (
                  <div className="mt-4 space-y-3">
                    <label htmlFor="nin-verification-consent" className="flex cursor-pointer items-start gap-3 text-sm text-slate-700">
                      <input
                        id="nin-verification-consent"
                        type="checkbox"
                        checked={identityConsent}
                        onChange={(event) => setIdentityConsent(event.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 accent-[var(--rentsure-blue)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rentsure-blue)]"
                      />
                      <span>I consent to RentSure starting a Dojah sandbox session. This is an integration test only: use Dojah test data and do not enter or upload a real NIN, identity document, or selfie. RentSure will not receive the information entered on Dojah’s hosted page.</span>
                    </label>
                    <Button onClick={() => void startIdentityVerification()} disabled={!identityConsent || identitySaving} className="bg-[var(--rentsure-blue)] hover:bg-[var(--rentsure-blue-deep)]">
                      {identitySaving ? "Starting..." : "Start NIN sandbox check"}
                    </Button>
                  </div>
                ) : null}
                {identityAttempt?.status === "VERIFIED" ? <p className="mt-3 text-sm text-emerald-800">Your identity is verified and your RentSure profile is active.</p> : null}
                {activation?.status !== "PAID" && profile.identityReviewStatus !== "APPROVED" ? <p className="mt-3 text-sm text-slate-600">Complete profile activation first to unlock the NIN verification step.</p> : null}
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Profile state</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Badge className={profile.identityReviewStatus === "APPROVED" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-800"}>
                <BadgeCheck className="mr-1 h-3.5 w-3.5" />
                {identityStatusLabel}
              </Badge>
              <InfoTile label="Email" value={profile.email} icon={Mail} />
              <InfoTile label="Phone" value={profile.phone || "-"} icon={Phone} />
              <InfoTile label="Profile created" value={formatDate(profile.createdAt)} icon={ShieldCheck} />
              <InfoTile label="Profile last updated" value={formatDate(profile.updatedAt)} icon={ShieldCheck} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  readOnly,
  helperText,
  errorMessage
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
  helperText?: string;
  errorMessage?: string;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        readOnly={readOnly}
        className={`bg-white ${errorMessage ? "border-rose-300 focus-visible:ring-rose-200" : ""}`}
      />
      {errorMessage ? <p className="text-xs text-rose-600">{errorMessage}</p> : helperText ? <p className="text-xs text-slate-500">{helperText}</p> : null}
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  placeholder: string;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="bg-white">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent className="bg-white">
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function InfoTile({
  label,
  value,
  icon: Icon
}: {
  label: string;
  value: string;
  icon: typeof Mail;
}) {
  return (
    <div className="rounded-[1.35rem] border border-slate-200 bg-slate-50 p-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
        <Icon className="h-4 w-4 text-[var(--rentsure-blue)]" />
        {label}
      </div>
      <div className="mt-3 text-sm font-medium text-slate-950">{value}</div>
    </div>
  );
}
