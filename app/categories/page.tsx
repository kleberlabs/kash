import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { revalidatePath } from "next/cache";
import { categorizeUncategorized } from "@/lib/categorize";
import { Plus, Pencil, Trash2, Sparkles, Wand2 } from "lucide-react";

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

async function saveRule(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const id = String(formData.get("id")||"");
  const keyword = String(formData.get("keyword")||"").trim().toLowerCase();
  const categoryId = String(formData.get("categoryId"));
  const type = String(formData.get("type")||"EXPENSE");
  if (!keyword || !categoryId) return;
  if (id) await prisma.categoryRule.updateMany({ where: { id, householdId: hh.id }, data: { keyword, categoryId, type } });
  else await prisma.categoryRule.upsert({
    where: { householdId_keyword_type: { householdId: hh.id, keyword, type } },
    update: { categoryId },
    create: { householdId: hh.id, keyword, categoryId, type },
  });
  revalidatePath("/categories");
}

async function deleteRule(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  await prisma.categoryRule.deleteMany({ where: { id: String(formData.get("id")), householdId: hh.id } });
  revalidatePath("/categories");
}

async function applyRules() {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  await categorizeUncategorized(hh.id);
  revalidatePath("/categories"); revalidatePath("/transactions"); revalidatePath("/dashboard");
}

export default async function CategoriesPage({ searchParams }: { searchParams: { edit?: string } }) {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return <div className="p-8">Rode o seed.</div>;
  const [cats, rules, uncategorized] = await Promise.all([
    prisma.category.findMany({ where: { householdId: hh.id }, orderBy: [{ type: "asc" }, { name: "asc" }] }),
    prisma.categoryRule.findMany({ where: { householdId: hh.id }, include: { category: true }, orderBy: { hits: "desc" } }),
    prisma.transaction.count({ where: { householdId: hh.id, categoryId: null, type: { in: ["EXPENSE", "INCOME"] } } }),
  ]);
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
      <div className="mb-6"><p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Organização</p><h1 className="page-title">Categorias</h1><p className="page-sub">Organize receitas e despesas. O Kash aprende regras locais quando você corrige uma categoria.</p></div>
      <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-6 mb-6">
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

      <div className="card p-5">
        <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
          <div className="flex items-center gap-2"><div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center"><Sparkles size={18}/></div><div><h2 className="font-semibold text-[var(--ink)]">Regras que o Kash aprendeu (Sherlock local)</h2><p className="text-xs text-[var(--muted)] mt-0.5">Ao editar uma transação e trocar a categoria, a palavra-chave vira regra para os próximos lançamentos.</p></div></div>
          <form action={applyRules}><button className="btn-ghost" type="submit"><Wand2 size={15}/> Categorizar {uncategorized} sem categoria</button></form>
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-[320px_minmax(0,1fr)] gap-6">
          <form action={saveRule} className="space-y-3 bg-[var(--card2)] p-4 rounded-xl h-fit">
            <div className="text-sm font-semibold text-[var(--ink)]">Nova regra manual</div>
            <div><label className="label">Palavra-chave (contém na descrição)</label><input name="keyword" className="input" placeholder="Ex.: ifood" required /></div>
            <div className="grid grid-cols-2 gap-3"><div><label className="label">Categoria</label><select name="categoryId" className="input" required><option value="">Selecione</option>{cats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div><div><label className="label">Tipo</label><select name="type" className="input"><option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option></select></div></div>
            <button className="btn-primary w-full justify-center" type="submit">Salvar regra</button>
          </form>
          <div className="overflow-auto"><table className="table"><thead><tr><th>Palavra-chave</th><th>Categoria</th><th>Tipo</th><th className="text-right">Usos</th><th className="text-right">Ações</th></tr></thead><tbody>
            {rules.map(r=><tr key={r.id}><td className="font-medium text-[var(--ink)]">{r.keyword}</td><td><span className="pill">{r.category?.name||"—"}</span></td><td className="text-xs text-[var(--muted)]">{r.type==="INCOME"?"Receita":"Despesa"}</td><td className="text-right text-xs text-[var(--muted)]">{r.hits}</td><td className="text-right"><form action={deleteRule}><input type="hidden" name="id" value={r.id}/><button className="text-xs text-[var(--muted)] hover:text-rose-500"><Trash2 size={14}/></button></form></td></tr>)}
            {rules.length===0 && <tr><td colSpan={5} className="py-8 text-center text-[var(--muted)]">Nenhuma regra ainda. Corrija uma categoria em Transações ou cadastre uma acima.</td></tr>}
          </tbody></table></div>
        </div>
      </div>
    </AppShell>
  );
}
