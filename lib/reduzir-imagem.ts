/** Lado maior, em pixels, das fotos guardadas. Cobre a página da oferta em celulares de tela densa. */
const LADO_MAXIMO = 800;
const QUALIDADE_JPEG = 75;
/** Acima disso a foto não é decodificada, para não esgotar a memória da função. */
const LIMITE_PIXELS = 60_000_000;

/** Cada foto tem nome único e nunca é regravada; o navegador pode guardá-la por um ano, o que poupa tráfego do Supabase. */
export const CACHE_FOTO_OFERTA = "31536000";

export interface ImagemParaGuardar {
  bytes: Buffer;
  tipo: string;
  extensao: string;
}

/**
 * Reduz a foto de uma oferta nova antes de guardá-la no Storage: até 800 px, em JPEG.
 * O formato é JPEG porque a imagem de compartilhamento (opengraph-image) não aceita WebP nem AVIF.
 *
 * Nunca impede o cadastro: GIF, SVG, imagem animada ou qualquer falha devolvem a foto original.
 * JPEG e PNG também ficam como estão se o resultado não for menor. AVIF e WebP são sempre trocados
 * por JPEG, mesmo que ele fique maior: em AVIF a prévia do link saía sem a foto do produto.
 */
export async function reduzirImagem(original: ImagemParaGuardar): Promise<ImagemParaGuardar> {
  if (!/^image\/(jpe?g|png|webp|avif)\b/i.test(original.tipo)) return original;

  try {
    // Carregado sob demanda: se o sharp faltar no servidor, o cadastro continua com a original.
    const { default: sharp } = await import("sharp");
    const imagem = sharp(original.bytes, { limitInputPixels: LIMITE_PIXELS });
    if (((await imagem.metadata()).pages ?? 1) > 1) return original;

    const bytes = await imagem
      .rotate() // aplica a orientação gravada pela câmera, que se perde ao regravar
      .resize({ width: LADO_MAXIMO, height: LADO_MAXIMO, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }) // JPEG não tem transparência
      .jpeg({ quality: QUALIDADE_JPEG, mozjpeg: true })
      .toBuffer();

    const jaServeNaPrevia = /^image\/(jpe?g|png)\b/i.test(original.tipo);
    if (jaServeNaPrevia && bytes.length >= original.bytes.length) return original;
    return { bytes, tipo: "image/jpeg", extensao: "jpg" };
  } catch (erro) {
    console.error("Não foi possível reduzir a foto; guardando a original:", erro);
    return original;
  }
}
