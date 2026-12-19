"use client";

import {
  WarningCircleIcon as AlertCircle,
  ArrowLeftIcon as ArrowLeft,
  CheckCircleIcon as CheckCircle,
  ClipboardIcon,
  SpinnerGapIcon as Loader2,
  PlusIcon as Plus,
  UserCheckIcon as UserCheck,
} from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import type { PetSpecies } from "@tibiarise/shared";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
} from "@tibiarise/ui";
import { useSession } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import type React from "react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { DISPLAY_FONT } from "@/components/dashboard/account-glyphs";
import { CharacterGrid } from "@/components/dashboard/character-grid";
import { PendingVerifications } from "@/components/dashboard/pending-verifications";
import { HatchResult, VerifyEggPanel } from "@/components/pet/verify-egg";
import { HowToVerify } from "@/components/verify-characters/how-to-verify";
import { StepIndicator } from "@/components/verify-characters/step-indicator";
import { Link, useRouter } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import { type AppLocale, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGetCharacterDataByName } from "@/queries/character-data.queries";
import { useGetUserCharacters } from "@/queries/user-data.query";
import {
  PENDING_VERIFICATIONS_KEY,
  useCheckVerificationCode,
  useCreateVerificationCode,
  useGetPendingVerifications,
  useUpdateVerificationCode,
  verificationErrorKey,
} from "@/queries/verify-character.queries";

const PRIMARY_BUTTON =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-brand px-5 text-[14px] font-semibold text-[#0d0e10] transition-[filter] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60";
const SECONDARY_BUTTON =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-paper-3 px-4 text-[14px] text-ink transition-colors hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60";
const SECONDARY_BUTTON_ON_TINT =
  "inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-paper-2 px-4 text-[14px] text-ink shadow-[var(--shadow)] transition-colors hover:bg-paper-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

// Types for the character verification process
interface CharacterVerificationState {
  characterName?: string;
  verificationCode?: string;
  receivedCode?: string | null;
  isVerifying: boolean;
  isCodeRequesting: boolean;
  isVerified: boolean;
  error: string | null;
  currentStep: number;
}

export const CharactersView: React.FC<{
  openVerify?: boolean;
  /** Prefills the existing verification name field. */
  initialName?: string;
  /** The account's unhatched egg, when Riselings are on. */
  egg?: { species: PetSpecies; name: string | null } | null;
}> = ({ openVerify = false, initialName = "", egg = null }) => {
  const t = useTranslations("Dashboard.VerifyCharacterPage");
  const locale = useLocale() as AppLocale;
  const session = useSession();
  const [verificationState, setVerificationState] =
    useState<CharacterVerificationState>({
      characterName: initialName,
      verificationCode: "",
      receivedCode: null,
      isVerifying: false,
      isCodeRequesting: false,
      isVerified: false,
      error: null,
      currentStep: 0,
    });

  const [characterExistsModal, setCharacterExistsModal] = useState(false);
  const [showVerificationForm, setShowVerificationForm] = useState(openVerify);
  const [copied, setCopied] = useState(false);
  const [hatch, setHatch] = useState<{ character: string } | null>(null);
  const router = useRouter();

  // Drop ?verify=1 and ?name= once the dialog is open, so going back to this
  // page doesn't open it again.
  useEffect(() => {
    if (openVerify) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [openVerify]);

  const {
    data: verifiedCharacters,
    isLoading: loadingCharacters,
    isError: charactersError,
    refetch: refetchCharacters,
  } = useGetUserCharacters(session.data?.user?.email || "");

  const email = session.data?.user?.email || "";
  const { data: pendingVerifications } = useGetPendingVerifications(!!email);

  const handleCharacterNameChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    setVerificationState({
      ...verificationState,
      characterName: e.target.value,
      error: null,
    });
  };

  const createVerificationCode = useCreateVerificationCode();
  const characterHasOldVerificationCode = useCheckVerificationCode(
    verificationState.characterName || "",
  );

  const { data: characterData, refetch: characterDataRefetch } =
    useGetCharacterDataByName(verificationState.characterName || "");

  const requestVerificationCode = async () => {
    if (!verificationState.characterName?.trim()) {
      setVerificationState({
        ...verificationState,
        error: t("errors.nameRequired"),
      });
      return;
    }

    setVerificationState({
      ...verificationState,
      isCodeRequesting: true, // Começa a requestar o código (inclui a busca de dados do char)
      error: null,
    });

    try {
      const { data: fetchedCharacterData } = await characterDataRefetch();
      if (fetchedCharacterData) {
        setCharacterExistsModal(true);
        setVerificationState((prevState) => ({
          ...prevState,
          isCodeRequesting: false,
        }));
      } else {
        const { data: oldCodeData } =
          await characterHasOldVerificationCode.refetch();

        if (oldCodeData?.code) {
          setVerificationState({
            ...verificationState,
            receivedCode: oldCodeData.code,
            isCodeRequesting: false,
            currentStep: 1,
          });
          setShowVerificationForm(true);
          return;
        }

        createVerificationCode.mutate(
          {
            email: session.data?.user?.email || "",
            characterName: verificationState.characterName.trim(),
          },
          {
            onSuccess: (data) => {
              setVerificationState({
                ...verificationState,
                verificationCode: "",
                receivedCode: data.code,
                isCodeRequesting: false,
                currentStep: 1,
              });
              setShowVerificationForm(true);
            },
            onError: (error) => {
              setVerificationState({
                ...verificationState,
                error: t(
                  `errors.${verificationErrorKey(error, "requestCodeFailed")}`,
                ),
                isCodeRequesting: false,
              });
            },
          },
        );
      }
    } catch {
      setVerificationState({
        ...verificationState,
        error: t("errors.requestCodeFailed"),
        isCodeRequesting: false,
      });
    }
  };

  const confirmAndRequestCode = async () => {
    setCharacterExistsModal(false);
    setVerificationState((prevState) => ({
      ...prevState,
      isCodeRequesting: true,
    }));

    const { data: oldCodeData } =
      await characterHasOldVerificationCode.refetch();

    if (oldCodeData?.code) {
      setVerificationState({
        ...verificationState,
        receivedCode: oldCodeData.code,
        isCodeRequesting: false,
        currentStep: 1,
      });
      setShowVerificationForm(true);
      return;
    }

    createVerificationCode.mutate(
      {
        email: session.data?.user?.email || "",
        characterName: verificationState.characterName?.trim() || "",
      },
      {
        onSuccess: (data) => {
          setVerificationState({
            ...verificationState,
            verificationCode: "",
            receivedCode: data.code,
            isCodeRequesting: false,
            currentStep: 1,
          });
          setShowVerificationForm(true);
        },
        onError: (error) => {
          setVerificationState({
            ...verificationState,
            error: t(
              `errors.${verificationErrorKey(error, "requestCodeFailed")}`,
            ),
            isCodeRequesting: false,
          });
        },
      },
    );
  };

  const updateVerificationCode = useUpdateVerificationCode();
  const queryClient = useQueryClient();
  const verifyCharacter = async () => {
    setVerificationState({
      ...verificationState,
      isVerifying: true,
      error: null,
    });

    updateVerificationCode.mutate(verificationState.receivedCode!, {
      onSuccess: (data) => {
        if (egg && data?.hatched) {
          // Keep the dialog open: the egg hatches in front of the player.
          setHatch({
            character: (verificationState.characterName ?? "").trim(),
          });
          track("pet_hatched", { species: egg.species });
        }
        setVerificationState({
          ...verificationState, // Keep existing state, but update specific fields
          verificationCode: "",
          isVerified: true,
          isVerifying: false,
          error: null,
          currentStep: 2,
          isCodeRequesting: false,
        });
        if (!(egg && data?.hatched)) setShowVerificationForm(false); // Hide the form after successful verification
        // The server just linked the verified character to this user; refetch
        // immediately instead of waiting for a window focus refetch.
        queryClient.invalidateQueries({
          queryKey: ["user", session.data?.user?.email || "", "characters"],
        });
        queryClient.invalidateQueries({ queryKey: PENDING_VERIFICATIONS_KEY });
      },
      onError: (error) => {
        setVerificationState({
          ...verificationState,
          isVerifying: false,
          error: t(
            `errors.${verificationErrorKey(error, "verificationFailed")}`,
          ),
        });
      },
    });
  };

  const resetVerification = () => {
    setVerificationState({
      characterName: "",
      verificationCode: "",
      receivedCode: null,
      isVerifying: false,
      isCodeRequesting: false,
      isVerified: false,
      error: null,
      currentStep: 0,
    });
    setShowVerificationForm(true); // Show the form when resetting to add another
  };

  const step = verificationState.currentStep;
  const crack: 0 | 1 | 2 | 3 = verificationState.isVerifying
    ? 3
    : copied && step === 1
      ? 2
      : step === 1
        ? 1
        : 0;
  const stepKey =
    step === 0 ? "firstStep" : step === 1 ? "secondStep" : "thirdStep";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 sm:px-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-1 pt-2">
        <div className="min-w-0">
          <h1
            className="font-display text-[clamp(34px,6vw,46px)] font-semibold leading-[1.1] tracking-[-0.025em] text-ink"
            style={DISPLAY_FONT}
          >
            {t("list.title")}
          </h1>
          <p className="mt-1 text-ink-2">
            {t("list.verifiedCount", {
              count: verifiedCharacters?.length ?? 0,
            })}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowVerificationForm(true)}
          className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full bg-brand px-5 text-[14px] font-semibold text-[#0d0e10] transition-[filter] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <Plus className="size-3.5" aria-hidden="true" />
          {t("list.add")}
        </button>
      </header>

      {/* Persistent post-verify confirmation with next steps */}
      {verificationState.isVerified && verificationState.characterName && (
        <div
          role="status"
          className="flex flex-col justify-between gap-4 rounded-[24px] bg-brand-tint px-5 py-4 sm:flex-row sm:items-center"
        >
          <div className="flex min-w-0 items-center gap-3">
            <CheckCircle
              className="size-5 shrink-0 text-brand-text"
              aria-hidden="true"
            />
            <p className="truncate text-[14px] font-medium text-brand-text">
              {t("success.message", {
                name: verificationState.characterName,
              })}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Link
              href={`/character/${verificationState.characterName}`}
              className={PRIMARY_BUTTON}
            >
              {t("success.viewCharacter")}
            </Link>
            <Link href="/dashboard/party" className={SECONDARY_BUTTON_ON_TINT}>
              {t("success.createParty")}
            </Link>
          </div>
        </div>
      )}

      {/* Grid */}
      {!loadingCharacters && charactersError ? (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-[24px] bg-paper-2 px-5 py-4 shadow-[var(--shadow)] sm:flex-row sm:items-center"
        >
          <p className="flex items-center gap-2.5 text-[14px] text-danger">
            <AlertCircle className="size-5 shrink-0" aria-hidden="true" />
            {t("errors.loadFailed")}
          </p>
          <button
            type="button"
            className={SECONDARY_BUTTON}
            onClick={() => refetchCharacters()}
          >
            {t("buttons.retry")}
          </button>
        </div>
      ) : (
        <CharacterGrid
          characters={verifiedCharacters ?? []}
          loading={loadingCharacters}
          onAdd={() => setShowVerificationForm(true)}
        />
      )}

      <PendingVerifications items={pendingVerifications ?? []} email={email} />

      {/* Verification Dialog */}
      <Dialog
        open={showVerificationForm}
        onOpenChange={setShowVerificationForm}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto overflow-x-hidden sm:max-w-[560px]">
          <DialogHeader className="pr-10">
            <DialogTitle className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
              {t("list.add")}
            </DialogTitle>
            <DialogDescription className="text-[14px] text-ink-2">
              {t("description")}
            </DialogDescription>
          </DialogHeader>

          <div className="flex min-w-0 flex-col gap-4">
            {egg && !hatch && (
              <VerifyEggPanel
                species={egg.species}
                name={egg.name}
                crack={crack}
              />
            )}
            {egg && hatch && (
              <HatchResult
                species={egg.species}
                name={egg.name}
                character={hatch.character}
                onContinue={() => {
                  setShowVerificationForm(false);
                  router.push("/dashboard");
                }}
              />
            )}
            {!hatch && <StepIndicator verificationState={verificationState} />}
            {!hatch && (
              <>
                <HowToVerify />

                <section
                  aria-labelledby="verify-step-title"
                  className="flex flex-col gap-4 rounded-[20px] bg-paper-3 p-4 sm:p-5"
                >
                  <div>
                    <h3
                      id="verify-step-title"
                      className="text-[18px] font-semibold tracking-[-0.02em] text-ink"
                    >
                      {t(`steps.${stepKey}.title`)}
                    </h3>
                    <p className="mt-1 text-[14px] text-ink-2">
                      {t(`steps.${stepKey}.description`)}
                    </p>
                  </div>

                  {verificationState.error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-[16px] bg-paper-2 px-4 py-3 text-[14px] text-danger"
                    >
                      <AlertCircle
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                      />
                      <p>{verificationState.error}</p>
                    </div>
                  )}

                  {verificationState.isVerified ? (
                    <div className="flex flex-col items-center gap-4 py-4">
                      <span className="inline-flex size-16 items-center justify-center rounded-full bg-brand-tint">
                        <CheckCircle
                          className="size-8 text-brand-text"
                          aria-hidden="true"
                        />
                      </span>
                      <p className="text-center text-[17px] font-medium text-ink">
                        {t("steps.thirdStep.successMessage")}
                      </p>
                    </div>
                  ) : (
                    <>
                      {step === 0 && (
                        <label
                          htmlFor="characterName"
                          className="flex flex-col gap-1.5"
                        >
                          <span className="text-[13px] text-ink-2">
                            {t("steps.firstStep.inputLabel")}
                          </span>
                          <Input
                            id="characterName"
                            placeholder={t("steps.firstStep.inputPlaceholder")}
                            value={verificationState.characterName}
                            onChange={handleCharacterNameChange}
                            disabled={verificationState.isCodeRequesting}
                            className="bg-paper-2"
                          />
                        </label>
                      )}

                      {step === 1 && (
                        <div className="flex flex-col gap-2">
                          <div>
                            <h4 className="text-[15px] font-medium text-ink">
                              {t("steps.secondStep.verificationCodeLabel")}
                            </h4>
                            <p className="mt-0.5 text-[13px] text-ink-2">
                              {t("steps.secondStep.verificationCodeDetails")}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <code className="min-w-0 flex-1 select-all break-all rounded-[20px] bg-paper-2 px-4 py-3 text-center font-mono text-[14px] tracking-[0.04em] text-ink sm:text-[16px]">
                              {verificationState.receivedCode}
                            </code>
                            <button
                              type="button"
                              aria-label={t("steps.secondStep.copyLabel")}
                              className="inline-flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-paper-2 text-ink shadow-[var(--shadow)] transition-colors hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                              onClick={() => {
                                navigator.clipboard.writeText(
                                  verificationState.receivedCode || "",
                                );
                                setCopied(true);
                                toast.info(
                                  t(
                                    "steps.secondStep.verificationCopiedMessage",
                                  ),
                                );
                              }}
                            >
                              <ClipboardIcon
                                className="size-5"
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </section>

                <div
                  className={cn(
                    "flex flex-wrap items-center gap-2",
                    step === 1 && !verificationState.isVerified
                      ? "justify-between"
                      : "justify-end",
                  )}
                >
                  {step === 1 && !verificationState.isVerified && (
                    <button
                      type="button"
                      onClick={() =>
                        setVerificationState({
                          ...verificationState,
                          currentStep: 0,
                        })
                      }
                      disabled={verificationState.isVerifying}
                      className={SECONDARY_BUTTON}
                    >
                      <ArrowLeft className="size-4" aria-hidden="true" />
                      {t("steps.secondStep.backButton")}
                    </button>
                  )}

                  {verificationState.isVerified ? (
                    <button
                      type="button"
                      onClick={resetVerification}
                      className={PRIMARY_BUTTON}
                    >
                      <UserCheck className="size-4" aria-hidden="true" />
                      {t("steps.thirdStep.button2Label")}
                    </button>
                  ) : (
                    <>
                      {step === 0 && (
                        <button
                          type="button"
                          onClick={requestVerificationCode}
                          disabled={
                            verificationState.isCodeRequesting ||
                            !verificationState.characterName
                          }
                          className={PRIMARY_BUTTON}
                        >
                          {verificationState.isCodeRequesting ? (
                            <>
                              <Loader2
                                className="size-4 animate-spin"
                                aria-hidden="true"
                              />
                              {t("buttons.requestingCode")}
                            </>
                          ) : (
                            t("steps.firstStep.buttonLabel")
                          )}
                        </button>
                      )}

                      {step === 1 && (
                        <button
                          type="button"
                          onClick={verifyCharacter}
                          disabled={verificationState.isVerifying}
                          className={PRIMARY_BUTTON}
                        >
                          {verificationState.isVerifying ? (
                            <>
                              <Loader2
                                className="size-4 animate-spin"
                                aria-hidden="true"
                              />
                              {t("buttons.verifyingButtonLabel")}
                            </>
                          ) : (
                            t("steps.secondStep.buttonLabel")
                          )}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* characterExistsModal */}
      {characterExistsModal && (
        <Dialog
          open={characterExistsModal}
          onOpenChange={setCharacterExistsModal}
        >
          <DialogContent className="sm:max-w-[440px]">
            <DialogHeader className="pr-10">
              <DialogTitle className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
                {t("confirmCharacterDialog.title")}
              </DialogTitle>
              <DialogDescription className="text-[14px] text-ink-2">
                {t("confirmCharacterDialog.description")}
              </DialogDescription>
            </DialogHeader>
            {characterData && (
              <dl className="flex flex-col gap-1 text-[14px]">
                {[
                  [t("confirmCharacterDialog.name"), characterData.name],
                  [
                    t("confirmCharacterDialog.vocation"),
                    characterData.vocation,
                  ],
                  [
                    t("confirmCharacterDialog.level"),
                    formatNumber(characterData.level, locale),
                  ],
                  [t("confirmCharacterDialog.world"), characterData.world],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-4 rounded-[14px] px-4 py-2.5 odd:bg-paper-3"
                  >
                    <dt className="text-ink-2">{label}</dt>
                    <dd className="font-medium text-ink [font-variant-numeric:tabular-nums]">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            <button
              type="button"
              onClick={confirmAndRequestCode}
              disabled={createVerificationCode.isPending}
              className={cn(PRIMARY_BUTTON, "w-full")}
            >
              {createVerificationCode.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  {t("buttons.requestingCode")}
                </>
              ) : (
                t("confirmCharacterDialog.confirm")
              )}
            </button>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
