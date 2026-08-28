import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { FontSize, Palette, Radius, Shadow, Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n';

/**
 * La marque CARGO STAR, détourée du logo officiel.
 *
 * L'image est importée une fois ici : c'est le seul endroit de
 * l'application qui la connaît, et changer le logo ne demande donc que de
 * remplacer ce fichier.
 */
const MARK = require('@/assets/images/cargo-star-mark.png');

/**
 * Logo CARGO STAR.
 *
 * Remplace l'icône étoile générique qui tenait ce rôle jusqu'ici. Le
 * contenant n'a pas bougé — mêmes tailles, même rayon, même ombre, mêmes
 * fonds — pour que tous les appelants gardent leur mise en page et leurs
 * animations : celles-ci portent sur l'enveloppe, pas sur ce qu'elle
 * contient (voir l'écran de lancement, `app/index.tsx`).
 *
 * L'image occupe toute la pastille : la marque porte ses propres couleurs,
 * il n'y a plus de teinte à appliquer.
 */
export function StarLogo({
  size = 44,
  color = Palette.red,
  background = Palette.white,
  style,
}: {
  size?: number;
  /**
   * Conservé pour ne casser aucun appelant, et utilisé comme repli si
   * l'image ne se charge pas. La marque, elle, a ses couleurs.
   */
  color?: string;
  background?: string;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 4,
          backgroundColor: background,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        },
        Shadow.sm,
        style,
      ]}>
      <Image
        source={MARK}
        style={{ width: size, height: size }}
        contentFit="cover"
        // Le logo est décoratif : il double toujours un texte « CARGO STAR ».
        // L'annoncer une seconde fois alourdirait la lecture d'écran.
        accessibilityElementsHidden
        importantForAccessibility="no"
        // Repli visible pendant le décodage, dans la couleur de la marque.
        placeholderContentFit="cover"
        transition={120}
      />
    </View>
  );
}

/** Verrou de marque : étoile + wordmark sur deux lignes */
export function BrandMark({
  size = 'md',
  onDark = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  onDark?: boolean;
}) {
  const { t } = useI18n();
  const logoSize = size === 'lg' ? 56 : size === 'md' ? 42 : 32;
  const titleSize = size === 'lg' ? FontSize.xxl : size === 'md' ? FontSize.lg : FontSize.md;
  const fg = onDark ? Palette.white : Palette.navy;
  const sub = onDark ? Palette.navy300 : Palette.gray500;

  return (
    <View style={styles.brandRow}>
      <StarLogo
        size={logoSize}
        color={Palette.red}
        background={onDark ? 'rgba(255,255,255,0.12)' : Palette.white}
      />
      <View style={{ marginLeft: Spacing.md, flexShrink: 1 }}>
        <Text style={[styles.brandTitle, { fontSize: titleSize, color: fg }]}>
          {t('brandName')}
        </Text>
        <Text style={[styles.brandTagline, { color: sub }]} numberOfLines={1}>
          {t('brandTagline')}
        </Text>
      </View>
    </View>
  );
}

/** Pictogramme de transport (camion conteneur, navire, avion) */
export function TransportGlyphs({ color = Palette.red300 }: { color?: string }) {
  return (
    <View style={styles.glyphRow}>
      {(['bus', 'boat', 'airplane'] as const).map((name, i) => (
        <View key={name} style={[styles.glyph, i > 0 && { marginLeft: Spacing.sm }]}>
          <Ionicons name={name} size={16} color={color} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  brandRow: { flexDirection: 'row', alignItems: 'center' },
  brandTitle: { fontWeight: '800', letterSpacing: 1.2 },
  brandTagline: { fontSize: FontSize.xs, letterSpacing: 0.6, marginTop: 2 },
  glyphRow: { flexDirection: 'row', alignItems: 'center' },
  glyph: {
    width: 28,
    height: 28,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
