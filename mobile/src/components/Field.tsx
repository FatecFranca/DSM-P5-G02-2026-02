import type { ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps, type ViewStyle, type StyleProp } from 'react-native';

import { FieldLabel, Icon, type IconName } from '@/components/ui';
import { Palette } from '@/constants/theme';

export function Field({
  label,
  children,
  style,
}: {
  label: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.field, style]}>
      <FieldLabel>{label}</FieldLabel>
      {children}
    </View>
  );
}

interface TextInputFieldProps extends TextInputProps {
  icon?: IconName;
}

export function TextInputField({ icon, style, ...rest }: TextInputFieldProps) {
  return (
    <View>
      {icon ? <Icon name={icon} size={18} color={Palette.muted} style={styles.inputIcon} /> : null}
      <TextInput
        placeholderTextColor={Palette.placeholder}
        style={[styles.input, icon ? styles.inputWithIcon : null, style]}
        {...rest}
      />
    </View>
  );
}

export const fieldStyles = StyleSheet.create({
  input: {
    minHeight: 46,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: Palette.lineDark,
    borderRadius: 9,
    color: Palette.ink,
    backgroundColor: Palette.white,
    fontSize: 15,
  },
  textarea: {
    minHeight: 140,
    textAlignVertical: 'top',
  },
});

const styles = StyleSheet.create({
  field: {
    gap: 7,
  },
  input: {
    minHeight: 46,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: Palette.lineDark,
    borderRadius: 9,
    color: Palette.ink,
    backgroundColor: Palette.white,
    fontSize: 15,
  },
  inputWithIcon: {
    paddingLeft: 42,
  },
  inputIcon: {
    position: 'absolute',
    left: 13,
    top: 14,
    zIndex: 1,
  },
});
