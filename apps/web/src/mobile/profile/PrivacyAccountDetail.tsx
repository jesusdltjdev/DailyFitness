import { useState } from "react";
import { useMockStore } from "../MockStoreContext";
import { ChevronRightIcon } from "../tabs/tabShared";
import { SESSION_ONLY_NOTICE } from "../types";
import { useModalA11y } from "../useModalA11y";
import {
  CheckGlyph,
  IconTile,
  InlineNotice,
  SettingsCard,
  SettingsNavBar,
  TONES,
} from "./profileShared";
import {
  DocumentIcon,
  DownloadIcon,
  FaceIdIcon,
  ShieldCheckIcon,
  ShieldLockIcon,
  TrashIcon,
  WarningTriangleIcon,
} from "./settingsIcons";

type ExportFormat = "json" | "csv";
type LegalDoc = "privacy" | "terms";

const PRIVACY_POINTS = [
  "Solo lo necesario: usamos únicamente los datos que requiere tu sesión.",
  "Sin venta de datos: la IA solo recibe tus datos si lo autorizas.",
  "Control total: exporta o elimina tus datos cuando quieras.",
] as const;

const EXPORT_LABELS: Record<ExportFormat, string> = {
  json: "JSON completo",
  csv: "CSV (hoja de cálculo)",
};

export const LEGAL_NOTICE =
  "Interactúas con un sistema de IA (art. 50 del Reglamento europeo de IA). DailyFitness ofrece orientación deportiva, no es un producto sanitario ni sustituye el consejo médico. Tus datos se tratan conforme al RGPD y no se envía ningún identificador personal al modelo de IA.";

const LEGAL_COPY: Record<LegalDoc, string> = {
  privacy:
    "Política de privacidad: tratamos tus datos de entrenamiento, sueño y nutrición conforme al RGPD, con minimización de datos y derecho de acceso, portabilidad y supresión.",
  terms:
    "Términos de servicio: DailyFitness es una herramienta de orientación deportiva y bienestar. No diagnostica, trata ni previene enfermedades.",
};

export const DEMO_DELETE_NOTICE =
  "Los perfiles de demostración están protegidos y no se pueden eliminar. No se ha borrado ningún dato.";

interface DeleteSheetProps {
  onCancel: () => void;
  onConfirm: () => void;
}

/** Modal_Confirmar_Borrado adapted to RF-05: closed confirmations only, no typed keyword. */
function DeleteConfirmSheet({ onCancel, onConfirm }: DeleteSheetProps) {
  const dialogRef = useModalA11y<HTMLDivElement>(onCancel);
  const [acknowledged, setAcknowledged] = useState(false);
  const [reauthenticated, setReauthenticated] = useState(false);
  const canDelete = acknowledged && reauthenticated;

  return (
    <div
      className="absolute inset-0 z-40 flex flex-col justify-end bg-text-primary/40"
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Confirmar eliminación"
        className="max-h-[92%] space-y-3.5 overflow-y-auto overscroll-contain rounded-t-[32px] bg-surface-canvas px-4 pt-2.5 pb-6 shadow-[0_-12px_36px_rgba(28,28,30,0.18)]"
      >
        <div className="mx-auto h-1 w-9 rounded-full bg-[#C7C7CC]" aria-hidden="true" />
        <div className="grid grid-cols-[1fr_auto_1fr] items-center border-b border-border-hairline pb-3">
          <button
            type="button"
            onClick={onCancel}
            className="justify-self-start text-[15.5px] font-medium text-domain-running-ink hover:opacity-80"
          >
            Cancelar
          </button>
          <h2 className="text-[16.5px] font-semibold text-text-primary">Confirmar eliminación</h2>
          <span aria-hidden="true" />
        </div>

        <div className="flex gap-3 rounded-[18px] bg-[#FDECEC] p-3.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-white text-[#C41C16]">
            <WarningTriangleIcon />
          </span>
          <div className="space-y-0.5">
            <p className="text-[14.5px] font-bold text-[#C41C16]">Acción irreversible</p>
            <p className="text-[12.5px] leading-snug text-text-secondary">
              Esta acción es irreversible. Se borrará tu cuenta y datos asociados en menos de 24 h
              con confirmación por correo.
            </p>
          </div>
        </div>

        <div className="space-y-2.5 rounded-[20px] bg-surface-card p-4">
          <button
            type="button"
            aria-pressed={acknowledged}
            onClick={() => setAcknowledged((current) => !current)}
            className={`flex w-full items-center gap-3 rounded-[12px] px-3.5 py-3 text-left text-[13.5px] font-semibold ${
              acknowledged
                ? "bg-[#FDECEC] text-[#C41C16] ring-1 ring-[#D7261E]/40"
                : "bg-[#F5F5F9] text-text-primary"
            }`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                acknowledged ? "border-[#D7261E] bg-[#D7261E] text-white" : "border-[#C7C7CC]"
              }`}
            >
              {acknowledged && <CheckGlyph className="h-3 w-3" />}
            </span>
            Entiendo que se borrarán todos mis datos
          </button>
          <button
            type="button"
            aria-pressed={reauthenticated}
            onClick={() => setReauthenticated(true)}
            className="flex w-full items-center justify-center gap-2 rounded-[12px] bg-[#EAF3FF] px-3.5 py-3 text-[13.5px] font-semibold text-domain-running-ink"
          >
            {reauthenticated ? <CheckGlyph className="h-4 w-4" /> : <FaceIdIcon />}
            {reauthenticated ? "Identidad confirmada" : "Confirmar con Face ID / Apple"}
          </button>
        </div>

        <button
          type="button"
          disabled={!canDelete}
          onClick={onConfirm}
          className="w-full rounded-full bg-[#D7261E] py-3.5 text-[15px] font-semibold text-white disabled:opacity-45"
        >
          Eliminar definitivamente
        </button>
      </div>
    </div>
  );
}

export function PrivacyAccountDetail() {
  const { setOverlay } = useMockStore();
  const [exportFormat, setExportFormat] = useState<ExportFormat>("json");
  const [exportedFormat, setExportedFormat] = useState<ExportFormat | null>(null);
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(null);
  const [isDeleteSheetOpen, setIsDeleteSheetOpen] = useState(false);
  const [deleteAttempted, setDeleteAttempted] = useState(false);

  return (
    <div className="space-y-4 pb-2" data-testid="privacy-account-detail">
      <SettingsNavBar
        backLabel="Ajustes"
        backAriaLabel="Volver a Perfil y ajustes"
        title="Privacidad y datos"
        onBack={() => setOverlay("perfil")}
      />

      <SettingsCard label="Tu privacidad" className="space-y-3">
        <div className="flex items-center gap-3">
          <IconTile tone={TONES.nutrition}>
            <ShieldCheckIcon />
          </IconTile>
          <h2 className="text-[16px] font-semibold text-text-primary">Tu privacidad</h2>
        </div>
        <ul className="space-y-2">
          {PRIVACY_POINTS.map((point) => (
            <li key={point} className="flex gap-2.5 text-[13px] leading-snug text-text-secondary">
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#E9F8EE] text-macro-carbs">
                <CheckGlyph className="h-2.5 w-2.5" />
              </span>
              {point}
            </li>
          ))}
        </ul>
      </SettingsCard>

      <SettingsCard label="Exportar mis datos" className="space-y-3">
        <div className="flex items-center gap-3">
          <IconTile tone={TONES.blue}>
            <DownloadIcon />
          </IconTile>
          <h2 className="text-[16px] font-semibold text-text-primary">Exportar mis datos</h2>
        </div>
        <p className="text-[13.5px] leading-snug text-text-secondary">
          Descarga una copia completa de tus entrenamientos, rutinas, pesos y resúmenes diarios.
        </p>
        <fieldset aria-label="Formato de exportación" className="grid grid-cols-2 gap-2 border-0">
          {(Object.keys(EXPORT_LABELS) as ExportFormat[]).map((format) => {
            const selected = exportFormat === format;
            return (
              <button
                key={format}
                type="button"
                aria-pressed={selected}
                onClick={() => setExportFormat(format)}
                className={`flex items-center justify-center gap-1.5 rounded-[14px] border px-2 py-3 text-[13px] font-semibold ${
                  selected
                    ? "border-domain-running-ink bg-[#EAF3FF] text-domain-running-ink"
                    : "border-border-hairline bg-[#F5F5F9] text-text-secondary"
                }`}
              >
                {selected && (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-domain-running-ink text-white">
                    <CheckGlyph className="h-2.5 w-2.5" />
                  </span>
                )}
                {EXPORT_LABELS[format]}
              </button>
            );
          })}
        </fieldset>
        <button
          type="button"
          onClick={() => setExportedFormat(exportFormat)}
          className="w-full rounded-[14px] bg-domain-running-ink py-3.5 text-[15px] font-semibold text-white hover:opacity-95"
        >
          Generar exportación
        </button>
        {exportedFormat && (
          <p
            role="status"
            className="rounded-[14px] bg-[#E9F8EE] px-4 py-3 text-[12.5px] leading-snug text-macro-carbs"
          >
            Exportación {EXPORT_LABELS[exportedFormat]} preparada. En esta demo no se genera ningún
            archivo. {SESSION_ONLY_NOTICE}
          </p>
        )}
      </SettingsCard>

      <div className="overflow-hidden rounded-[22px] bg-surface-card">
        {(
          [
            { doc: "privacy", label: "Política de privacidad", icon: <ShieldLockIcon /> },
            { doc: "terms", label: "Términos de servicio", icon: <DocumentIcon /> },
          ] as const
        ).map((item) => (
          <button
            key={item.doc}
            type="button"
            aria-expanded={legalDoc === item.doc}
            onClick={() => setLegalDoc((current) => (current === item.doc ? null : item.doc))}
            className="group flex w-full items-center gap-3 pl-4 text-left hover:bg-surface-subtle"
          >
            <IconTile tone={item.doc === "privacy" ? TONES.blue : TONES.neutral}>
              {item.icon}
            </IconTile>
            <span className="flex flex-1 items-center justify-between border-b border-border-hairline py-4 pr-4 group-last:border-b-0">
              <span className="text-[15px] font-medium text-text-primary">{item.label}</span>
              <ChevronRightIcon className="h-3.5 w-3.5 text-text-tertiary" />
            </span>
          </button>
        ))}
      </div>
      {legalDoc && <InlineNotice>{LEGAL_COPY[legalDoc]}</InlineNotice>}

      <aside
        aria-label="Aviso legal"
        className="rounded-[18px] border border-[#CFE2FB] bg-[#EEF5FE] px-4 py-3 text-[12px] leading-snug text-[#3A3A3C]"
      >
        {LEGAL_NOTICE}
      </aside>

      <SettingsCard label="Eliminar cuenta" className="space-y-3 border border-[#F2C4C2]">
        <div className="flex items-center gap-3">
          <IconTile tone={TONES.destructive}>
            <TrashIcon />
          </IconTile>
          <h2 className="text-[16px] font-bold text-[#C41C16]">Eliminar cuenta</h2>
        </div>
        <p className="text-[13.5px] leading-relaxed text-text-secondary">
          Borra permanentemente tu cuenta, rutinas, historial y resúmenes en el servidor. Tus
          registros dentro de Apple Salud permanecen intactos en tu teléfono.
        </p>
        <button
          type="button"
          onClick={() => setIsDeleteSheetOpen(true)}
          className="w-full rounded-full bg-[#D7261E] py-3.5 text-[15px] font-semibold text-white hover:opacity-95"
        >
          Eliminar mi cuenta
        </button>
        {deleteAttempted && (
          <p
            role="status"
            className="rounded-[14px] bg-[#FDECEC] px-4 py-3 text-[12.5px] leading-snug text-[#C41C16]"
          >
            {DEMO_DELETE_NOTICE}
          </p>
        )}
      </SettingsCard>

      {isDeleteSheetOpen && (
        <DeleteConfirmSheet
          onCancel={() => setIsDeleteSheetOpen(false)}
          onConfirm={() => {
            setIsDeleteSheetOpen(false);
            setDeleteAttempted(true);
          }}
        />
      )}
    </div>
  );
}
