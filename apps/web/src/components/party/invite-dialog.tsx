"use client";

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
import { CheckIcon, CopyIcon, LinkIcon } from "lucide-react";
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
          const link = `${window.location.origin}/${locale}/dashboard/party/invite/${result.inviteCode}`;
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
          <Button
            variant="outline"
            size="sm"
            className="rounded-lg border-primary/20 hover:bg-primary/5 hover:text-primary"
          >
            <LinkIcon size={14} className="mr-2" />
            {t("buttons.invite")}
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-[425px] bg-paper text-ink p-6 sm:rounded-xl border border-border">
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
                className="bg-paper border-border rounded-lg text-sm"
              />
              <Button
                onClick={handleCopy}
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
