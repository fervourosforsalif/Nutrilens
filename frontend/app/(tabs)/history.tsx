import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { theme, mealColors } from '../../src/theme';
import { listScans, Scan } from '../../src/api';

export default function HistoryTab() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [scans, setScans] = useState<Scan[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (q?: string) => {
    try {
      const data = await listScans(q);
      setScans(data);
    } catch (e) {
      console.log('Failed to load', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(query);
    }, [load, query]),
  );

  useEffect(() => {
    const t = setTimeout(() => load(query), 250);
    return () => clearTimeout(t);
  }, [query, load]);

  const grouped = useMemo(() => {
    const map = new Map<string, Scan[]>();
    scans.forEach((s) => {
      const d = new Date(s.created_at);
      const key = d.toDateString();
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    });
    const arr: { title: string; data: Scan[] }[] = [];
    map.forEach((data, title) => arr.push({ title: formatDateLabel(title), data }));
    return arr;
  }, [scans]);

  const flatItems = useMemo(() => {
    const items: ({ type: 'header'; title: string } | { type: 'scan'; scan: Scan })[] = [];
    grouped.forEach((g) => {
      items.push({ type: 'header', title: g.title });
      g.data.forEach((scan) => items.push({ type: 'scan', scan }));
    });
    return items;
  }, [grouped]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>History</Text>
        <Text style={styles.subtitle}>{scans.length} total scan{scans.length === 1 ? '' : 's'}</Text>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={theme.colors.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search foods"
          placeholderTextColor={theme.colors.textSecondary}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          testID="history-search-input"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} testID="clear-search-btn">
            <Ionicons name="close-circle" size={18} color={theme.colors.textTertiary} />
          </TouchableOpacity>
        )}
      </View>

      {loading && scans.length === 0 ? (
        <View style={styles.centerEmpty}>
          <Text style={styles.loadingLabel}>Loading…</Text>
        </View>
      ) : scans.length === 0 ? (
        <View style={styles.centerEmpty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="time-outline" size={32} color={theme.colors.textTertiary} />
          </View>
          <Text style={styles.emptyTitle}>No scans yet</Text>
          <Text style={styles.emptySub}>Your scanned meals will appear here.</Text>
        </View>
      ) : (
        <FlatList
          data={flatItems}
          keyExtractor={(item, i) =>
            item.type === 'header' ? `h-${item.title}-${i}` : `s-${item.scan.id}`
          }
          renderItem={({ item }) => {
            if (item.type === 'header') {
              return <Text style={styles.sectionHeader}>{item.title}</Text>;
            }
            const s = item.scan;
            return (
              <TouchableOpacity
                style={styles.row}
                activeOpacity={0.7}
                onPress={() => router.push({ pathname: '/result', params: { id: s.id } })}
                testID={`history-row-${s.id}`}
              >
                <View style={[styles.rowIcon, { backgroundColor: getAccent(s.health_score) + '20' }]}>
                  <Text style={[styles.rowIconText, { color: getAccent(s.health_score) }]}>
                    {s.health_score}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName} numberOfLines={1}>
                    {s.food_name}
                  </Text>
                  <Text style={styles.rowMeta} numberOfLines={1}>
                    {Math.round(s.nutrition.calories)} kcal · {Math.round(s.nutrition.protein)}g protein
                  </Text>
                </View>
                {s.meal_type ? (
                  <View
                    style={[
                      styles.mealPill,
                      { backgroundColor: (mealColors[s.meal_type] || theme.colors.primary) + '18' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.mealPillText,
                        { color: mealColors[s.meal_type] || theme.colors.primary },
                      ]}
                    >
                      {s.meal_type}
                    </Text>
                  </View>
                ) : null}
                <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
              </TouchableOpacity>
            );
          }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load(query);
              }}
              tintColor={theme.colors.primary}
            />
          }
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        />
      )}
    </SafeAreaView>
  );
}

function formatDateLabel(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const today = now.toDateString() === d.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (today) return 'Today';
  if (yesterday.toDateString() === d.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

function getAccent(score: number): string {
  if (score >= 75) return theme.colors.primary;
  if (score >= 50) return theme.colors.carbs;
  return theme.colors.calories;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 10 },
  title: {
    fontSize: 34,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    letterSpacing: -0.8,
  },
  subtitle: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  searchWrap: {
    marginHorizontal: 20,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E8E8ED',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: theme.colors.textPrimary,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 14,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 12,
    ...theme.shadow.card,
  },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconText: { fontSize: 15, fontWeight: '800' },
  rowName: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  rowMeta: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  mealPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  mealPillText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },

  centerEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    ...theme.shadow.card,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  emptySub: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
  loadingLabel: {
    fontSize: 14,
    color: theme.colors.textSecondary,
  },
});
