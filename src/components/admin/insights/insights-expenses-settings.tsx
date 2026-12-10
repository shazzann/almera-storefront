"use client";

import { useState } from "react";
import { PlusIcon } from "@/components/icons";
import { formatLKR } from "@/lib/catalog";
import {
  EXPENSE_CATEGORIES,
  todayInColombo,
  type ExpenseCategory,
  type FinanceSettings,
  type InsightsReport,
  type OperatingExpense,
} from "@/lib/insights.utils";
import { useAdmin } from "../admin-app";
import { TrashIcon } from "../admin-icons";
import { Card, Field } from "../ui";

export function InsightsExpensesSettings({
  financeSettings,
  expenses,
  expensesByCategory,
  migrationPending,
  onRefreshInsights,
}: {
  financeSettings: FinanceSettings;
  expenses: OperatingExpense[];
  expensesByCategory: InsightsReport["expensesByCategory"];
  migrationPending: boolean;
  onRefreshInsights: () => Promise<void>;
}) {
  const { source, toast } = useAdmin();

  // Finance settings state
  const [cardFeePct, setCardFeePct] = useState(String(financeSettings.card_fee_pct));
  const [courierFirst, setCourierFirst] = useState(String(financeSettings.courier_first_piece));
  const [courierExtra, setCourierExtra] = useState(String(financeSettings.courier_extra_piece));
  const [codExtra, setCodExtra] = useState(String(financeSettings.cod_extra_fee));
  const [pkgCost, setPkgCost] = useState(String(financeSettings.packaging_cost_per_order));
  const [tailoringCost, setTailoringCost] = useState(String(financeSettings.default_tailoring_cost));
  const [savingSettings, setSavingSettings] = useState(false);

  // Expense form state
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [expDate, setExpDate] = useState(todayInColombo());
  const [expCategory, setExpCategory] = useState<ExpenseCategory>("marketing");
  const [expDesc, setExpDesc] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [savingExp, setSavingExp] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await source.saveFinanceSettings({
        card_fee_pct: Math.max(0, Math.min(100, Number(cardFeePct) || 0)),
        courier_first_piece: Math.max(0, Number(courierFirst) || 0),
        courier_extra_piece: Math.max(0, Number(courierExtra) || 0),
        cod_extra_fee: Math.max(0, Number(codExtra) || 0),
        packaging_cost_per_order: Math.max(0, Number(pkgCost) || 0),
        default_tailoring_cost: Math.max(0, Number(tailoringCost) || 0),
      });
      toast("Fee & courier settings saved");
      await onRefreshInsights();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save settings.", "err");
    } finally {
      setSavingSettings(false);
    }
  }

  function startEdit(exp: OperatingExpense) {
    setEditingId(exp.id);
    setExpDate(exp.expense_date);
    setExpCategory(exp.category);
    setExpDesc(exp.description);
    setExpAmount(String(exp.amount));
  }

  function resetExpenseForm() {
    setEditingId(undefined);
    setExpDate(todayInColombo());
    setExpCategory("marketing");
    setExpDesc("");
    setExpAmount("");
  }

  async function submitExpense(e: React.FormEvent) {
    e.preventDefault();
    if (expDesc.trim().length < 2) {
      toast("Enter an expense description.", "err");
      return;
    }
    const amt = Number(expAmount);
    if (!Number.isFinite(amt) || amt < 0) {
      toast("Enter a valid expense amount.", "err");
      return;
    }
    setSavingExp(true);
    try {
      await source.saveExpense({
        id: editingId,
        expense_date: expDate,
        category: expCategory,
        description: expDesc.trim(),
        amount: amt,
      });
      toast(editingId ? "Expense updated" : "Expense added");
      resetExpenseForm();
      await onRefreshInsights();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save expense.", "err");
    } finally {
      setSavingExp(false);
    }
  }

  async function removeExpense(id: string) {
    setDeletingId(id);
    try {
      await source.deleteExpense(id);
      if (editingId === id) resetExpenseForm();
      toast("Expense deleted");
      await onRefreshInsights();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not delete expense.", "err");
    } finally {
      setDeletingId(null);
    }
  }

  const categoryLabel = (cat: ExpenseCategory) =>
    EXPENSE_CATEGORIES.find((c) => c.value === cat)?.label ?? cat;

  const totalPeriodExpenses = expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Fee & Courier Settings */}
      <Card className="p-4">
        <div className="border-b border-line pb-3">
          <h3 className="text-[0.95rem] font-semibold">Fee, Courier & Packaging Settings</h3>
          <p className="text-[0.78rem] text-ink/60">
            Used to estimate variable costs and Net Profit per order
          </p>
        </div>

        <form onSubmit={saveSettings} className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Payments.lk Card Fee (%)">
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={cardFeePct}
                onChange={(e) => setCardFeePct(e.target.value)}
                className="field tabular-nums"
              />
            </Field>
            <Field label="Packaging / Order (Rs.)">
              <input
                type="number"
                step="1"
                min="0"
                value={pkgCost}
                onChange={(e) => setPkgCost(e.target.value)}
                className="field tabular-nums"
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Courier 1st Piece (Rs.)">
              <input
                type="number"
                step="1"
                min="0"
                value={courierFirst}
                onChange={(e) => setCourierFirst(e.target.value)}
                className="field tabular-nums"
              />
            </Field>
            <Field label="Courier Extra Piece (Rs.)">
              <input
                type="number"
                step="1"
                min="0"
                value={courierExtra}
                onChange={(e) => setCourierExtra(e.target.value)}
                className="field tabular-nums"
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Extra COD Handling Fee (Rs.)">
              <input
                type="number"
                step="1"
                min="0"
                value={codExtra}
                onChange={(e) => setCodExtra(e.target.value)}
                className="field tabular-nums"
              />
            </Field>
            <Field label="Default Tailoring Cost (Rs.)" hint="Quick-fill helper in product editor">
              <input
                type="number"
                step="1"
                min="0"
                value={tailoringCost}
                onChange={(e) => setTailoringCost(e.target.value)}
                className="field tabular-nums"
              />
            </Field>
          </div>

          <button
            type="submit"
            disabled={savingSettings || migrationPending}
            className="btn btn-primary w-full"
          >
            {savingSettings ? "Saving…" : "Save cost settings"}
          </button>
        </form>
      </Card>

      {/* Operating Expenses CRUD */}
      <Card className="p-4">
        <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
          <div>
            <h3 className="text-[0.95rem] font-semibold">Operating Expenses Log</h3>
            <p className="text-[0.78rem] text-ink/60">
              Automatically deducts from Est. Net Profit & Timeline
            </p>
          </div>
          <span className="rounded-full bg-[#a5432f]/12 px-2.5 py-1 text-[0.76rem] font-semibold text-[#a5432f] tabular-nums">
            {formatLKR(Math.round(totalPeriodExpenses))}
          </span>
        </div>

        <form onSubmit={submitExpense} className="mt-3 space-y-2.5 rounded-xl bg-mist/60 p-3">
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Date">
              <input
                type="date"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="field min-h-10 py-2 text-[0.86rem]"
              />
            </Field>
            <Field label="Category">
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                className="field min-h-10 py-2 text-[0.86rem]"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Field label="Description">
                <input
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  placeholder="Instagram ads, courier adjustment..."
                  className="field min-h-10 py-2 text-[0.86rem]"
                />
              </Field>
            </div>
            <Field label="Amount (Rs.)">
              <input
                type="number"
                step="1"
                min="0"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="5000"
                className="field min-h-10 py-2 text-[0.86rem] tabular-nums"
              />
            </Field>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={savingExp || migrationPending}
              className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink px-4 text-[0.82rem] font-semibold text-ivory disabled:opacity-40"
            >
              <PlusIcon className="size-4" />
              {savingExp ? "Saving…" : editingId ? "Update expense" : "Add expense"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetExpenseForm}
                className="min-h-10 rounded-xl border border-line bg-ivory px-3 text-[0.82rem] font-medium"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {expensesByCategory.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {expensesByCategory.map((c) => (
              <span
                key={c.category}
                className="rounded-full bg-mist px-2.5 py-1 text-[0.74rem] font-medium text-ink/75 tabular-nums"
              >
                {c.label}: {formatLKR(Math.round(c.amount))}
              </span>
            ))}
          </div>
        )}

        <div className="mt-3 divide-y divide-line">
          {expenses.length === 0 ? (
            <p className="py-6 text-center text-[0.84rem] text-ink/55">
              No operating expenses logged in this date range.
            </p>
          ) : (
            expenses.map((exp) => (
              <div key={exp.id} className="flex items-center justify-between gap-3 py-2.5">
                <button
                  type="button"
                  onClick={() => startEdit(exp)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-[0.86rem] font-medium text-ink">{exp.description}</p>
                  <p className="text-[0.75rem] text-ink/60">
                    {exp.expense_date} · {categoryLabel(exp.category)}
                  </p>
                </button>
                <span className="shrink-0 font-semibold text-[#a5432f] tabular-nums">
                  −{formatLKR(Math.round(exp.amount))}
                </span>
                <button
                  type="button"
                  disabled={deletingId === exp.id}
                  onClick={() => removeExpense(exp.id)}
                  aria-label={`Delete ${exp.description}`}
                  className="grid size-9 shrink-0 place-items-center rounded-full text-ink/55 hover:bg-mist hover:text-[#a5432f] disabled:opacity-40"
                >
                  <TrashIcon className="size-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
