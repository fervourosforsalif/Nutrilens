import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

type Ring = {
  value: number;
  goal: number;
  color: string;
  track?: string;
};

type Props = {
  size?: number;
  strokeWidth?: number;
  rings: Ring[]; // outer → inner
  centerLabel?: string;
  centerValue?: string;
};

export default function ProgressRings({
  size = 220,
  strokeWidth = 16,
  rings,
  centerLabel,
  centerValue,
}: Props) {
  const cx = size / 2;
  const cy = size / 2;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <G rotation={-90} origin={`${cx}, ${cy}`}>
          {rings.map((r, i) => {
            const radius = size / 2 - strokeWidth / 2 - i * (strokeWidth + 4);
            if (radius <= 0) return null;
            const circ = 2 * Math.PI * radius;
            const pct = Math.min(1, r.goal > 0 ? r.value / r.goal : 0);
            const dash = circ * pct;
            return (
              <React.Fragment key={i}>
                <Circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  stroke={r.track ?? `${r.color}22`}
                  strokeWidth={strokeWidth}
                  fill="none"
                />
                <Circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  stroke={r.color}
                  strokeWidth={strokeWidth}
                  fill="none"
                  strokeDasharray={`${dash}, ${circ}`}
                  strokeLinecap="round"
                />
              </React.Fragment>
            );
          })}
        </G>
      </Svg>
      {(centerLabel || centerValue) && (
        <View style={styles.center} pointerEvents="none">
          {centerValue ? <Text style={styles.value}>{centerValue}</Text> : null}
          {centerLabel ? <Text style={styles.label}>{centerLabel}</Text> : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: -1.2,
    color: '#000',
  },
  label: {
    fontSize: 11,
    color: '#8E8E93',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 2,
  },
});
