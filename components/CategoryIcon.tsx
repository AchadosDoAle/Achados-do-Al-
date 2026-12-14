import type { LucideIcon, LucideProps } from "lucide-react";
import {
  Baby, BatteryCharging, BookOpen, Blocks, Car, Coffee, CupSoda, Dumbbell,
  Footprints, Gamepad2, House, Laptop, Luggage, Monitor, Package,
  PawPrint, Pencil, Pill, Plug, ShoppingBag, ShoppingBasket, Shirt, Smartphone,
  Sofa, Sparkles, SprayCan, Sprout, Stethoscope, Tag, Tv, UtensilsCrossed,
  Watch, Wrench, Droplets, Flower2,
} from "lucide-react";

// Ícones de traço (monocromáticos) por categoria, no lugar dos emojis coloridos.
const ICONES: Record<string, LucideIcon> = {
  Acessórios: ShoppingBag,
  Automotivo: Car,
  Bebês: Baby,
  Bebidas: CupSoda,
  Beleza: Sparkles,
  Brinquedos: Blocks,
  Calçados: Footprints,
  Casa: House,
  Celulares: Smartphone,
  Cozinha: UtensilsCrossed,
  "Cuidados Pessoais": Droplets,
  Decoração: Flower2,
  Eletrodomésticos: Plug,
  Eletrônicos: BatteryCharging,
  Eletroportáteis: Coffee,
  Esporte: Dumbbell,
  Ferramentas: Wrench,
  Games: Gamepad2,
  Infantil: Blocks,
  Informática: Laptop,
  Jardim: Sprout,
  Livros: BookOpen,
  Mercado: ShoppingBasket,
  Moda: Shirt,
  Móveis: Sofa,
  Papelaria: Pencil,
  Perfumaria: SprayCan,
  Pet: PawPrint,
  Relógios: Watch,
  Saúde: Stethoscope,
  Suplementos: Pill,
  Tecnologia: Monitor,
  "TV e Áudio": Tv,
  Utilidades: Package,
  Viagem: Luggage,
};

export default function CategoryIcon({ categoria, ...props }: { categoria: string } & LucideProps) {
  const Icone = ICONES[categoria] ?? Tag;
  return <Icone aria-hidden="true" strokeWidth={1.75} {...props} />;
}
