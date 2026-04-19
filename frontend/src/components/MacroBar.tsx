import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '../theme';

type Props = {
  label: string;
  value: number;
  goal: number;
  unit: string;
  color: string;
};

export default function MacroBar({ label, value, goal, unit, color }: Props) {
  const pct = goal > 0 ? Math.min(1, value / goal) : 0;
  return (
    <View style={styles.row}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.values}>
          <Text style={[styles.current, { color }]}>{Math.round(value)}</Text>
          <Text style={styles.goal}>{` / ${Math.round(goal)}${unit}`}</Text>
        </Text>
      </View>
      <View style={styles.trackOuter}>
        <View style={[styles.trackFill, { width: `${pct * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginBottom: 14 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  values: { fontSize: 13 },
  current: { fontWeight: '700' },
  goal: { color: theme.colors.textSecondary },
  trackOuter: {
    height: 8,
    backgroundColor: 'rgba(0,0,0,0.06)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  trackFill: { height: '100%', borderRadius: 4 },
});
