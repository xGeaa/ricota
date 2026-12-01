import { Fragment, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Divider, Text } from '@/components/ui';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

import type { CompendiumKind } from '@/features/compendium/types';
import { isCompendiumKind } from '@/features/compendium/types';

/**
 * Renders the compendium's Markdown subset: paragraphs, **bold**, _italic_,
 * "- " lists, "### " headings, "---" rules, "| a | b |" table rows and
 * [label](kind/id) links to other entries.
 */
export function Markdown({
  text,
  onLink,
  muted,
}: {
  text: string | undefined;
  onLink?: (kind: CompendiumKind, id: string) => void;
  muted?: boolean;
}) {
  const { spacing, colors } = useTheme();
  if (!text) return null;
  const blocks = text.split(/\n{2,}/);
  return (
    <View style={{ gap: spacing.sm }}>
      {blocks.map((block, i) => {
        const trimmed = block.trim();
        if (trimmed === '---') return <Divider key={i} />;
        if (trimmed.startsWith('### '))
          return (
            <Text key={i} variant="subheading" color="accentStrong">
              {inline(trimmed.slice(4), onLink)}
            </Text>
          );
        const lines = trimmed.split('\n');
        if (lines.every((l) => l.startsWith('- ')))
          return (
            <View key={i} style={{ gap: 4 }}>
              {lines.map((l, j) => (
                <View key={j} style={styles.row}>
                  <Text color="accentStrong" style={styles.bullet}>
                    •
                  </Text>
                  <Text color={muted ? 'textMuted' : 'text'} style={styles.flex}>
                    {inline(l.slice(2), onLink)}
                  </Text>
                </View>
              ))}
            </View>
          );
        if (lines.every((l) => l.startsWith('|')))
          return (
            <View key={i} style={[styles.table, { borderColor: colors.border }]}>
              {lines.map((l, j) => (
                <View
                  key={j}
                  style={[
                    styles.tr,
                    {
                      borderColor: colors.border,
                      backgroundColor: j === 0 ? colors.surfaceRaised : undefined,
                    },
                  ]}>
                  {l
                    .replace(/^\||\|$/g, '')
                    .split('|')
                    .map((cell, k) => (
                      <Text
                        key={k}
                        variant="caption"
                        style={[styles.td, j === 0 ? { fontFamily: fonts.bodySemi } : null]}>
                        {inline(cell.trim(), onLink)}
                      </Text>
                    ))}
                </View>
              ))}
            </View>
          );
        return (
          <Text key={i} color={muted ? 'textMuted' : 'text'}>
            {lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 ? '\n' : null}
                {inline(l, onLink)}
              </Fragment>
            ))}
          </Text>
        );
      })}
    </View>
  );
}

const TOKEN = /(\*\*[^*]+\*\*|_[^_]+_|\[[^\]]+\]\([a-z]+\/[^)]+\))/g;

function inline(text: string, onLink?: (kind: CompendiumKind, id: string) => void): ReactNode[] {
  return text.split(TOKEN).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4)
      return (
        <Text key={i} style={{ fontFamily: fonts.bodySemi }}>
          {part.slice(2, -2)}
        </Text>
      );
    if (part.startsWith('_') && part.endsWith('_') && part.length > 2)
      return (
        <Text key={i} style={{ fontStyle: 'italic' }}>
          {part.slice(1, -1)}
        </Text>
      );
    const link = /^\[([^\]]+)\]\(([a-z]+)\/([^)]+)\)$/.exec(part);
    if (link) {
      const [, label, kind, id] = link;
      if (onLink && kind && id && isCompendiumKind(kind))
        return (
          <Text
            key={i}
            color="accentStrong"
            style={styles.link}
            accessibilityRole="link"
            onPress={() => onLink(kind, id)}>
            {label}
          </Text>
        );
      return label;
    }
    return part;
  });
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  bullet: { width: 12 },
  flex: { flex: 1 },
  link: { textDecorationLine: 'underline' },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, overflow: 'hidden' },
  tr: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  td: { flex: 1, padding: 6 },
});
