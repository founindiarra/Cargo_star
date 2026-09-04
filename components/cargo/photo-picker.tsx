import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import React, { useCallback } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { ensureCameraAccess } from '@/hooks/use-camera-permission';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

/**
 * Ajout de photos du produit : appareil photo du téléphone ou galerie.
 * Les URI retournées sont conservées telles quelles dans le colis.
 *
 * L'autorisation passe par `hooks/use-camera-permission` : elle distingue le
 * refus redemandable du refus définitif, qui ne se débloque que depuis les
 * réglages du téléphone. Sans cette distinction, un utilisateur ayant refusé
 * une fois appuierait indéfiniment sur « Prendre une photo » sans qu'il ne
 * se passe rien.
 */
export function PhotoPicker({
  photos,
  onChange,
  max = 6,
}: {
  photos: string[];
  onChange: (next: string[]) => void;
  max?: number;
}) {
  const c = useTheme();
  const { t } = useI18n();

  const add = useCallback(
    async (source: 'camera' | 'library') => {
      try {
        if (source === 'camera') {
          // L'aide dit elle-même quoi faire en cas de refus : il n'y a rien
          // à afficher ici.
          if (!(await ensureCameraAccess(t))) return;

          const result = await ImagePicker.launchCameraAsync({ quality: 0.6 });
          if (!result.canceled) onChange([...photos, ...result.assets.map((a) => a.uri)].slice(0, max));
          return;
        }

        // Android Photo Picker / sélecteur système : aucun accès global à la
        // photothèque n'est demandé. L'utilisateur choisit uniquement les
        // fichiers auxquels CARGO STAR peut accéder.
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.6,
          allowsMultipleSelection: true,
          selectionLimit: Math.max(1, max - photos.length),
        });
        if (!result.canceled) onChange([...photos, ...result.assets.map((a) => a.uri)].slice(0, max));
      } catch {
        Alert.alert(t('scanNotAvailable'));
      }
    },
    [photos, onChange, max, t],
  );

  const remove = (uri: string) => onChange(photos.filter((p) => p !== uri));

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {photos.map((uri) => (
          <View key={uri} style={styles.thumbWrap}>
            <Image source={{ uri }} style={styles.thumb} />
            <Pressable onPress={() => remove(uri)} hitSlop={8} style={styles.remove}>
              <Ionicons name="close" size={12} color={Palette.white} />
            </Pressable>
          </View>
        ))}

        {photos.length < max ? (
          <>
            <Action
              icon="camera-outline"
              label={t('takePhoto')}
              onPress={() => add('camera')}
              color={c.primary}
              background={c.primarySoft}
            />
            <Action
              icon="images-outline"
              label={t('fromGallery')}
              onPress={() => add('library')}
              color={c.textMuted}
              background={c.surfaceAlt}
            />
          </>
        ) : null}
      </ScrollView>

      {photos.length === 0 ? (
        <Text style={[styles.empty, { color: c.textMuted }]}>{t('noPhotos')}</Text>
      ) : null}
    </View>
  );
}

function Action({
  icon,
  label,
  onPress,
  color,
  background,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  color: string;
  background: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: background, opacity: pressed ? 0.8 : 1 },
      ]}>
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[styles.actionLabel, { color }]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Galerie en lecture seule, utilisée dans la fiche colis */
export function PhotoStrip({ photos }: { photos: string[] }) {
  const c = useTheme();
  const { t } = useI18n();
  if (!photos.length) {
    return <Text style={[styles.empty, { color: c.textMuted }]}>{t('noPhotos')}</Text>;
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
      {photos.map((uri) => (
        <Image key={uri} source={{ uri }} style={[styles.thumb, { marginRight: Spacing.sm }]} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: { paddingVertical: 2 },
  thumbWrap: { marginRight: Spacing.sm },
  thumb: { width: 78, height: 78, borderRadius: Radius.md, backgroundColor: Palette.gray200 },
  remove: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Palette.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  action: {
    width: 78,
    height: 78,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
    paddingHorizontal: 4,
  },
  actionLabel: { fontSize: 9, fontWeight: '700', textAlign: 'center', marginTop: 4 },
  empty: { fontSize: FontSize.xs, fontStyle: 'italic', marginTop: Spacing.sm },
});
