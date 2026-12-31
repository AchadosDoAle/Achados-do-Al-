import { NextResponse, type NextRequest } from "next/server";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { garantirTagAmazon } from "@/lib/amazon-affiliate";
import { registrarCliqueWeb } from "@/lib/registrar-clique";

export const dynamic = "force-dynamic";
// Sem isto o Next guarda a gravação em cache e só o primeiro clique igual é contado.
export const fetchCache = "force-no-store";

// /r/<id>            → link do produto (padrão)
// /r/<id>?d=cupom    → link do cupom da oferta
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = criarClienteAdmin();
  const { data: oferta } = await supabase
    .from("offers")
    .select("id,link_produto,link_cupom")
    .eq("id", params.id)
    .maybeSingle();

  const querCupom = req.nextUrl.searchParams.get("d") === "cupom";
  const destino = (querCupom ? oferta?.link_cupom : oferta?.link_produto) || oferta?.link_produto;
  if (!oferta || !destino || !/^https?:\/\//i.test(destino.trim())) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  await registrarCliqueWeb(supabase, req, { offerId: oferta.id });
  return NextResponse.redirect(garantirTagAmazon(destino.trim()), 302);
}

/** Só conta o clique: usado quando o link da loja abre direto, sem redirecionamento. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = criarClienteAdmin();
  const { data } = await supabase.from("offers").select("id").eq("id", params.id).maybeSingle();
  if (data) await registrarCliqueWeb(supabase, req, { offerId: data.id });
  return new NextResponse(null, { status: 204 });
}
