"use client";

import { CalendarDays, Download, ListFilter, Pin, SlidersHorizontal, Sparkles } from "lucide-react";
import { Modal } from "./Modal";

interface QuickGuideProps {
  open: boolean;
  onClose: () => void;
}

const steps = [
  {
    icon: ListFilter,
    title: "1. Elige tu plan de estudios",
    body: "Puedes seleccionar uno o varios PE. Kiin mostrará solo las materias que pertenecen a esos planes.",
  },
  {
    icon: Sparkles,
    title: "2. Selecciona tus materias",
    body: "Toca una tarjeta para agregarla. Usa buscar o los filtros de tipo y modalidad. La vista previa muestra grupos, profesores y aulas.",
  },
  {
    icon: SlidersHorizontal,
    title: "3. Ajusta las combinaciones",
    body: "El control de materias por horario define cuántas materias combinar. Puedes pedir días libres, permitir choques y ordenar por créditos, días o hora de salida.",
  },
  {
    icon: Pin,
    title: "4. Fija lo importante",
    body: "En Mi selección, fija una materia para que siempre aparezca o fija un profesor para comparar solo sus grupos.",
  },
  {
    icon: Download,
    title: "5. Comparte o exporta",
    body: "Compartir copia un enlace con toda tu configuración. Exportar descarga un .ics compatible con Google Calendar, Outlook y Apple Calendar.",
  },
  {
    icon: CalendarDays,
    title: "Todo se guarda solo",
    body: "Tu selección se guarda en este navegador. No hay cuentas ni servidores con tus datos personales.",
  },
];

export function QuickGuide({ open, onClose }: QuickGuideProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cómo funciona Kiin"
      subtitle="Una guía rápida para armar tu horario en menos de un minuto."
      width="md"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-[var(--kiin-primary)] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110"
        >
          Entendido
        </button>
      }
    >
      <div className="space-y-3">
        {steps.map((step) => (
          <div
            key={step.title}
            className="flex gap-3 rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface-2)]/50 p-3"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--kiin-primary-soft)] text-[var(--kiin-primary-strong)]">
              <step.icon className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-semibold text-[var(--kiin-text)]">{step.title}</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--kiin-muted)]">
                {step.body}
              </p>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
