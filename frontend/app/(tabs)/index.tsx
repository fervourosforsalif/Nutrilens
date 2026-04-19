import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
  ActivityIndicator,
  Alert,
  Pressable,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { theme } from '../../src/theme';
import { analyzeFood, listScans, Scan } from '../../src/api';

const HERO_IMAGE =
  'https://images.pexels.com/photos/2027696/pexels-photo-2027696.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940';

export default function ScanTab() {
  const router = useRouter();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recent, setRecent] = useState<Scan[]>([]);

  const loadRecent = useCallback(async () => {
    try {
      const data = await listScans();
      setRecent(data.slice(0, 6));
    } catch (e) {
      console.log('Failed to load recent', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadRecent();
    }, [loadRecent]),
  );

  useEffect(() => {
    loadRecent();
  }, [loadRecent]);

  const hapticSelect = () => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
  };

  const pickFromCamera = async () => {
    hapticSelect();
    setPickerOpen(false);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission required', 'Camera access is needed to scan food.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      base64: true,
      allowsEditing: false,
    });
    if (!result.canceled && result.assets[0]) {
      await analyze(result.assets[0].base64 || '', 'image/jpeg');
    }
  };

  const pickFromGallery = async () => {
    hapticSelect();
    setPickerOpen(false);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission required', 'Photo library access is needed.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      base64: true,
      allowsEditing: false,
    });
    if (!result.canceled && result.assets[0]) {
      await analyze(result.assets[0].base64 || '', 'image/jpeg');
    }
  };

  const analyze = async (base64: string, mime: string) => {
    if (!base64) {
      Alert.alert('Error', 'Could not read image data.');
      return;
    }
    setLoading(true);
    try {
      const scan = await analyzeFood(base64, mime);
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      router.push({ pathname: '/result', params: { id: scan.id } });
      loadRecent();
    } catch (e: any) {
      Alert.alert('Analysis failed', e?.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Greeting */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.caption}>NUTRILENS</Text>
            <Text style={styles.title}>Scan your food</Text>
          </View>
          <View style={styles.avatarBadge}>
            <Ionicons name="nutrition-outline" size={22} color="#fff" />
          </View>
        </View>

        {/* Hero viewfinder */}
        <View style={styles.viewfinder} testID="scan-hero">
          <Image source={{ uri: HERO_IMAGE }} style={styles.viewfinderImage} />
          <View style={styles.viewfinderOverlay}>
            <View style={[styles.bracket, { top: 16, left: 16, borderTopWidth: 3, borderLeftWidth: 3 }]} />
            <View style={[styles.bracket, { top: 16, right: 16, borderTopWidth: 3, borderRightWidth: 3 }]} />
            <View style={[styles.bracket, { bottom: 16, left: 16, borderBottomWidth: 3, borderLeftWidth: 3 }]} />
            <View style={[styles.bracket, { bottom: 16, right: 16, borderBottomWidth: 3, borderRightWidth: 3 }]} />
            <View style={styles.viewfinderBadge}>
              <Ionicons name="sparkles" size={13} color="#fff" />
              <Text style={styles.viewfinderBadgeText}>AI Analysis</Text>
            </View>
          </View>
        </View>

        {/* Primary CTA */}
        <TouchableOpacity
          style={styles.cta}
          activeOpacity={0.85}
          onPress={() => {
            hapticSelect();
            setPickerOpen(true);
          }}
          testID="open-picker-btn"
        >
          <Ionicons name="camera" size={22} color="#fff" />
          <Text style={styles.ctaText}>Scan Food</Text>
        </TouchableOpacity>

        {/* Quick actions */}
        <View style={styles.quickRow}>
          <TouchableOpacity
            style={styles.quickItem}
            activeOpacity={0.7}
            onPress={pickFromCamera}
            testID="quick-camera-btn"
          >
            <View style={[styles.quickIcon, { backgroundColor: '#FF950015' }]}>
              <Ionicons name="camera-outline" size={22} color={theme.colors.carbs} />
            </View>
            <Text style={styles.quickLabel}>Camera</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickItem}
            activeOpacity={0.7}
            onPress={pickFromGallery}
            testID="quick-gallery-btn"
          >
            <View style={[styles.quickIcon, { backgroundColor: '#007AFF15' }]}>
              <Ionicons name="images-outline" size={22} color={theme.colors.secondary} />
            </View>
            <Text style={styles.quickLabel}>Gallery</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Scans */}
        <View style={styles.recentHeader}>
          <Text style={styles.sectionTitle}>Recent Scans</Text>
        </View>
        {recent.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="leaf-outline" size={28} color={theme.colors.textTertiary} />
            <Text style={styles.emptyTitle}>No scans yet</Text>
            <Text style={styles.emptySubtitle}>Tap Scan Food to analyze your first meal</Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingRight: 20 }}
            style={{ marginHorizontal: -20 }}
          >
            <View style={{ width: 20 }} />
            {recent.map((scan) => (
              <TouchableOpacity
                key={scan.id}
                style={styles.recentCard}
                activeOpacity={0.85}
                onPress={() =>
                  router.push({ pathname: '/result', params: { id: scan.id } })
                }
                testID={`recent-${scan.id}`}
              >
                <View style={styles.recentImageWrap}>
                  <View style={styles.recentImagePlaceholder}>
                    <Ionicons name="restaurant" size={28} color={theme.colors.textTertiary} />
                  </View>
                </View>
                <Text style={styles.recentName} numberOfLines={1}>
                  {scan.food_name}
                </Text>
                <Text style={styles.recentKcal}>
                  {Math.round(scan.nutrition.calories)} kcal
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Bottom Sheet Picker */}
      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setPickerOpen(false)}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Add Food</Text>
            <Text style={styles.sheetSubtitle}>Choose how you want to capture your meal</Text>

            <TouchableOpacity
              style={styles.sheetOption}
              activeOpacity={0.7}
              onPress={pickFromCamera}
              testID="sheet-camera-btn"
            >
              <View style={[styles.sheetIcon, { backgroundColor: theme.colors.primary }]}>
                <Ionicons name="camera" size={22} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetOptionTitle}>Take a Photo</Text>
                <Text style={styles.sheetOptionSub}>Use your camera to scan</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sheetOption}
              activeOpacity={0.7}
              onPress={pickFromGallery}
              testID="sheet-gallery-btn"
            >
              <View style={[styles.sheetIcon, { backgroundColor: theme.colors.secondary }]}>
                <Ionicons name="images" size={22} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetOptionTitle}>Choose from Library</Text>
                <Text style={styles.sheetOptionSub}>Pick an existing photo</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sheetCancel}
              activeOpacity={0.7}
              onPress={() => setPickerOpen(false)}
              testID="sheet-cancel-btn"
            >
              <Text style={styles.sheetCancelText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Loading Overlay */}
      {loading && (
        <View style={styles.loadingOverlay} testID="loading-overlay">
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text style={styles.loadingTitle}>Analyzing your meal…</Text>
            <Text style={styles.loadingSub}>Detecting food, nutrition & allergens</Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  content: { paddingHorizontal: 20, paddingTop: 8 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 20,
  },
  caption: {
    fontSize: 12,
    color: theme.colors.primary,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    letterSpacing: -0.8,
    marginTop: 2,
  },
  avatarBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadow.card,
  },

  viewfinder: {
    height: 260,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#000',
    marginBottom: 16,
    ...theme.shadow.card,
  },
  viewfinderImage: { width: '100%', height: '100%' },
  viewfinderOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  bracket: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: '#FFFFFF',
    borderRadius: 6,
  },
  viewfinderBadge: {
    position: 'absolute',
    top: 16,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    gap: 6,
  },
  viewfinderBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },

  cta: {
    height: 56,
    backgroundColor: theme.colors.primary,
    borderRadius: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    ...theme.shadow.card,
  },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '700', letterSpacing: -0.2 },

  quickRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  quickItem: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    paddingVertical: 16,
    alignItems: 'center',
    ...theme.shadow.card,
  },
  quickIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickLabel: { fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary },

  recentHeader: {
    marginTop: 28,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    letterSpacing: -0.4,
  },
  recentCard: {
    width: 140,
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    padding: 12,
    marginRight: 12,
    ...theme.shadow.card,
  },
  recentImageWrap: {
    height: 88,
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 10,
    backgroundColor: '#F2F2F7',
  },
  recentImagePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentName: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginBottom: 2,
  },
  recentKcal: { fontSize: 12, color: theme.colors.textSecondary, fontWeight: '600' },

  emptyCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    paddingVertical: 32,
    alignItems: 'center',
    ...theme.shadow.card,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginTop: 10,
  },
  emptySubtitle: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    marginTop: 4,
    textAlign: 'center',
    paddingHorizontal: 30,
  },

  // Bottom sheet
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 20,
    paddingBottom: 40,
  },
  sheetHandle: {
    width: 40,
    height: 5,
    backgroundColor: '#D1D1D6',
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    letterSpacing: -0.4,
  },
  sheetSubtitle: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginTop: 4,
    marginBottom: 20,
  },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#F8F8FA',
    borderRadius: 16,
    marginBottom: 10,
  },
  sheetIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOptionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  sheetOptionSub: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  sheetCancel: {
    marginTop: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  sheetCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.colors.secondary,
  },

  // Loading
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    paddingVertical: 28,
    paddingHorizontal: 32,
    alignItems: 'center',
    gap: 10,
    minWidth: 240,
    ...theme.shadow.float,
  },
  loadingTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginTop: 6,
  },
  loadingSub: { fontSize: 12, color: theme.colors.textSecondary },
});
