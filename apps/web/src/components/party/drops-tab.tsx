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
  Calendar,
  Checkbox,
  Chip,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  EmptyState,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  SoftTable,
  SoftTableBody,
  SoftTableCell,
  SoftTableHead,
  SoftTableHeaderCell,
  SoftTableRow,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import {
  deleteDrop,
  toggleDropSold,
  updateDrop,
} from "@/app/actions/party.actions";
import { type AppLocale, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  createPartyDrop,
  PartyDropCreateError,
  type PartyMember,
  useInvalidatePartyData,
  usePartyDrops,
  useSearchItems,
} from "@/queries/party.queries";
import { formatShortDate } from "./party-format";

const FIELD_LABEL = "text-[13px] text-ink-2";
const PRIMARY_BUTTON =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-brand px-5 text-[14px] font-semibold text-[#0d0e10] transition-[filter] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60";
const ICON_BUTTON =
  "inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-paper-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

type AddDropError = "validation" | "unauthorized" | "forbidden" | "internal";

interface DropsTabProps {
  partyId: string;
  period?: string;
  members?: PartyMember[];
}

export function DropsTab({ partyId, period, members = [] }: DropsTabProps) {
  const t = useTranslations("Dashboard.PartyTrackerPage");
  const locale = useLocale() as AppLocale;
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
        // Sent as a digit string: gold values can exceed Number precision.
        value: editingDrop.value.replace(/\D/g, "") || "0",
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
    return formatNumber(num, locale);
  };

  const currencyField = (
    current: "GOLD" | "TIBIA_COIN",
    onChange: (value: "GOLD" | "TIBIA_COIN") => void,
    id: string,
  ) => (
    <div className="flex flex-col gap-1.5">
      <span id={id} className={FIELD_LABEL}>
        {t("drops.currencyLabel")}
      </span>
      <Select
        value={current}
        onValueChange={(v) => onChange(v as "GOLD" | "TIBIA_COIN")}
      >
        <SelectTrigger aria-labelledby={id}>
          <SelectValue placeholder={t("drops.currencyLabel")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="GOLD">{t("drops.gold")}</SelectItem>
          <SelectItem value="TIBIA_COIN">{t("drops.tibiaCoin")}</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );

  const sourceField = (
    current: string,
    onChange: (value: string) => void,
    id: string,
  ) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={FIELD_LABEL}>
        {t("drops.sourceLabel")}
      </label>
      <div className="relative">
        <MapPinIcon
          className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-2"
          size={16}
          aria-hidden="true"
        />
        <Input
          id={id}
          value={current}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t("drops.sourcePlaceholder")}
          className="pl-10"
        />
      </div>
    </div>
  );

  const soldField = (
    checked: boolean,
    onChange: (value: boolean) => void,
    id: string,
  ) => (
    <label
      htmlFor={id}
      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-full bg-paper-3 px-4 text-[14px] text-ink"
    >
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(value) => onChange(value as boolean)}
      />
      {t("drops.sold")}
    </label>
  );

  const dateField = (
    current: Date | undefined,
    onChange: (value: Date | undefined) => void,
    id: string,
  ) => (
    <div className="flex flex-col gap-1.5">
      <span id={id} className={FIELD_LABEL}>
        {t("drops.dateLabel")}
      </span>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-labelledby={id}
            aria-describedby={`${id}-value`}
            className={cn(
              "flex h-11 w-full cursor-pointer items-center gap-2 rounded-full bg-paper-3 px-4 text-left text-[14px] transition-colors hover:bg-paper-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
              current ? "text-ink" : "text-ink-2",
            )}
          >
            <CalendarIcon className="size-4 text-ink-2" aria-hidden="true" />
            <span id={`${id}-value`}>
              {current ? formatShortDate(current, locale) : t("drops.pickDate")}
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={current}
            onSelect={onChange}
            initialFocus
            disabled={(date) =>
              date > new Date() || date < new Date("1900-01-01")
            }
          />
        </PopoverContent>
      </Popover>
    </div>
  );

  if (isLoading) {
    return (
      <div aria-busy="true" className="flex flex-col gap-4">
        <Skeleton className="ml-auto h-11 w-48 rounded-full" />
        <Skeleton className="h-[320px] rounded-[28px]" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Dialog
          open={dialogOpen}
          onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) setAddError(null);
          }}
        >
          <DialogTrigger asChild>
            <button type="button" className={PRIMARY_BUTTON}>
              <PlusIcon size={14} aria-hidden="true" />
              {t("drops.addButton")}
            </button>
          </DialogTrigger>
          <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[460px]">
            <DialogHeader className="pr-10">
              <DialogTitle className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
                {t("drops.addTitle")}
              </DialogTitle>
              <DialogDescription className="text-[14px] text-ink-2">
                {t("drops.addDescription")}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAdd} className="flex flex-col gap-3">
              <div className="relative flex flex-col gap-1.5">
                <label htmlFor="drop-item" className={FIELD_LABEL}>
                  {t("drops.itemLabel")}
                </label>
                <Input
                  id="drop-item"
                  value={itemSearch}
                  onChange={(e) => {
                    setItemSearch(e.target.value);
                    setSelectedItem(null);
                    setShowSuggestions(true);
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  placeholder={t("drops.itemPlaceholder")}
                  autoComplete="off"
                  required
                />
                {showSuggestions &&
                  searchResults &&
                  searchResults.length > 0 && (
                    <div className="absolute top-full right-0 left-0 z-50 mt-1 flex max-h-56 flex-col overflow-y-auto rounded-[18px] bg-paper-2 p-1.5 shadow-[var(--shadow-lg)]">
                      {searchResults.map((item) => (
                        <button
                          key={item.name}
                          type="button"
                          onClick={() => handleSelectItem(item)}
                          className="flex min-h-11 w-full cursor-pointer items-center rounded-[12px] px-3 text-left text-[14px] text-ink transition-colors hover:bg-paper-3 focus-visible:bg-paper-3 focus-visible:outline-none"
                        >
                          {item.name}
                        </button>
                      ))}
                    </div>
                  )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="drop-quantity" className={FIELD_LABEL}>
                    {t("drops.quantityLabel")}
                  </label>
                  <Input
                    id="drop-quantity"
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="drop-value" className={FIELD_LABEL}>
                    {t("drops.valueLabel")}
                  </label>
                  <Input
                    id="drop-value"
                    inputMode="numeric"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="0"
                  />
                </div>
              </div>
              {currencyField(currency, setCurrency, "drop-currency")}
              {members.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span id="drop-character" className={FIELD_LABEL}>
                    {t("drops.droppedBy")}
                  </span>
                  <Select
                    value={characterName || "__none__"}
                    onValueChange={(v) =>
                      setCharacterName(v === "__none__" ? "" : v)
                    }
                  >
                    <SelectTrigger aria-labelledby="drop-character">
                      <SelectValue
                        placeholder={t("drops.droppedByPlaceholder")}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">
                        {t("drops.nobody")}
                      </SelectItem>
                      {members.map((m) => (
                        <SelectItem key={m.id} value={m.character.name}>
                          {m.character.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {sourceField(source, setSource, "drop-source")}
              {soldField(sold, setSold, "sold")}
              {dateField(date, setDate, "drop-date")}
              {addError && (
                <div
                  role="alert"
                  className="rounded-[16px] bg-paper-3 px-4 py-3 text-[14px] text-danger"
                >
                  {t(`drops.addErrors.${addError}`)}
                </div>
              )}
              <button
                type="submit"
                disabled={loading || (!selectedItem && !itemSearch)}
                className={cn(PRIMARY_BUTTON, "mt-2 w-full")}
              >
                {loading ? t("drops.adding") : t("drops.addButton")}
              </button>
            </form>
          </DialogContent>
        </Dialog>

        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[460px]">
            <DialogHeader className="pr-10">
              <DialogTitle className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
                {t("drops.editTitle")}
              </DialogTitle>
              <DialogDescription className="text-[14px] text-ink-2">
                {t("drops.editDescription")}
              </DialogDescription>
            </DialogHeader>
            {editingDrop && (
              <form onSubmit={handleUpdate} className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="edit-drop-item" className={FIELD_LABEL}>
                    {t("drops.itemLabel")}
                  </label>
                  <Input
                    id="edit-drop-item"
                    value={editingDrop.itemName}
                    disabled
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="edit-drop-quantity" className={FIELD_LABEL}>
                      {t("drops.quantityLabel")}
                    </label>
                    <Input
                      id="edit-drop-quantity"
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
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="edit-drop-value" className={FIELD_LABEL}>
                      {t("drops.valueLabel")}
                    </label>
                    <Input
                      id="edit-drop-value"
                      inputMode="numeric"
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
                {currencyField(
                  editingDrop.currency,
                  (currency) => setEditingDrop({ ...editingDrop, currency }),
                  "edit-drop-currency",
                )}
                {sourceField(
                  editingDrop.source,
                  (source) => setEditingDrop({ ...editingDrop, source }),
                  "edit-drop-source",
                )}
                {soldField(
                  editingDrop.sold,
                  (sold) => setEditingDrop({ ...editingDrop, sold }),
                  "edit-sold",
                )}
                {dateField(editDate, setEditDate, "edit-drop-date")}
                <button
                  type="submit"
                  disabled={loading}
                  className={cn(PRIMARY_BUTTON, "mt-2 w-full")}
                >
                  {loading ? t("drops.updating") : t("drops.updateButton")}
                </button>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>

      {!drops || drops.length === 0 ? (
        <EmptyState
          tone="surface"
          className="rounded-[28px]"
          icon={<GemIcon size={32} />}
          title={t("drops.noDrops")}
          description={t("drops.addDescription")}
        />
      ) : (
        <div
          data-reveal=""
          className="rounded-[28px] bg-paper-2 p-3 shadow-[var(--shadow)] sm:p-4"
        >
          <SoftTable minWidth={820}>
            <SoftTableHead>
              <tr>
                <SoftTableHeaderCell>
                  {t("drops.table.item")}
                </SoftTableHeaderCell>
                <SoftTableHeaderCell align="right">
                  {t("drops.table.quantity")}
                </SoftTableHeaderCell>
                <SoftTableHeaderCell align="right">
                  {t("drops.table.value")}
                </SoftTableHeaderCell>
                <SoftTableHeaderCell align="right">
                  {t("drops.table.total")}
                </SoftTableHeaderCell>
                <SoftTableHeaderCell>
                  {t("drops.droppedBy")}
                </SoftTableHeaderCell>
                <SoftTableHeaderCell>
                  {t("drops.table.status")}
                </SoftTableHeaderCell>
                <SoftTableHeaderCell>
                  {t("drops.table.date")}
                </SoftTableHeaderCell>
                <SoftTableHeaderCell className="w-[100px]">
                  <span className="sr-only">{t("drops.table.actions")}</span>
                </SoftTableHeaderCell>
              </tr>
            </SoftTableHead>
            <SoftTableBody>
              {drops.map((d) => {
                const tc = d.currency === "TIBIA_COIN" ? " TC" : "";
                const total = BigInt(d.quantity) * BigInt(d.value);
                return (
                  <SoftTableRow key={d.id}>
                    <SoftTableCell className="text-[14px]">
                      <div
                        className={cn(
                          "font-medium",
                          d.sold ? "text-ink-2 line-through" : "text-ink",
                        )}
                      >
                        {d.itemName}
                      </div>
                      {d.source && (
                        <div className="mt-0.5 flex items-center gap-1 text-[12px] text-ink-2">
                          <MapPinIcon size={12} aria-hidden="true" />
                          {d.source}
                        </div>
                      )}
                    </SoftTableCell>
                    <SoftTableCell
                      align="right"
                      className="text-[14px] text-ink-2"
                    >
                      {formatNumber(d.quantity, locale)}
                    </SoftTableCell>
                    <SoftTableCell
                      align="right"
                      className="whitespace-nowrap text-[14px] text-ink-2"
                    >
                      {formatGold(d.value)}
                      {tc}
                    </SoftTableCell>
                    <SoftTableCell
                      align="right"
                      className="whitespace-nowrap text-[14px] font-semibold text-ink"
                    >
                      {formatNumber(total, locale)}
                      {tc}
                    </SoftTableCell>
                    <SoftTableCell className="text-[14px] text-ink-2">
                      {d.characterName ? (
                        <span className="flex items-center gap-1.5">
                          <UserIcon
                            size={13}
                            className="shrink-0"
                            aria-hidden="true"
                          />
                          {d.characterName}
                        </span>
                      ) : (
                        <span>—</span>
                      )}
                    </SoftTableCell>
                    <SoftTableCell>
                      <Chip
                        size="sm"
                        tone={d.sold ? "brand" : "surface"}
                        onClick={() => handleToggleSold(d.id)}
                      >
                        {d.sold ? t("drops.sold") : t("drops.unsold")}
                      </Chip>
                    </SoftTableCell>
                    <SoftTableCell className="whitespace-nowrap text-[14px] text-ink-2">
                      {formatShortDate(d.droppedAt, locale)}
                    </SoftTableCell>
                    <SoftTableCell align="right" className="py-0.5 pr-1">
                      <div className="flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() => handleEditClick(d)}
                          aria-label={t("drops.editLabel", {
                            item: d.itemName,
                          })}
                          className={ICON_BUTTON}
                        >
                          <PencilIcon size={16} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(d.id)}
                          aria-label={t("drops.deleteLabel", {
                            item: d.itemName,
                          })}
                          className={ICON_BUTTON}
                        >
                          <Trash2Icon size={16} aria-hidden="true" />
                        </button>
                      </div>
                    </SoftTableCell>
                  </SoftTableRow>
                );
              })}
            </SoftTableBody>
          </SoftTable>
        </div>
      )}
    </div>
  );
}
