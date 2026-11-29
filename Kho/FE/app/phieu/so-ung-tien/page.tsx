"use client";

import { Loader2, Plus, Search, Wallet, X } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ListSkeleton } from "@/components/PageSkeleton";
import { DateInput } from "@/components/ui/date-input";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";
import {
  createAdvanceLedger,
  deleteAdvanceLedger,
  listAdvanceLedger,
  updateAdvanceLedger,
} from "@/lib/api";
import type { AdvanceLedgerEntry, AdvanceLedgerInput, AdvanceLedgerList, AdvanceLedgerType } from "@/lib/types";

const PAGE_SIZE = 50;

const emptyList: AdvanceLedgerList = {
  items: [],
  total: 0,
  page: 1,
  limit: PAGE_SIZE,
  totalPages: 1,
  received: 0,
  spent: 0,
  balance: 0,
};

export default function AdvanceLedgerPage() {
  const [data, setData] = useState<AdvanceLedgerList>(emptyList);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [editing, setEditing] = useState<AdvanceLedgerEntry | null | "new-ung" | "new-chi">(null);

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      setData(await listAdvanceLedger({
        q: query || undefined,
        type: type || undefined,
        limit: PAGE_SIZE,
        page: 1,
      }));
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Không tải được sổ ứng tiền");
    } finally {
      setLoading(false);
    }
  }, [query, type]);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const draftType: AdvanceLedgerType = editing === "new-chi" ? "chi" : editing === "new-ung" ? "ung" : editing?.type || "ung";
  const editingEntry = typeof editing === "object" ? editing : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-elevated)] shadow-[var(--shadow-soft)]">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] px-4 py-3">
          <div>
            <h1 className="text-base font-semibold tracking-tight">Sổ ứng tiền</h1>
            <p className="text-xs text-[var(--color-text-inverse)]">Ghi khi đã nhận tiền hoặc đã chi. Phiếu Excel tạm ứng không tự cộng vào đây.</p>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <button type="button" className={`${outlineButton} min-w-0 flex-1 sm:flex-none`} onClick={() => setEditing("new-chi")}>
              Chi / hoàn ứng
            </button>
            <button type="button" className={`${primaryButton} min-w-0 flex-1 sm:flex-none`} onClick={() => setEditing("new-ung")}>
              <Plus className="h-4 w-4" />
              Ứng tiền
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 sm:p-4">
          <BalanceBanner received={data.received} spent={data.spent} balance={data.balance} />
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
            <SearchBox value={query} onSearch={setQuery} />
            <div className="flex shrink-0 gap-2">
              {[
                ["", "Tất cả"],
                ["ung", "Ứng"],
                ["chi", "Chi"],
              ].map(([value, label]) => (
                <button key={value || "all"} type="button" onClick={() => setType(value)} className={type === value ? activeFilter : idleFilter}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <ListSkeleton />
          ) : data.items.length === 0 ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
              <Wallet className="h-8 w-8 text-[var(--color-text-inverse)]" />
              <p className="font-semibold">{query || type ? "Không có dòng khớp" : "Chưa có dòng nào"}</p>
              <p className="max-w-sm text-sm text-[var(--color-text-inverse)]">
                {query || type ? "Thử đổi từ khóa hoặc loại." : "Bấm Ứng tiền khi nhận tiền công ty, Chi / hoàn ứng khi đã mua hoặc trả lại."}
              </p>
            </div>
          ) : (
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
              {data.items.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setEditing(entry)}
                  className="flex w-full items-start justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] px-3 py-3 text-left hover:bg-[var(--color-surface-muted)]"
                >
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <EntryBadge type={entry.type} />
                      <span className="truncate font-semibold">{entry.content}</span>
                    </span>
                    <span className="mt-1 block text-xs text-[var(--color-text-inverse)]">
                      {formatDate(entry.date)}
                      {entry.createdBy ? ` · ${entry.createdBy}` : ""}
                    </span>
                  </span>
                  <span className={`shrink-0 text-sm font-semibold tabular-nums ${entry.type === "ung" ? "text-emerald-700" : "text-red-700"}`}>
                    {entry.type === "ung" ? "+" : "−"}
                    {formatMoney(entry.amount)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {editing ? (
        <EntryDialog
          type={draftType}
          entry={editingEntry}
          onClose={() => setEditing(null)}
          onDone={async (message) => {
            setToast(message);
            setEditing(null);
            await fetchList();
          }}
        />
      ) : null}

      {toast ? (
        <p className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[var(--color-brand-ink)] px-4 py-2 text-sm font-medium text-white shadow-lg">
          {toast}
        </p>
      ) : null}
    </div>
  );
}

function BalanceBanner({ received, spent, balance }: { received: number; spent: number; balance: number }) {
  const negative = balance < 0;
  return (
    <div className={`shrink-0 rounded-[var(--radius-card)] border px-4 py-3 ${negative ? "border-red-200 bg-red-50" : "border-emerald-200 bg-emerald-50"}`}>
      <p className="text-xs font-semibold tracking-wide uppercase text-[var(--color-text-inverse)]">
        {negative ? "Công ty còn phải trả" : "Còn dư tạm ứng"}
      </p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${negative ? "text-red-700" : "text-emerald-800"}`}>
        {negative ? `Âm ${formatMoney(Math.abs(balance))}` : formatMoney(balance)}
        <span className="ml-1 text-sm font-medium">đ</span>
      </p>
      <p className="mt-1 text-xs text-[var(--color-text-inverse)]">
        Đã ứng {formatMoney(received)} đ · Đã chi {formatMoney(spent)} đ
      </p>
    </div>
  );
}

function EntryDialog({
  type: initialType,
  entry,
  onClose,
  onDone,
}: {
  type: AdvanceLedgerType;
  entry: AdvanceLedgerEntry | null;
  onClose: () => void;
  onDone: (message: string) => Promise<void>;
}) {
  const [kind, setKind] = useState<AdvanceLedgerType>(entry?.type || initialType);
  const [date, setDate] = useState(entry?.date || today());
  const [amount, setAmount] = useState(entry ? String(entry.amount) : "");
  const [content, setContent] = useState(entry?.content || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isInteger(value) || value < 1) {
      setError("Nhập số tiền lớn hơn 0");
      return;
    }
    if (!content.trim()) {
      setError("Nhập nội dung");
      return;
    }
    setSaving(true);
    setError("");
    const input: AdvanceLedgerInput = { type: kind, amount: value, date, content: content.trim() };
    try {
      if (entry) {
        await updateAdvanceLedger(entry.id, input);
        await onDone("Đã sửa dòng sổ");
      } else {
        await createAdvanceLedger(input);
        await onDone(kind === "ung" ? "Đã ghi ứng tiền" : "Đã ghi chi / hoàn ứng");
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Không lưu được");
      setSaving(false);
    }
  }

  async function remove() {
    if (!entry) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setSaving(true);
    setError("");
    try {
      await deleteAdvanceLedger(entry.id);
      await onDone("Đã xóa dòng sổ");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Không xóa được");
      setSaving(false);
      setConfirmDelete(false);
    }
  }

  return (
    <ResponsiveDialog label={entry ? "Sửa dòng sổ" : kind === "ung" ? "Ứng tiền" : "Chi / hoàn ứng"} onClose={onClose} className="max-w-lg">
      <form onSubmit={(event) => void submit(event)} className="flex max-h-[85dvh] flex-col">
        <div className="border-b border-[var(--color-border-subtle)] px-4 py-3">
          <h2 className="text-base font-semibold">{entry ? "Sửa dòng sổ" : kind === "ung" ? "Ứng tiền" : "Chi / hoàn ứng"}</h2>
          <p className="text-sm text-[var(--color-text-inverse)]">Chỉ ghi khi tiền đã nhận hoặc đã chi thật.</p>
        </div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={kind === "ung" ? activeChoice : idleChoice} onClick={() => setKind("ung")}>Ứng tiền</button>
            <button type="button" className={kind === "chi" ? activeOut : idleChoice} onClick={() => setKind("chi")}>Chi / hoàn ứng</button>
          </div>
          <label className="block text-sm font-medium">
            Ngày
            <div className="mt-1">
              <DateInput value={date} onChange={setDate} ariaLabel="Ngày" className="w-full" />
            </div>
          </label>
          <label className="block text-sm font-medium">
            Số tiền *
            <input
              value={amount ? formatMoney(Number(amount)) : ""}
              onChange={(event) => setAmount(event.target.value.replace(/[^\d]/g, ""))}
              inputMode="numeric"
              className={`${fieldClass} mt-1`}
              placeholder="0"
            />
          </label>
          <label className="block text-sm font-medium">
            Nội dung *
            <input
              value={content}
              onChange={(event) => setContent(event.target.value)}
              className={`${fieldClass} mt-1`}
              maxLength={300}
              placeholder={kind === "ung" ? "Ứng mua vật tư nhỏ lẻ..." : "Mua... hoặc hoàn quỹ"}
            />
          </label>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
        </div>
        <div className={`grid gap-2 border-t border-[var(--color-border-subtle)] p-3 ${entry ? "grid-cols-3" : "grid-cols-2"}`}>
          {entry ? (
            <button type="button" className={dangerButton} disabled={saving} onClick={() => void remove()}>
              {confirmDelete ? "Xóa?" : "Xóa"}
            </button>
          ) : null}
          <button type="button" className={outlineButton} onClick={onClose}>Hủy</button>
          <button type="submit" className={kind === "chi" && !entry ? dangerButton : primaryButton} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Lưu
          </button>
        </div>
      </form>
    </ResponsiveDialog>
  );
}

function SearchBox({ value, onSearch }: { value: string; onSearch: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    setDraft((current) => (current.trim() === value.trim() ? current : value));
  }, [value]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (draft.trim() !== value.trim()) onSearch(draft.trim());
    }, 400);
    return () => window.clearTimeout(timer);
  }, [draft, onSearch, value]);
  return (
    <div className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-text-inverse)]" />
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Tìm nội dung..."
        aria-label="Tìm sổ ứng tiền"
        className="h-10 w-full rounded-[var(--radius-button)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-elevated)] pr-9 pl-9 text-sm shadow-sm outline-none placeholder:text-[var(--color-text-inverse)] focus-visible:ring-2 focus-visible:ring-[var(--color-text-secondary)]"
      />
      {draft ? (
        <button
          type="button"
          aria-label="Xóa tìm kiếm"
          className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[var(--color-text-inverse)] hover:bg-[var(--color-surface-muted)]"
          onClick={() => {
            setDraft("");
            onSearch("");
          }}
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

function EntryBadge({ type }: { type: AdvanceLedgerType }) {
  const ung = type === "ung";
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${ung ? "bg-[var(--color-badge-success-bg)] text-[var(--color-badge-success-fg)]" : "bg-red-50 text-red-700"}`}>
      {ung ? "Ứng" : "Chi"}
    </span>
  );
}

function formatMoney(value: number) {
  if (!Number.isFinite(value)) return "0";
  return new Intl.NumberFormat("vi-VN").format(value);
}

function formatDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function today() {
  const shifted = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

const primaryButton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-[var(--radius-button)] bg-[var(--color-text-secondary)] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--color-brand-hover)] disabled:opacity-50";

const outlineButton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-[var(--radius-button)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-elevated)] px-4 text-sm font-semibold shadow-sm transition hover:bg-[var(--color-surface-muted)] disabled:opacity-50";

const dangerButton =
  "inline-flex h-10 w-full items-center justify-center gap-2 rounded-[var(--radius-button)] bg-red-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:opacity-50";

const idleFilter =
  "inline-flex h-10 items-center justify-center gap-2 rounded-[var(--radius-button)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-elevated)] px-3 text-sm font-semibold shadow-sm";

const activeFilter =
  "inline-flex h-10 items-center justify-center gap-2 rounded-[var(--radius-button)] bg-[var(--color-text-secondary)] px-3 text-sm font-semibold text-white shadow-sm";

const idleChoice =
  "inline-flex h-10 w-full items-center justify-center gap-2 rounded-[var(--radius-button)] border border-[var(--color-border-subtle)] text-sm font-semibold";

const activeChoice =
  "inline-flex h-10 w-full items-center justify-center gap-2 rounded-[var(--radius-button)] bg-[var(--color-text-secondary)] text-sm font-semibold text-white";

const activeOut =
  "inline-flex h-10 w-full items-center justify-center gap-2 rounded-[var(--radius-button)] bg-red-600 text-sm font-semibold text-white";

const fieldClass =
  "flex h-10 w-full min-w-0 rounded-[var(--radius-button)] border border-[var(--color-border-subtle)] bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-text-secondary)]";
