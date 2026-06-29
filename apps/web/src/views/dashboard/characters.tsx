"use client";

import { Alert, AlertDescription } from "@tibiarise/ui";
import { Button } from "@tibiarise/ui";
import {
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@tibiarise/ui";
import { Dialog, DialogContent, DialogTitle } from "@tibiarise/ui";
import { Input } from "@tibiarise/ui";
import { HowToVerify } from "@/components/verify-characters/how-to-verify";
import { StepIndicator } from "@/components/verify-characters/step-indicator";
import { useGetCharacterDataByName } from "@/queries/character-data.queries";
import { useGetUserCharacters } from "@/queries/user-data.query";
import {
  useCheckVerificationCode,
  useCreateVerificationCode,
  useUpdateVerificationCode,
} from "@/queries/verify-character.queries";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  ClipboardIcon,
  Loader2,
  Plus,
  UserCheck,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import React, { useState } from "react";
import { toast } from "sonner";
import { Link } from "@/i18n/routing";
import { CharacterGrid } from "@/components/dashboard/character-grid";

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

export const CharactersView: React.FC = () => {
  const t = useTranslations("Dashboard.VerifyCharacterPage");
  const session = useSession();
  const [verificationState, setVerificationState] =
    useState<CharacterVerificationState>({
      characterName: "",
      verificationCode: "",
      receivedCode: null,
      isVerifying: false,
      isCodeRequesting: false,
      isVerified: false,
      error: null,
      currentStep: 0,
    });

  const [characterExistsModal, setCharacterExistsModal] = useState(false);
  const [showVerificationForm, setShowVerificationForm] = useState(false);

  const { data: verifiedCharacters, isLoading: loadingCharacters } =
    useGetUserCharacters(session.data?.user?.email || "");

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
        error: "Please enter a character name",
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
                error: error.message || "Failed to get verification code",
                isCodeRequesting: false,
              });
            },
          },
        );
      }
    } catch (error: any) {
      setVerificationState({
        ...verificationState,
        error: error.message || "Failed to fetch character data",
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
            error: error.message || "Failed to get verification code",
            isCodeRequesting: false,
          });
        },
      },
    );
  };

  const updateVerificationCode = useUpdateVerificationCode();
  const verifyCharacter = async () => {
    setVerificationState({
      ...verificationState,
      isVerifying: true,
      error: null,
    });

    updateVerificationCode.mutate(verificationState.receivedCode!, {
      onSuccess: (data) => {
        setVerificationState({
          ...verificationState, // Keep existing state, but update specific fields
          verificationCode: "",
          isVerified: true,
          isVerifying: false,
          error: null,
          currentStep: 2,
          isCodeRequesting: false,
        });
        setShowVerificationForm(false); // Hide the form after successful verification
      },
      onError: (error) => {
        setVerificationState({
          ...verificationState,
          isVerifying: false,
          error: t("errors.verificationFailed"),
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

  return (
    <div className="px-8 py-6">
      {/* Breadcrumb */}
      <div className="font-mono text-[11px] text-muted-foreground mb-3 flex items-center gap-1.5">
        <Link href="/" className="text-sage hover:underline">Home</Link>
        <span>›</span>
        <span>Meus Personagens</span>
      </div>

      {/* Header */}
      <div className="flex justify-between items-end mb-7">
        <div>
          <h1 className="text-[30px] font-medium tracking-[-0.03em] text-foreground leading-tight mb-1">
            Meus Personagens
          </h1>
          <p className="font-mono text-[12px] text-muted-foreground">
            {verifiedCharacters?.length ?? 0} personagens verificados.
          </p>
        </div>
        <Button
          onClick={() => setShowVerificationForm(true)}
          className="font-sans text-[13px] font-medium bg-foreground text-background rounded-[var(--radius-sm)] px-5 py-2.5 flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          Adicionar Personagem
        </Button>
      </div>

      {/* Grid */}
      <CharacterGrid
        characters={verifiedCharacters ?? []}
        loading={loadingCharacters}
        onAdd={() => setShowVerificationForm(true)}
      />

      {/* Verification Dialog */}
      <Dialog open={showVerificationForm} onOpenChange={setShowVerificationForm}>
        <DialogContent className="max-w-xl">
          <DialogTitle>Adicionar Personagem</DialogTitle>
          
          <div className="mt-4 space-y-6">
            <HowToVerify />
            <div className="w-full my-4">
              <StepIndicator verificationState={verificationState} />
            </div>

            <div className="w-full border border-border bg-card rounded-xl overflow-hidden mt-6">
              <CardHeader className="bg-muted/20 border-b border-border">
                <CardTitle className="text-xl">
                  {verificationState.currentStep === 0 && t("steps.firstStep.title")}
                  {verificationState.currentStep === 1 && t("steps.secondStep.title")}
                  {verificationState.currentStep === 2 && t("steps.thirdStep.title")}
                </CardTitle>
                <CardDescription>
                  {verificationState.currentStep === 0 &&
                    t("steps.firstStep.description")}
                  {verificationState.currentStep === 1 &&
                    t("steps.secondStep.description")}
                  {verificationState.currentStep === 2 &&
                    t("steps.thirdStep.description")}
                </CardDescription>
              </CardHeader>

              <CardContent className="p-6 md:p-8">
                {verificationState.error && (
                  <Alert variant="destructive" className="mb-6 rounded-xl">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{verificationState.error}</AlertDescription>
                  </Alert>
                )}

                {verificationState.isVerified ? (
                  <div className="flex flex-col items-center py-6">
                    <div className="h-20 w-20 rounded-full bg-success/10 flex items-center justify-center mb-6">
                      <CheckCircle className="h-10 w-10 text-success" />
                    </div>
                    <p className="text-center text-xl font-medium text-foreground">
                      {t("steps.thirdStep.successMessage")}
                    </p>
                  </div>
                ) : (
                  <>
                    {verificationState.currentStep === 0 && (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <label
                            htmlFor="characterName"
                            className="text-sm font-medium ml-1"
                          >
                            {t("steps.firstStep.inputLabel")}
                          </label>
                          <Input
                            id="characterName"
                            placeholder={t("steps.firstStep.inputPlaceholder")}
                            value={verificationState.characterName}
                            onChange={handleCharacterNameChange}
                            disabled={verificationState.isCodeRequesting}
                            className="h-12 rounded-xl bg-background/50 border-border/50"
                          />
                        </div>
                      </div>
                    )}

                    {verificationState.currentStep === 1 && (
                      <div className="space-y-4">
                        <div className="bg-primary/5 border border-primary/20 rounded-xl p-6 space-y-4">
                          <div className="space-y-2">
                            <h4 className="font-medium text-foreground">
                              {t("steps.secondStep.verificationCodeLabel")}
                            </h4>
                            <p className="text-sm text-muted-foreground">
                              {t("steps.secondStep.verificationCodeDetails")}
                            </p>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="flex-1 bg-background border border-border rounded-xl p-4 text-center font-mono text-xl tracking-widest select-all">
                              {verificationState.receivedCode}
                            </div>
                            <Button
                              size="icon"
                              className="h-14 w-14 rounded-xl shrink-0"
                              onClick={() => {
                                navigator.clipboard.writeText(
                                  verificationState.receivedCode || "",
                                );
                                toast.info(
                                  t("steps.secondStep.verificationCopiedMessage"),
                                );
                              }}
                            >
                              <ClipboardIcon className="h-5 w-5" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </CardContent>

              <CardFooter
                className={`bg-muted/20 border-t border-border/50 p-6 flex ${
                  verificationState.currentStep === 1
                    ? "justify-between"
                    : "justify-end"
                }`}
              >
                {verificationState.currentStep === 1 && (
                  <Button
                    variant="ghost"
                    onClick={() =>
                      setVerificationState({ ...verificationState, currentStep: 0 })
                    }
                    disabled={verificationState.isVerifying}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    {t("steps.secondStep.backButton")}
                  </Button>
                )}

                {verificationState.isVerified ? (
                  <Button
                    onClick={resetVerification}
                    className="rounded-xl h-12 px-8"
                  >
                    <UserCheck className="mr-2 h-4 w-4" />
                    Verify Another Character
                  </Button>
                ) : (
                  <>
                    {verificationState.currentStep === 0 && (
                      <Button
                        onClick={requestVerificationCode}
                        disabled={
                          verificationState.isCodeRequesting ||
                          !verificationState.characterName
                        }
                        className="rounded-xl h-12 px-8 transition-all duration-300"
                      >
                        {verificationState.isCodeRequesting ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            {t("buttons.requestingCode")}
                          </>
                        ) : (
                          t("steps.firstStep.buttonLabel")
                        )}
                      </Button>
                    )}

                    {verificationState.currentStep === 1 && (
                      <Button
                        onClick={verifyCharacter}
                        disabled={verificationState.isVerifying}
                        className="rounded-xl h-12 px-8 transition-all duration-300"
                      >
                        {verificationState.isVerifying ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            {t("buttons.verifyingButtonLabel")}
                          </>
                        ) : (
                          t("steps.secondStep.buttonLabel")
                        )}
                      </Button>
                    )}
                  </>
                )}
              </CardFooter>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* characterExistsModal */}
      {characterExistsModal && (
        <Dialog
          open={characterExistsModal}
          onOpenChange={setCharacterExistsModal}
        >
          <DialogContent className="sm:rounded-[2rem]">
            <DialogTitle>{t("confirmCharacterDialog.title")}</DialogTitle>
            <div className="py-4">
              <p className="text-muted-foreground mb-4">
                {t("confirmCharacterDialog.description")}
              </p>
              {characterData && (
                <div className="bg-muted/50 p-4 rounded-xl border border-border/50 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Name:</span>
                    <span className="font-medium">{characterData.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Vocation:</span>
                    <span className="font-medium">
                      {characterData.vocation}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Level:</span>
                    <span className="font-medium">{characterData.level}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">World:</span>
                    <span className="font-medium">{characterData.world}</span>
                  </div>
                </div>
              )}
            </div>
            <Button
              onClick={confirmAndRequestCode}
              disabled={createVerificationCode.isPending}
              className="w-full rounded-xl h-12"
            >
              {createVerificationCode.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t("buttons.requestingCode")}
                </>
              ) : (
                t("confirmCharacterDialog.confirm")
              )}
            </Button>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
