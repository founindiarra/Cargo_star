import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { encodeQR } from '@/lib/qrcode';

/**
 * Rendu d'un QR Code sans dépendance native : la matrice est dessinée avec
 * des <View>, une ligne à la fois, en regroupant les modules contigus.
 */
export function QRCode({
  value,
  size = 180,
  quietZone = 3,
  color = Palette.black,
  background = Palette.white,
}: {
  value: string;
  size?: number;
  quietZone?: number;
  color?: string;
  background?: string;
}) {
  const matrix = useMemo(() => {
    try {
      return encodeQR(value);
    } catch {
      return null;
    }
  }, [value]);

  if (!matrix) {
    return (
      <View style={[styles.fallback, { width: size, height: size, backgroundColor: background }]}>
        <Text style={styles.fallbackText}>QR</Text>
      </View>
    );
  }

  const n = matrix.length;
  const total = n + quietZone * 2;
  const cell = size / total;

  return (
    <View
      style={{
        width: size,
        height: size,
        backgroundColor: background,
        padding: cell * quietZone,
        borderRadius: Radius.sm,
      }}>
      {matrix.map((row, r) => {
        // Regroupement des modules sombres contigus pour limiter le nombre de vues
        const runs: { start: number; length: number }[] = [];
        let start = -1;
        for (let c = 0; c <= n; c++) {
          const dark = c < n && row[c];
          if (dark && start === -1) start = c;
          if (!dark && start !== -1) {
            runs.push({ start, length: c - start });
            start = -1;
          }
        }
        return (
          <View key={r} style={{ height: cell, flexDirection: 'row' }}>
            {runs.map((run, i) => (
              <View
                key={i}
                style={{
                  position: 'absolute',
                  left: run.start * cell,
                  width: run.length * cell,
                  height: cell,
                  backgroundColor: color,
                }}
              />
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Palette.gray300,
  },
  fallbackText: { color: Palette.gray400, fontSize: FontSize.lg, fontWeight: '800' },
});

/** Bloc étiquette : QR Code + référence lisible */
export function QRBlock({
  value,
  reference,
  caption,
  size = 180,
}: {
  value: string;
  reference: string;
  caption?: string;
  size?: number;
}) {
  return (
    <View style={blockStyles.wrap}>
      <QRCode value={value} size={size} />
      <Text style={blockStyles.reference}>{reference}</Text>
      {caption ? <Text style={blockStyles.caption}>{caption}</Text> : null}
    </View>
  );
}

const blockStyles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  reference: {
    marginTop: Spacing.md,
    fontSize: FontSize.md,
    fontWeight: '800',
    letterSpacing: 2,
    color: Palette.navy,
  },
  caption: {
    marginTop: 2,
    fontSize: FontSize.xs,
    color: Palette.gray500,
    textAlign: 'center',
  },
});
