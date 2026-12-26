import React from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { font, space, radius, type, useDesign } from '../../constants/design';

interface Props extends TextInputProps {
  label: string;
  hint?: string;
  /** Sits inside the field, at its right end. */
  action?: React.ReactNode;
}

/** A labelled text field, set into the body. */
export const Field: React.FC<Props> = ({ label, hint, action, ...input }) => {
  const d = useDesign();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: d.ink }]}>{label}</Text>
      <View style={[styles.box, { backgroundColor: d.well }]}>
        <TextInput
          accessibilityLabel={label}
          autoCapitalize="none"
          autoCorrect={false}
          placeholderTextColor={d.sub}
          {...input}
          style={[styles.input, { color: d.ink }]}
        />
        {action}
      </View>
      {hint && <Text style={[styles.label, { color: d.sub }]}>{hint}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontFamily: font.regular, fontSize: type.label, lineHeight: 24 },
  box: { flexDirection: 'row', alignItems: 'center', borderRadius: radius, paddingRight: space.xs },
  input: { flex: 1, minHeight: 50, paddingHorizontal: space.m, fontFamily: font.regular, fontSize: type.body },
});
