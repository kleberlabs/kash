import { NextResponse } from "next/server";

export async function GET() {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(()=>ctrl.abort(), 5000);
    const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=brl", { signal: ctrl.signal, cache: "no-store" });
    clearTimeout(t);
    if (!res.ok) throw new Error("quote failed");
    const json = await res.json();
    const brl = Number(json?.bitcoin?.brl);
    if (!brl || brl <= 0) throw new Error("invalid quote");
    return NextResponse.json({ ok:true, price: brl });
  } catch {
    return NextResponse.json({ ok:false, error:"Não foi possível consultar o preço do BTC agora (sem internet ou API indisponível)." }, { status: 502 });
  }
}
