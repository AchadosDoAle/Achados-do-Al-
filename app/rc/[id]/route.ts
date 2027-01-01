import { NextResponse, type NextRequest } from "next/server";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { garantirTagAmazon } from "@/lib/amazon-affiliate";
import { registrarCliqueWeb } from "@/lib/registrar-clique";

export const dynamic = "force-dynamic";
// Sem isto o Next guarda a gravação em cache e só o primeiro clique igual é contado.
export const fetchCache = "force-no-store";

// Clique de CUPOM no site: /rc/<id>?d=produtos (padrão) ou ?d=resgate.
// Antes os cupons abriam o link direto e nenhum clique de cupom do site era contado.
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = criarClienteAdmin();
  const { data: cupom } = await supabase
    .from("coupons")
    .select("id,link_produtos,link_resgate")
    .eq("id", params.id)
    .maybeSingle();

  const querResgate = req.nextUrl.searchParams.get("d") === "resgate";
  const destino = (querResgate ? cupom?.link_resgate : cupom?.link_produtos) || cupom?.link_produtos || cupom?.link_resgate;
  if (!cupom || !destino || !/^https?:\/\//i.test(destino.trim())) {
    return NextResponse.redirect(new URL("/cupons", req.url));
  }

  await registrarCliqueWeb(supabase, req, { couponId: cupom.id });
  return NextResponse.redirect(garantirTagAmazon(destino.trim()), 302);
}

/** Só conta o clique: usado quando o link da loja abre direto, sem redirecionamento. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = criarClienteAdmin();
  const { data } = await supabase.from("coupons").select("id").eq("id", params.id).maybeSingle();
  if (data) await registrarCliqueWeb(supabase, req, { couponId: data.id });
  return new NextResponse(null, { status: 204 });
}
