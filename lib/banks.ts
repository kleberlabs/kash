export type BankKey = "nubank"|"inter"|"itau"|"bradesco"|"caixa"|"santander"|"bb"|"picpay"|"mercadopago"|"c6"|"sicoob"|"sicredi"|"carteira"|"outro";

export const BANKS: { key: BankKey; name: string; color: string; text: string; abbr: string }[] = [
  { key:"nubank", name:"Nubank", color:"#820AD1", text:"#fff", abbr:"Nu" },
  { key:"inter", name:"Inter", color:"#FF7A00", text:"#fff", abbr:"in" },
  { key:"itau", name:"Itaú", color:"#EC7000", text:"#fff", abbr:"itaú" },
  { key:"bradesco", name:"Bradesco", color:"#CC092F", text:"#fff", abbr:"B" },
  { key:"caixa", name:"Caixa", color:"#005CA9", text:"#fff", abbr:"CEF" },
  { key:"santander", name:"Santander", color:"#EC0000", text:"#fff", abbr:"S" },
  { key:"bb", name:"Banco do Brasil", color:"#F7D117", text:"#1f2a44", abbr:"BB" },
  { key:"picpay", name:"PicPay", color:"#21C25E", text:"#fff", abbr:"P" },
  { key:"mercadopago", name:"Mercado Pago", color:"#009EE3", text:"#fff", abbr:"MP" },
  { key:"c6", name:"C6 Bank", color:"#242424", text:"#fff", abbr:"C6" },
  { key:"sicoob", name:"Sicoob", color:"#003641", text:"#C9D200", abbr:"S" },
  { key:"sicredi", name:"Sicredi", color:"#3FA110", text:"#fff", abbr:"S" },
  { key:"carteira", name:"Carteira", color:"#D7F120", text:"#1a2208", abbr:"$" },
  { key:"outro", name:"Outro", color:"#6b7a74", text:"#fff", abbr:"•" },
];

export function bankByKey(key?: string | null) {
  return BANKS.find(b => b.key === key) || null;
}

export function guessBank(name: string) {
  const n = name.toLowerCase();
  for (const b of BANKS) { if (b.key !== "outro" && b.key !== "carteira" && n.includes(b.key)) return b; }
  if (n.includes("nu ")) return BANKS[0];
  if (n.includes("mercado")) return BANKS.find(b=>b.key==="mercadopago")!;
  if (n.includes("brasil")) return BANKS.find(b=>b.key==="bb")!;
  if (n.includes("carteira") || n.includes("dinheiro") || n.includes("cash")) return BANKS.find(b=>b.key==="carteira")!;
  return null;
}
