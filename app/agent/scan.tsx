import { Ionicons } from '@expo/vector-icons';
import { CameraView } from 'expo-camera';
import { Redirect, useRouter } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NavyHeader } from '@/components/cargo/header';
import { SearchBar } from '@/components/cargo/search-bar';
import { Button, Card } from '@/components/cargo/ui';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { openAppSettings, useCameraAccess } from '@/hooks/use-camera-permission';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { useApp } from '@/store/app-store';

/**
 * Scan du QR Code de l'étiquette : retrouve le colis et ouvre directement sa
 * fiche agent, où le statut peut être mis à jour sans recherche manuelle.
 */
export default function AgentScanScreen() {
  const c = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { agent, resolveScan, getParcelByReference } = useApp();

  const { access, granted, ask } = useCameraAccess();
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const locked = useRef(false);

  const handle = useCallback(
    (raw: string) => {
      if (locked.current) return;
      locked.current = true;
      const parcel = resolveScan(raw);
      if (parcel) {
        router.replace({ pathname: '/agent/parcel/[id]', params: { id: parcel.id, scanned: '1' } });
      } else {
        setError(t('scanNotFound'));
        setTimeout(() => {
          locked.current = false;
          setError(null);
        }, 1800);
      }
    },
    [resolveScan, router, t],
  );

  const submitManual = () => {
    const parcel = getParcelByReference(manual);
    if (parcel) {
      router.replace({ pathname: '/agent/parcel/[id]', params: { id: parcel.id } });
    } else {
      setError(t('scanNotFound'));
    }
  };

  if (!agent) return <Redirect href="/(auth)/agent" />;

  const cameraUsable = granted;

  /*
   * Trois messages, trois situations distinctes.
   *
   * Un refus définitif ne se redemande pas : le dire évite d'appuyer sur un
   * bouton qui, sur le téléphone, n'ouvre plus aucune boîte de dialogue.
   */
  const permTitle =
    access === 'unsupported'
      ? t('scanNotAvailable')
      : access === 'blocked'
        ? t('cameraBlocked')
        : t('scanPermission');

  const permSub =
    access === 'blocked' ? t('cameraBlockedSub') : t('scanPermissionSub');

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader back={false} title={t('scanTitle')} subtitle={t('scanHint')} />

      <View style={styles.body}>
        {cameraUsable ? (
          <View style={styles.cameraWrap}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => handle(data)}
            />
            <View style={styles.overlay} pointerEvents="none">
              <View style={styles.frame}>
                <Corner style={{ top: -2, left: -2, borderTopWidth: 4, borderLeftWidth: 4 }} />
                <Corner style={{ top: -2, right: -2, borderTopWidth: 4, borderRightWidth: 4 }} />
                <Corner style={{ bottom: -2, left: -2, borderBottomWidth: 4, borderLeftWidth: 4 }} />
                <Corner style={{ bottom: -2, right: -2, borderBottomWidth: 4, borderRightWidth: 4 }} />
              </View>
              <Text style={styles.overlayText}>{t('scanHint')}</Text>
            </View>
          </View>
        ) : (
          <Card style={styles.permission}>
            <View style={[styles.permIcon, { backgroundColor: c.primarySoft }]}>
              <Ionicons name="camera-outline" size={28} color={c.primary} />
            </View>
            <Text style={[styles.permTitle, { color: c.text }]}>{permTitle}</Text>
            <Text style={[styles.permSub, { color: c.textMuted }]}>{permSub}</Text>
            {access !== 'unsupported' ? (
              <Button
                // Refus définitif : le bouton mène aux réglages, seul endroit
                // où l'autorisation peut encore être accordée.
                label={access === 'blocked' ? t('openSettings') : t('scanAllow')}
                icon={access === 'blocked' ? 'settings-outline' : 'camera-outline'}
                variant="accent"
                onPress={() => (access === 'blocked' ? openAppSettings() : void ask(t))}
                style={{ marginTop: Spacing.lg }}
              />
            ) : null}
          </Card>
        )}

        {error ? (
          <View style={[styles.error, { backgroundColor: c.accentSoft }]}>
            <Ionicons name="alert-circle" size={15} color={c.accent} />
            <Text style={[styles.errorText, { color: c.accent }]}>{error}</Text>
          </View>
        ) : null}

        {/* Repli manuel */}
        <View style={[styles.manual, { paddingBottom: insets.bottom + Spacing.lg }]}>
          <Text style={[styles.manualLabel, { color: c.textMuted }]}>{t('enterReference')}</Text>
          <SearchBar value={manual} onChangeText={setManual} onSubmit={submitManual} />
        </View>
      </View>
    </View>
  );
}

function Corner({ style }: { style: object }) {
  return <View style={[styles.corner, style]} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { flex: 1, padding: Spacing.xl },

  cameraWrap: {
    flex: 1,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: Palette.black,
  },
  overlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  frame: {
    width: '68%',
    aspectRatio: 1,
    borderRadius: Radius.md,
  },
  corner: { position: 'absolute', width: 34, height: 34, borderColor: Palette.red, borderRadius: 6 },
  overlayText: {
    color: Palette.white,
    fontSize: FontSize.xs,
    marginTop: Spacing.xl,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
  },

  permission: { alignItems: 'center', paddingVertical: Spacing.xxxl },
  permIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  permTitle: { fontSize: FontSize.md, fontWeight: '800', textAlign: 'center' },
  permSub: { fontSize: FontSize.sm, textAlign: 'center', marginTop: Spacing.sm, lineHeight: 20 },

  error: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: Radius.sm,
    marginTop: Spacing.md,
  },
  errorText: { fontSize: FontSize.sm, fontWeight: '700', marginLeft: 6 },

  manual: { marginTop: Spacing.lg },
  manualLabel: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
});
