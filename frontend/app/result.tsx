import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { theme, mealColors } from '../src/theme';
import { deleteScan, getScan, Scan, updateMeal } from '../src/api';

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'] as const;

export default function ResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [scan, setScan] = useState<Scan | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingMeal, setSavingMeal] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const s = await getScan(id);
      setScan(s);
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to load scan');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const assignMeal = async (meal: string) => {
    if (!scan) return;
    setSavingMeal(meal);
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    try {
      await updateMeal(scan.id, meal);
      setScan({ ...scan, meal_type: meal });
    } catch (e: any) {
      Alert.alert('Failed', e?.message || 'Could not update meal');
    } finally {
      setSavingMeal(null);
    }
  };

  const onDelete = () => {
    if (!scan) return;
    Alert.alert('Delete scan?', 'This will remove it from your history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteScan(scan.id);
            router.back();
          } catch (e: any) {
            Alert.alert('Error', e?.message || 'Failed to delete');
          }
        },
      },
    ]);
  };

  if (loading || !scan) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const n = scan.nutrition;
  const totalMacros = n.protein + n.carbs + n.fats || 1;
  const pct = (v: number) => Math.round((v / totalMacros) * 100);
  const healthColor = getHealthColor(scan.health_score);

  return (
    <View style={styles.safe}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => router.back()}
              testID="close-result-btn"
            >
              <Ionicons name="chevron-down" size={22} color={theme.colors.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Analysis</Text>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={onDelete}
              testID="delete-scan-btn"
            >
              <Ionicons name="trash-outline" size={20} color={theme.colors.danger} />
            </TouchableOpacity>
          </View>

          {/* Hero Image + title */}
          <View style={styles.heroCard}>
            {scan.image_base64 ? (
              <Image
                source={{ uri: `data:image/jpeg;base64,${scan.image_base64}` }}
                style={styles.heroImage}
              />
            ) : (
              <View style={[styles.heroImage, styles.heroPlaceholder]}>
                <Ionicons name="restaurant" size={42} color={theme.colors.textTertiary} />
              </View>
            )}
            <View style={styles.heroInfo}>
              <Text style={styles.foodName} numberOfLines={2}>
                {scan.food_name}
              </Text>
              {scan.description ? (
                <Text style={styles.foodDesc} numberOfLines={3}>
                  {scan.description}
                </Text>
              ) : null}
            </View>
          </View>

          {/* Calories & Health Score row */}
          <View style={styles.statsRow}>
            <View style={[styles.statCard, { flex: 1.3 }]}>
              <Text style={styles.statLabel}>CALORIES</Text>
              <Text style={[styles.statValue, { color: theme.colors.calories }]}>
                {Math.round(n.calories)}
              </Text>
              <Text style={styles.statUnit}>kcal</Text>
            </View>
            <View style={[styles.statCard, { flex: 1 }]}>
              <Text style={styles.statLabel}>HEALTH</Text>
              <Text style={[styles.statValue, { color: healthColor }]}>
                {scan.health_score}
              </Text>
              <Text style={styles.statUnit}>/ 100</Text>
            </View>
          </View>

          {/* Macros card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Macronutrients</Text>
            <View style={styles.macroBarsWrap}>
              <View style={[styles.stackSeg, { flex: Math.max(1, pct(n.protein)), backgroundColor: theme.colors.protein, borderTopLeftRadius: 6, borderBottomLeftRadius: 6 }]} />
              <View style={[styles.stackSeg, { flex: Math.max(1, pct(n.carbs)), backgroundColor: theme.colors.carbs }]} />
              <View style={[styles.stackSeg, { flex: Math.max(1, pct(n.fats)), backgroundColor: theme.colors.fats, borderTopRightRadius: 6, borderBottomRightRadius: 6 }]} />
            </View>
            <View style={styles.macroRow}>
              <MacroChip color={theme.colors.protein} label="Protein" value={`${Math.round(n.protein)}g`} pct={pct(n.protein)} />
              <MacroChip color={theme.colors.carbs} label="Carbs" value={`${Math.round(n.carbs)}g`} pct={pct(n.carbs)} />
              <MacroChip color={theme.colors.fats} label="Fats" value={`${Math.round(n.fats)}g`} pct={pct(n.fats)} />
            </View>
            <View style={styles.divider} />
            <View style={styles.subMacroRow}>
              <SubMacro label="Fiber" value={`${Math.round(n.fiber)}g`} />
              <SubMacro label="Sugar" value={`${Math.round(n.sugar)}g`} />
            </View>
          </View>

          {/* Ingredients */}
          {scan.ingredients.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Ingredients</Text>
              <View style={styles.pillWrap}>
                {scan.ingredients.map((ing, i) => (
                  <View key={i} style={styles.pill}>
                    <Text style={styles.pillText}>{ing}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Allergens */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Allergens</Text>
            {scan.allergens.length === 0 ? (
              <View style={styles.allergenSafe}>
                <Ionicons name="checkmark-circle" size={18} color={theme.colors.primary} />
                <Text style={styles.allergenSafeText}>No common allergens detected</Text>
              </View>
            ) : (
              <View style={styles.pillWrap}>
                {scan.allergens.map((a, i) => (
                  <View key={i} style={styles.allergenPill}>
                    <Ionicons name="warning" size={12} color={theme.colors.calories} />
                    <Text style={styles.allergenPillText}>{a}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Assign meal */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Add to meal</Text>
            <View style={styles.mealGrid}>
              {MEAL_TYPES.map((m) => {
                const active = scan.meal_type === m;
                const color = mealColors[m];
                return (
                  <TouchableOpacity
                    key={m}
                    style={[
                      styles.mealOption,
                      active && { backgroundColor: color, borderColor: color },
                    ]}
                    activeOpacity={0.8}
                    onPress={() => assignMeal(m)}
                    disabled={savingMeal !== null}
                    testID={`assign-meal-${m}`}
                  >
                    {savingMeal === m ? (
                      <ActivityIndicator color={active ? '#fff' : color} size="small" />
                    ) : (
                      <Text
                        style={[
                          styles.mealOptionText,
                          { color: active ? '#fff' : color },
                        ]}
                      >
                        {m}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={{ height: 60 }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function MacroChip({ color, label, value, pct }: { color: string; label: string; value: string; pct: number }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
        <Text style={{ fontSize: 11, fontWeight: '700', color: theme.colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 }}>
          {label}
        </Text>
      </View>
      <Text style={{ fontSize: 15, fontWeight: '700', color: theme.colors.textPrimary }}>
        {value}
      </Text>
      <Text style={{ fontSize: 11, color: theme.colors.textSecondary, marginTop: 1 }}>{pct}%</Text>
    </View>
  );
}

function SubMacro({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 11, fontWeight: '700', color: theme.colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 }}>
        {label}
      </Text>
      <Text style={{ fontSize: 16, fontWeight: '700', color: theme.colors.textPrimary, marginTop: 2 }}>
        {value}
      </Text>
    </View>
  );
}

function getHealthColor(score: number): string {
  if (score >= 75) return theme.colors.primary;
  if (score >= 50) return theme.colors.carbs;
  return theme.colors.calories;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 20 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadow.card,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    letterSpacing: -0.2,
  },

  heroCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    padding: 14,
    marginBottom: 12,
    ...theme.shadow.card,
  },
  heroImage: {
    width: '100%',
    height: 200,
    borderRadius: 16,
    backgroundColor: '#F2F2F7',
  },
  heroPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  heroInfo: { paddingTop: 12, paddingHorizontal: 4 },
  foodName: {
    fontSize: 24,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  foodDesc: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginTop: 4,
    lineHeight: 20,
  },

  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  statCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    padding: 16,
    ...theme.shadow.card,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  statValue: {
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: -1.5,
    marginTop: 2,
  },
  statUnit: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },

  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 22,
    padding: 18,
    marginBottom: 12,
    ...theme.shadow.card,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginBottom: 14,
    letterSpacing: -0.3,
  },

  macroBarsWrap: {
    flexDirection: 'row',
    height: 10,
    overflow: 'hidden',
    borderRadius: 6,
    marginBottom: 14,
  },
  stackSeg: { height: '100%' },
  macroRow: { flexDirection: 'row', marginBottom: 8 },
  divider: { height: 1, backgroundColor: theme.colors.border, marginVertical: 12 },
  subMacroRow: { flexDirection: 'row', gap: 12 },

  pillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: '#F2F2F7',
    borderRadius: 999,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  allergenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#FF3B3015',
    borderRadius: 999,
  },
  allergenPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.calories,
    textTransform: 'capitalize',
  },
  allergenSafe: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#34C75915',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
  },
  allergenSafeText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.primary,
  },

  mealGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  mealOption: {
    flexBasis: '47%',
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    borderColor: theme.colors.border,
    backgroundColor: '#F8F8FA',
  },
  mealOptionText: {
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
});
