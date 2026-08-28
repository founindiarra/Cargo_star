import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, SectionTitle } from '@/components/cargo/ui';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { WAREHOUSE, buildMark, warehouseBlock } from '@/data/warehouse';
import { useApp } from '@/store/app-store';

/**
 * L'adresse de l'entrepôt de Foshan, à coller sur 1688, Taobao ou Alibaba.
 *
 * Deux boutons plutôt qu'un, parce que ce sont deux gestes différents au
 * moment de commander : l'adresse va dans le champ « livraison », la marque
 * (唛头) dans le champ « remarque » du vendeur. Les fournir ensemble oblige
 * le client à découper le texte lui-même, sur un téléphone, dans une langue
 * qu'il ne lit pas.
 *
 * La marque est composée depuis le profil connecté : c'est elle qui rattache
 * un carton anonyme à un client, et un nom recopié de travers est un colis
 * perdu.
 */
export function WarehouseAddress() {
  const c = useTheme();
  const { t } = useI18n();
  const { session } = useApp();

  const [copied, setCopied] = useState<'adresse' | 'marque' | null>(null);

  /*
   * Le marquage porte le nom et le téléphone du client : il n'existe donc
   * que pour une session identifiée. `none` (pas encore de session) et
   * `guest` (suivi par référence, sans compte) n'en ont pas.
   *
   * On teste l'appartenance plutôt que l'exclusion pour que TypeScript
   * réduise l'union : sans cela, `session.name` n'est pas garanti.
   */
  const identifie = session.kind === 'client' || session.kind === 'staff';
  const nom = identifie ? session.name : '';
  const telephone = identifie ? (session.phone ?? '') : '';
  const marque = buildMark(nom, telephone);

  const copier = async (quoi: 'adresse' | 'marque') => {
    await Clipboard.setStringAsync(quoi === 'adresse' ? warehouseBlock(marque) : marque);
    setCopied(quoi);
    // Le retour visuel s'efface tout seul : un bouton qui reste « Copié »
    // laisse croire qu'il ne marche plus.
    setTimeout(() => setCopied(null), 2200);
  };

  return (
    <View style={styles.section}>
      <SectionTitle title={t('warehouseTitle')} icon="storefront-outline" />

      <Card>
        <Text style={[styles.hint, { color: c.textMuted }]}>{t('warehouseHint')}</Text>

        <View style={[styles.block, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
          <Text selectable style={[styles.line, { color: c.text }]}>
            收货人：{WAREHOUSE.recipient}
          </Text>
          <Text selectable style={[styles.line, { color: c.text }]}>
            联系电话：{WAREHOUSE.phone}
          </Text>
          <Text selectable style={[styles.line, { color: c.text }]}>
            邮政编码：{WAREHOUSE.postalCode}
          </Text>
          <Text selectable style={[styles.line, { color: c.text }]}>
            收货地址：{WAREHOUSE.address}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('copyAddress')}
          onPress={() => copier('adresse')}
          style={({ pressed }) => [
            styles.action,
            { backgroundColor: c.primary, opacity: pressed ? 0.85 : 1 },
          ]}>
          <Ionicons name={copied === 'adresse' ? 'checkmark' : 'copy-outline'} size={16} color="#FFFFFF" />
          <Text style={styles.actionText}>
            {copied === 'adresse' ? t('copied') : t('copyAddress')}
          </Text>
        </Pressable>

        {/*
          La marque n'a de sens que pour un compte : elle porte le nom et le
          téléphone du client. Un invité doit d'abord se connecter, sinon il
          collerait une marque incomplète et son colis serait refusé.
        */}
        {!identifie ? (
          <Text style={[styles.warn, { color: c.accent }]}>{t('markNeedsAccount')}</Text>
        ) : (
          <>
            <Text style={[styles.markLabel, { color: c.textMuted }]}>{t('markLabel')}</Text>
            <View style={[styles.markBox, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
              <Text selectable style={[styles.mark, { color: c.primary }]}>
                {marque}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('copyMark')}
              onPress={() => copier('marque')}
              style={({ pressed }) => [
                styles.action,
                styles.outline,
                { borderColor: c.primary, opacity: pressed ? 0.85 : 1 },
              ]}>
              <Ionicons
                name={copied === 'marque' ? 'checkmark' : 'pricetag-outline'}
                size={16}
                color={c.primary}
              />
              <Text style={[styles.actionText, { color: c.primary }]}>
                {copied === 'marque' ? t('copied') : t('copyMark')}
              </Text>
            </Pressable>
          </>
        )}

        <Text style={[styles.notice, { color: c.textMuted }]}>{t('markRule')}</Text>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: Spacing.xl },
  hint: { fontSize: FontSize.sm, lineHeight: 19, marginBottom: Spacing.md },
  block: {
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  line: { fontSize: FontSize.sm, lineHeight: 21 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    paddingVertical: 12,
    marginTop: Spacing.sm,
  },
  outline: { backgroundColor: 'transparent', borderWidth: 1.5 },
  actionText: { color: '#FFFFFF', fontSize: FontSize.sm, fontWeight: '800', marginLeft: Spacing.sm },
  markLabel: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: Spacing.lg,
    marginBottom: Spacing.xs,
  },
  markBox: {
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  mark: { fontSize: FontSize.sm, fontWeight: '800' },
  warn: { fontSize: FontSize.sm, marginTop: Spacing.md, fontWeight: '600' },
  notice: { fontSize: FontSize.xs, lineHeight: 17, marginTop: Spacing.md },
});
