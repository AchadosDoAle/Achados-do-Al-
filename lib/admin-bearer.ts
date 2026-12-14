import { criarClienteAdmin } from "@/lib/supabase/admin";

/**
 * Valida o token de login (Bearer) de um administrador, sem depender de cookie.
 * Usado pelo agente de ofertas. O token é conferido no Supabase e o usuário
 * precisa existir em admin_users. A service role fica SÓ no servidor.
 */
export async function autenticarAdminPorBearer(req: Request) {
  const bearer = (req.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!bearer) return null;
  try {
    const supabase = criarClienteAdmin();
    const { data: { user }, error } = await supabase.auth.getUser(bearer);
    if (error || !user) return null;
    const { data: admin, error: erroAdmin } = await supabase
      .from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
    if (erroAdmin || !admin) return null;
    return user;
  } catch {
    return null;
  }
}
