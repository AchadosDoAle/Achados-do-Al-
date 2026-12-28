// A mesma página inicial, guardada por 1 hora em vez de 1 minuto. Só o robô de prévias da
// Meta (facebookexternalhit) chega aqui, pelo rewrite de next.config.mjs: ele abre a página
// inicial a cada poucos minutos, dia e noite, e cada visita refazia a página inteira.
export { default, metadata } from "../page";

export const revalidate = 3600;
