import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { revalidatePath } from "next/cache";

async function createCategory(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  await prisma.category.create({ data: { householdId: hh.id, name: String(formData.get("name")||"Categoria"), type: String(formData.get("type")||"EXPENSE"), color: String(formData.get("color")||"#64748b") } });
  revalidatePath("/categories");
}
export default async function CategoriesPage() {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return <div className="p-8">Rode o seed.</div>;
  const cats = await prisma.category.findMany({ where: { householdId: hh.id }, orderBy: [{ type: "asc" }, { name: "asc" }] });
  return (
    <AppShell userName={user.name}>
      <div className="mb-6"><h1 className="text-2xl font-bold">Categorias</h1><p className="text-[var(--muted)] text-sm">Organize receitas e despesas.</p></div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="card p-5"><h2 className="font-semibold mb-4">Nova categoria</h2>
          <form action={createCategory} className="space-y-3">
            <div><label className="label">Nome</label><input name="name" className="input" required /></div>
            <div><label className="label">Tipo</label><select name="type" className="input"><option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option></select></div>
            <div><label className="label">Cor</label><input name="color" type="color" className="input h-10" defaultValue="#64748b" /></div>
            <button className="btn-primary w-full justify-center" type="submit">Salvar</button>
          </form>
        </div>
        <div className="card p-5 xl:col-span-2">
          <table className="table"><thead><tr><th>Nome</th><th>Tipo</th></tr></thead>
            <tbody>{cats.map(c=>(<tr key={c.id}><td><span className="inline-block w-2.5 h-2.5 rounded-full mr-2" style={{backgroundColor:c.color}} />{c.name}</td><td>{c.type==="INCOME"?"Receita":"Despesa"}</td></tr>))}</tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
