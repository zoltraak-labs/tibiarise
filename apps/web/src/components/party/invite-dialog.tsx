"use client";

import { CheckIcon, CopyIcon, LinkIcon } from "@phosphor-icons/react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getInviteLink } from "@/app/actions/party.actions";

interface InviteDialogProps {
  partyId: string;
  partyName: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function InviteDialog({
  partyId,
  partyName,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: InviteDialogProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const locale = useLocale();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen =
    controlledOnOpenChange !== undefined
      ? controlledOnOpenChange
      : setInternalOpen;

  const [inviteLink, setInviteLink] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleOpen = useCallback(
    async (isOpen: boolean) => {
      setOpen(isOpen);
      if (isOpen && !inviteLink) {
        setLoading(true);
        try {
          const result = await getInviteLink(partyId);
          if (!result.ok) {
            toast.error(t("inviteError"));
            return;
          }
          const link = `${window.location.origin}/${locale}/dashboard/party/invite/${result.data.inviteCode}`;
          setInviteLink(link);
        } catch {
          toast.error(t("inviteError"));
        } finally {
          setLoading(false);
        }
      }
    },
    [inviteLink, locale, partyId, setOpen, t],
  );

  useEffect(() => {
    if (controlledOpen && !inviteLink) {
      handleOpen(true);
    }
  }, [controlledOpen, handleOpen, inviteLink]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    toast.success(t("inviteCopied"));
    setTimeout(() => setCopied(false), 2000);
  };

  const showTrigger = controlledOpen === undefined;

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      {showTrigger && (
        <DialogTrigger asChild>
          <button
            type="button"
            className="inline-flex h-11 items-center gap-1.5 rounded-full bg-paper-3 px-3.5 text-[13px] text-ink transition-colors hover:bg-paper-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand sm:h-9"
          >
            <LinkIcon size={14} />
            {t("panel.invite")}
          </button>
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader className="mb-4 mt-4">
          <DialogTitle className="text-2xl font-sans font-medium">
            {t("invite.title")}
          </DialogTitle>
          <DialogDescription className="text-ink-3">
            {t("invite.description", { name: partyName })}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center p-8">
            <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex gap-2">
              <Input
                value={inviteLink}
                readOnly
                aria-label={t("invite.title")}
                className="text-sm"
              />
              <Button
                onClick={handleCopy}
                aria-label={t("invite.copyLink")}
                variant="outline"
                size="icon"
                className="shrink-0 rounded-lg"
              >
                {copied ? (
                  <CheckIcon size={16} className="text-success" />
                ) : (
                  <CopyIcon size={16} />
                )}
              </Button>
            </div>
            <p className="text-xs text-ink-3">{t("invite.instructions")}</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
