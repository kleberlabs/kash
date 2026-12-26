import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { revalidatePath } from "next/cache";
import { Plus, Pencil, Trash2 } from "lucide-react";

async function saveCategory(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const id = String(formData.get("id")||"");
  const name = String(formData.get("name")||"Categoria").trim();
  const type = String(formData.get("type")||"EXPENSE");
  const color = String(formData.get("color")||"#64748b");
  if (id) await prisma.category.updateMany({ where: { id, householdId: hh.id }, data: { name, type, color } });
  else await prisma.category.create({ data: { householdId: hh.id, name, type, color } });
  revalidatePath("/categories"); revalidatePath("/transactions"); revalidatePath("/dashboard");
}

async function deleteCategory(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const id = String(formData.get("id")||"");
  const used = await prisma.transaction.count({ where: { householdId: hh.id, categoryId: id } });
  if (used > 0) return;
  await prisma.category.deleteMany({ where: { id, householdId: hh.id } });
  revalidatePath("/categories");
}

export default async function CategoriesPage({ searchParams }: { searchParams: { edit?: string } }) {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return <div className="p-8">Rode o seed.</div>;
  const cats = await prisma.category.findMany({ where: { householdId: hh.id }, orderBy: [{ type: "asc" }, { name: "asc" }] });
  const editing = searchParams.edit ? cats.find(c=>c.id===searchParams.edit) : null;
  const expense = cats.filter(c=>c.type==="EXPENSE"); const income = cats.filter(c=>c.type==="INCOME");

  const row = (c:any) => <tr key={c.id}>
    <td><span className="inline-block w-3 h-3 rounded-full mr-2 align-middle" style={{backgroundColor:c.color}}/>{c.name}</td>
    <td><span className="pill">{c.type==="INCOME"?"Receita":"Despesa"}</span></td>
    <td className="text-right whitespace-nowrap">
      <a href={`/categories?edit=${c.id}`} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[var(--muted)] hover:bg-[var(--card2)]"><Pencil size={14}/>Editar</a>
      <form action={deleteCategory} className="inline"><input type="hidden" name="id" value={c.id}/><button className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-500"><Trash2 size={14}/>Excluir</button></form>
    </td>
  </tr>;

  return (
    <AppShell userName={user.name}>
      <div className="mb-6">
        <p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Organização</p>
        <h1 className="page-title">Categorias</h1>
        <p className="page-sub">Organize receitas e despesas. Categorias em uso não podem ser excluídas.</p>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-6">
        <div className="card p-5 h-fit">
          <div className="flex items-center gap-2 mb-4"><div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{background:"var(--accent-soft)",color:"#8aa30d"}}><Plus size={18}/></div><h2 className="font-semibold text-[var(--ink)]">{editing?"Editar categoria":"Nova categoria"}</h2></div>
          <form action={saveCategory} className="space-y-3">
            <input type="hidden" name="id" value={editing?.id||""} />
            <div><label className="label">Nome</label><input name="name" className="input" defaultValue={editing?.name||""} required /></div>
            <div><label className="label">Tipo</label><select name="type" className="input" defaultValue={editing?.type||"EXPENSE"}><option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option></select></div>
            <div><label className="label">Cor</label><input name="color" type="color" className="input h-10" defaultValue={editing?.color||"#64748b"} /></div>
            <div className="flex gap-2"><button className="btn-primary flex-1 justify-center" type="submit">{editing?"Salvar":"Adicionar"}</button>{editing && <a href="/categories" className="btn-ghost">Cancelar</a>}</div>
          </form>
        </div>
        <div className="space-y-4">
          <div className="card p-5"><h2 className="font-semibold text-[var(--ink)] mb-3">Despesas <span className="text-xs font-normal text-[var(--muted)]">({expense.length})</span></h2><table className="table"><thead><tr><th>Nome</th><th>Tipo</th><th className="text-right">Ações</th></tr></thead><tbody>{expense.map(row)}</tbody></table></div>
          <div className="card p-5"><h2 className="font-semibold text-[var(--ink)] mb-3">Receitas <span className="text-xs font-normal text-[var(--muted)]">({income.length})</span></h2><table className="table"><thead><tr><th>Nome</th><th>Tipo</th><th className="text-right">Ações</th></tr></thead><tbody>{income.map(row)}</tbody></table></div>
        </div>
      </div>
    </AppShell>
  );
}
