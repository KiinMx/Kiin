import React from "react";
import {
  Document,
  Font,
  Image,
  Link,
  Page,
  StyleSheet,
  Text,
  View,
  type DocumentProps,
} from "@react-pdf/renderer";
import { DAYS, type CatalogGroup } from "@/lib/catalog/types";
import { getSubjectColorFromId, type SubjectColor } from "../colors";
import {
  buildScheduleLayout,
  formatGap,
  formatHourMark,
  groupSlotLabel,
  summarizeExport,
} from "./scheduleLayout";

Font.register({
  family: "Quicksand",
  src: "/fonts/Quicksand.ttf",
});

Font.register({
  family: "Geist",
  src: "/fonts/GeistVF.woff",
});

const TIME_COLUMN_WIDTH = 30;
const PAGE_PADDING = 32;

// The PDF is both shared on screen and printed, so the type scale is tuned a
// little above the on-screen UI. One multiplier keeps every text style in sync.
const FONT_SCALE = 1.2;
const fs = (size: number): number => Math.round(size * FONT_SCALE * 10) / 10;

const colors = {
  bg: "#F7F5FC",
  surface: "#FFFFFF",
  surface2: "#F1EDF9",
  border: "#E6E0F0",
  text: "#211A33",
  muted: "#6F6782",
  subtle: "#9A92AA",
  primary: "#7C3AED",
  primaryStrong: "#5B21B6",
  primarySoft: "#F1EAFE",
  primaryBorder: "#C9B6F5",
  emerald: "#047857",
  emeraldSoft: "#ECFDF5",
  emeraldBorder: "#A7F3D0",
  rose: "#BE123C",
  roseSoft: "#FFF1F2",
  roseBorder: "#FECDD3",
};

export interface ScheduleDocumentProps {
  groups: CatalogGroup[];
  periodLabel: string;
  catalogDateLabel?: string | null;
  colorBySubject?: Record<string, SubjectColor>;
  logoSrc?: string;
  generatedAt?: Date;
}

const resolveColor = (
  group: CatalogGroup,
  colorBySubject?: Record<string, SubjectColor>
): SubjectColor => colorBySubject?.[group.subjectId] ?? getSubjectColorFromId(group.subjectId);

const formatGeneratedAt = (date: Date): string =>
  date
    .toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" })
    .replace(".", "");

export function ScheduleDocument({
  groups,
  periodLabel,
  catalogDateLabel,
  colorBySubject,
  logoSrc = "/img/logo/color_black.png",
  generatedAt = new Date(),
}: ScheduleDocumentProps): React.ReactElement<DocumentProps> {
  const layout = buildScheduleLayout(groups);
  const summary = summarizeExport(groups);
  // Fewer subjects leave room for a taller, easier-to-read weekly grid. Dense
  // schedules stay compact so the detail cards remain on the first page.
  const hourHeight = groups.length > 6 ? 20 : groups.length > 3 ? 23 : 28;
  const gridHeight = ((layout.endMinutes - layout.startMinutes) / 60) * hourHeight;

  return (
    <Document
      title={`Horario Kiin · ${periodLabel}`}
      author="Kiin"
      subject="Horario académico"
      creator="Kiin"
      producer="Kiin"
    >
      <Page size="A4" style={styles.page} wrap>
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.brand}>
              {/* react-pdf Image is not an HTML image, so alt text does not apply. */}
              {/* eslint-disable-next-line jsx-a11y/alt-text */}
              <Image style={styles.logo} src={logoSrc} />
              <Text style={styles.brandName}>Kiin</Text>
            </View>

            <View style={styles.headerChips}>
              {periodLabel ? (
                <View style={styles.periodChip}>
                  <View style={styles.periodDot} />
                  <Text style={styles.periodChipText}>{periodLabel}</Text>
                </View>
              ) : null}
              {catalogDateLabel ? (
                <View style={styles.catalogChip}>
                  <View style={styles.catalogDot} />
                  <Text style={styles.catalogChipText}>Horarios de {catalogDateLabel}</Text>
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.titleRow}>
            <View style={styles.titleBlock}>
              <Text style={styles.eyebrow}>TU HORARIO ACADÉMICO</Text>
              <Text style={styles.title}>Tu horario</Text>
              <Text style={styles.subtitle}>
                {summary.subjectCount}{" "}
                {summary.subjectCount === 1 ? "materia" : "materias"} ·{" "}
                {summary.totalCredits} créditos · {summary.campusDays}{" "}
                {summary.campusDays === 1 ? "día" : "días"} de clase
              </Text>
            </View>
            <View style={styles.generatedBox}>
              <Text style={styles.generatedLabel}>GENERADO</Text>
              <Text style={styles.generatedValue}>{formatGeneratedAt(generatedAt)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.metrics}>
          <View style={[styles.metric, styles.metricAccent]}>
            <Text style={styles.metricLabelAccent}>MATERIAS</Text>
            <Text style={styles.metricValueAccent}>{summary.subjectCount}</Text>
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>CRÉDITOS</Text>
            <Text style={styles.metricValue}>{summary.totalCredits}</Text>
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>DÍAS DE CLASE</Text>
            <Text style={styles.metricValue}>{summary.campusDays}</Text>
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>HUECOS</Text>
            <Text style={styles.metricValue}>{formatGap(summary.gapMinutes)}</Text>
          </View>
        </View>

        <View style={styles.scheduleCard}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>Horario semanal</Text>
              <Text style={styles.cardSubtitle}>
                {formatHourMark(layout.startMinutes)} – {formatHourMark(layout.endMinutes)} hrs
              </Text>
            </View>
            <View
              style={[
                styles.statusChip,
                summary.hasConflict ? styles.statusChipRose : styles.statusChipEmerald,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: summary.hasConflict ? colors.rose : colors.emerald },
                ]}
              />
              <Text
                style={[
                  styles.statusText,
                  { color: summary.hasConflict ? colors.rose : colors.emerald },
                ]}
              >
                {summary.hasConflict ? "Con choques de horario" : "Sin choques de horario"}
              </Text>
            </View>
          </View>

          <View style={styles.gridHeader}>
            <View style={styles.timeHeadCell}>
              <Text style={styles.dayLabel}>HORA</Text>
            </View>
            {DAYS.map((day) => (
              <View key={day} style={styles.dayHeadCell}>
                <Text style={styles.dayLabel}>{day.toUpperCase()}</Text>
              </View>
            ))}
          </View>

          <View style={styles.gridBody}>
            <View style={[styles.timeColumn, { width: TIME_COLUMN_WIDTH }]}>
              {layout.hourMarks.map((minutes) => (
                <View key={minutes} style={[styles.timeCell, { height: hourHeight }]}>
                  <Text style={styles.timeText}>{formatHourMark(minutes)}</Text>
                </View>
              ))}
            </View>

            {DAYS.map((day) => (
              <View key={day} style={[styles.dayColumn, { height: gridHeight }]}>
                {layout.hourMarks.map((minutes) => (
                  <View
                    key={minutes}
                    style={[
                      styles.hourLine,
                      { top: ((minutes - layout.startMinutes) / 60) * hourHeight },
                    ]}
                  />
                ))}

                {layout.blocksByDay[day].map(({ group, slot }, index) => {
                  const color = resolveColor(group, colorBySubject);
                  const top =
                    ((slot.startMinutes - layout.startMinutes) / 60) * hourHeight;
                  const rawHeight =
                    ((slot.endMinutes - slot.startMinutes) / 60) * hourHeight;
                  const height = Math.max(rawHeight - 2, 16);
                  const compact = height < 34;
                  const conflicted = layout.conflictingGroupIds.includes(group.id);

                  return (
                    <View
                      key={`${group.id}-${slot.day}-${slot.start}-${index}`}
                      style={[
                        styles.block,
                        {
                          top,
                          height,
                          backgroundColor: color.strong,
                          borderColor: conflicted ? colors.rose : color.strong,
                          borderWidth: conflicted ? 1.4 : 0,
                        },
                      ]}
                    >
                      <Text
                        style={[styles.blockTitle, compact ? styles.blockTitleCompact : undefined]}
                      >
                        {group.subjectName}
                      </Text>
                      {!compact ? (
                        <Text style={styles.blockMeta}>
                          G{group.group}
                          {slot.room ? ` · ${slot.room}` : ""}
                        </Text>
                      ) : null}
                      {!compact && height >= 48 ? (
                        <Text style={styles.blockMeta}>
                          {slot.start}–{slot.end}
                        </Text>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        </View>

        <View style={styles.detailsHeader}>
          <Text style={styles.detailsTitle}>Materias y grupos</Text>
          <Text style={styles.detailsCount}>
            {groups.length} {groups.length === 1 ? "grupo" : "grupos"}
          </Text>
        </View>

        <View style={styles.detailsGrid}>
          {groups.map((group) => {
            const color = resolveColor(group, colorBySubject);
            return (
              <View key={group.id} style={styles.detailCard}>
                <View style={[styles.detailAccent, { backgroundColor: color.strong }]} />
                <View style={styles.detailBody}>
                  <View style={styles.detailTop}>
                    <Text style={styles.detailName}>{group.subjectName}</Text>
                    <View style={[styles.groupChip, { backgroundColor: color.strong }]}>
                      <Text style={styles.groupChipText}>G{group.group}</Text>
                    </View>
                  </View>
                  <Text style={styles.detailProfessor}>{group.professor || "Sin profesor asignado"}</Text>
                  <Text style={styles.detailSlots}>{groupSlotLabel(group.slots)}</Text>
                  <Text style={styles.detailMeta}>
                    {group.credits} créditos · {group.modality || group.type || "Sin modalidad"}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        <View fixed style={styles.footer}>
          <Text style={styles.footerText}>
            Kiin no es un sistema oficial de inscripción. Verifica tu horario con la facultad.
          </Text>
          <Link src="https://www.kiin.live" style={styles.footerLink}>
            www.kiin.live
          </Link>
        </View>
      </Page>
    </Document>
  );
}

const styles = StyleSheet.create({
  page: {
    backgroundColor: colors.bg,
    color: colors.text,
    fontFamily: "Geist",
    fontSize: fs(9),
    paddingTop: 28,
    paddingHorizontal: PAGE_PADDING,
    paddingBottom: 42,
  },
  header: {
    marginBottom: 10,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 11,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
  },
  logo: {
    width: 28,
    height: 28,
    marginRight: 7,
  },
  brandName: {
    fontFamily: "Quicksand",
    fontSize: fs(21),
    color: colors.text,
    letterSpacing: -0.3,
  },
  headerChips: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    flexWrap: "wrap",
  },
  periodChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 20,
    paddingVertical: 4,
    paddingHorizontal: 9,
    marginLeft: 6,
  },
  periodDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.primary,
    marginRight: 5,
  },
  periodChipText: {
    fontFamily: "Geist",
    fontSize: fs(8),
    color: colors.primaryStrong,
  },
  catalogChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.emeraldSoft,
    borderWidth: 0.7,
    borderColor: colors.emeraldBorder,
    borderRadius: 20,
    paddingVertical: 4,
    paddingHorizontal: 9,
    marginLeft: 6,
  },
  catalogDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.emerald,
    marginRight: 5,
  },
  catalogChipText: {
    fontFamily: "Geist",
    fontSize: fs(8),
    color: colors.emerald,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  titleBlock: {
    flexGrow: 1,
    paddingRight: 12,
  },
  eyebrow: {
    fontFamily: "Geist",
    fontSize: fs(7),
    letterSpacing: 1.4,
    color: colors.primary,
    marginBottom: 4,
  },
  title: {
    fontFamily: "Quicksand",
    fontSize: fs(25),
    lineHeight: 1.05,
    color: colors.text,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: fs(8.5),
    color: colors.muted,
    marginTop: 5,
  },
  generatedBox: {
    alignItems: "flex-end",
    paddingBottom: 2,
  },
  generatedLabel: {
    fontFamily: "Geist",
    fontSize: fs(6.5),
    letterSpacing: 1,
    color: colors.subtle,
  },
  generatedValue: {
    fontFamily: "Geist",
    fontSize: fs(9),
    color: colors.text,
    marginTop: 1,
  },
  metrics: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  metric: {
    width: "23.8%",
    backgroundColor: colors.surface,
    borderWidth: 0.8,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 9,
  },
  metricAccent: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
  },
  metricLabel: {
    fontFamily: "Geist",
    fontSize: fs(6.2),
    letterSpacing: 0.8,
    color: colors.subtle,
  },
  metricLabelAccent: {
    fontFamily: "Geist",
    fontSize: fs(6.2),
    letterSpacing: 0.8,
    color: colors.primaryStrong,
  },
  metricValue: {
    fontFamily: "Quicksand",
    fontSize: fs(16),
    color: colors.text,
    marginTop: 2,
  },
  metricValueAccent: {
    fontFamily: "Quicksand",
    fontSize: fs(16),
    color: colors.primaryStrong,
    marginTop: 2,
  },
  scheduleCard: {
    backgroundColor: colors.surface,
    borderWidth: 0.8,
    borderColor: colors.border,
    borderRadius: 14,
    overflow: "hidden",
    marginBottom: 10,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderBottomWidth: 0.8,
    borderBottomColor: colors.border,
  },
  cardTitle: {
    fontFamily: "Quicksand",
    fontSize: fs(10.5),
    color: colors.text,
  },
  cardSubtitle: {
    fontSize: fs(6.5),
    color: colors.subtle,
    marginTop: 1,
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    paddingVertical: 3,
    paddingHorizontal: 7,
  },
  statusChipEmerald: {
    backgroundColor: colors.emeraldSoft,
    borderWidth: 0.7,
    borderColor: colors.emeraldBorder,
  },
  statusChipRose: {
    backgroundColor: colors.roseSoft,
    borderWidth: 0.7,
    borderColor: colors.roseBorder,
  },
  statusDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginRight: 4,
  },
  statusText: {
    fontSize: fs(6.5),
    fontFamily: "Geist",
  },
  gridHeader: {
    flexDirection: "row",
    backgroundColor: colors.surface2,
    borderBottomWidth: 0.8,
    borderBottomColor: colors.border,
  },
  timeHeadCell: {
    width: TIME_COLUMN_WIDTH,
    paddingVertical: 4,
    alignItems: "center",
    justifyContent: "center",
    borderRightWidth: 0.8,
    borderRightColor: colors.border,
  },
  dayHeadCell: {
    flexGrow: 1,
    flexBasis: 0,
    paddingVertical: 4,
    alignItems: "center",
    justifyContent: "center",
    borderRightWidth: 0.8,
    borderRightColor: colors.border,
  },
  dayLabel: {
    fontFamily: "Geist",
    fontSize: fs(6.2),
    letterSpacing: 0.6,
    color: colors.muted,
  },
  gridBody: {
    flexDirection: "row",
  },
  timeColumn: {
    borderRightWidth: 0.8,
    borderRightColor: colors.border,
    backgroundColor: colors.surface2,
  },
  timeCell: {
    justifyContent: "flex-start",
    paddingTop: 0,
    alignItems: "center",
  },
  timeText: {
    fontFamily: "Geist",
    fontSize: fs(5.6),
    color: colors.subtle,
    marginTop: -2,
  },
  dayColumn: {
    flexGrow: 1,
    flexBasis: 0,
    position: "relative",
    borderRightWidth: 0.8,
    borderRightColor: colors.border,
  },
  hourLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 0.6,
    backgroundColor: colors.border,
  },
  block: {
    position: "absolute",
    left: 1.2,
    right: 1.2,
    borderRadius: 3.5,
    overflow: "hidden",
    paddingVertical: 2.5,
    paddingHorizontal: 3,
  },
  blockTitle: {
    fontFamily: "Geist",
    fontSize: fs(6.4),
    lineHeight: 1.15,
    color: "#FFFFFF",
  },
  blockTitleCompact: {
    fontSize: fs(5.8),
  },
  blockMeta: {
    fontSize: fs(5.4),
    lineHeight: 1.25,
    color: "rgba(255,255,255,0.88)",
    marginTop: 1,
  },
  detailsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 5,
    paddingHorizontal: 1,
  },
  detailsTitle: {
    fontFamily: "Quicksand",
    fontSize: fs(10.5),
    color: colors.text,
  },
  detailsCount: {
    fontSize: fs(6.8),
    color: colors.subtle,
  },
  detailsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  detailCard: {
    width: "48.9%",
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderWidth: 0.8,
    borderColor: colors.border,
    borderRadius: 9,
    overflow: "hidden",
    marginBottom: 4,
  },
  detailAccent: {
    width: 3.5,
  },
  detailBody: {
    flexGrow: 1,
    flexBasis: 0,
    paddingVertical: 4,
    paddingHorizontal: 7,
  },
  detailTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  detailName: {
    flexGrow: 1,
    flexBasis: 0,
    fontFamily: "Geist",
    fontSize: fs(7.4),
    lineHeight: 1.15,
    color: colors.text,
    paddingRight: 4,
  },
  groupChip: {
    borderRadius: 8,
    paddingVertical: 1,
    paddingHorizontal: 4,
  },
  groupChipText: {
    fontFamily: "Geist",
    fontSize: fs(5.4),
    color: "#FFFFFF",
  },
  detailProfessor: {
    fontSize: fs(6.2),
    color: colors.muted,
    marginTop: 1.5,
  },
  detailSlots: {
    fontSize: fs(5.8),
    color: colors.primaryStrong,
    marginTop: 1.5,
  },
  detailMeta: {
    fontSize: fs(5.6),
    color: colors.subtle,
    marginTop: 1.5,
  },
  footer: {
    position: "absolute",
    left: PAGE_PADDING,
    right: PAGE_PADDING,
    bottom: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 0.7,
    borderTopColor: colors.border,
    paddingTop: 6,
  },
  footerText: {
    fontSize: fs(5.8),
    color: colors.subtle,
  },
  footerLink: {
    fontFamily: "Geist",
    fontSize: fs(6.4),
    color: colors.primary,
    textDecoration: "none",
  },
});
