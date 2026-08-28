import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { FontSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function TextField({
  label,
  icon,
  secure = false,
  containerStyle,
  ...inputProps
}: TextInputProps & {
  label: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  secure?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secure);

  return (
    <View style={[{ marginBottom: Spacing.lg }, containerStyle]}>
      <Text style={[styles.label, { color: c.textMuted }]}>{label}</Text>
      <View
        style={[
          styles.box,
          {
            backgroundColor: c.surface,
            borderColor: focused ? c.primary : c.border,
            borderWidth: focused ? 1.5 : StyleSheet.hairlineWidth,
          },
        ]}>
        {icon ? (
          <Ionicons name={icon} size={18} color={focused ? c.primary : c.textMuted} style={{ marginRight: Spacing.sm }} />
        ) : null}
        <TextInput
          {...inputProps}
          secureTextEntry={hidden}
          onFocus={(e) => {
            setFocused(true);
            inputProps.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            inputProps.onBlur?.(e);
          }}
          placeholderTextColor={c.textMuted}
          style={[styles.input, { color: c.text }]}
        />
        {secure ? (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={18} color={c.textMuted} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
  },
  input: { flex: 1, fontSize: FontSize.base, fontWeight: '500', height: '100%' },
});
