import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { theme, mealColors } from '../../src/theme';
import { getTodaySummary, Scan, TodaySummary } from '../../src/api';
import ProgressRings from '../../src/components/ProgressRings';
import MacroBar from '../../src/components/MacroBar';

const MEAL_ORDER: { key: string; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'breakfast', label: 'Breakfast', icon: 'sunny-outline' },
  { key: 'lunch', label: 'Lunch', icon: 'restaurant-outline' },
  { key: 'dinner', label: 'Dinner', icon: 'moon-outline' },
  { key: 'snack', label: 'Snacks', icon: 'cafe-outline' },
];

export default function TodayTab() {
  const router = useRouter();
  const [data, setData] = useState<TodaySummary | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await getTodaySummary();
      setData(s);
    } catch (e) {
      console.log('Today load failed', e);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const totals = data?.totals ?? { calories: 0, protein: 0, carbs: 0, fats: 0, fiber: 0, sugar: 0 };
  const goals = data?.goals ?? { calories: 2000, protein: 120, carbs: 250, fats: 70, fiber: 30, sugar: 50 };

  const remaining = Math.max(0, goals.calories - totals.calories);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={theme.colors.primary}
          />
        }
      >
        <Text style={styles.caption}>{formatToday()}</Text>
        <Text style={styles.title}>Today</Text>

        {/* Rings card */}
        <View style={styles.ringsCard}>
          <ProgressRings
            size={220}
            strokeWidth={18}
            rings={[
              { value: totals.calories, goal: goals.calories, color: theme.colors.calories },
              { value: totals.protein, goal: goals.protein, color: theme.colors.protein },
              { value: totals.carbs, goal: goals.carbs, color: theme.colors.carbs },
            ]}
            centerValue={`${Math.round(totals.calories)}`}
            centerLabel="Calories"
          />
          <View style={styles.ringsLegend}>
            <Legend color={theme.colors.calories} label="Calories" value={`${Math.round(totals.calories)}/${goals.calories}`} />
            <Legend color={theme.colors.protein} label="Protein" value={`${Math.round(totals.protein)}/${goals.protein}g`} />
            <Legend color={theme.colors.carbs} label="Carbs" value={`${Math.round(totals.carbs)}/${goals.carbs}g`} />
          </View>
          <View style={styles.remainingPill}>
            <Ionicons name="flame" size={14} color={theme.colors.calories} />
            <Text style={styles.remainingText}>
              <Text style={{ fontWeight: '800' }}>{Math.round(remaining)}</Text> kcal remaining
            </Text>
          </View>
        </View>

        {/* Macros card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Macros</Text>
          <MacroBar
            label="Fats"
            value={totals.fats}
            goal={goals.fats}
            unit="g"
            color={theme.colors.fats}
          />
          <MacroBar
            label="Fiber"
            value={totals.fiber}
            goal={goals.fiber}
            unit="g"
            color={theme.colors.fiber}
          />
          <MacroBar
            label="Sugar"
            value={totals.sugar}
            goal={goals.sugar}
            unit="g"
            color={theme.colors.carbs}
          />
        </View>

        {/* Meals */}
        <Text style={styles.sectionTitle}>Meals</Text>
        {MEAL_ORDER.map((meal) => {
          const items = (data?.meals[meal.key] as Scan[] | undefined) || [];
          const kcal = items.reduce((a, s) => a + (s.nutrition?.calories || 0), 0);
          return (
            <View key={meal.key} style={styles.mealCard} testID={`meal-${meal.key}`}>
              <View style={styles.mealHeader}>
                <View
                  style={[
                    styles.mealIcon,
                    { backgroundColor: mealColors[meal.key] + '20' },
                  ]}
                >
                  <Ionicons name={meal.icon} size={16} color={mealColors[meal.key]} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.mealTitle}>{meal.label}</Text>
                  <Text style={styles.mealMeta}>
                    {items.length === 0 ? 'No items' : `${items.length} item${items.length > 1 ? 's' : ''}`} · {Math.round(kcal)} kcal
                  </Text>
                </View>
              </View>

              {items.length === 0 ? null : (
                <View style={{ marginTop: 8, gap: 6 }}>
                  {items.map((s) => (
                    <TouchableOpacity
                      key={s.id}
                      style={styles.mealItem}
                      activeOpacity={0.7}
                      onPress={() => router.push({ pathname: '/result', params: { id: s.id } })}
                    >
                      <Text style={styles.mealItemName} numberOfLines={1}>
                        {s.food_name}
                      </Text>
                      <Text style={styles.mealItemKcal}>
                        {Math.round(s.nutrition.calories)} kcal
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          );
        })}

        {/* Unassigned */}
        {data?.meals.unassigned && data.meals.unassigned.length > 0 && (
          <View style={styles.mealCard}>
            <View style={styles.mealHeader}>
              <View style={[styles.mealIcon, { backgroundColor: '#8E8E9320' }]}>
                <Ionicons name="help-outline" size={16} color={theme.colors.textSecondary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.mealTitle}>Unassigned</Text>
                <Text style={styles.mealMeta}>
                  Tap a scan to assign it to a meal
                </Text>
              </View>
            </View>
            <View style={{ marginTop: 8, gap: 6 }}>
              {data.meals.unassigned.map((s: Scan) => (
                <TouchableOpacity
                  key={s.id}
                  style={styles.mealItem}
                  activeOpacity={0.7}
                  onPress={() => router.push({ pathname: '/result', params: { id: s.id } })}
                >
                  <Text style={styles.mealItemName} numberOfLines={1}>
                    {s.food_name}
                  </Text>
                  <Text style={styles.mealItemKcal}>
                    {Math.round(s.nutrition.calories)} kcal
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        <View style={{ height: 120 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Legend({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
        <Text style={{ fontSize: 11, fontWeight: '700', color: theme.colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 }}>
          {label}
        </Text>
      </View>
      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.colors.textPrimary }}>{value}</Text>
    </View>
  );
}

function formatToday(): string {
  const d = new Date();
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase();
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  content: { paddingHorizontal: 20, paddingTop: 8 },
  caption: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.primary,
    letterSpacing: 1.2,
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    letterSpacing: -0.8,
    marginBottom: 18,
  },

  ringsCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 28,
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 14,
    ...theme.shadow.card,
  },
  ringsLegend: {
    flexDirection: 'row',
    marginTop: 18,
    width: '100%',
  },
  remainingPill: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FF3B3010',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  remainingText: {
    fontSize: 13,
    color: theme.colors.calories,
    fontWeight: '600',
  },

  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    padding: 20,
    marginBottom: 14,
    ...theme.shadow.card,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginBottom: 14,
    letterSpacing: -0.3,
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginTop: 14,
    marginBottom: 10,
    letterSpacing: -0.4,
  },
  mealCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    padding: 16,
    marginBottom: 10,
    ...theme.shadow.card,
  },
  mealHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mealIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  mealMeta: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  mealItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#F8F8FA',
    borderRadius: 12,
  },
  mealItemName: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    flex: 1,
  },
  mealItemKcal: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    marginLeft: 10,
  },
});
