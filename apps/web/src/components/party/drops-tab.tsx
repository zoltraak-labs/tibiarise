"use client";

import {
  CalendarIcon,
  DiamondIcon as GemIcon,
  MapPinIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon as Trash2Icon,
  UserIcon,
} from "@phosphor-icons/react";
import {
  Button,
  Calendar,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@tibiarise/ui";
import { format } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import {
  deleteDrop,
  toggleDropSold,
  updateDrop,
} from "@/app/actions/party.actions";
import { cn } from "@/lib/utils";
import {
  createPartyDrop,
  PartyDropCreateError,
  type PartyMember,
  useInvalidatePartyData,
  usePartyDrops,
  useSearchItems,
} from "@/queries/party.queries";

type AddDropError = "validation" | "unauthorized" | "forbidden" | "internal";

interface DropsTabProps {
  partyId: string;
  period?: string;
  members?: PartyMember[];
}

export function DropsTab({ partyId, period, members = [] }: DropsTabProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const locale = useLocale();
  const { data: drops, isLoading } = usePartyDrops(partyId, period);
  const { invalidateAll } = useInvalidatePartyData();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [itemSearch, setItemSearch] = useState("");
  const [selectedItem, setSelectedItem] = useState<{
    name: string;
  } | null>(null);
  const [quantity, setQuantity] = useState("1");
  const [value, setValue] = useState("");
  const [sold, setSold] = useState(false);
  const [source, setSource] = useState("");
  const [characterName, setCharacterName] = useState<string>("");
  const [currency, setCurrency] = useState<"GOLD" | "TIBIA_COIN">("GOLD");
  const [loading, setLoading] = useState(false);
  const [addError, setAddError] = useState<AddDropError | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingDrop, setEditingDrop] = useState<{
    id: string;
    itemName: string;
    quantity: number;
    value: string;
    sold: boolean;
    source: string;
    currency: "GOLD" | "TIBIA_COIN";
    droppedAt: Date;
  } | null>(null);

  const [date, setDate] = useState<Date | undefined>(new Date());
  const [editDate, setEditDate] = useState<Date | undefined>(new Date());

  const { data: searchResults } = useSearchItems(itemSearch);

  const handleSelectItem = (item: { name: string }) => {
    setSelectedItem(item);
    setItemSearch(item.name);
    setShowSuggestions(false);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem && !itemSearch) return;

    setLoading(true);
    setAddError(null);
    try {
      await createPartyDrop(partyId, {
        itemName: selectedItem?.name || itemSearch,
        quantity: parseInt(quantity, 10) || 1,
        value: value.replace(/,/g, "") || "0",
        sold,
        source,
        currency,
        droppedAt: date ? date.toISOString() : new Date().toISOString(),
        characterName: characterName || undefined,
      });
      toast.success(t("drops.addSuccess"));
      invalidateAll(partyId);
      setDialogOpen(false);
      setItemSearch("");
      setSelectedItem(null);
      setQuantity("1");
      setValue("");
      setSold(false);
      setSource("");
      setCharacterName("");
      setCurrency("GOLD");
      setDate(new Date());
      setAddError(null);
    } catch (error) {
      console.error("Failed to create party drop", error);
      if (error instanceof PartyDropCreateError) {
        if (error.code === "VALIDATION_ERROR") setAddError("validation");
        else if (
          error.code === "UNAUTHORIZED" ||
          error.code === "USER_NOT_FOUND"
        )
          setAddError("unauthorized");
        else if (error.code === "FORBIDDEN") setAddError("forbidden");
        else setAddError("internal");
      } else {
        setAddError("internal");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (dropId: string) => {
    try {
      const result = await deleteDrop(dropId);
      if (!result.ok) {
        toast.error(t("drops.deleteError"));
        return;
      }
      toast.success(t("drops.deleteSuccess"));
      invalidateAll(partyId);
    } catch {
      toast.error(t("drops.deleteError"));
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDrop) return;

    setLoading(true);
    try {
      const result = await updateDrop(editingDrop.id, {
        quantity: editingDrop.quantity,
        value: parseInt(editingDrop.value.replace(/,/g, ""), 10) || 0,
        sold: editingDrop.sold,
        source: editingDrop.source,
        currency: editingDrop.currency,
        droppedAt: editDate ? editDate.toISOString() : undefined,
      });
      if (!result.ok) {
        toast.error(t("drops.updateError"));
        return;
      }
      toast.success(t("drops.updateSuccess"));
      invalidateAll(partyId);
      setEditDialogOpen(false);
      setEditingDrop(null);
    } catch {
      toast.error(t("drops.updateError"));
    } finally {
      setLoading(false);
    }
  };

  const handleEditClick = (drop: any) => {
    setEditingDrop({
      id: drop.id,
      itemName: drop.itemName,
      quantity: drop.quantity,
      value: drop.value.toString(),
      sold: drop.sold,
      source: drop.source || "",
      currency: drop.currency || "GOLD",
      droppedAt: new Date(drop.droppedAt),
    });
    setEditDate(new Date(drop.droppedAt));
    setEditDialogOpen(true);
  };

  const handleToggleSold = async (dropId: string) => {
    try {
      const result = await toggleDropSold(dropId);
      if (!result.ok) {
        toast.error(t("drops.statusUpdateError"));
        return;
      }
      toast.success(t("drops.statusUpdated"));
      invalidateAll(partyId);
    } catch {
      toast.error(t("drops.statusUpdateError"));
    }
  };

  const formatGold = (value: string) => {
    const num = parseInt(value, 10);
    if (Number.isNaN(num)) return "0";
    return num.toLocaleString(locale);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="animate-spin h-8 w-8 border-2 border-ink border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Dialog
          open={dialogOpen}
          onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) setAddError(null);
          }}
        >
          <DialogTrigger asChild>
            <button className="inline-flex items-center gap-1.5 bg-ink text-paper font-sans text-[13px] font-medium rounded-sm px-4 py-2 cursor-pointer transition-opacity hover:opacity-90">
              <PlusIcon size={14} />
              {t("drops.addButton")}
            </button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader className="mb-4 mt-4">
              <DialogTitle className="text-2xl font-sans font-medium">
                {t("drops.addTitle")}
              </DialogTitle>
              <DialogDescription className="text-ink-3">
                {t("drops.addDescription")}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="space-y-2 relative">
                <Label>{t("drops.itemLabel")}</Label>
                <Input
                  value={itemSearch}
                  onChange={(e) => {
                    setItemSearch(e.target.value);
                    setSelectedItem(null);
                    setShowSuggestions(true);
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  placeholder={t("drops.itemPlaceholder")}
                  required
                />
                {showSuggestions &&
                  searchResults &&
                  searchResults.length > 0 && (
                    <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-paper-2 border border-border rounded-lg max-h-48 overflow-y-auto">
                      {searchResults.map((item) => (
                        <Button
                          key={item.name}
                          type="button"
                          onClick={() => handleSelectItem(item)}
                          className="w-full text-left px-3 py-2 hover:bg-accent/50 text-sm transition-colors"
                        >
                          {item.name}
                        </Button>
                      ))}
                    </div>
                  )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("drops.quantityLabel")}</Label>
                  <Input
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t("drops.valueLabel")}</Label>
                  <Input
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="0"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>{t("drops.currencyLabel")}</Label>
                <Select
                  value={currency}
                  onValueChange={(v) => setCurrency(v as "GOLD" | "TIBIA_COIN")}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>Currency</SelectLabel>
                      <SelectItem value="GOLD">Gold</SelectItem>
                      <SelectItem value="TIBIA_COIN">Tibia Coin</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              {members.length > 0 && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5">
                    <UserIcon size={13} className="text-ink-3" />
                    Dropped by
                  </Label>
                  <Select
                    value={characterName || "__none__"}
                    onValueChange={(v) =>
                      setCharacterName(v === "__none__" ? "" : v)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select character (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">— None —</SelectItem>
                      {members.map((m) => (
                        <SelectItem key={m.id} value={m.character.name}>
                          {m.character.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-2">
                <Label>{t("drops.sourceLabel")}</Label>
                <div className="relative">
                  <MapPinIcon
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3"
                    size={16}
                  />
                  <Input
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    placeholder={t("drops.sourcePlaceholder")}
                    className="pl-10"
                  />
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="sold"
                  checked={sold}
                  onCheckedChange={(checked) => setSold(checked as boolean)}
                />
                <Label htmlFor="sold" className="cursor-pointer">
                  {t("drops.sold")}
                </Label>
              </div>
              <div className="space-y-2">
                <Label>{t("drops.dateLabel")}</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant={"outline"}
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !date && "text-ink-3",
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {date ? format(date, "PPP") : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={date}
                      onSelect={setDate}
                      initialFocus
                      disabled={(date) =>
                        date > new Date() || date < new Date("1900-01-01")
                      }
                    />
                  </PopoverContent>
                </Popover>
              </div>
              {addError && (
                <div
                  role="alert"
                  className="rounded-sm border border-terra/30 bg-terra-light px-3 py-2 text-[12px] text-terra"
                >
                  {t(`drops.addErrors.${addError}`)}
                </div>
              )}
              <Button
                type="submit"
                disabled={loading || (!selectedItem && !itemSearch)}
                className="w-full rounded-lg py-5"
              >
                {loading ? t("drops.adding") : t("drops.addButton")}
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader className="mb-4 mt-4">
              <DialogTitle className="text-2xl font-sans font-medium">
                {t("drops.editTitle")}
              </DialogTitle>
              <DialogDescription className="text-ink-3">
                {t("drops.editDescription")}
              </DialogDescription>
            </DialogHeader>
            {editingDrop && (
              <form onSubmit={handleUpdate} className="space-y-4">
                <div className="space-y-2">
                  <Label>{t("drops.itemLabel")}</Label>
                  <Input
                    value={editingDrop.itemName}
                    disabled
                    className="opacity-70"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{t("drops.quantityLabel")}</Label>
                    <Input
                      type="number"
                      min="1"
                      value={editingDrop.quantity}
                      onChange={(e) =>
                        setEditingDrop({
                          ...editingDrop,
                          quantity: parseInt(e.target.value, 10) || 0,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("drops.valueLabel")}</Label>
                    <Input
                      value={editingDrop.value}
                      onChange={(e) =>
                        setEditingDrop({
                          ...editingDrop,
                          value: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>{t("drops.currencyLabel")}</Label>
                  <Select
                    value={editingDrop.currency}
                    onValueChange={(v) =>
                      setEditingDrop({
                        ...editingDrop,
                        currency: v as "GOLD" | "TIBIA_COIN",
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select currency" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel>Currency</SelectLabel>
                        <SelectItem value="GOLD">Gold</SelectItem>
                        <SelectItem value="TIBIA_COIN">Tibia Coin</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("drops.sourceLabel")}</Label>
                  <div className="relative">
                    <MapPinIcon
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3"
                      size={16}
                    />
                    <Input
                      value={editingDrop.source}
                      onChange={(e) =>
                        setEditingDrop({
                          ...editingDrop,
                          source: e.target.value,
                        })
                      }
                      placeholder={t("drops.sourcePlaceholder")}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="edit-sold"
                    checked={editingDrop.sold}
                    onCheckedChange={(checked) =>
                      setEditingDrop({
                        ...editingDrop,
                        sold: checked as boolean,
                      })
                    }
                  />
                  <Label htmlFor="edit-sold" className="cursor-pointer">
                    {t("drops.sold")}
                  </Label>
                </div>
                <div className="space-y-2">
                  <Label>{t("drops.dateLabel")}</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !editDate && "text-ink-3",
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {editDate ? (
                          format(editDate, "PPP")
                        ) : (
                          <span>Pick a date</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={editDate}
                        onSelect={setEditDate}
                        initialFocus
                        disabled={(date) =>
                          date > new Date() || date < new Date("1900-01-01")
                        }
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg py-5"
                >
                  {loading ? t("drops.updating") : t("drops.updateButton")}
                </Button>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>

      {!drops || drops.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 border border-dashed border-border rounded-md bg-paper-2">
          <GemIcon className="h-8 w-8 text-ink-4 mb-3" />
          <p className="font-mono text-[12px] text-ink-3">
            {t("drops.noDrops")}
          </p>
        </div>
      ) : (
        <div className="bg-paper-2 border border-border rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <Table className="w-full text-sm">
              <TableHeader>
                <TableRow className="bg-paper-3 border-b border-border">
                  <TableHead className="px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.09em] text-ink-4">
                    {t("drops.table.item")}
                  </TableHead>
                  <TableHead className="px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.09em] text-ink-4 text-right">
                    {t("drops.table.quantity")}
                  </TableHead>
                  <TableHead className="px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.09em] text-ink-4 text-right">
                    {t("drops.table.value")}
                  </TableHead>
                  <TableHead className="px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.09em] text-ink-4 text-right">
                    {t("drops.table.total")}
                  </TableHead>
                  <TableHead className="px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.09em] text-ink-4">
                    Dropped by
                  </TableHead>
                  <TableHead className="px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.09em] text-ink-4">
                    {t("drops.table.status")}
                  </TableHead>
                  <TableHead className="px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.09em] text-ink-4">
                    {t("drops.table.date")}
                  </TableHead>
                  <TableHead className="px-4 py-2.5 w-[56px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {drops.map((d) => (
                  <TableRow
                    key={d.id}
                    className={`border-b border-border hover:bg-paper-3 transition-colors ${d.sold ? "opacity-60" : ""}`}
                  >
                    <TableCell className="px-4 py-3">
                      <div
                        className={`text-[13px] font-medium text-ink ${d.sold ? "line-through" : ""}`}
                      >
                        {d.itemName}
                      </div>
                      {d.source && (
                        <div className="flex items-center gap-1 font-mono text-[10px] text-ink-4 mt-0.5">
                          <MapPinIcon size={9} />
                          {d.source}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right font-mono text-[12px] text-ink-3">
                      {d.quantity}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right font-mono text-[12px] text-ink-2">
                      {formatGold(d.value)}
                      {d.currency === "TIBIA_COIN" ? " TC" : ""}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right font-mono text-[12px] font-medium text-ink">
                      {(BigInt(d.quantity) * BigInt(d.value)).toLocaleString(
                        locale,
                      )}
                      {d.currency === "TIBIA_COIN" ? " TC" : ""}
                    </TableCell>
                    <TableCell className="px-4 py-3 font-mono text-[12px] text-ink-4">
                      {d.characterName ? (
                        <span className="flex items-center gap-1">
                          <UserIcon size={11} className="flex-shrink-0" />
                          {d.characterName}
                        </span>
                      ) : (
                        <span>—</span>
                      )}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleSold(d.id)}
                        className="font-mono text-[10px] font-medium bg-paper-3 text-ink-3 border border-border px-[9px] py-[3px] rounded-full hover:border-border-strong transition-colors cursor-pointer"
                      >
                        {d.sold ? t("drops.sold") : t("drops.unsold")}
                      </button>
                    </TableCell>
                    <TableCell className="px-4 py-3 font-mono text-[11px] text-ink-3">
                      {new Date(d.droppedAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleEditClick(d)}
                          className="text-ink-4 hover:text-ink-2 transition-colors p-1 cursor-pointer"
                        >
                          <PencilIcon size={13} />
                        </button>
                        <button
                          onClick={() => handleDelete(d.id)}
                          className="text-ink-4 hover:text-ink-2 transition-colors p-1 cursor-pointer"
                        >
                          <Trash2Icon size={13} />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
