import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FieldLabel, Icon } from '@/components/ui';
import { Fonts, Palette } from '@/constants/theme';

export interface SelectOption {
  value: string;
  label: string;
}

export function Select({
  label,
  value,
  options,
  onChange,
  placeholder = 'Escolha uma opção',
  disabled,
}: {
  label: string;
  value: string | number;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === String(value));

  return (
    <View style={styles.field}>
      <FieldLabel>{label}</FieldLabel>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.control, pressed && { opacity: 0.7 }, disabled && { opacity: 0.5 }]}
      >
        <Text
          numberOfLines={1}
          style={[styles.controlText, !selected && styles.controlPlaceholder]}
        >
          {selected ? selected.label : placeholder}
        </Text>
        <Icon name="chevron-down" size={16} color={Palette.muted} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <Text style={styles.sheetTitle}>{label}</Text>
            <ScrollView style={styles.optionsList} bounces={false}>
              {options.map((option) => {
                const active = option.value === String(value);
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.optionRow,
                      active && styles.optionRowActive,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text
                      style={[styles.optionText, active && styles.optionTextActive]}
                      numberOfLines={2}
                    >
                      {option.label}
                    </Text>
                    {active ? <Icon name="check" size={16} color={Palette.green} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable
              accessibilityRole="button"
              onPress={() => setOpen(false)}
              style={({ pressed }) => [styles.closeButton, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.closeButtonText}>Fechar</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 7,
  },
  control: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: Palette.lineDark,
    borderRadius: 9,
    backgroundColor: Palette.white,
  },
  controlText: {
    flex: 1,
    color: Palette.ink,
    fontSize: 15,
  },
  controlPlaceholder: {
    color: Palette.placeholder,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(5, 24, 39, 0.72)',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 34,
    backgroundColor: Palette.white,
  },
  sheetTitle: {
    marginBottom: 14,
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 22,
    fontWeight: '500',
  },
  optionsList: {
    maxHeight: 380,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: Palette.line,
    borderRadius: 8,
  },
  optionRowActive: {
    backgroundColor: Palette.greenPale,
  },
  optionText: {
    flex: 1,
    color: Palette.ink,
    fontSize: 15,
  },
  optionTextActive: {
    color: Palette.navy,
    fontWeight: '800',
  },
  closeButton: {
    marginTop: 16,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: 10,
    backgroundColor: Palette.white,
  },
  closeButtonText: {
    color: Palette.navy,
    fontSize: 15,
    fontWeight: '800',
  },
});
