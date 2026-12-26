"use client";

import { Trash2 } from "lucide-react";
import { useTransition } from "react";

interface DeleteAccountButtonProps {
  id: string;
  name: string;
  txCount: number;
  recurringCount: number;
  action: (formData: FormData) => Promise<void>;
}

export function DeleteAccountButton({
  id,
  name,
  txCount,
  recurringCount,
  action,
}: DeleteAccountButtonProps) {
  const [pending, startTransition] = useTransition();

  function handleDelete() {
    const parts: string[] = [];
    if (txCount > 0) parts.push(`${txCount} lançamento${txCount === 1 ? "" : "s"}`);
    if (recurringCount > 0) parts.push(`${recurringCount} recorrente${recurringCount === 1 ? "" : "s"}`);

    const msg =
      parts.length > 0
        ? `Excluir "${name}" junto com ${parts.join(" e ")} vinculados? Essa ação não pode ser desfeita.`
        : `Excluir a conta "${name}"?`;

    if (!window.confirm(msg)) return;

    const fd = new FormData();
    fd.set("id", id);
    startTransition(async () => {
      await action(fd);
    });
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={pending}
      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-50"
    >
      <Trash2 size={14} />
      {pending ? "Excluindo..." : "Excluir"}
    </button>
  );
}
