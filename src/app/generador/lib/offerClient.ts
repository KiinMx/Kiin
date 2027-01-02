import { buildOfferKey } from "@/lib/offers/ids";
import { computeSha256Hex } from "@/lib/offers/offerService";
import type {
  CommonOffer,
  CourseRow,
  OfferManifest,
  OfferMetaRow,
  SubjectRow,
} from "@/lib/offers/types";
import {
  cacheFillOffer,
  getAllCoursesByOffer,
  getOfferMeta,
  getSubjectsByOffer,
} from "./offerDb";

export interface LoadedOffer {
  manifest: OfferManifest;
  meta: OfferMetaRow;
  subjects: SubjectRow[];
  courses: CourseRow[];
  fromCache: boolean;
}

export async function fetchManifest(
  faculty: string,
  period: string
): Promise<OfferManifest> {
  const response = await fetch(
    `/api/manifest?faculty=${encodeURIComponent(faculty)}&period=${encodeURIComponent(period)}`,
    { cache: "default" }
  );
  if (!response.ok) {
    throw new Error("No fue posible consultar el manifiesto de ofertas.");
  }
  return (await response.json()) as OfferManifest;
}

export async function verifyOfferBytesChecksum(
  bytes: Uint8Array,
  expectedChecksum: string
): Promise<boolean> {
  if (!expectedChecksum || expectedChecksum === "dev") return true;
  try {
    const actual = await computeSha256Hex(bytes);
    return actual === expectedChecksum;
  } catch {
    // En contextos HTTP no seguros sin crypto.subtle ni Node crypto, no bloquear desarrollo local.
    return true;
  }
}

export async function loadOfferVersion(options: {
  faculty: string;
  period: string;
  versionId?: string | null;
  forceRefresh?: boolean;
}): Promise<LoadedOffer> {
  const manifest = await fetchManifest(options.faculty, options.period);
  const targetVersionId = options.versionId ?? manifest.current;

  if (!targetVersionId) {
    throw new Error(
      `No hay una oferta publicada para ${options.faculty.toUpperCase()} (${options.period}).`
    );
  }

  const versionEntry = manifest.versions.find((v) => v.id === targetVersionId);
  if (!versionEntry) {
    throw new Error(
      `La versión "${targetVersionId}" no está disponible en el manifiesto.`
    );
  }

  if (!options.forceRefresh) {
    const cachedMeta = await getOfferMeta(
      options.faculty,
      options.period,
      targetVersionId
    );
    if (cachedMeta && cachedMeta.checksum === versionEntry.checksum) {
      const offerKey = buildOfferKey(options.faculty, options.period, targetVersionId);
      const [subjects, courses] = await Promise.all([
        getSubjectsByOffer(offerKey),
        getAllCoursesByOffer(offerKey),
      ]);
      if (subjects.length > 0) {
        return {
          manifest,
          meta: cachedMeta,
          subjects,
          courses,
          fromCache: true,
        };
      }
    }
  }

  const response = await fetch(versionEntry.url, {
    cache: options.forceRefresh ? "no-store" : "default",
  });
  if (!response.ok) {
    throw new Error(`No fue posible descargar la oferta "${targetVersionId}".`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  const valid = await verifyOfferBytesChecksum(bytes, versionEntry.checksum);
  if (!valid) {
    throw new Error(
      `La integridad (SHA-256) de la oferta "${targetVersionId}" no coincide con el manifiesto.`
    );
  }

  const offer = JSON.parse(new TextDecoder().decode(bytes)) as CommonOffer;
  const keepVersions = manifest.current ? [manifest.current] : [];

  const bundle = await cacheFillOffer(offer, {
    versionId: targetVersionId,
    checksum: versionEntry.checksum,
    url: versionEntry.url,
    keepVersions,
  });

  return {
    manifest,
    meta: bundle.meta,
    subjects: bundle.subjects,
    courses: bundle.courses,
    fromCache: false,
  };
}
