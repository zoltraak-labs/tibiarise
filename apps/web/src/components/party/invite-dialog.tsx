"use client";

import { getInviteLink } from "@/app/actions/party.actions";
import { Button } from "@tibiarise/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@tibiarise/ui";
import { Input } from "@tibiarise/ui";
import { CheckIcon, CopyIcon, LinkIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useEffect } from "react";
import { toast } from "sonner";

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
  const setOpen = controlledOnOpenChange !== undefined ? controlledOnOpenChange : setInternalOpen;
  
  const [inviteLink, setInviteLink] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleOpen = async (isOpen: boolean) => {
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
  };

  useEffect(() => {
    if (controlledOpen && !inviteLink) {
      handleOpen(true);
    }
  }, [controlledOpen]);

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
      <DialogContent className="sm:max-w-[425px] bg-card text-card-foreground p-6 sm:rounded-xl border border-border">
        <DialogHeader className="mb-4 mt-4">
          <DialogTitle className="text-2xl font-sans font-medium">
            {t("invite.title")}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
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
                className="bg-background border-border rounded-lg text-sm"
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
            <p className="text-xs text-muted-foreground">
              {t("invite.instructions")}
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
