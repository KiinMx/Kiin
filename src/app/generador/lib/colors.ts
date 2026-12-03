export interface SubjectColor {
  strong: string;
  soft: string;
  border: string;
  text: string;
}

// A richer, higher-contrast variation of Kiin's neon palette. The hues keep the
// original playful identity while making white text readable on every block.
const PALETTE: SubjectColor[] = [
  { strong: "#6D4AFF", soft: "#EEE9FF", border: "#B9A6FF", text: "#FFFFFF" },
  { strong: "#0369A1", soft: "#E0F2FE", border: "#7DD3FC", text: "#FFFFFF" },
  { strong: "#BE185D", soft: "#FCE7F3", border: "#F9A8D4", text: "#FFFFFF" },
  { strong: "#B45309", soft: "#FEF3C7", border: "#FCD34D", text: "#FFFFFF" },
  { strong: "#4338CA", soft: "#E0E7FF", border: "#A5B4FC", text: "#FFFFFF" },
  { strong: "#0F766E", soft: "#CCFBF1", border: "#5EEAD4", text: "#FFFFFF" },
  { strong: "#7E22CE", soft: "#F3E8FF", border: "#D8B4FE", text: "#FFFFFF" },
  { strong: "#C2410C", soft: "#FFEDD5", border: "#FDBA74", text: "#FFFFFF" },
  { strong: "#1D4ED8", soft: "#DBEAFE", border: "#93C5FD", text: "#FFFFFF" },
  { strong: "#A21CAF", soft: "#FAE8FF", border: "#F0ABFC", text: "#FFFFFF" },
  { strong: "#15803D", soft: "#DCFCE7", border: "#86EFAC", text: "#FFFFFF" },
  { strong: "#9F1239", soft: "#FFE4E6", border: "#FDA4AF", text: "#FFFFFF" },
];

export const getSubjectColor = (index: number): SubjectColor =>
  PALETTE[((index % PALETTE.length) + PALETTE.length) % PALETTE.length];

export const getSubjectColorFromId = (subjectId: string): SubjectColor => {
  let hash = 0;
  for (let index = 0; index < subjectId.length; index += 1) {
    hash = (hash * 31 + subjectId.charCodeAt(index)) | 0;
  }
  return getSubjectColor(Math.abs(hash));
};
